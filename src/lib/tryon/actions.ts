"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { REWARDS, dailyFreeLimit } from "@/lib/rewards/config";
import { getFitStatus, failTryOn } from "@/lib/rewards/server";
import { getT } from "@/lib/i18n/server";
import { listAll, pathFromPublicUrl, removeFiles, signUrl, signUrls, storageUrl } from "@/lib/storage";



export async function deleteTryOn(tryOnId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { t } = await getT();
  if (!user) return { error: t("err.login") };

  const { supabaseAdmin } = await import("@/lib/supabase/admin");
  // 진행 중인 피팅은 지우지 않음 (실패 시 이용권 환불 처리가 꼬이지 않게)
  const { data: row } = await supabaseAdmin
    .from("try_ons")
    .select("status, result_url, created_at")
    .eq("id", tryOnId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!row) return { error: t("err.deleteFailed") };
  const recent = Date.now() - Date.parse(row.created_at) < 10 * 60_000; // 10분 넘게 멈춘 건 지울 수 있게
  if ((row.status === "processing" || row.status === "pending") && recent) return { error: t("err.deleteProcessing") };

  const { error } = await supabaseAdmin
    .from("try_ons")
    .delete()
    .eq("id", tryOnId)
    .eq("user_id", user.id);

  if (error) return { error: t("err.deleteFailed") };

  // 결과 사진 파일도 함께 삭제 (본인 폴더 것만)
  const path = pathFromPublicUrl(row.result_url);
  if (path && path.startsWith(`${user.id}/`)) await removeFiles([path]).catch(() => 0);

  revalidatePath("/fitting");
  revalidatePath("/home");
}

// 내 전신 사진 지금 바로 모두 삭제 (30일 자동 삭제를 기다리지 않고). 피팅 결과는 남김
export async function deleteMyPersonPhotos(): Promise<{ ok: true } | { error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { t } = await getT();
  if (!user) return { error: t("err.login") };

  // 진행 중인 피팅이 있으면 AI가 사진을 읽는 중일 수 있어 막음 (10분 넘게 멈춘 건 무시)
  const { count } = await supabase
    .from("try_ons")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .in("status", ["pending", "processing"])
    .gte("created_at", new Date(Date.now() - 10 * 60_000).toISOString());
  if ((count ?? 0) > 0) return { error: t("err.deleteProcessing") };

  const prefix = `${user.id}/person`;
  const files = (await listAll(prefix)).filter((f) => f.id !== null);
  if (files.length > 0) {
    const removed = await removeFiles(files.map((f) => `${prefix}/${f.name}`)).catch(() => 0);
    if (removed < files.length) return { error: t("err.deleteFailed") };
  }
  return { ok: true };
}

// 가장 최근에 올린 전신 사진 (다음 피팅에 그대로 쓰기 위함). 30일 지나면 자동 삭제되어 null
export async function getLastPersonPhoto(): Promise<{ path: string; url: string } | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const prefix = `${user.id}/person`;
  const files = (await listAll(prefix)).filter((f) => f.id !== null); // 파일명이 업로드 시각이라 이름순 = 시간순
  const last = files.at(-1);
  if (!last) return null;
  const path = `${prefix}/${last.name}`;
  const url = await signUrl(storageUrl(path), user.id);
  return url ? { path, url } : null;
}

export async function startTryOn(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { t } = await getT();

  const garmentId = formData.get("garmentId") as string;
  const file = formData.get("file") as File | null;
  const savedPath = (formData.get("personPath") as string | null) ?? "";
  const useFit = formData.get("useFit") === "true";

  // 새 사진이 없으면 지난번 사진 사용 (본인 person 폴더의 파일만 허용)
  const reuse = (!file || file.size === 0) && savedPath.startsWith(`${user.id}/person/`) && !savedPath.includes("..");
  if (!reuse) {
    if (!file || file.size === 0) return { error: t("err.photoRequired") };
    if (file.size > 10 * 1024 * 1024) return { error: t("err.fileTooLarge") };
  }

  // 업로드 전에 한도 미리 확인 (최종 판정은 아래 reserve_tryon에서 원자적으로)
  const status = await getFitStatus(user.id);
  if (status.global_left <= 0) return { error: t("tryon.soldOut") };
  if (status.free_left <= 0) {
    if (!useFit) return { error: t("tryon.passExhausted"), needFit: true };
    if (status.balance < REWARDS.fitPerExtraTryOn) return { error: t("tryon.notEnoughFit") };
  }

  // 사용자 사진: 지난번 사진 재사용 또는 새로 업로드
  let userPhotoPath = savedPath;
  if (!reuse) {
    const ext = file!.name.split(".").pop();
    userPhotoPath = `${user.id}/person/${Date.now()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("garments")
      .upload(userPhotoPath, file!, { contentType: file!.type });
    if (uploadError) return { error: t("err.uploadPhoto") };
  }

  // 옷 이미지 URL 조회
  const { data: garment } = await supabase
    .from("garments")
    .select("image_url")
    .eq("id", garmentId)
    .eq("user_id", user.id)
    .single();
  if (!garment) return { error: t("err.itemNotFound") };

  // 한도 확인 + (필요 시) FIT 차감 + try_on 생성을 DB에서 한 번에 처리
  const { supabaseAdmin } = await import("@/lib/supabase/admin");
  const { data: reserved, error: dbError } = await supabaseAdmin.rpc("reserve_tryon_v2", {
    p_user: user.id,
    p_garment: garmentId,
    p_use_fit: useFit,
    p_global_limit: REWARDS.globalTryOnsPerDay,
    p_fit_cost: REWARDS.fitPerExtraTryOn,
    p_welcome_count: REWARDS.welcomeTryOns,
    p_welcome_days: REWARDS.welcomeDays,
    p_daily_free: dailyFreeLimit(),
  });
  if (dbError || !reserved) {
    console.error("[tryon] reserve failed:", dbError?.message);
    return { error: t("tryon.startFailed") };
  }
  if (!reserved.ok) {
    switch (reserved.reason) {
      case "global_limit": return { error: t("tryon.soldOut") };
      case "free_exhausted": return { error: t("tryon.passExhausted"), needFit: true };
      case "insufficient_fit": return { error: t("tryon.notEnoughFit") };
      default: return { error: t("err.itemNotFound") };
    }
  }
  const tryOnId = reserved.try_on_id as string;

  // 버킷이 비공개라 화면·AI가 쓸 수 있는 서명 URL로 전달 (/api/tryon에서 다시 서명함)
  const [userImageUrl, garmImageUrl] = await signUrls([storageUrl(userPhotoPath), garment.image_url], user.id);
  if (!userImageUrl || !garmImageUrl) {
    await failTryOn(user.id, tryOnId); // 이미 차감된 이용권·FIT 환불
    return { error: t("tryon.startFailed") };
  }

  // 결과 페이지로 먼저 이동 (백그라운드에서 AI 실행)
  // 실제 API 호출은 결과 페이지의 API route에서 처리
  redirect(`/fitting/${tryOnId}?garmentId=${garmentId}&userImg=${encodeURIComponent(userImageUrl)}&garmImg=${encodeURIComponent(garmImageUrl)}`);
}
