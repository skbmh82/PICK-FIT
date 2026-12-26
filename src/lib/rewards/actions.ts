"use server";

import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { REWARDS, type FitStatus } from "./config";
import { getFitStatus, completeReferral } from "./server";
import { getT } from "@/lib/i18n/server";
import { passTryOnsFor } from "@/lib/pi/payments";

export type CheckInResult =
  | { ok: true; streak: number; daily: number; bonus: number; balance: number }
  | { ok: false; error: string; already?: boolean };

export type MyFitStatus = FitStatus & {
  fit_cost: number;
  free_limit: number;
  pass_mode: "pi" | "free";
  pi_price: number;
  pi_tryons: number;
  pi_bonus: number;
};

// 클라이언트 화면용: 설정값(비용·무료 횟수)도 함께 전달 (서버 환경변수 기준)
export async function getMyFitStatus(): Promise<MyFitStatus | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const [status, passTryOns] = await Promise.all([getFitStatus(user.id), passTryOnsFor(user.id)]);
  return {
    ...status,
    fit_cost: REWARDS.fitPerExtraTryOn,
    free_limit: REWARDS.freeTryOnsPerDay,
    pass_mode: REWARDS.passMode,
    pi_price: REWARDS.piPassPrice,
    pi_tryons: REWARDS.piPassTryOns,
    pi_bonus: passTryOns - REWARDS.piPassTryOns, // 첫 구매면 보너스, 아니면 0
  };
}

// 친구 초대 코드 직접 입력 (링크가 끊긴 경우 대비) — 가입 7일 이내, 본인 코드 불가, 1회만 (DB 함수에서 검사)
export async function enterInviteCode(code: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { t } = await getT();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: t("err.login") };

  const clean = (code ?? "").trim().toLowerCase();
  if (!/^[a-z0-9]{4,32}$/.test(clean)) return { ok: false, error: t("invite.err.invalid_code") };

  const { data, error } = await supabaseAdmin.rpc("attach_referral", { p_referee: user.id, p_code: clean });
  if (error || !data) {
    console.error("[rewards] attach_referral failed:", error?.message);
    return { ok: false, error: t("invite.err.fail") };
  }
  if (!data.ok) {
    const reason = ["invalid_code", "self", "not_new_user", "already_referred"].includes(data.reason) ? data.reason : "fail";
    return { ok: false, error: t(`invite.err.${reason}` as "invite.err.fail") };
  }

  // 이미 첫 피팅을 끝낸 사람이면 바로 초대 완료 처리 (보상 지급)
  const { count } = await supabaseAdmin
    .from("try_ons")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("status", "done");
  if ((count ?? 0) > 0) await completeReferral(user.id);

  revalidatePath("/profile");
  revalidatePath("/home");
  return { ok: true };
}

export async function checkIn(): Promise<CheckInResult> {
  const supabase = await createClient();
  const { t } = await getT();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: t("err.login") };

  const { data, error } = await supabaseAdmin.rpc("check_in", {
    p_user: user.id,
    p_daily: REWARDS.dailyCheckIn,
    p_bonus7: REWARDS.streak7Bonus,
    p_bonus14: REWARDS.streak14Bonus,
  });
  if (error || !data) {
    console.error("[rewards] check_in failed:", error?.message);
    return { ok: false, error: t("checkin.err.fail") };
  }
  if (!data.ok) return { ok: false, error: t("checkin.err.already"), already: true };

  revalidatePath("/home");
  revalidatePath("/profile");
  return {
    ok: true,
    streak: data.streak,
    daily: Number(data.daily),
    bonus: Number(data.bonus),
    balance: Number(data.balance),
  };
}
