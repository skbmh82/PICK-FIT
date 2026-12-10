"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  images: string[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
};

// 전체 화면 이미지 뷰어: 탭/더블클릭 확대, 좌우 이동(버튼·키보드·스와이프), ESC/배경 클릭으로 닫기
export default function ImageViewer({ images, index, onIndexChange, onClose }: Props) {
  const [zoomed, setZoomed] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const hasPrev = index > 0;
  const hasNext = index < images.length - 1;

  function go(next: number) {
    if (next < 0 || next >= images.length) return;
    setZoomed(false);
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

  function onTouchStart(e: React.TouchEvent) {
    if (zoomed) return;
    touchStartX.current = e.touches[0].clientX;
  }

  function onTouchEnd(e: React.TouchEvent) {
    if (zoomed || touchStartX.current === null) return;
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
          <a
            href={images[index]}
            download="pickfit-result.jpg"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-sm"
          >
            저장
          </a>
          <button onClick={onClose} aria-label="닫기" className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* 이미지 영역: 확대 시 스크롤로 이동 */}
      <div className={`flex-1 relative ${zoomed ? "overflow-auto" : "overflow-hidden flex items-center justify-center"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={images[index]}
          alt="피팅 결과 크게 보기"
          onClick={(e) => { e.stopPropagation(); setZoomed((z) => !z); }}
          className={zoomed ? "max-w-none w-[200%] cursor-zoom-out" : "max-w-full max-h-full object-contain cursor-zoom-in"}
        />

        {!zoomed && hasPrev && (
          <button
            onClick={(e) => { e.stopPropagation(); go(index - 1); }}
            aria-label="이전"
            className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
          </button>
        )}
        {!zoomed && hasNext && (
          <button
            onClick={(e) => { e.stopPropagation(); go(index + 1); }}
            aria-label="다음"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
          </button>
        )}
      </div>

      <p className="text-center text-xs text-white/50 py-3 shrink-0">
        {zoomed ? "사진을 누르면 원래 크기로" : "사진을 누르면 확대 · 배경을 누르면 닫기"}
      </p>
    </div>
  );
}
