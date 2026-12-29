import Link from "@/components/AppLink";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/messages";
import { CONTACT_EMAIL } from "@/lib/legal/privacy";
import { isAdmin } from "@/lib/feedback/admin";
import FeedbackForm from "@/components/FeedbackForm";

const FEEDBACK_REWARD = 5; // 채택 시 지급 FIT (adopt_feedback 기본값과 같게)

const RECENT: { icon: string; text: MessageKey; date: string }[] = [
  { icon: "👖", text: "fb.ch7", date: "12.29" },
  { icon: "👗", text: "fb.ch6", date: "12.28" },
  { icon: "🔒", text: "fb.ch5", date: "12.26" },
  { icon: "🪞", text: "fb.ch4", date: "12.22" },
  { icon: "👆", text: "fb.ch1", date: "12.18" },
  { icon: "🔙", text: "fb.ch2", date: "12.18" },
  { icon: "🌐", text: "fb.ch3", date: "12.18" },
];

const STATUS: Record<string, { label: MessageKey; cls: string }> = {
  new: { label: "fb.st.new", cls: "text-gray-500 bg-gray-100" },
  adopted: { label: "fb.st.adopted", cls: "text-fuchsia-700 bg-fuchsia-50" },
  done: { label: "fb.st.done", cls: "text-emerald-700 bg-emerald-50" },
  rejected: { label: "fb.st.seen", cls: "text-gray-500 bg-gray-100" },
};

export default async function FeedbackPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [{ t }, { data: mine }] = await Promise.all([
    getT(),
    supabase
      .from("feedback")
      .select("id, message, status, created_at")
      .eq("user_id", user!.id)
      .eq("kind", "voice")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return (
    <div className="px-4 pt-6 pb-6">
      <div className="flex items-center gap-3 mb-5">
        <Link href="/profile" className="text-gray-400 hover:text-gray-600">
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </Link>
        <h1 className="text-lg font-bold text-gray-900">{t("fb.title")}</h1>
      </div>

      {/* 운영자에게만 보이는 버튼 (화면 접근은 /feedback/all에서 다시 확인) */}
      {isAdmin(user?.id) && (
        <Link
          href="/feedback/all"
          className="flex items-center justify-between rounded-2xl bg-gray-900 text-white text-sm font-semibold px-4 py-3 mb-4"
        >
          <span>📋 전체 의견 보기 (운영자)</span>
          <span>›</span>
        </Link>
      )}

      <div className="rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 p-5 mb-4 shadow-lg shadow-violet-200">
        <p className="text-2xl mb-2">💬</p>
        <p className="text-white/90 text-sm leading-relaxed mb-3">{t("fb.sub")}</p>
        <span className="inline-block text-xs font-semibold text-white bg-white/20 rounded-full px-3 py-1">
          {t("fb.reward", { n: FEEDBACK_REWARD })}
        </span>
      </div>

      <FeedbackForm />

      {/* 최근 실제 개선 사항 — 의견이 반영된다는 걸 보여줌 (새 개선이 생기면 위에 추가) */}
      <p className="text-xs font-bold text-gray-400 tracking-wide px-1 mb-2">{t("fb.recent")}</p>
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-50 mb-6">
        {RECENT.map((c) => (
          <div key={c.text} className="flex items-center gap-3 px-4 py-3">
            <span className="w-8 h-8 rounded-xl bg-violet-50 flex items-center justify-center text-sm shrink-0">
              {c.icon}
            </span>
            <p className="text-sm text-gray-700 flex-1">{t(c.text)}</p>
            <span className="text-[11px] text-gray-400 shrink-0">{c.date}</span>
          </div>
        ))}
      </div>

      {mine && mine.length > 0 && (
        <>
          <p className="text-xs font-bold text-gray-400 tracking-wide px-1 mb-2">{t("fb.mine")}</p>
          <div className="space-y-2 mb-6">
            {mine.map((f) => {
              const st = STATUS[f.status] ?? STATUS.new;
              return (
                <div key={f.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-3.5">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] text-gray-400">
                      {new Date(f.created_at).toLocaleDateString(t("date.locale"), {
                        timeZone: "Asia/Seoul",
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${st.cls}`}>
                      {t(st.label)}
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap break-words">{f.message}</p>
                </div>
              );
            })}
          </div>
        </>
      )}

      <p className="text-xs text-gray-400 text-center">
        {t("fb.email", { email: CONTACT_EMAIL })}
      </p>
    </div>
  );
}
