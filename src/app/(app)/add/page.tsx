"use client";

import { useState, useRef, useTransition, useEffect, useSyncExternalStore } from "react";
import { addGarmentByUrl, addGarmentByUpload } from "@/lib/garments/actions";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import SampleGarments from "@/components/SampleGarments";
import { shrinkImage } from "@/lib/image/shrink";

type Tab = "url" | "upload";
type SelRect = { x: number; y: number; w: number; h: number };

const CATEGORIES = ["top", "bottom", "dress", "outer", "etc"] as const;
const MAX_UPLOAD = 4 * 1024 * 1024; // 서버 업로드 한도 (next.config serverActions.bodySizeLimit)
const MAX_SOURCE = 30 * 1024 * 1024; // 자르기 전 원본 (잘라서 JPEG로 다시 저장하므로 넉넉히)
const MAX_EDGE = 2400; // 자르기용 캔버스 최대 변 길이 (메모리 절약)
const MIN_SEL = 20; // 이보다 작은 선택은 실수로 보고 무시

// 휴대폰·태블릿 여부 (화면 캡처 미지원, 손가락 조작)
function detectMobile() {
  return /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) || window.matchMedia("(pointer: coarse)").matches;
}
const noopSubscribe = () => () => {};

// 번호 붙은 단계 안내 카드 (모바일)
function StepGuide({ title, steps }: { title: string; steps: string[] }) {
  return (
    <div className="rounded-2xl bg-violet-50 border border-violet-100 p-4">
      <p className="text-sm font-bold text-violet-700 mb-3">{title}</p>
      <ol className="space-y-2">
        {steps.map((s, i) => (
          <li key={i} className="flex items-center gap-2.5 text-sm text-gray-700">
            <span className="w-5 h-5 shrink-0 rounded-full bg-violet-600 text-white text-[11px] font-bold flex items-center justify-center">
              {i + 1}
            </span>
            {s}
          </li>
        ))}
      </ol>
    </div>
  );
}

