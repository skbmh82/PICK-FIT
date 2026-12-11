import { supabaseAdmin } from "@/lib/supabase/admin";
import { listAll, removeFiles } from "@/lib/storage";
import { NextRequest, NextResponse } from "next/server";

// Vercel Cron: 매일 새벽 3시 실행 (vercel.json 참고)
// Pro 플랜 유저는 보존, 무료/Basic 유저는 30일 후 삭제
export async function GET(request: NextRequest) {
  // CRON_SECRET이 비어 있으면 "Bearer undefined"로 통과되는 것을 막음
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);

  // 30일 지난 done 레코드 중 Pro가 아닌 유저 조회
  const { data: oldTryOns, error } = await supabaseAdmin
    .from("try_ons")
    .select("id, result_url, user_id, users(plan)")
    .eq("status", "done")
    .lt("created_at", cutoff.toISOString())
    .not("result_url", "is", null);

  if (error) {
    console.error("[cleanup] Query failed:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let deleted = 0;
  for (const item of oldTryOns ?? []) {
    const plan = (item.users as { plan?: string } | null)?.plan ?? "free";
    if (plan === "pro") continue; // Pro 유저는 보존

    // Supabase Storage에서 이미지 삭제
    if (item.result_url?.includes("/storage/")) {
      const path = item.result_url.split("/garments/")[1];
      if (path) {
        await supabaseAdmin.storage.from("garments").remove([path]);
      }
    }

    // DB result_url 초기화 (레코드는 남김)
    await supabaseAdmin
      .from("try_ons")
      .update({ result_url: null, status: "expired" })
      .eq("id", item.id);

    deleted++;
  }

  // 사용자가 올린 전신 사진: 플랜과 관계없이 30일 후 삭제 (개인정보처리방침 고지 내용)
  const personDeleted = await deleteOldPersonPhotos(cutoff);

  console.log(`[cleanup] 결과 이미지 ${deleted}개, 전신 사진 ${personDeleted}개 삭제 완료`);
  return NextResponse.json({ deleted, scanned: oldTryOns?.length ?? 0, personDeleted });
}

// 경로 구조: {userId}/person/{timestamp}.{ext}
async function deleteOldPersonPhotos(cutoff: Date) {
  let removed = 0;
  const userFolders = (await listAll("")).filter((f) => f.id === null && f.name !== "parsed");
  for (const folder of userFolders) {
    const prefix = `${folder.name}/person`;
    const old = (await listAll(prefix))
      .filter((f) => f.id !== null && f.created_at && new Date(f.created_at) < cutoff)
      .map((f) => `${prefix}/${f.name}`);
    removed += await removeFiles(old);
  }
  return removed;
}
