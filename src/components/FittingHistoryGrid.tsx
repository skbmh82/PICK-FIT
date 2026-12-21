"use client";

import { useState } from "react";
import { deleteTryOn } from "@/lib/tryon/actions";
import ImageViewer from "@/components/ImageViewer";
import { useT } from "@/lib/i18n/client";

type TryOn = {
  id: string;
  result_url: string | null;
  status: string;
  created_at: string;
  garments: { shop_name?: string } | { shop_name?: string }[] | null;
};

export default function FittingHistoryGrid({ tryOns }: { tryOns: TryOn[] }) {
  const { t } = useT();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  // 결과 이미지가 있는 기록만 뷰어에서 넘겨볼 수 있게
  const viewable = tryOns.filter((t) => t.result_url);
  const images = viewable.map((t) => t.result_url!);

  async function handleDelete(e: React.MouseEvent, id: string) {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm(t("history.confirmDelete"))) return;
    setDeletingId(id);
    const r = await deleteTryOn(id);
    setDeletingId(null);
    if (r?.error) alert(r.error);
  }

  function getShopName(garments: TryOn["garments"]) {
    if (!garments) return t("history.garmentRemoved"); // 옷장에서 지운 옷
    if (Array.isArray(garments)) return garments[0]?.shop_name ?? t("history.uploaded");
    return (garments as { shop_name?: string } | null)?.shop_name ?? t("history.uploaded");
  }

  return (
    <>
    {viewerIndex !== null && images.length > 0 && (
      <ImageViewer
        images={images}
        index={Math.min(viewerIndex, images.length - 1)}
        onIndexChange={setViewerIndex}
        onClose={() => setViewerIndex(null)}
      />
    )}
    <div className="grid grid-cols-2 gap-3">
      {tryOns.map((item) => (
        <div key={item.id} className="relative group rounded-xl overflow-hidden bg-white border border-gray-100 shadow-sm">
          <div className="aspect-[3/4] relative bg-gray-100">
            {item.result_url ? (
              <button
                type="button"
                onClick={() => setViewerIndex(viewable.findIndex((t) => t.id === item.id))}
                className="w-full h-full cursor-zoom-in"
                aria-label={t("result.viewLarge")}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.result_url}
                  alt={t("alt.result")}
                  className={`w-full h-full object-cover transition ${deletingId === item.id ? "opacity-40" : ""}`}
                />
              </button>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-1 px-3 text-center">
                {item.status === "expired" ? (
                  <>
                    <p className="text-xl">🗂️</p>
                    <p className="text-xs text-gray-400">{t("history.expired")}</p>
                    <p className="text-[11px] text-gray-300">{t("history.expiredSub")}</p>
                  </>
                ) : item.status === "processing" || item.status === "pending" ? (
                  <>
                    <span className="w-6 h-6 border-2 border-violet-400 border-t-transparent rounded-full animate-spin" />
                    <p className="text-xs text-violet-500 mt-1">{t("common.processing")}</p>
                  </>
                ) : (
                  <>
                    <p className="text-xl">😢</p>
                    <p className="text-xs text-red-400">{t("history.failed")}</p>
                  </>
                )}
              </div>
            )}
          </div>
          <div className="px-2.5 py-2">
            <p className="text-xs text-gray-500 truncate">{getShopName(item.garments)}</p>
            <p className="text-xs text-gray-300">
              {new Date(item.created_at).toLocaleDateString(t("date.locale"))}
            </p>
          </div>

          {/* 삭제 버튼 */}
          <button
            onClick={(e) => handleDelete(e, item.id)}
            disabled={deletingId === item.id}
            aria-label={t("history.delete")}
            // 휴대폰은 마우스 오버가 없으니 항상 보이게, PC는 올렸을 때만
            className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-black/45 flex items-center justify-center transition-opacity duration-150 disabled:cursor-not-allowed [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
            </svg>
          </button>
        </div>
      ))}
    </div>
    </>
  );
}
