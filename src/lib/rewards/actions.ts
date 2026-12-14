"use server";

import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { REWARDS, type FitStatus } from "./config";
import { getFitStatus } from "./server";
import { getT } from "@/lib/i18n/server";

export type CheckInResult =
  | { ok: true; streak: number; daily: number; bonus: number; balance: number }
  | { ok: false; error: string; already?: boolean };

export type MyFitStatus = FitStatus & {
  fit_cost: number;
  free_limit: number;
  pass_mode: "pi" | "free";
  pi_price: number;
  pi_tryons: number;
};

// 클라이언트 화면용: 설정값(비용·무료 횟수)도 함께 전달 (서버 환경변수 기준)
export async function getMyFitStatus(): Promise<MyFitStatus | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const status = await getFitStatus(user.id);
  return {
    ...status,
    fit_cost: REWARDS.fitPerExtraTryOn,
    free_limit: REWARDS.freeTryOnsPerDay,
    pass_mode: REWARDS.passMode,
    pi_price: REWARDS.piPassPrice,
    pi_tryons: REWARDS.piPassTryOns,
  };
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
