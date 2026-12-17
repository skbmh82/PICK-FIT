import { createClient } from "@/lib/supabase/server";
import { logout } from "@/lib/auth/actions";
import { getFitStatus, getInviteCode } from "@/lib/rewards/server";
import InviteCard from "@/components/InviteCard";
import InviteCodeInput from "@/components/InviteCodeInput";
import { supabaseAdmin } from "@/lib/supabase/admin";
import LanguageToggle from "@/components/LanguageToggle";
import PiLoginButton from "@/components/PiLoginButton";
import { REWARDS } from "@/lib/rewards/config";
import { CONTACT_EMAIL } from "@/lib/legal/privacy";
import { getT } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/messages";
import Link from "next/link";

const PLAN_INFO: Record<
  string,
  { label: MessageKey | null; text: string; color: string }
> = {
  // 해커톤 기간 무료 사용자 = 베타 테스터 (정식 오픈 후 '무료 플랜' 등으로 조정)
  free: { label: "plan.beta", text: "", color: "text-violet-700 bg-violet-50" },
  basic: { label: null, text: "Basic", color: "text-violet-700 bg-violet-100" },
  pro: { label: null, text: "Pro", color: "text-fuchsia-700 bg-fuchsia-100" },
};

const MENU: {
  label: MessageKey;
  icon: string;
  tint: string;
  href?: string;
  value?: string;
  toggle?: boolean;
}[] = [
  {
    label: "menu.history",
    icon: "📋",
    tint: "bg-sky-50",
    href: "/profile/history",
  },
  { label: "menu.beta", icon: "🧪", tint: "bg-fuchsia-50", href: "/beta" },
  { label: "menu.language", icon: "🌐", tint: "bg-violet-50", toggle: true },
  {
    label: "menu.privacy",
    icon: "🔒",
    tint: "bg-emerald-50",
    href: "/privacy",
  },
  { label: "menu.terms", icon: "📄", tint: "bg-indigo-50", href: "/terms" },
  {
    label: "menu.contact",
    icon: "💬",
    tint: "bg-amber-50",
    href: `mailto:${CONTACT_EMAIL}`,
  },
  { label: "menu.version", icon: "ℹ️", tint: "bg-gray-100", value: "v0.1.0" },
];

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-bold text-gray-400 tracking-wide px-1 mb-2">
      {children}
    </p>
  );
}

