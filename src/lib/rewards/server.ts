// 서버 전용 (admin 클라이언트 사용) — 클라이언트 컴포넌트에서 import 금지
import { supabaseAdmin } from "@/lib/supabase/admin";
import { REWARDS, dailyFreeLimit, type FitStatus } from "./config";

export async function getFitStatus(userId: string): Promise<FitStatus> {
  const { data, error } = await supabaseAdmin.rpc("fit_status_v2", {
    p_user: userId,
    p_global_limit: REWARDS.globalTryOnsPerDay,
    p_welcome_count: REWARDS.welcomeTryOns,
    p_welcome_days: REWARDS.welcomeDays,
    p_daily_free: dailyFreeLimit(),
  });
  if (error || !data) {
    console.error("[rewards] fit_status_v2 failed:", error?.message);
    return {
      balance: 0, streak: 0, checked_in_today: false, free_left: 0, welcome_left: 0, welcome_until: null,
      pi_left: 0, pi_bought_today: false, daily_free_left: 0, global_left: 0, invite_code: null,
    };
  }
  const s = data as FitStatus;
  return { ...s, balance: Number(s.balance) };
}
export const REF_COOKIE = "pf_ref";

// 로그인/가입 직후 호출: 초대 링크로 들어온 쿠키가 있으면 초대 관계 연결 (로그인 방식과 무관)
// fallbackCode: 쿠키가 없을 때 쓸 초대 코드 (로그인 요청에 함께 온 ?ref= 값)
export async function attachReferralFromCookie(userId: string, fallbackCode?: string) {
  const { cookies } = await import("next/headers");
  const store = await cookies();
  const code = store.get(REF_COOKIE)?.value ?? fallbackCode;
  if (!code) return;
  const { data, error } = await supabaseAdmin.rpc("attach_referral", { p_referee: userId, p_code: code });
  if (error) console.error("[rewards] attach_referral failed:", error.message);
  else if (!data?.ok) console.log("[rewards] referral not attached:", data?.reason);
  try { store.delete(REF_COOKIE); } catch {}
}

// 피팅 완료 시 호출: 초대받은 사람의 첫 완료 피팅이면 초대 완료 (+보상, 설정이 켜진 경우)
export async function completeReferral(userId: string) {
  const { error } = await supabaseAdmin.rpc("complete_referral", {
    p_referee: userId,
    p_reward: REWARDS.referralReward,
    p_enabled: REWARDS.referralEnabled,
  });
  if (error) console.error("[rewards] complete_referral failed:", error.message);
}

export async function getInviteCode(userId: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin.rpc("ensure_wallet", { p_user: userId });
  if (error) { console.error("[rewards] ensure_wallet failed:", error.message); return null; }
  return data as string;
}

// 피팅 실패 → 상태 failed + 무료 횟수/FIT 환불 (중복 호출해도 한 번만 환불)
export async function failTryOn(userId: string, tryOnId: string) {
  const { error } = await supabaseAdmin.rpc("fail_tryon", { p_user: userId, p_try_on: tryOnId });
  if (error) console.error("[rewards] fail_tryon failed:", error.message);
}
