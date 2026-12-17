"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { isPiBrowser, openInSystemBrowser } from "@/lib/pi/client";

type Props = {
  images: string[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
};

// 전체 화면 이미지 뷰어: 화면에 맞춰 크게 보기, 좌우 이동(버튼·키보드·스와이프), ESC/배경 클릭으로 닫기
// (추가 확대는 결과 이미지 해상도가 낮아 픽셀이 깨져서 넣지 않음)
export default function ImageViewer({ images, index, onIndexChange, onClose }: Props) {
  const { t } = useT();
  const touchStartX = useRef<number | null>(null);
  const [busy, setBusy] = useState<"save" | "share" | null>(null);
  const [note, setNote] = useState(""); // 저장 안내 (Pi Browser)
  const [guide, setGuide] = useState(false); // Pi Browser 저장 방법 안내 창

  async function openForSave() {
    setGuide(false);
    const opened = await openInSystemBrowser(images[index]);
    if (!opened) setNote(t("viewer.saveHold"));
  }

  const hasPrev = index > 0;
  const hasNext = index < images.length - 1;

  function go(next: number) {
    if (next < 0 || next >= images.length) return;
    onIndexChange(next);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") go(index - 1);
      if (e.key === "ArrowRight") go(index + 1);
    }
    window.addEventListener("keydown", onKey);
    // 뷰어가 열린 동안 뒤 페이지 스크롤 막기
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  });

  // 다른 주소(Supabase)의 사진은 <a download>가 무시되므로 직접 받아서 파일로 만듦
  async function loadFile() {
    const res = await fetch(images[index]);
    if (!res.ok) throw new Error(String(res.status));
    const blob = await res.blob();
    const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
    return new File([blob], `pickfit-${Date.now()}.${ext}`, { type: blob.type || "image/jpeg" });
  }

  // 아이폰은 다운로드하면 '파일' 앱으로 가서, 사진첩 저장은 공유 창의 '이미지 저장'으로만 가능
  const isIOS =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1);
  const canShareFiles = typeof navigator.canShare === "function";

  async function run(kind: "save" | "share") {
    if (busy) return;
    setBusy(kind);
    setNote("");
    // Pi Browser: 앱이 iframe 안이고 허용된 주소와만 통신 가능 → 파일 받기·다운로드가 막힘
    // → 휴대폰 기본 브라우저로 사진을 열어 길게 눌러 저장
    // (열리면 화면이 바뀌어 안내를 못 보므로, 먼저 방법을 보여 주고 '사진 열기'로 진행)
    if (kind === "save" && isPiBrowser()) {
      setGuide(true);
      setBusy(null);
      return;
    }
    try {
      const file = await loadFile();
      const viaShare = kind === "share" || isIOS;
      if (viaShare && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
      // 다운로드: 안드로이드는 갤러리의 'Download' 앨범, PC는 다운로드 폴더
      const href = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = href;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return; // 공유 창을 닫은 경우
      window.open(images[index], "_blank", "noopener"); // 마지막 수단: 새 탭으로 열기
    } finally {
      setBusy(null);
    }
  }

  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX;
  }

  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (dx > 50) go(index - 1);
    if (dx < -50) go(index + 1);
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 flex flex-col"
      onClick={onClose}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* 상단 바 */}
      <div className="flex items-center justify-between px-4 h-14 text-white shrink-0" onClick={(e) => e.stopPropagation()}>
        <span className="text-sm text-white/70">
          {images.length > 1 ? `${index + 1} / ${images.length}` : ""}
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => run("save")}
            disabled={busy !== null}
            className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-sm disabled:opacity-60"
          >
            {busy === "save" ? "…" : t("common.save")}
          </button>
          {canShareFiles && (
            <button
              onClick={() => run("share")}
              disabled={busy !== null}
              className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-sm disabled:opacity-60"
            >
              {busy === "share" ? "…" : t("common.share")}
            </button>
          )}
          <button onClick={onClose} aria-label={t("common.close")} className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* 이미지 영역: 화면에 맞춰 표시 (사진을 눌러도 닫히지 않음) */}
      <div className="flex-1 relative overflow-hidden flex items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={images[index]}
          alt={t("result.viewLarge")}
          onClick={(e) => e.stopPropagation()}
          className="max-w-full max-h-full object-contain"
        />

        {hasPrev && (
          <button
            onClick={(e) => { e.stopPropagation(); go(index - 1); }}
            aria-label={t("common.prev")}
            className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
          </button>
        )}
        {hasNext && (
          <button
            onClick={(e) => { e.stopPropagation(); go(index + 1); }}
            aria-label={t("common.next")}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
          </button>
        )}
      </div>

      {guide && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/60 px-6" onClick={(e) => { e.stopPropagation(); setGuide(false); }}>
          <div className="w-full max-w-xs rounded-2xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <p className="text-base font-bold text-gray-900 mb-3">📥 {t("viewer.guideTitle")}</p>
            <ol className="space-y-2 mb-5">
              {(["viewer.guide1", "viewer.guide2", "viewer.guide3"] as const).map((k, i) => (
                <li key={k} className="flex items-start gap-2.5 text-sm text-gray-700">
                  <span className="w-5 h-5 shrink-0 rounded-full bg-violet-600 text-white text-[11px] font-bold flex items-center justify-center mt-0.5">
                    {i + 1}
                  </span>
                  {t(k)}
                </li>
              ))}
            </ol>
            <div className="flex gap-2">
              <button onClick={() => setGuide(false)} className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-600">
                {t("common.cancel")}
              </button>
              <button onClick={openForSave} className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-bold">
                {t("viewer.guideOpen")}
              </button>
            </div>
          </div>
        </div>
      )}

      {note ? (
        <p className="text-center text-sm font-semibold text-amber-300 px-4 py-3 shrink-0" onClick={(e) => e.stopPropagation()}>
          {note}
        </p>
      ) : (
        <p className="text-center text-xs text-white/50 py-3 shrink-0">{t("viewer.hint")}</p>
      )}
    </div>
  );
}