// 공유 문구("상품명 https://...")에서 링크만 꺼내기
function extractUrl(text: string): string | null {
  return text.match(/https?:\/\/[^\s"'<>]+/i)?.[0] ?? null;
}

export default function AddPage() {
  const [tab, setTab] = useState<Tab>("upload");
  const [url, setUrl] = useState("");
  const [preview, setPreview] = useState<{ imageUrl: string; title: string; shopName: string } | null>(null);
  const [category, setCategory] = useState<string | null>(null); // 기본값 없음 → 꼭 고르게
  const [error, setError] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [isPending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [showFallback, setShowFallback] = useState(false);

  // 서버 렌더링 땐 PC로 가정 → 브라우저에서 실제 기기로 판단
  const isMobile = useSyncExternalStore(noopSubscribe, detectMobile, () => false);
  const canCapture = useSyncExternalStore(
    noopSubscribe,
    () => !detectMobile() && !!navigator.mediaDevices?.getDisplayMedia,
    () => false,
  );

  // 자르기 화면 (화면 캡처·업로드 사진 공용)
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const cropCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cropBoxRef = useRef<HTMLDivElement>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [selRect, setSelRect] = useState<SelRect | null>(null);

  const router = useRouter();
  const { t } = useT();

  // Ctrl+V로 클립보드 이미지 붙여넣기 → 자르기 화면으로
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith("image/"));
      const file = item?.getAsFile();
      if (!file) return;
      e.preventDefault();
      setTab("upload");
      setPreview(null);
      openCropFromFile(file);
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── 링크 가져오기 ──
  async function handleParse(target = url) {
    const link = target.trim();
    if (!link) return;
    setError("");
    setPreview(null);
    setShowFallback(false);
    setIsParsing(true);
    try {
      const res = await fetch("/api/parse-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: link }),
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

  // 붙여넣은 내용에 상품명 등이 섞여 있어도 링크만 넣고 바로 가져오기
  function onUrlPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const link = extractUrl(e.clipboardData.getData("text"));
    if (!link) return;
    e.preventDefault();
    setUrl(link);
    handleParse(link);
  }

  // 모바일 "붙여넣기" 버튼
  async function pasteFromClipboard() {
    setError("");
    try {
      const text = await navigator.clipboard.readText();
      const link = extractUrl(text);
      if (!link) { setError(t("add.noLinkInClipboard")); return; }
      setUrl(link);
      handleParse(link);
    } catch {
      setError(t("add.pasteFail"));
    }
  }

  // 링크 인식 실패 시 → PC는 화면 캡처, 휴대폰은 스크린샷 선택
  function switchToImage() {
    setTab("upload");
    setPreview(null);
    setShowFallback(false);
    setError("");
    if (canCapture) handleScreenCapture();
    else fileRef.current?.click(); // 클릭 이벤트 안에서 호출해야 파일 선택창이 열림
  }

  // ── 자르기 화면 ──
  function openCrop(canvas: HTMLCanvasElement, displayUrl: string) {
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    cropCanvasRef.current = canvas;
    setSelRect(null);
    setDragStart(null);
    setError("");
    setCropSrc(displayUrl);
  }

  function openCropFromFile(file: File) {
    if (!file.type.startsWith("image/")) { setError(t("add.imageOpenFail")); return; }
    if (file.size > MAX_SOURCE) { setError(t("err.fileTooLarge")); return; }
    const src = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      openCrop(canvas, src);
    };
    img.onerror = () => {
      URL.revokeObjectURL(src);
      setError(t("add.imageOpenFail"));
    };
    img.src = src;
  }

  function closeCrop() {
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    setCropSrc(null);
    setSelRect(null);
    setDragStart(null);
  }

  // 선택 영역(없으면 전체)을 JPEG 파일로 만들어 미리보기에 넣기
  function finishCrop(rect: SelRect | null) {
    const canvas = cropCanvasRef.current;
    const box = cropBoxRef.current;
    if (!canvas || !box) return;
    const sx = canvas.width / box.clientWidth;
    const sy = canvas.height / box.clientHeight;
    const r = rect ?? { x: 0, y: 0, w: box.clientWidth, h: box.clientHeight };

    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(r.w * sx));
    out.height = Math.max(1, Math.round(r.h * sy));
    const ctx = out.getContext("2d")!;
    ctx.fillStyle = "#fff"; // 투명 PNG → JPEG 변환 시 검은 배경 방지
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(canvas, r.x * sx, r.y * sy, r.w * sx, r.h * sy, 0, 0, out.width, out.height);

    out.toBlob(async (blob) => {
      if (!blob) { setError(t("add.imageOpenFail")); return; }
      // 원본 해상도 그대로면 업로드 한도를 넘을 수 있어 줄여서 저장
      const file = await shrinkImage(new File([blob], "item.jpg", { type: "image/jpeg" }));
      if (file.size > MAX_UPLOAD) { setError(t("err.fileTooLarge")); return; }
      if (filePreview) URL.revokeObjectURL(filePreview);
      setPickedFile(file);
      setFilePreview(URL.createObjectURL(file));
      closeCrop();
    }, "image/jpeg", 0.92);
  }

  // 마우스·손가락 공용 드래그 선택 (Pointer Events)
  function pointFrom(e: React.PointerEvent<HTMLDivElement>) {
    const b = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(Math.max(e.clientX - b.left, 0), b.width),
      y: Math.min(Math.max(e.clientY - b.top, 0), b.height),
    };
  }

  function onCropPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragStart(pointFrom(e));
    setSelRect(null);
  }

  function onCropPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragStart) return;
    const p = pointFrom(e);
    setSelRect({
      x: Math.min(p.x, dragStart.x),
      y: Math.min(p.y, dragStart.y),
      w: Math.abs(p.x - dragStart.x),
      h: Math.abs(p.y - dragStart.y),
    });
  }

  function onCropPointerUp() {
    setDragStart(null);
    if (selRect && (selRect.w < MIN_SEL || selRect.h < MIN_SEL)) setSelRect(null);
  }

  // ── PC 화면 캡처: getDisplayMedia → 자르기 화면 ──
  async function handleScreenCapture() {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError(t("add.captureUnsupported"));
      return;
    }
    try {
      // Chrome은 탭/창 공유 시 기본적으로 그 화면으로 이동함 → CaptureController로 PICK FIT에 머물게 함
      const controller =
        "CaptureController" in window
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
      stream.getTracks().forEach((tr) => tr.stop());
      canvas.toBlob((blob) => {
        if (blob) openCrop(canvas, URL.createObjectURL(blob));
      }, "image/png");
    } catch (e) {
      if (e instanceof Error && e.name !== "NotAllowedError") {
        setError(t("add.captureFailed"));
      }
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // 같은 사진을 다시 골라도 동작하게
    if (file) openCropFromFile(file);
  }

  function submitUrl(destination: "fit" | "wardrobe") {
    if (!preview) return;
    if (!category) { setError(t("add.pickCategory")); return; }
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
    if (!pickedFile) { setError(t("err.chooseFile")); return; }
    if (!category) { setError(t("add.pickCategory")); return; }
    const fd = new FormData();
    fd.append("file", pickedFile);
    fd.append("category", category);
    fd.append("destination", destination);
    startTransition(async () => {
      const result = await addGarmentByUpload(fd);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <>
      {/* 모든 탭에서 쓰는 숨은 파일 선택 (링크 실패 → 스크린샷 선택에도 사용) */}
      <input ref={fileRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />

      {/* ── 자르기 화면 ── */}
      {cropSrc && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col select-none">
          <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3 text-white shrink-0">
            <div className="min-w-0">
              <p className="font-semibold text-sm">{isMobile ? t("add.cropHintTouch") : t("add.overlayTitle")}</p>
              <p className="text-xs text-white/60 mt-0.5">{t("add.overlaySub")}</p>
            </div>
            <button
              onClick={closeCrop}
              className="shrink-0 bg-white/15 hover:bg-white/25 text-sm px-4 py-2 rounded-xl font-medium"
            >
              {t("common.cancel")}
            </button>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center px-3">
            <div
              ref={cropBoxRef}
              className="relative touch-none cursor-crosshair"
              onPointerDown={onCropPointerDown}
              onPointerMove={onCropPointerMove}
              onPointerUp={onCropPointerUp}
              onPointerCancel={onCropPointerUp}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cropSrc}
                alt=""
                draggable={false}
                className="block max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-10rem)] object-contain pointer-events-none"
              />
              {!selRect && <div className="absolute inset-0 bg-black/30 pointer-events-none" />}
              {selRect && (
                <>
                  <div className="absolute bg-black/55 pointer-events-none" style={{ left: 0, top: 0, right: 0, height: selRect.y }} />
                  <div className="absolute bg-black/55 pointer-events-none" style={{ left: 0, top: selRect.y + selRect.h, right: 0, bottom: 0 }} />
                  <div className="absolute bg-black/55 pointer-events-none" style={{ left: 0, top: selRect.y, width: selRect.x, height: selRect.h }} />
                  <div className="absolute bg-black/55 pointer-events-none" style={{ left: selRect.x + selRect.w, top: selRect.y, right: 0, height: selRect.h }} />
                  <div className="absolute border-2 border-white pointer-events-none shadow-lg" style={{ left: selRect.x, top: selRect.y, width: selRect.w, height: selRect.h }} />
                </>
              )}
            </div>
          </div>

          <div className="flex gap-3 px-4 pt-3 pb-[max(1rem,var(--safe-bottom))] shrink-0">
            <button
              onClick={() => finishCrop(null)}
              className="flex-1 py-3.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold"
            >
              {t("add.useWhole")}
            </button>
            <button
              onClick={() => finishCrop(selRect)}
              disabled={!selRect || !!dragStart}
              className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-semibold disabled:opacity-40"
            >
              {t("add.useSelection")}
            </button>
          </div>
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

        {/* 옷 사진이 없으면 샘플로 바로 */}
        <SampleGarments className="mb-6" />

        {/* 탭 */}
        <div className="flex bg-gray-100 rounded-xl p-1 mb-6">
          {(["upload", "url"] as Tab[]).map((tb) => (
            <button
              key={tb}
              onClick={() => { setTab(tb); setError(""); setPreview(null); setShowFallback(false); setFilePreview(null); setPickedFile(null); }}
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
            {isMobile && !preview && !showFallback && (
              // 휴대폰: 공유 → 링크 복사 → 붙여넣기 안내
              <StepGuide
                title={`🔗 ${t("add.linkTitle")}`}
                steps={[t("add.linkStep1"), t("add.linkStep2"), t("add.linkStep3")]}
              />
            )}

            <div className="flex gap-2">
              <input
                type="text"
                inputMode="url"
                value={url}
                onChange={(e) => { setUrl(e.target.value); setPreview(null); setShowFallback(false); }}
                onPaste={onUrlPaste}
                onKeyDown={(e) => e.key === "Enter" && handleParse()}
                placeholder={isMobile ? t("add.urlPhMobile") : t("add.urlPh")}
                className="flex-1 min-w-0 px-4 py-3 rounded-xl border border-gray-200 text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent"
              />
              {isMobile && !url.trim() ? (
                <button
                  onClick={pasteFromClipboard}
                  className="px-4 py-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-medium rounded-xl whitespace-nowrap"
                >
                  📋 {t("add.paste")}
                </button>
              ) : (
                <button
                  onClick={() => handleParse()}
                  disabled={isParsing || !url.trim()}
                  className="px-4 py-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-medium rounded-xl disabled:opacity-50 whitespace-nowrap"
                >
                  {isParsing ? t("add.parsing") : t("add.fetch")}
                </button>
              )}
            </div>

            {isMobile ? (
              !showFallback && (
                <p className="text-xs text-gray-500 text-center">
                  {t("add.linkAltPre")}
                  <button type="button" onClick={switchToImage} className="font-semibold text-violet-600 underline underline-offset-2">
                    {t("add.linkAltBtn")}
                  </button>
                </p>
              )
            ) : (
              <p className="text-xs text-gray-400 text-center">{t("add.urlNote")}</p>
            )}

            {showFallback && (
              <div className="rounded-2xl border border-orange-100 bg-orange-50 p-4 space-y-3">
                <button
                  type="button"
                  onClick={switchToImage}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <span>{canCapture ? "✂️" : "📱"}</span>
                  <span>{canCapture ? t("add.captureFallback") : t("add.shotTitle")}</span>
                </button>
                <p className="text-xs text-orange-600 text-center">
                  {isMobile ? t("add.tipMobile") : <>{t("add.tipPre")}<b>{t("add.tipBold")}</b>{t("add.tipPost")}</>}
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

        {/* 사진·캡처 탭 */}
        {tab === "upload" && (
          <div className="space-y-3">
            {canCapture && (
              <>
                {/* PC: 화면 캡처 (가장 확실한 방법 → 맨 위) */}
                <button
                  type="button"
                  onClick={handleScreenCapture}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-md transition"
                >
                  <span>✂️</span>
                  <span>{t("add.capture")}</span>
                </button>
                <p className="text-xs text-gray-400 text-center">{t("add.captureHint")}</p>
              </>
            )}

            {isMobile && !filePreview && (
              // 휴대폰: 이미지 저장·스크린샷 → 선택 → 자르기 안내
              <StepGuide
                title={`📱 ${t("add.shotTitle")}`}
                steps={[t("add.shotStep1"), t("add.shotStep2"), t("add.shotStep3")]}
              />
            )}

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={`w-full rounded-2xl border-2 border-dashed flex flex-col items-center justify-center transition min-h-48 ${
                filePreview ? "border-violet-300 bg-violet-50" : "border-gray-200 hover:border-violet-300 hover:bg-violet-50"
              }`}
            >
              {filePreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={filePreview} alt={t("alt.preview")} className="max-h-64 object-contain rounded-xl" />
              ) : (
                <div className="text-center py-10">
                  <p className="text-3xl mb-2">{isMobile ? "🖼️" : "📷"}</p>
                  <p className="text-sm font-medium text-gray-600">{isMobile ? t("add.pickShot") : t("add.pickFile")}</p>
                  <p className="text-xs text-gray-400 mt-1">{t("add.fileFormats")}</p>
                </div>
              )}
            </button>
          </div>
        )}

        {/* 카테고리 */}
        {(preview || filePreview) && (
          <div className="mt-6">
            <p className="text-sm font-medium text-gray-700">
              {t("add.category")} <span className="text-fuchsia-600">*</span>
            </p>
            <p className={`text-xs mb-2 ${category ? "text-gray-400" : "text-fuchsia-600 font-medium"}`}>
              {category ? t("add.categoryHint") : t("add.pickCategory")}
            </p>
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
              disabled={isPending || !category}
              className="flex-1 py-4 border-2 border-violet-300 text-violet-600 font-semibold rounded-2xl disabled:opacity-50 transition text-base"
            >
              {isPending ? t("add.saving") : t("add.saveCloset")}
            </button>
            <button
              onClick={() => tab === "url" ? submitUrl("fit") : submitUpload("fit")}
              disabled={isPending || !category}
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
