"use server";

import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { listFilesRecursive, removeFiles, pathFromPublicUrl } from "@/lib/storage";
import { redirect } from "next/navigation";
import { DELETE_CONFIRM_WORDS, isDeleteConfirmed } from "./constants";
import { getT } from "@/lib/i18n/server";

// 회원 탈퇴: 사진 파일 삭제 → 계정 삭제 (DB 기록은 계정 삭제 시 연쇄 삭제)
export async function deleteAccount(confirmWord: string) {
  const { t, lang } = await getT();
  if (!isDeleteConfirmed(confirmWord)) {
    return { error: t("del.errWord", { w: DELETE_CONFIRM_WORDS[lang] }) };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 1) 링크로 가져온 옷 이미지 (공용 parsed/ 폴더에 저장됨) — 이 사용자 것만
  const { data: garments } = await supabaseAdmin
    .from("garments")
    .select("image_url")
    .eq("user_id", user.id);
  const parsedPaths = (garments ?? [])
    .map((g) => pathFromPublicUrl(g.image_url))
    .filter((p): p is string => !!p && p.startsWith("parsed/"));

  // 2) 사용자 폴더 전체: 전신 사진, 업로드한 옷, 피팅 결과
  const ownFiles = await listFilesRecursive(user.id);
  await removeFiles([...parsedPaths, ...ownFiles]);

  // 3) 계정 삭제 → users·옷장·피팅·FIT·출석·초대 기록이 함께 삭제됨
  const { error } = await supabaseAdmin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[account] deleteUser failed:", error.message);
    return { error: t("del.errFail") };
  }

  await supabase.auth.signOut();
  redirect("/login?deleted=1");
}
