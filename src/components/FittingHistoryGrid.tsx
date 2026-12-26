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

  // 코디 비교: 결과 2개를 골라 나란히 보기 (내 기록 안에서만, 공유되지 않음)
  const [comparing, setComparing] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const pickedItems = picked.map((id) => viewable.find((v) => v.id === id)).filter(Boolean) as TryOn[];

  function togglePick(id: string) {
    setPicked((prev) => {
      const next = prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id].slice(-2);
      if (next.length === 2) setShowCompare(true);
      return next;
    });
  }
  function stopCompare() {
    setComparing(false);
    setPicked([]);
    setShowCompare(false);
  }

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
    {showCompare && pickedItems.length === 2 && (
      <div className="fixed inset-0 z-[60] flex flex-col bg-black/90 px-3 pt-[calc(1rem+var(--safe-top,0px))] pb-[calc(1rem+var(--safe-bottom,0px))]">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-base font-bold text-white">{t("cmp.title")}</p>
          <button onClick={stopCompare} className="rounded-full bg-white/15 px-3 py-1.5 text-sm text-white">
            {t("common.close")}
          </button>
        </div>
        <div className="grid flex-1 grid-cols-2 gap-2 min-h-0">
          {pickedItems.map((it, i) => (
            <div key={it.id} className="flex min-h-0 flex-col">
              <div className="relative flex-1 min-h-0 overflow-hidden rounded-xl bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.result_url!} alt={t("alt.result")} className="h-full w-full object-contain" />
                <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs font-bold text-white">
                  {i === 0 ? "A" : "B"}
                </span>
              </div>
              <p className="mt-1 truncate text-center text-xs text-white/70">
                {getShopName(it.garments)} · {new Date(it.created_at).toLocaleDateString(t("date.locale"))}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-center text-xs text-white/70">{t("cmp.private")}</p>
        <button
          onClick={() => { setShowCompare(false); setPicked([]); }}
          className="mt-2 w-full rounded-xl bg-white/15 py-2.5 text-sm font-semibold text-white"
        >
          {t("cmp.again")}
        </button>
      </div>
    )}

    {viewable.length >= 2 && (
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-gray-500">
          {comparing ? t("cmp.pick", { n: picked.length }) : t("cmp.private")}
        </p>
        <button
          onClick={() => (comparing ? stopCompare() : setComparing(true))}
          className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
            comparing ? "bg-gray-100 text-gray-600" : "bg-violet-600 text-white"
          }`}
        >
          {comparing ? t("common.cancel") : `🪞 ${t("cmp.button")}`}
        </button>
      </div>
    )}

    <div className="grid grid-cols-2 gap-3">
      {tryOns.map((item) => (
        <div
          key={item.id}
          className={`relative group rounded-xl overflow-hidden bg-white border shadow-sm ${
            picked.includes(item.id) ? "border-violet-500 ring-2 ring-violet-300" : "border-gray-100"
          } ${comparing && !item.result_url ? "opacity-40" : ""}`}
        >
          <div className="aspect-[3/4] relative bg-gray-100">
            {item.result_url ? (
              <button
                type="button"
                onClick={() =>
                  comparing ? togglePick(item.id) : setViewerIndex(viewable.findIndex((t) => t.id === item.id))
                }
                className={`w-full h-full ${comparing ? "cursor-pointer" : "cursor-zoom-in"}`}
                aria-label={comparing ? t("cmp.button") : t("result.viewLarge")}
                aria-pressed={comparing ? picked.includes(item.id) : undefined}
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

          {comparing && picked.includes(item.id) && (
            <span className="absolute left-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-violet-600 text-xs font-bold text-white">
              {picked.indexOf(item.id) === 0 ? "A" : "B"}
            </span>
          )}

          {/* 삭제 버튼 (비교 중에는 숨김) */}
          {!comparing && <button
            onClick={(e) => handleDelete(e, item.id)}
            disabled={deletingId === item.id}
            aria-label={t("history.delete")}
            // 휴대폰은 마우스 오버가 없으니 항상 보이게, PC는 올렸을 때만
            className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-black/45 flex items-center justify-center transition-opacity duration-150 disabled:cursor-not-allowed [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
            </svg>
          </button>}
        </div>
      ))}
    </div>
    </>
  );
}
