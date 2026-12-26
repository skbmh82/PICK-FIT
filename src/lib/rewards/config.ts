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

  // 이용권 (Pi 결제)
  // passMode: "pi" = 하루 무료 없음, Pi 결제 이용권으로 이용 / "free" = 예전처럼 매일 무료
  passMode: (process.env.PASS_MODE === "free" ? "free" : "pi") as "pi" | "free",
  piPassPrice: num(process.env.PI_PASS_PRICE, 0.01),           // Pi 이용권 가격 (π) — 해커톤 후 메인넷 운영 시 조정
  piPassTryOns: num(process.env.PI_PASS_TRYONS, 3),            // 이용권 1장 = 피팅 횟수 (다 쓸 때까지 유지)
  piPassPerDay: 1,                                             // 1인 하루 구매 가능 횟수 (많은 사람이 써 보도록)
  piFirstBonus: num(process.env.PI_FIRST_BONUS, 2),            // 첫 구매 보너스 피팅 횟수
  welcomeTryOns: num(process.env.WELCOME_TRYONS, 3),           // 가입 환영 피팅권 횟수
  welcomeDays: num(process.env.WELCOME_DAYS, 7),               // 가입 후 사용 기한(일)
} as const;

// 무료 모드일 때만 하루 무료 횟수 적용
export const dailyFreeLimit = () => (REWARDS.passMode === "free" ? REWARDS.freeTryOnsPerDay : 0);

// 이용권 종류: 매일 무료(무료 모드) / 가입 환영(7일) / Pi 결제 이용권 (다 쓸 때까지 유지)
export type PassKind = "daily_free" | "welcome" | "pi_daily";

// 이름·안내 문구는 번역 키 (src/lib/i18n/messages.ts)
export const PASS_LABELS: Record<PassKind, { name: MessageKey; emoji: string; refill: MessageKey }> = {
  daily_free: { name: "pass.daily_free.name", emoji: "☀️", refill: "pass.daily_free.refill" },
  welcome:    { name: "pass.welcome.name",    emoji: "🎁", refill: "pass.welcome.refill" },
  pi_daily:   { name: "pass.pi_daily.name",   emoji: "π",  refill: "pass.pi_daily.refill" },
};

export const CURRENT_PASS_KIND: PassKind = REWARDS.passMode === "free" ? "daily_free" : "pi_daily";

// 화면에 보여줄 이용권: 가입 환영 → 오늘의 Pi 이용권 → 매일 무료 순
// (클라이언트에서는 환경변수가 없으니 서버가 준 mode를 넘겨야 함)
export function activePass(
  s: Pick<FitStatus, "welcome_left" | "pi_left" | "daily_free_left">,
  mode: "pi" | "free" = REWARDS.passMode,
): {
  kind: PassKind;
  left: number;
  total: number;
} {
  if (s.welcome_left > 0) return { kind: "welcome", left: s.welcome_left, total: REWARDS.welcomeTryOns };
  if (mode === "pi") return { kind: "pi_daily", left: s.pi_left, total: REWARDS.piPassTryOns };
  return { kind: "daily_free", left: s.daily_free_left, total: REWARDS.freeTryOnsPerDay };
}

export type FitStatus = {
  balance: number;
  streak: number;
  checked_in_today: boolean;
  free_left: number;        // 지금 쓸 수 있는 이용권 합계
  welcome_left: number;     // 가입 환영 피팅권 남은 횟수
  welcome_until: string | null;
  pi_left: number;          // Pi 이용권 남은 횟수 (날짜 넘어가도 유지)
  pi_bought_today: boolean;
  daily_free_left: number;
  global_left: number;
  invite_code: string | null;
};
