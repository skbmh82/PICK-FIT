"use client";

import { useState, useTransition } from "react";
import { addSampleGarment } from "@/lib/garments/actions";
import { SAMPLE_GARMENTS, sampleUrl } from "@/lib/samples";
import { useT } from "@/lib/i18n/client";

type Sample = (typeof SAMPLE_GARMENTS)[number];

// 샘플 옷 고르기 → 샘플 모델이 입은 결과를 먼저 보여 주고 → 내 사진으로 피팅
export default function SampleGarments({ className = "" }: { className?: string }) {
  const { t } = useT();
  const [preview, setPreview] = useState<Sample | null>(null);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function tryMine(id: string) {
    if (isPending) return;
    setError("");
    startTransition(async () => {
      const r = await addSampleGarment(id);
      if (r?.error) setError(r.error);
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
            onClick={() => setPreview(s)}
            className="relative shrink-0 w-24 aspect-[3/4] rounded-xl overflow-hidden border-2 border-transparent bg-gray-50"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sampleUrl(s.file)} alt={t("sample.alt")} className="w-full h-full object-cover" />
          </button>
        ))}
      </div>
      {error && !preview && <p className="mt-2 text-xs text-red-500">{error}</p>}

      {preview && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60"
          onClick={() => !isPending && setPreview(null)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 pb-8"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-base font-extrabold text-gray-900">✨ {t("sample.previewTitle")}</p>
            <p className="text-xs text-gray-500 mt-1">{t("sample.previewSub")}</p>

            <div className="relative mt-4 rounded-2xl overflow-hidden bg-gray-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sampleUrl(preview.result)} alt={t("sample.previewTitle")} className="w-full max-h-[55vh] object-contain" />
              <div className="absolute left-3 top-3 w-16 aspect-[3/4] rounded-lg overflow-hidden border-2 border-white shadow bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sampleUrl(preview.file)} alt={t("sample.alt")} className="w-full h-full object-cover" />
              </div>
            </div>

            {error && <p className="mt-2 text-xs text-red-500">{error}</p>}

            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setPreview(null)}
                disabled={isPending}
                className="flex-1 rounded-2xl border border-gray-200 py-3 text-sm font-semibold text-gray-600 disabled:opacity-60"
              >
                {t("common.close")}
              </button>
              <button
                onClick={() => tryMine(preview.id)}
                disabled={isPending}
                className="flex-[2] rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-500 py-3 text-sm font-bold text-white disabled:opacity-70 flex items-center justify-center gap-2"
              >
                {isPending && <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {t("sample.tryMine")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
