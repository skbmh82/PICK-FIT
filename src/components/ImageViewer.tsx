"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { isPiBrowser, openInSystemBrowser } from "@/lib/pi/client";

type Props = {
  images: string[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  startSave?: boolean; // 열자마자 저장 진행 (결과 화면의 [저장] 버튼)
};

// 전체 화면 이미지 뷰어: 화면에 맞춰 크게 보기, 좌우 이동(버튼·키보드·스와이프), ESC/배경 클릭으로 닫기
// 두 손가락으로 벌려 확대(최대 4배), 확대 중엔 한 손가락으로 이동, 두 번 탭하면 확대/원래대로
export default function ImageViewer({ images, index, onIndexChange, onClose, startSave }: Props) {
  const { t } = useT();
  const touchStartX = useRef<number | null>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState({ s: 1, x: 0, y: 0 }); // 배율, 이동(px, 화면 중심 기준)
  const gesture = useRef<{
    mode: "pinch" | "pan" | "swipe";
    s0: number; x0: number; y0: number; // 시작 시 확대 상태
    d0: number; mx0: number; my0: number; // 시작 시 두 손가락 거리·중점 (또는 한 손가락 위치)
  } | null>(null);
  const lastTap = useRef(0);
  const [touching, setTouching] = useState(false); // 손가락이 닿아 있는 동안엔 애니메이션 끔
  const [busy, setBusy] = useState<"save" | "share" | null>(null);
  const [note, setNote] = useState(""); // 저장 안내 (Pi Browser)
  // Pi Browser 저장 방법 안내 창 (결과 화면 [저장]으로 열면 바로 표시)
  const [guide, setGuide] = useState(() => !!startSave && isPiBrowser());

  async function openForSave() {
    setGuide(false);
    const opened = await openInSystemBrowser(images[index]);
    if (!opened) setNote(t("viewer.saveHold"));
  }

  const hasPrev = index > 0;
  const hasNext = index < images.length - 1;

  function go(next: number) {
    if (next < 0 || next >= images.length) return;
    setZoom({ s: 1, x: 0, y: 0 });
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

  // ── 확대·이동 제스처 ──
  const MAX_ZOOM = 4;
  const clampZoom = (sc: number, x: number, y: number) => {
    const r = areaRef.current?.getBoundingClientRect();
    if (sc <= 1 || !r) return { s: 1, x: 0, y: 0 };
    const mx = ((sc - 1) * r.width) / 2;
    const my = ((sc - 1) * r.height) / 2;
    return { s: sc, x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  };
  // 화면 중심 기준 좌표
  const rel = (clientX: number, clientY: number) => {
    const r = areaRef.current!.getBoundingClientRect();
    return { x: clientX - r.left - r.width / 2, y: clientY - r.top - r.height / 2 };
  };

  function onTouchStart(e: React.TouchEvent) {
    setTouching(true);
    if (e.touches.length === 2) {
      const [a, b] = [e.touches[0], e.touches[1]];
      const m = rel((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
      gesture.current = {
        mode: "pinch", s0: zoom.s, x0: zoom.x, y0: zoom.y,
        d0: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, mx0: m.x, my0: m.y,
      };
      touchStartX.current = null;
      return;
    }
    const tch = e.touches[0];
    gesture.current = {
      mode: zoom.s > 1 ? "pan" : "swipe", s0: zoom.s, x0: zoom.x, y0: zoom.y,
      d0: 0, mx0: tch.clientX, my0: tch.clientY,
    };
    touchStartX.current = zoom.s > 1 ? null : tch.clientX;
  }

  function onTouchMove(e: React.TouchEvent) {
    const g = gesture.current;
    if (!g) return;
    if (g.mode === "pinch" && e.touches.length === 2) {
      const [a, b] = [e.touches[0], e.touches[1]];
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      const m = rel((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
      const sc = Math.max(1, Math.min(MAX_ZOOM, (g.s0 * d) / g.d0));
      // 손가락 사이 지점이 그대로 손가락 아래 머물도록 이동량 계산
      const px = (g.mx0 - g.x0) / g.s0;
      const py = (g.my0 - g.y0) / g.s0;
      setZoom(clampZoom(sc, m.x - px * sc, m.y - py * sc));
    } else if (g.mode === "pan" && e.touches.length === 1) {
      const tch = e.touches[0];
      setZoom(clampZoom(g.s0, g.x0 + tch.clientX - g.mx0, g.y0 + tch.clientY - g.my0));
    }
  }

  function onTouchEnd(e: React.TouchEvent) {
    const g = gesture.current;
    if (e.touches.length > 0) {
      // 두 손가락 중 하나만 뗌 → 남은 손가락으로 이어서 이동
      if (g?.mode === "pinch" && zoom.s > 1) {
        const tch = e.touches[0];
        gesture.current = { mode: "pan", s0: zoom.s, x0: zoom.x, y0: zoom.y, d0: 0, mx0: tch.clientX, my0: tch.clientY };
      }
      return;
    }
    gesture.current = null;
    setTouching(false);
    const tch = e.changedTouches[0];

    // 두 번 탭: 확대(2.5배, 누른 곳 중심) ↔ 원래대로
    const moved = g ? Math.hypot(tch.clientX - g.mx0, tch.clientY - g.my0) : 99;
    if (g && g.mode !== "pinch" && moved < 10) {
      const now = Date.now();
      if (now - lastTap.current < 300) {
        lastTap.current = 0;
        if (zoom.s > 1) setZoom({ s: 1, x: 0, y: 0 });
        else {
          const p = rel(tch.clientX, tch.clientY);
          setZoom(clampZoom(2.5, -p.x * 1.5, -p.y * 1.5));
        }
        touchStartX.current = null;
        return;
      }
      lastTap.current = now;
    }

    // 확대 안 된 상태의 좌우 스와이프 → 이전/다음 사진
    if (touchStartX.current === null) return;
    const dx = tch.clientX - touchStartX.current;
    touchStartX.current = null;
    if (dx > 50) go(index - 1);
    if (dx < -50) go(index + 1);
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 flex flex-col"
      onClick={onClose}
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
      <div
        ref={areaRef}
        className="flex-1 relative overflow-hidden flex items-center justify-center touch-none"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={() => { gesture.current = null; touchStartX.current = null; setTouching(false); }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={images[index]}
          alt={t("result.viewLarge")}
          onClick={(e) => e.stopPropagation()}
          draggable={false}
          style={{
            transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.s})`,
            transition: touching ? "none" : "transform 0.2s ease-out",
          }}
          className="max-w-full max-h-full object-contain select-none"
        />

        {hasPrev && zoom.s === 1 && (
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
        {hasNext && zoom.s === 1 && (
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
