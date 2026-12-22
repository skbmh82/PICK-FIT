import Link from "@/components/AppLink";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isAdmin } from "@/lib/feedback/admin";
import { REASONS, splitReason, type Reason } from "@/lib/feedback/reasons";
import FeedbackAdminButtons from "@/components/FeedbackAdminButtons";

type Row = {
  id: string;
  kind: "voice" | "rating";
  rating: 1 | -1 | null;
  message: string | null;
  lang: string | null;
  status: string;
  reward_granted: boolean;
  created_at: string;
  users: { pi_username: string | null } | null;
};

const STATUS: Record<string, { label: string; cls: string }> = {
  new: { label: "새 의견", cls: "text-amber-700 bg-amber-50" },
  adopted: { label: "채택", cls: "text-fuchsia-700 bg-fuchsia-50" },
  done: { label: "반영 완료", cls: "text-emerald-700 bg-emerald-50" },
  rejected: { label: "확인 완료", cls: "text-gray-500 bg-gray-100" },
};

const REASON_LABEL: Record<Reason, string> = {
  garment: "옷이 달라요",
  body: "몸·얼굴이 어색해요",
  cut: "사진이 잘렸어요",
};

// 운영자 전용: 모든 유저의 한마디 + 피팅 평가
export default async function AllFeedbackPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!isAdmin(user?.id)) notFound();

  const countRating = (r: 1 | -1) =>
    supabaseAdmin
      .from("feedback")
      .select("*", { count: "exact", head: true })
      .eq("kind", "rating")
      .eq("rating", r);
  const countReason = (r: Reason) =>
    supabaseAdmin
      .from("feedback")
      .select("*", { count: "exact", head: true })
      .eq("kind", "rating")
      .eq("rating", -1)
      .like("message", `[${r}]%`);
  const countSuit = (r: 1 | -1) =>
    supabaseAdmin
      .from("feedback")
      .select("*", { count: "exact", head: true })
      .eq("kind", "suit")
      .eq("rating", r);
  const [{ data, error }, { count: up }, { count: down }, reasonCounts, { count: suitYes }, { count: suitNo }] = await Promise.all([
    supabaseAdmin
      .from("feedback")
      .select("id, kind, rating, message, lang, status, reward_granted, created_at, users(pi_username)")
      .not("message", "is", null) // 글 없는 평가는 위 숫자로만 표시
      .order("created_at", { ascending: false })
      .limit(100),
    countRating(1),
    countRating(-1),
    Promise.all(REASONS.map(countReason)),
    countSuit(1),
    countSuit(-1),
  ]);
  if (error) console.error("[feedback] list failed:", error.message);
  const rows = (data ?? []) as unknown as Row[];

  return (
    <div className="px-4 pt-6 pb-6">
      <div className="flex items-center gap-3 mb-5">
        <Link href="/feedback" aria-label="뒤로" className="text-gray-400 hover:text-gray-600">
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </Link>
        <h1 className="text-lg font-bold text-gray-900">전체 의견 (운영자)</h1>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 text-center">
          <p className="text-xl font-extrabold text-gray-900">😍 {suitYes ?? "-"}</p>
          <p className="text-xs text-gray-500 mt-1">잘 어울리는 옷 찾음</p>
        </div>
        <div className="bg-fuchsia-50 rounded-2xl border border-fuchsia-100 shadow-sm p-4 text-center">
          <p className="text-xl font-extrabold text-fuchsia-700">🙅 {suitNo ?? "-"}</p>
          <p className="text-xs text-fuchsia-700 mt-1">사기 전에 걸러낸 옷</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 text-center">
          <p className="text-xl font-extrabold text-gray-900">👍 {up ?? "-"}</p>
          <p className="text-xs text-gray-500 mt-1">AI 결과 자연스러워요</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 text-center">
          <p className="text-xl font-extrabold text-gray-900">👎 {down ?? "-"}</p>
          <p className="text-xs text-gray-500 mt-1">AI 결과 아쉬워요</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-4 py-3 mb-5">
        <p className="text-xs font-bold text-gray-500 mb-2">👎 이유</p>
        {REASONS.map((r, i) => (
          <div key={r} className="flex justify-between text-sm text-gray-700 py-0.5">
            <span>{REASON_LABEL[r]}</span>
            <b>{reasonCounts[i].count ?? "-"}</b>
          </div>
        ))}
      </div>

      {error ? (
        <p className="text-sm text-red-500 text-center py-10">의견을 불러오지 못했어요.</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-gray-400 text-center py-10">아직 들어온 의견이 없어요.</p>
      ) : (
        <div className="space-y-3">
          {rows.map((f) => {
            const st = STATUS[f.status] ?? STATUS.new;
            const { reason, text } =
              f.kind === "rating" ? splitReason(f.message) : { reason: null, text: f.message ?? "" };
            return (
              <div key={f.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-[11px] text-gray-400 truncate">
                    {f.kind === "rating" ? (f.rating === 1 ? "👍 피팅 평가" : "👎 피팅 평가") : "💬 한마디"}
                    {" · "}
                    {f.users?.pi_username ?? "이름 없음"}
                    {f.lang && ` · ${f.lang}`}
                    {" · "}
                    {new Date(f.created_at).toLocaleString("ko-KR", {
                      timeZone: "Asia/Seoul",
                      month: "numeric",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                  <span className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full ${st.cls}`}>
                    {st.label}
                    {f.reward_granted && f.status !== "adopted" && " · 채택"}
                  </span>
                </div>
                {reason && (
                  <span className="inline-block text-xs font-medium text-violet-700 bg-violet-50 rounded-lg px-2 py-1 mb-1">
                    {REASON_LABEL[reason]}
                  </span>
                )}
                {/* 이유 버튼만 누른 평가는 채택할 글이 없으므로 처리 버튼을 숨김 */}
                {text && (
                  <>
                    <p className="text-sm text-gray-800 whitespace-pre-wrap break-words">{text}</p>
                    <FeedbackAdminButtons id={f.id} status={f.status} rewarded={f.reward_granted} />
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