// 가입 후 n일 이내인지 (요청 시점 기준)
function isWithinDays(iso: string, days: number) {
  return Date.now() - new Date(iso).getTime() < days * 86_400_000;
}

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // 서로 의존하지 않는 조회는 동시에 실행 (순서대로 기다리면 왕복 시간만큼 느려짐)
  const [
    { t },
    { data: profile },
    { count: garmentCount },
    { count: doneCount },
    fit,
    { count: invitedCount },
    { count: referredCount },
  ] = await Promise.all([
    getT(),
    supabase
      .from("users")
      .select("plan, created_at, pi_uid, pi_username")
      .eq("id", user!.id)
      .single(),
    supabase
      .from("garments")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user!.id),
    supabase
      .from("try_ons")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user!.id)
      .in("status", ["done", "expired"]),
    getFitStatus(user!.id),
    supabase
      .from("referrals")
      .select("*", { count: "exact", head: true })
      .eq("referrer_id", user!.id)
      .eq("status", "completed"),
    // 내가 초대받은 기록 (있으면 코드 입력칸 숨김) — RLS 우회 위해 관리자 조회
    supabaseAdmin
      .from("referrals")
      .select("*", { count: "exact", head: true })
      .eq("referee_id", user!.id),
  ]);
  // 초대 코드 입력: 가입 7일 이내 + 아직 초대받지 않은 사람
  const canEnterCode =
    (referredCount ?? 0) === 0 && !!profile?.created_at && isWithinDays(profile.created_at, 7);
  const inviteCode = fit.invite_code ?? (await getInviteCode(user!.id));

  // 표시 이름: Pi 사용자 이름 우선 (Pi 로그인 계정은 이메일이 내부용 주소라 보여주지 않음)
  const displayName = profile?.pi_username ?? user?.email?.split("@")[0] ?? "";
  const subLine = profile?.pi_uid ? t("profile.piLinked") : user?.email;

  const plan = profile?.plan && PLAN_INFO[profile.plan] ? profile.plan : "free";
  const planInfo = PLAN_INFO[plan];
  const joined = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString(t("date.locale"), {
        year: "numeric",
        month: "long",
      })
    : null;

  return (
    <div className="px-4 pt-6 pb-6">
      <h1 className="text-xl font-bold text-gray-900 mb-5">
        {t("profile.title")}
      </h1>

      {/* ── 프로필 + 활동 통계 ── */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm mb-6 overflow-hidden">
        <div className="flex items-center gap-4 p-5">
          <div className="p-[3px] rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 shrink-0">
            <div className="w-14 h-14 rounded-full bg-white flex items-center justify-center">
              <span className="text-xl font-extrabold bg-gradient-to-br from-violet-600 to-fuchsia-600 bg-clip-text text-transparent">
                {displayName[0]?.toUpperCase()}
              </span>
            </div>
          </div>
          <div className="min-w-0">
            <p className="text-base font-bold text-gray-900 truncate">
              {displayName}
            </p>
            <p className="text-xs text-gray-400 truncate">{subLine}</p>
            <div className="mt-1.5 flex items-center gap-1.5">
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${planInfo.color}`}
              >
                {planInfo.label ? t(planInfo.label) : planInfo.text}
              </span>
              {joined && (
                <span className="text-[11px] text-gray-400">
                  {t("profile.joined", { date: joined })}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 border-t border-gray-100 bg-gray-50/60">
          {[
            { label: t("stats.items"), value: garmentCount ?? 0 },
            { label: t("stats.fits"), value: doneCount ?? 0 },
            { label: t("stats.invited"), value: invitedCount ?? 0 },
          ].map((s, i) => (
            <div
              key={s.label}
              className={`py-3.5 text-center ${i > 0 ? "border-l border-gray-100" : ""}`}
            >
              <p className="text-lg font-extrabold text-gray-900 leading-none">
                {s.value}
              </p>
              <p className="text-[11px] text-gray-500 mt-1.5">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Pi 계정 연결 (이메일로 가입한 기존 계정) ── */}
      {!profile?.pi_uid && (
        <div className="bg-white rounded-2xl border border-violet-100 shadow-sm p-4 mb-6">
          <p className="text-sm font-bold text-gray-900 mb-1">
            {t("profile.linkPiTitle")}
          </p>
          <p className="text-xs text-gray-500 mb-3">
            {t("profile.linkPiDesc")}
          </p>
          <PiLoginButton />
        </div>
      )}

      {/* ── 친구 초대 ── */}
      {inviteCode && (
        <>
          <SectionTitle>{t("section.invite")}</SectionTitle>
          <InviteCard
            code={inviteCode}
            rewardEnabled={REWARDS.referralEnabled}
            reward={REWARDS.referralReward}
            invitedCount={invitedCount ?? 0}
          />
          {canEnterCode && <InviteCodeInput />}
        </>
      )}

      {/* ── 멤버십 ── */}
      {plan === "free" && (
        <>
          <SectionTitle>{t("section.membership")}</SectionTitle>
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 p-5 mb-6 shadow-lg shadow-violet-200">
            <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/10" />
            <div className="relative">
              <p className="text-white font-bold mb-1">
                {t("upgrade.title")}{" "}
                <span className="text-xs font-medium text-white/70">
                  {t("upgrade.note")}
                </span>
              </p>
              <p className="text-white/80 text-xs mb-3">{t("upgrade.desc")}</p>
              <div className="flex gap-2">
                <button className="flex-1 bg-white text-violet-700 text-sm font-semibold py-2.5 rounded-xl">
                  {t("upgrade.basic")}
                </button>
                <button className="flex-1 bg-white/20 text-white text-sm font-semibold py-2.5 rounded-xl border border-white/40">
                  {t("upgrade.pro")}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── 설정 ── */}
      <SectionTitle>{t("section.settings")}</SectionTitle>
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-50 mb-5 overflow-hidden">
        {MENU.map(({ label, icon, tint, value, href, toggle }) => {
          const row = (
            <>
              <div className="flex items-center gap-3">
                <span
                  className={`w-8 h-8 rounded-xl ${tint} flex items-center justify-center text-sm`}
                >
                  {icon}
                </span>
                <span className="text-sm font-medium text-gray-700">
                  {t(label)}
                </span>
              </div>
              {toggle ? (
                <LanguageToggle size="sm" />
              ) : value ? (
                <span className="text-xs text-gray-400">{value}</span>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 text-gray-300"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8.25 4.5l7.5 7.5-7.5 7.5"
                  />
                </svg>
              )}
            </>
          );
          const cls =
            "flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition";
          return href ? (
            <Link key={label} href={href} className={cls}>
              {row}
            </Link>
          ) : (
            <div key={label} className={cls}>
              {row}
            </div>
          );
        })}
      </div>

      {/* 로그아웃 */}
      <div className="flex items-center justify-center gap-1 text-sm text-gray-400">
        <form action={logout}>
          <button
            type="submit"
            className="underline-offset-4 hover:text-gray-600 hover:underline transition py-2 px-3"
          >
            {t("profile.logout")}
          </button>
        </form>
        <span className="text-gray-200">|</span>
        <Link
          href="/profile/delete"
          className="underline-offset-4 hover:text-red-500 hover:underline transition py-2 px-3"
        >
          {t("profile.delete")}
        </Link>
      </div>
    </div>
  );
}
