"use client";

import { useState, useTransition } from "react";
import { enterInviteCode } from "@/lib/rewards/actions";
import { useT } from "@/lib/i18n/client";

// 친구 초대 코드 직접 입력 (가입 7일 이내, 아직 초대받지 않은 사람에게만 표시)
export default function InviteCodeInput() {
  const { t } = useT();
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || isPending) return;
    startTransition(async () => {
      const r = await enterInviteCode(code);
      setMsg(r.ok ? { ok: true, text: t("invite.entered") } : { ok: false, text: r.error });
    });
  }

  if (msg?.ok) {
    return (
      <p className="rounded-2xl bg-emerald-50 border border-emerald-100 px-4 py-3 mb-6 text-sm text-emerald-700">
        {msg.text}
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl bg-white border border-amber-200 p-4 mb-6">
      <p className="text-sm font-bold text-gray-900">🤝 {t("invite.enterTitle")}</p>
      <p className="text-xs text-gray-500 mt-0.5 mb-3">{t("invite.enterDesc")}</p>
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())}
          placeholder={t("invite.enterPh")}
          maxLength={32}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-gray-200 text-sm font-bold tracking-widest placeholder:font-normal placeholder:tracking-normal placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-300"
        />
        <button
          type="submit"
          disabled={isPending || !code.trim()}
          className="shrink-0 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-violet-900 text-sm font-bold disabled:opacity-50"
        >
          {isPending ? "…" : t("invite.enterBtn")}
        </button>
      </div>
      {msg && !msg.ok && <p className="mt-2 text-xs text-red-500">{msg.text}</p>}
    </form>
  );
}
