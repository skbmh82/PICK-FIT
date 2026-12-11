"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { REWARDS } from "@/lib/rewards/config";
import { getFitStatus, failTryOn } from "@/lib/rewards/server";
import { getT } from "@/lib/i18n/server";
import { signUrls, storageUrl } from "@/lib/storage";



export async function deleteTryOn(tryOnId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { t } = await getT();
  if (!user) return { error: t("err.login") };

  const { supabaseAdmin } = await import("@/lib/supabase/admin");
  const { error } = await supabaseAdmin
    .from("try_ons")
    .delete()
    .eq("id", tryOnId)
    .eq("user_id", user.id);

  if (error) return { error: t("err.deleteFailed") };
  revalidatePath("/fitting");
}

export async function startTryOn(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { t } = await getT();

  const garmentId = formData.get("garmentId") as string;
  const file = formData.get("file") as File;
  const useFit = formData.get("useFit") === "true";

  if (!file || file.size === 0) return { error: t("err.photoRequired") };
  if (file.size > 10 * 1024 * 1024) return { error: t("err.fileTooLarge") };

  // 업로드 전에 한도 미리 확인 (최종 판정은 아래 reserve_tryon에서 원자적으로)
  const status = await getFitStatus(user.id);
  if (status.global_left <= 0) return { error: t("tryon.soldOut") };
  if (status.free_left <= 0) {
    if (!useFit) return { error: t("tryon.passExhausted"), needFit: true };
    if (status.balance < REWARDS.fitPerExtraTryOn) return { error: t("tryon.notEnoughFit") };
  }

  // 사용자 사진 Storage 업로드
  const ext = file.name.split(".").pop();
  const userPhotoPath = `${user.id}/person/${Date.now()}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from("garments")
    .upload(userPhotoPath, file, { contentType: file.type });
  if (uploadError) return { error: t("err.uploadPhoto") };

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
  const { data: reserved, error: dbError } = await supabaseAdmin.rpc("reserve_tryon", {
    p_user: user.id,
    p_garment: garmentId,
    p_use_fit: useFit,
    p_free_limit: REWARDS.freeTryOnsPerDay,
    p_global_limit: REWARDS.globalTryOnsPerDay,
    p_fit_cost: REWARDS.fitPerExtraTryOn,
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
