"use client";

import { useState, useTransition } from "react";
import { adoptFeedback, setFeedbackStatus } from "@/lib/feedback/actions";

type Props = { id: string; status: string; rewarded: boolean };

// 운영자 화면 전용 (한국어만)
export default function FeedbackAdminButtons({ id, status, rewarded }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setError("");
    startTransition(async () => {
      try {
        const r = await action();
        if (!r.ok) setError(r.error ?? "처리하지 못했어요.");
      } catch {
        setError("처리하지 못했어요. 잠시 후 다시 시도해 주세요.");
      }
    });
  }

  const base = "px-3 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-40";
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {!rewarded && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (window.confirm("채택하고 작성자에게 5 FIT을 줄까요? 되돌릴 수 없어요.")) run(() => adoptFeedback(id));
            }}
            className={`${base} bg-violet-600 text-white`}
          >
            🎁 채택 (+5 FIT)
          </button>
        )}
        {status !== "done" && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setFeedbackStatus(id, "done"))}
            className={`${base} bg-emerald-50 text-emerald-700`}
          >
            반영 완료
          </button>
        )}
        {status === "new" && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setFeedbackStatus(id, "rejected"))}
            className={`${base} bg-gray-100 text-gray-600`}
          >
            확인 완료
          </button>
        )}
      </div>
      {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
    </div>
  );
}
