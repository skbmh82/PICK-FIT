import Link from "@/components/AppLink";
import { getT } from "@/lib/i18n/server";
import { REWARDS } from "@/lib/rewards/config";
import type { MessageKey } from "@/lib/i18n/messages";

// 테스트(해커톤) 버전 → Pi 메인넷 정식 오픈 후 달라지는 점 안내
const ITEMS: { icon: string; title: MessageKey; now: MessageKey; later: MessageKey }[] = [
  { icon: "👖", title: "beta.q1", now: "beta.q1Now", later: "beta.q1Later" },
  { icon: "⏱️", title: "beta.q2", now: "beta.q2Now", later: "beta.q2Later" },
  { icon: "π",  title: "beta.q3", now: "beta.q3Now", later: "beta.q3Later" },
  { icon: "💎", title: "beta.q4", now: "beta.q4Now", later: "beta.q4Later" },
  { icon: "🖼️", title: "beta.q5", now: "beta.q5Now", later: "beta.q5Later" },
];

export default async function BetaPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { t } = await getT();
  // 홈 배지에서 들어오면 홈으로, 프로필 메뉴에서 들어오면 프로필로 돌아감
  const backHref = (await searchParams).from === "home" ? "/home" : "/profile";

  return (
    <div className="px-4 pt-6 pb-6">
      <div className="flex items-center gap-3 mb-5">
        <Link href={backHref} className="text-gray-400 hover:text-gray-600">
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </Link>
        <h1 className="text-lg font-bold text-gray-900">{t("beta.title")}</h1>
      </div>

      <div className="rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 p-5 mb-5 shadow-lg shadow-violet-200">
        <span className="inline-block text-[11px] font-semibold text-white bg-white/20 rounded-full px-2.5 py-1 mb-2">
          🧪 {t("beta.badge")}
        </span>
        <p className="text-white/90 text-sm leading-relaxed">{t("beta.intro")}</p>
      </div>

      <div className="space-y-3">
        {ITEMS.map((it) => (
          <div key={it.title} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-gray-900 mb-3">
              <span className="w-8 h-8 rounded-xl bg-violet-50 flex items-center justify-center text-sm font-bold text-violet-600">
                {it.icon}
              </span>
              {t(it.title)}
            </p>
            <div className="space-y-2">
              <div className="flex gap-2">
                <span className="shrink-0 text-[11px] font-semibold text-gray-500 bg-gray-100 rounded-md px-1.5 py-0.5 h-fit">
                  {t("beta.now")}
                </span>
                <p className="text-xs text-gray-500 leading-relaxed">{t(it.now, { n: REWARDS.welcomeTryOns, d: REWARDS.welcomeDays, p: REWARDS.piPassPrice, m: REWARDS.piPassTryOns })}</p>
              </div>
              <div className="flex gap-2">
                <span className="shrink-0 text-[11px] font-semibold text-violet-700 bg-violet-100 rounded-md px-1.5 py-0.5 h-fit">
                  {t("beta.later")}
                </span>
                <p className="text-xs text-gray-800 leading-relaxed">{t(it.later)}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-gray-400 leading-relaxed mt-5 px-1">{t("beta.note")}</p>
    </div>
  );
}
