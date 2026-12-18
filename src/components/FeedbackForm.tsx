"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/client";

const MAX_LEN = 1000;

export default function FeedbackForm() {
  const { t } = useT();
  const router = useRouter();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; msg: string } | null>(null);

  async function send() {
    if (sending || text.trim().length < 2) return;
    setSending(true);
    setNotice(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      if (res.ok) {
        setText("");
        setNotice({ ok: true, msg: t("fb.thanks") });
        router.refresh(); // 아래 '내가 보낸 의견' 목록 갱신
      } else {
        setNotice({ ok: false, msg: res.status === 429 ? t("fb.tooMany") : t("fb.error") });
      }
    } catch {
      setNotice({ ok: false, msg: t("fb.error") });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-6">
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value.slice(0, MAX_LEN));
          if (notice) setNotice(null);
        }}
        rows={5}
        placeholder={t("fb.placeholder")}
        className="w-full resize-none rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-violet-400 focus:bg-white transition"
      />
      <p className="text-right text-[11px] text-gray-400 mt-1 mb-3">
        {text.length}/{MAX_LEN}
      </p>
      {notice && (
        <p
          className={`text-sm mb-3 rounded-xl px-3 py-2 ${
            notice.ok ? "bg-violet-50 text-violet-700" : "bg-red-50 text-red-500"
          }`}
        >
          {notice.msg}
        </p>
      )}
      <button
        type="button"
        onClick={send}
        disabled={sending || text.trim().length < 2}
        className="w-full py-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-semibold rounded-2xl disabled:opacity-40 transition"
      >
        {sending ? t("fb.sending") : t("fb.send")}
      </button>
    </div>
  );
}
