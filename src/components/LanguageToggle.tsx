"use client";

import { setLang } from "@/lib/i18n/actions";
import { useT } from "@/lib/i18n/client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

// 한국어 / English 전환 (쿠키 저장 후 화면 새로고침)
export default function LanguageToggle({ size = "md" }: { size?: "sm" | "md" }) {
  const { lang } = useT();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function choose(next: "ko" | "en") {
    if (next === lang) return;
    startTransition(async () => {
      await setLang(next);
      router.refresh();
    });
  }

  const pad = size === "sm" ? "px-2.5 py-1 text-[11px]" : "px-3 py-1 text-xs";
  return (
    <div className={`inline-flex rounded-full bg-gray-100 p-0.5 font-semibold ${isPending ? "opacity-60" : ""}`}>
      {(["ko", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => choose(l)}
          className={`${pad} rounded-full transition ${lang === l ? "bg-white text-violet-600 shadow-sm" : "text-gray-500"}`}
        >
          {l === "ko" ? "한국어" : "English"}
        </button>
      ))}
    </div>
  );
}
