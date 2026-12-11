"use client";

import { useState, useRef, useTransition, useEffect } from "react";
import { addGarmentByUrl, addGarmentByUpload } from "@/lib/garments/actions";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/client";

type Tab = "url" | "upload";
type SelRect = { x: number; y: number; w: number; h: number };

const CATEGORIES = ["top", "bottom", "dress", "outer", "etc"] as const;

export default function AddPage() {
  const [tab, setTab] = useState<Tab>("upload");
  const [url, setUrl] = useState("");
  const [preview, setPreview] = useState<{ imageUrl: string; title: string; shopName: string } | null>(null);
  const [category, setCategory] = useState("top");
  const [error, setError] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [isPending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [pastedFile, setPastedFile] = useState<File | null>(null);
  const [showFallback, setShowFallback] = useState(false);

  // 화면 캡쳐 오버레이
  const [captureScreen, setCaptureScreen] = useState<string | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selStart, setSelStart] = useState<{ x: number; y: number } | null>(null);
  const [selRect, setSelRect] = useState<SelRect | null>(null);

  const router = useRouter();
  const { t } = useT();

  // Ctrl+V로 클립보드 이미지 붙여넣기 → 사진·캡처 탭으로 전환
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith("image/"));
      const file = item?.getAsFile();
      if (!file) return;
      e.preventDefault();
      if (file.size > 10 * 1024 * 1024) { setError(t("err.fileTooLarge")); return; }
      setTab("upload");
      setPreview(null);
      setError("");
      setPastedFile(file);
      setFilePreview(URL.createObjectURL(file));
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleParse() {
    if (!url.trim()) return;
    setError("");
    setPreview(null);
    setShowFallback(false);
    setIsParsing(true);
    try {
      const res = await fetch("/api/parse-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error);
        setShowFallback(true);
        return;
      }
      setPreview(data);
    } catch {
      setError(t("err.network"));
      setShowFallback(true);
    } finally {
      setIsParsing(false);
    }
  }

  // 링크 인식 실패 시 → 사진·캡처 탭으로 옮겨 바로 화면 캡처 시작
  function switchToCapture() {
    setTab("upload");
    setPreview(null);
    setShowFallback(false);
    setError("");
    handleScreenCapture();
  }

  // 화면 캡쳐: getDisplayMedia → 오버레이 표시
  async function handleScreenCapture() {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError(t("add.captureUnsupported"));
      return;
    }
    try {
      // Chrome은 탭/창 공유 시 기본적으로 그 화면으로 이동함 → CaptureController로 PICK FIT에 머물게 함
      const controller =
        typeof window !== "undefined" && "CaptureController" in window
          ? new (window as unknown as { CaptureController: new () => { setFocusBehavior(b: string): void } }).CaptureController()
          : undefined;
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
        ...(controller ? { controller } : {}),
      } as DisplayMediaStreamOptions);
      // 반드시 getDisplayMedia 직후(같은 태스크) 호출해야 적용됨
      try {
        controller?.setFocusBehavior("no-focus-change");
      } catch {
        // 전체 화면 공유 등 포커스 전환이 없는 경우 예외 발생 → 무시
      }
      const video = document.createElement("video");
      video.srcObject = stream;
      await video.play();
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d")!.drawImage(video, 0, 0);
      stream.getTracks().forEach((t) => t.stop());
      captureCanvasRef.current = canvas;
      canvas.toBlob((blob) => {
        if (!blob) return;
        if (captureScreen) URL.revokeObjectURL(captureScreen);
        setCaptureScreen(URL.createObjectURL(blob));
        setSelRect(null);
      }, "image/png");
    } catch (e) {
      if (e instanceof Error && e.name !== "NotAllowedError") {
        setError(t("add.captureFailed"));
      }
    }
  }

  function closeCaptureOverlay() {
    if (captureScreen) URL.revokeObjectURL(captureScreen);
    setCaptureScreen(null);
    setSelRect(null);
    setSelStart(null);
    setIsSelecting(false);
  }

  // 드래그 선택
  function onOverlayMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    setSelStart({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    setSelRect(null);
    setIsSelecting(true);
  }

  function onOverlayMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!isSelecting || !selStart) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    setSelRect({
      x: Math.min(cx, selStart.x),
      y: Math.min(cy, selStart.y),
      w: Math.abs(cx - selStart.x),
      h: Math.abs(cy - selStart.y),
    });
  }

  function onOverlayMouseUp() {
    if (!isSelecting) return;
    setIsSelecting(false);
    if (!selRect || selRect.w < 10 || selRect.h < 10) return;

    const canvas = captureCanvasRef.current;
    const overlay = overlayRef.current;
    if (!canvas || !overlay) return;

    const scaleX = canvas.width / overlay.clientWidth;
    const scaleY = canvas.height / overlay.clientHeight;

    const crop = document.createElement("canvas");
    crop.width = Math.round(selRect.w * scaleX);
    crop.height = Math.round(selRect.h * scaleY);
    crop.getContext("2d")!.drawImage(
      canvas,
      selRect.x * scaleX, selRect.y * scaleY,
      selRect.w * scaleX, selRect.h * scaleY,
      0, 0, crop.width, crop.height
    );

    crop.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], "capture.png", { type: "image/png" });
      setError("");
      setPastedFile(file);
      setFilePreview(URL.createObjectURL(file));
      closeCaptureOverlay();
    }, "image/png");
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { setError(t("err.fileTooLarge")); return; }
    setError("");
    setPastedFile(null);
    setFilePreview(URL.createObjectURL(file));
  }

  function submitUrl(destination: "fit" | "wardrobe") {
    if (!preview) return;
    const fd = new FormData();
    fd.append("imageUrl", preview.imageUrl);
    fd.append("sourceUrl", url);
    fd.append("shopName", preview.shopName);
    fd.append("category", category);
    fd.append("destination", destination);
    startTransition(async () => {
      const result = await addGarmentByUrl(fd);
      if (result?.error) setError(result.error);
    });
  }

  function submitUpload(destination: "fit" | "wardrobe") {
    const file = pastedFile ?? fileRef.current?.files?.[0];
    if (!file) { setError(t("err.chooseFile")); return; }
    const fd = new FormData();
    fd.append("file", file);
    fd.append("category", category);
    fd.append("destination", destination);
    startTransition(async () => {
      const result = await addGarmentByUpload(fd);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <>
      {/* ── 화면 캡쳐 오버레이 ── */}
      {captureScreen && (
        <div
          ref={overlayRef}
          className="fixed inset-0 z-50 cursor-crosshair select-none"
          style={{ backgroundImage: `url(${captureScreen})`, backgroundSize: "100% 100%", backgroundRepeat: "no-repeat" }}
          onMouseDown={onOverlayMouseDown}
          onMouseMove={onOverlayMouseMove}
          onMouseUp={onOverlayMouseUp}
          onMouseLeave={onOverlayMouseUp}
        >
          {/* 선택 전 전체 딤 */}
          {!selRect && <div className="absolute inset-0 bg-black/40 pointer-events-none" />}

          {/* 안내 문구 */}
          {!isSelecting && !selRect && (
            <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-black/75 text-white text-sm px-5 py-3 rounded-2xl text-center pointer-events-none shadow-xl">
              <p className="font-semibold">{t("add.overlayTitle")}</p>
              <p className="text-xs text-white/60 mt-0.5">{t("add.overlaySub")}</p>
            </div>
          )}

          {/* 선택 영역 주변 딤 + 선택 사각형 */}
          {selRect && (
            <>
              <div className="absolute bg-black/50 pointer-events-none" style={{ left: 0, top: 0, right: 0, height: selRect.y }} />
              <div className="absolute bg-black/50 pointer-events-none" style={{ left: 0, top: selRect.y + selRect.h, right: 0, bottom: 0 }} />
              <div className="absolute bg-black/50 pointer-events-none" style={{ left: 0, top: selRect.y, width: selRect.x, height: selRect.h }} />
              <div className="absolute bg-black/50 pointer-events-none" style={{ left: selRect.x + selRect.w, top: selRect.y, right: 0, height: selRect.h }} />
              <div className="absolute border-2 border-white pointer-events-none shadow-lg" style={{ left: selRect.x, top: selRect.y, width: selRect.w, height: selRect.h }} />
            </>
          )}

          {/* 취소 버튼 */}
          <button
            className="absolute top-4 right-4 bg-white/90 hover:bg-white text-gray-800 text-sm px-4 py-2 rounded-xl font-medium shadow-lg transition"
            onClick={(e) => { e.stopPropagation(); closeCaptureOverlay(); }}
          >
            {t("common.cancel")}
          </button>
        </div>
      )}

      {/* ── 메인 화면 ── */}
      <div className="px-4 pt-6 pb-4">
        {/* 헤더 */}
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => router.back()} className="text-gray-400 hover:text-gray-600">
            <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
          </button>
          <h1 className="text-lg font-bold text-gray-900">{t("add.title")}</h1>
        </div>

        {/* 탭 */}
        <div className="flex bg-gray-100 rounded-xl p-1 mb-6">
          {(["upload", "url"] as Tab[]).map((tb) => (
            <button
              key={tb}
              onClick={() => { setTab(tb); setError(""); setPreview(null); setShowFallback(false); setFilePreview(null); setPastedFile(null); }}
              className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${
                tab === tb ? "bg-white text-violet-600 shadow-sm" : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {tb === "upload" ? t("add.tabUpload") : t("add.tabUrl")}
            </button>
          ))}
        </div>

        {/* URL 탭 */}
        {tab === "url" && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <input
                type="url"
                value={url}
                onChange={(e) => { setUrl(e.target.value); setPreview(null); setShowFallback(false); }}
                onKeyDown={(e) => e.key === "Enter" && handleParse()}
                placeholder={t("add.urlPh")}
                className="flex-1 px-4 py-3 rounded-xl border border-gray-200 text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent"
              />
              <button
                onClick={handleParse}
                disabled={isParsing || !url.trim()}
                className="px-4 py-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-medium rounded-xl disabled:opacity-50 whitespace-nowrap"
              >
                {isParsing ? t("add.parsing") : t("add.fetch")}
              </button>
            </div>

            <p className="text-xs text-gray-400 text-center">
              {t("add.urlNote")}
            </p>

            {showFallback && (
              <div className="rounded-2xl border border-orange-100 bg-orange-50 p-4 space-y-3">
                <button
                  type="button"
                  onClick={switchToCapture}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <span>✂️</span>
                  <span>{t("add.captureFallback")}</span>
                </button>
                <p className="text-xs text-orange-600 text-center">
                  {t("add.tipPre")}<b>{t("add.tipBold")}</b>{t("add.tipPost")}
                </p>
              </div>
            )}

            {preview && (
              <div className="rounded-2xl border border-violet-100 bg-violet-50 p-4 flex gap-4 items-start">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview.imageUrl}
                  alt={t("alt.product")}
                  className="w-20 h-24 object-cover rounded-xl border border-gray-200 bg-white"
                  onError={() => setShowFallback(true)}
                />
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-medium text-violet-600 bg-violet-100 px-2 py-0.5 rounded-full">
                    {preview.shopName}
                  </span>
                  <p className="text-sm text-gray-700 mt-1.5 line-clamp-2">{preview.title}</p>
                  {showFallback ? (
                    <p className="text-xs text-orange-500 mt-1 font-medium">{t("add.loadFail")}</p>
                  ) : (
                    <p className="text-xs text-green-600 mt-1 font-medium">{t("add.found")}</p>
                  )}
                  <button
                    onClick={() => setShowFallback(true)}
                    className="mt-2 text-xs text-violet-500 underline underline-offset-2"
                  >
                    {t("add.wrongPhoto")}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 업로드 탭 */}
        {tab === "upload" && (
          <div className="space-y-3">
            {/* 화면 캡쳐 버튼 (가장 확실한 방법 → 맨 위) */}
            <button
              type="button"
              onClick={handleScreenCapture}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-md transition"
            >
              <span>✂️</span>
              <span>{t("add.capture")}</span>
            </button>
            <p className="text-xs text-gray-400 text-center">
              {t("add.captureHint")}
            </p>

            <label className="block cursor-pointer">
              <div
                className={`rounded-2xl border-2 border-dashed flex flex-col items-center justify-center transition min-h-48 ${
                  filePreview ? "border-violet-300 bg-violet-50" : "border-gray-200 hover:border-violet-300 hover:bg-violet-50"
                }`}
              >
                {filePreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={filePreview} alt={t("alt.preview")} className="max-h-64 object-contain rounded-xl" />
                ) : (
                  <div className="text-center py-10">
                    <p className="text-3xl mb-2">📷</p>
                    <p className="text-sm font-medium text-gray-600">{t("add.pickFile")}</p>
                    <p className="text-xs text-gray-400 mt-1">{t("add.fileFormats")}</p>
                  </div>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>
        )}

        {/* 카테고리 */}
        {(preview || filePreview) && (
          <div className="mt-6">
            <p className="text-sm font-medium text-gray-700 mb-2">{t("add.category")}</p>
            <div className="flex gap-2 flex-wrap">
              {CATEGORIES.map((value) => (
                <button
                  key={value}
                  onClick={() => setCategory(value)}
                  className={`px-4 py-1.5 rounded-full text-sm font-medium border transition ${
                    category === value
                      ? "bg-violet-600 text-white border-violet-600"
                      : "bg-white text-gray-600 border-gray-200 hover:border-violet-300"
                  }`}
                >
                  {t(`cat.${value}` as const)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 에러 */}
        {error && (
          <p className="mt-4 text-sm text-red-500 bg-red-50 rounded-xl px-4 py-3">{error}</p>
        )}

        {/* 버튼 영역 */}
        {(preview || filePreview) && (
          <div className="mt-6 flex gap-3">
            <button
              onClick={() => tab === "url" ? submitUrl("wardrobe") : submitUpload("wardrobe")}
              disabled={isPending}
              className="flex-1 py-4 border-2 border-violet-300 text-violet-600 font-semibold rounded-2xl disabled:opacity-50 transition text-base"
            >
              {isPending ? t("add.saving") : t("add.saveCloset")}
            </button>
            <button
              onClick={() => tab === "url" ? submitUrl("fit") : submitUpload("fit")}
              disabled={isPending}
              className="flex-1 py-4 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-semibold rounded-2xl disabled:opacity-50 transition shadow-md text-base"
            >
              {isPending ? t("add.saving") : t("add.tryNow")}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
