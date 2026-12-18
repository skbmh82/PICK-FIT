"use client";

import { useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";

// 피팅 결과 화면: 👍👎 + (선택) 한마디
export default function TryOnRating({ tryOnId }: { tryOnId: string }) {
  const { t } = useT();
  const [rating, setRating] = useState<1 | -1 | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const pending = useRef<Promise<boolean>>(Promise.resolve(true));

  async function post(r: 1 | -1, message?: string) {
    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tryOnId, rating: r, message }),
    });
    return res.ok;
  }

  // 누르는 즉시 평가 저장 (한마디를 안 써도 평가는 남음)
  function pick(r: 1 | -1) {
    setRating(r);
    pending.current = pending.current.then(() => post(r)).catch(() => false);
  }

  async function sendText() {
    if (!rating || !text.trim() || sending) return;
    setSending(true);
    // 평가 저장이 끝난 뒤에 보내야 같은 피팅에 평가가 두 번 생기지 않음
    await pending.current;
    const ok = await post(rating, text).catch(() => false);
    setSending(false);
    if (ok) setDone(true);
  }

  if (done) {
    return (
      <div className="rounded-2xl bg-violet-50 border border-violet-100 p-4 mb-4 text-center">
        <p className="text-sm font-medium text-violet-700">{t("rate.thanks")}</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-4 mb-4">
      <p className="text-sm font-bold text-gray-900 text-center mb-3">{t("rate.q")}</p>
      <div className="flex gap-2">
        {([
          [1, "👍", t("rate.up")],
          [-1, "👎", t("rate.down")],
        ] as const).map(([r, icon, label]) => (
          <button
            key={r}
            type="button"
            onClick={() => pick(r)}
            className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition ${
              rating === r
                ? "border-violet-500 bg-violet-50 text-violet-700"
                : "border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {icon} {label}
          </button>
        ))}
      </div>
      {rating && (
        <div className="mt-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 1000))}
            rows={2}
            placeholder={t("rate.more")}
            className="w-full resize-none rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-violet-400 focus:bg-white transition"
          />
          {text.trim() ? (
            <button
              type="button"
              onClick={sendText}
              disabled={sending}
              className="mt-2 w-full py-2.5 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-semibold rounded-xl disabled:opacity-40"
            >
              {sending ? t("fb.sending") : t("fb.send")}
            </button>
          ) : (
            <p className="mt-1 text-xs text-violet-600 text-center">{t("rate.thanks")}</p>
          )}
        </div>
      )}
    </div>
  );
}
