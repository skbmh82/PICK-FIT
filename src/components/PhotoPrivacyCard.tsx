"use client";

import Link from "@/components/AppLink";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";
import { useState } from "react";

export const PHOTO_OK_KEY = "pf_photo_ok";

const STEPS: { icon: string; key: MessageKey }[] = [
  { icon: "📱", key: "photo.s1" },
  { icon: "🔒", key: "photo.s2" },
  { icon: "🤖", key: "photo.s3" },
  { icon: "🗑️", key: "photo.s4" },
];

type Props = {
  agreed: boolean;      // 이 기기에서 이미 확인함 → 접어서 보여줌
  onAgree: () => void;
  attention?: boolean;  // 확인 전에 사진을 고르려 함 → 강조
};

// 사진을 올리기 전에: 내 사진이 어디로 가서 어떻게 처리·삭제되는지
export default function PhotoPrivacyCard({ agreed, onAgree, attention }: Props) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const expanded = !agreed || open;

  return (
    <div
      className={`mb-4 rounded-2xl border bg-white px-4 py-3 transition ${
        attention ? "border-fuchsia-400 ring-2 ring-fuchsia-200" : "border-gray-100"
      }`}
    >
      <button
        type="button"
        onClick={() => agreed && setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 text-left"
        aria-expanded={expanded}
      >
        <span className="text-sm font-bold text-gray-900">🔒 {t("photo.title")}</span>
        {agreed && <span className="text-xs text-gray-400">{open ? "▲" : t("photo.more")}</span>}
      </button>

      {expanded && (
        <>
          <ol className="mt-3 space-y-2">
            {STEPS.map((s, i) => (
              <li key={s.key} className="flex gap-2.5 text-xs leading-relaxed text-gray-600">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-50 text-sm" aria-hidden>
                  {s.icon}
                </span>
                <span className="pt-0.5">
                  <b className="text-gray-400 mr-1">{i + 1}.</b>
                  {t(s.key)}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[11px] text-gray-400">
            {t("photo.policy")}{" "}
            <Link href="/privacy" className="underline">{t("menu.privacy")}</Link>
          </p>
          {!agreed && (
            <button
              type="button"
              onClick={onAgree}
              className="mt-3 w-full rounded-xl bg-violet-600 py-2.5 text-sm font-semibold text-white"
            >
              {t("photo.agree")}
            </button>
          )}
        </>
      )}
    </div>
  );
}
