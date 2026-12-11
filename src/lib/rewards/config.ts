import type { MessageKey } from "@/lib/i18n/messages";

// FIT 보상·피팅 한도 설정 — 해커톤 후 조정 시 여기(또는 환경변수)만 바꾸면 됩니다.
const num = (v: string | undefined, d: number) => (v && !isNaN(Number(v)) ? Number(v) : d);

export const REWARDS = {
  freeTryOnsPerDay: num(process.env.FIT_FREE_PER_DAY, 3),     // 1인 하루 무료 피팅
  globalTryOnsPerDay: num(process.env.FIT_GLOBAL_PER_DAY, 500), // 앱 전체 하루 피팅 한도
  fitPerExtraTryOn: num(process.env.FIT_COST_PER_TRYON, 5),    // 추가 피팅 1회 = FIT
  dailyCheckIn: num(process.env.FIT_DAILY_CHECKIN, 0.5),       // 매일 출석
  streak7Bonus: num(process.env.FIT_STREAK7_BONUS, 10),        // 7일 연속 보너스
  streak14Bonus: num(process.env.FIT_STREAK14_BONUS, 25),      // 14일 연속 보너스
  referralReward: num(process.env.FIT_REFERRAL_REWARD, 5),     // 친구 초대 (양쪽)
  referralEnabled: process.env.FIT_REFERRAL_ENABLED === "true", // Pi 로그인 연동 후 켜기
} as const;

// 이용권 종류 — 지금은 매일 무료. Pi 연동 시 가입 환영(7일) / Pi 결제 이용권 추가
export type PassKind = "daily_free" | "welcome" | "pi_daily";

// 이름·안내 문구는 번역 키 (src/lib/i18n/messages.ts)
export const PASS_LABELS: Record<PassKind, { name: MessageKey; emoji: string; refill: MessageKey }> = {
  daily_free: { name: "pass.daily_free.name", emoji: "☀️", refill: "pass.daily_free.refill" },
  welcome:    { name: "pass.welcome.name",    emoji: "🎁", refill: "pass.welcome.refill" },
  pi_daily:   { name: "pass.pi_daily.name",   emoji: "π",  refill: "pass.pi_daily.refill" },
};

export const CURRENT_PASS_KIND: PassKind = "daily_free";

export type FitStatus = {
  balance: number;
  streak: number;
  checked_in_today: boolean;
  free_left: number;
  global_left: number;
  invite_code: string | null;
};
