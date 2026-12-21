"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isAdmin } from "@/lib/feedback/admin";

type Result = { ok: boolean; error?: string };

// 서버 액션은 화면 밖에서도 호출될 수 있으므로 매번 운영자인지 확인
async function requireAdmin(): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return isAdmin(user?.id);
}

// 채택: 작성자에게 5 FIT 지급 (중복 지급은 DB 함수가 막음)
export async function adoptFeedback(id: string): Promise<Result> {
  if (!(await requireAdmin())) return { ok: false, error: "권한이 없어요." };
  const { data, error } = await supabaseAdmin.rpc("adopt_feedback", { p_id: id });
  if (error) {
    console.error("[feedback] adopt failed:", error.message);
    return { ok: false, error: "채택하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  if (!data?.ok) return { ok: false, error: "이미 채택한 의견이에요." };
  revalidatePath("/feedback/all");
  return { ok: true };
}

// done: 반영 완료, rejected: 유저에게는 '확인 완료'로 보임
export async function setFeedbackStatus(id: string, status: "done" | "rejected"): Promise<Result> {
  if (!(await requireAdmin())) return { ok: false, error: "권한이 없어요." };
  if (status !== "done" && status !== "rejected") return { ok: false, error: "잘못된 요청이에요." };
  let query = supabaseAdmin.from("feedback").update({ status }).eq("id", id);
  // 이미 채택한 의견은 '확인 완료'로 되돌리지 않음
  if (status === "rejected") query = query.eq("status", "new");
  const { data, error } = await query.select("id");
  if (error || !data?.length) return { ok: false, error: "상태를 바꾸지 못했어요." };
  revalidatePath("/feedback/all");
  return { ok: true };
}
