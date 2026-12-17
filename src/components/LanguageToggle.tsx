"use client";

import { setLang } from "@/lib/i18n/actions";
import { useT } from "@/lib/i18n/client";
import { LANGS, LANG_NAMES, isLang } from "@/lib/i18n/messages";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

// 언어 선택 (쿠키 저장 후 화면 새로고침)
export default function LanguageToggle({ size = "md" }: { size?: "sm" | "md" }) {
  const { lang } = useT();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function choose(next: string) {
    if (!isLang(next) || next === lang) return;
    startTransition(async () => {
      await setLang(next);
      router.refresh();
    });
  }

  const pad = size === "sm" ? "pr-7 py-1 text-[11px]" : "pr-8 py-1.5 text-xs";
  return (
    <div className={`relative inline-flex ${isPending ? "opacity-60" : ""}`}>
      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px]">🌐</span>
      <select
        aria-label="Language"
        value={lang}
        disabled={isPending}
        onChange={(e) => choose(e.target.value)}
        className={`${pad} pl-7 appearance-none rounded-full bg-gray-100 font-semibold text-violet-600 outline-none`}
      >
        {LANGS.map((l) => (
          <option key={l} value={l}>
            {LANG_NAMES[l]}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] text-gray-400">▼</span>
    </div>
  );
}
