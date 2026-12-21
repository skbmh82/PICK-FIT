import { createClient } from "@/lib/supabase/server";
import { PASS_LABELS, type PassKind } from "@/lib/rewards/config";
import { supabaseAdmin } from "@/lib/supabase/admin";
import Link from "@/components/AppLink";
import { getT } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/messages";

type Tab = "all" | "fit" | "pass";

type Entry = {
  id: string;
  at: string;
  icon: string;
  title: string;
  sub?: string;
  amount: string;
  tone: "plus" | "minus" | "muted";
};

const FIT_REASON: Record<string, { icon: string; title: MessageKey }> = {
  checkin:      { icon: "📅", title: "activity.checkin" },
  streak_7:     { icon: "🎁", title: "activity.streak_7" },
  streak_14:    { icon: "🎁", title: "activity.streak_14" },
  tryon:        { icon: "👗", title: "activity.tryon" },
  tryon_failed: { icon: "↩️", title: "activity.tryon_failed" },
  referral:     { icon: "💌", title: "activity.referral" },
  feedback_adopted: { icon: "💬", title: "activity.feedback" },
};

const TABS: { key: Tab; label: MessageKey }[] = [
  { key: "all", label: "activity.tabAll" },
  { key: "fit", label: "activity.tabFit" },
  { key: "pass", label: "activity.tabPass" },
];

function kstDay(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale, { timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "short" });
}
function kstTime(iso: string, locale: string) {
  return new Date(iso).toLocaleTimeString(locale, { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit" });
}

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const q = (await searchParams).tab;
  const tab: Tab = q === "fit" || q === "pass" ? q : "all";

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { t } = await getT();
  const locale = t("date.locale");

  const entries: Entry[] = [];

  if (tab !== "pass") {
    const { data: txs } = await supabase
      .from("pick_transactions")
      .select("id, type, amount, balance_after, reason, created_at")
      .eq("user_id", user!.id)
      .order("created_at", { ascending: false })
      .limit(100);
    for (const tx of txs ?? []) {
      const meta = FIT_REASON[tx.reason ?? ""];
      const plus = tx.type !== "spend";
      entries.push({
        id: `tx-${tx.id}`,
        at: tx.created_at,
        icon: meta?.icon ?? "💎",
        title: meta ? t(meta.title) : "FIT",
        sub: t("activity.balance", { b: Number(tx.balance_after) }),
        amount: `${plus ? "+" : "−"}${Number(tx.amount)} FIT`,
        tone: plus ? "plus" : "minus",
      });
    }
  }

  if (tab !== "fit") {
    const { data: charges } = await supabase
      .from("tryon_charges")
      .select("id, charge_type, refunded, created_at")
      .eq("user_id", user!.id)
      .in("charge_type", ["free", "welcome", "pi_daily"])
      .order("created_at", { ascending: false })
      .limit(100);
    for (const c of charges ?? []) {
      const kind: PassKind = c.charge_type === "free" ? "daily_free" : (c.charge_type as PassKind);
      const pass = PASS_LABELS[kind];
      entries.push({
        id: `ch-${c.id}`,
        at: c.created_at,
        icon: pass.emoji,
        title: t("activity.passUsed", { name: t(pass.name) }),
        sub: c.refunded ? t("activity.passReturned") : undefined,
        amount: c.refunded ? t("activity.returned") : t("activity.minusOne"),
        tone: c.refunded ? "muted" : "minus",
      });
    }

    // Pi 결제 내역 (pi_payments는 RLS로 막혀 있어 서버 권한으로 본인 것만 조회)
    const { data: buys } = await supabaseAdmin
      .from("pi_payments")
      .select("payment_id, amount, tryons, completed_at")
      .eq("user_id", user!.id)
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(50);
    for (const b of buys ?? []) {
      entries.push({
        id: `pi-${b.payment_id}`,
        at: b.completed_at,
        icon: "π",
        title: t("activity.piBought"),
        sub: t("activity.piBoughtSub", { n: b.tryons }),
        amount: `−${Number(b.amount)}π`,
        tone: "minus",
      });
    }
  }

  entries.sort((a, b) => b.at.localeCompare(a.at));

  // 날짜별 묶기 (한국 시간)
  const groups: { day: string; items: Entry[] }[] = [];
  for (const e of entries) {
    const day = kstDay(e.at, locale);
    const last = groups[groups.length - 1];
    if (last?.day === day) last.items.push(e);
    else groups.push({ day, items: [e] });
  }

  return (
    <div className="px-4 pt-6 pb-6">
      <div className="flex items-center gap-3 mb-5">
        <Link href="/profile" className="text-gray-400 hover:text-gray-600">
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </Link>
        <h1 className="text-lg font-bold text-gray-900">{t("activity.title")}</h1>
      </div>

      <div className="flex gap-1 bg-white border border-gray-100 rounded-xl p-1 mb-5">
        {TABS.map(({ key, label }) => (
          <Link
            key={key}
            href={key === "all" ? "/profile/history" : `/profile/history?tab=${key}`}
            className={`flex-1 text-center text-sm font-semibold py-2 rounded-lg transition ${
              tab === key ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm" : "text-gray-500"
            }`}
          >
            {t(label)}
          </Link>
        ))}
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-gray-200 p-10 text-center">
          <p className="text-3xl mb-2">🧾</p>
          <p className="text-sm text-gray-400 font-medium">{t("activity.empty")}</p>
          <p className="text-xs text-gray-300 mt-1">{t("activity.emptySub")}</p>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <div key={g.day}>
              <p className="text-xs font-bold text-gray-400 px-1 mb-2">{g.day}</p>
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-50">
                {g.items.map((e) => (
                  <div key={e.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="w-9 h-9 rounded-xl bg-gray-50 flex items-center justify-center text-base shrink-0">{e.icon}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{e.title}</p>
                      <p className="text-[11px] text-gray-400 truncate">
                        {kstTime(e.at, locale)}{e.sub ? ` · ${e.sub}` : ""}
                      </p>
                    </div>
                    <span
                      className={`text-sm font-bold shrink-0 ${
                        e.tone === "plus" ? "text-violet-600" : e.tone === "minus" ? "text-gray-700" : "text-gray-400"
                      }`}
                    >
                      {e.amount}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
