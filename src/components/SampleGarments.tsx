"use client";

import { useState, useTransition } from "react";
import { addSampleGarment } from "@/lib/garments/actions";
import { SAMPLE_GARMENTS, sampleUrl } from "@/lib/samples";
import { useT } from "@/lib/i18n/client";

// 샘플 옷 고르기 → 바로 피팅 화면 (옷 사진이 없는 첫 사용자용)
export default function SampleGarments({ className = "" }: { className?: string }) {
  const { t } = useT();
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function pick(id: string) {
    if (isPending) return;
    setPicked(id);
    setError("");
    startTransition(async () => {
      const r = await addSampleGarment(id);
      if (r?.error) {
        setError(r.error);
        setPicked(null);
      }
    });
  }

  return (
    <div className={`rounded-2xl bg-white border border-violet-100 p-4 ${className}`}>
      <p className="text-sm font-bold text-gray-900">👚 {t("sample.title")}</p>
      <p className="text-xs text-gray-500 mt-0.5 mb-3">{t("sample.sub")}</p>
      <div className="flex gap-2.5 overflow-x-auto pb-1 -mx-1 px-1">
        {SAMPLE_GARMENTS.map((s) => (
          <button
            key={s.id}
            onClick={() => pick(s.id)}
            disabled={isPending}
            className={`relative shrink-0 w-24 aspect-[3/4] rounded-xl overflow-hidden border-2 bg-gray-50 transition ${
              picked === s.id ? "border-violet-500" : "border-transparent"
            } disabled:opacity-60`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sampleUrl(s.file)} alt={t("sample.alt")} className="w-full h-full object-cover" />
            {picked === s.id && isPending && (
              <span className="absolute inset-0 flex items-center justify-center bg-white/60">
                <span className="w-6 h-6 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
              </span>
            )}
          </button>
        ))}
      </div>
      {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
    </div>
  );
}
