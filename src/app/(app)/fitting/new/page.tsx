"use client";

import { startTryOn, getLastPersonPhoto, deleteMyPersonPhotos } from "@/lib/tryon/actions";
import { getMyFitStatus, type MyFitStatus } from "@/lib/rewards/actions";
import { PASS_LABELS, activePass } from "@/lib/rewards/config";
import PiPassOffer from "@/components/PiPassOffer";
import PhotoPrivacyCard, { PHOTO_OK_KEY } from "@/components/PhotoPrivacyCard";
import { shrinkImage } from "@/lib/image/shrink";
import { useT } from "@/lib/i18n/client";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "@/components/AppLink";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition, Suspense } from "react";

function FittingNewInner() {
  const params = useSearchParams();
  const garmentId = params.get("garmentId") ?? "";
  const router = useRouter();
  const { t } = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<MyFitStatus | null>(null);
  // 지난번 전신 사진 (새 사진을 고르기 전까지 그대로 사용)
  const [savedPath, setSavedPath] = useState<string | null>(null);
  // 지난번 사진을 불러오는 중 (안내 문구가 잠깐 보였다 사진에 덮이는 깜빡임 방지)
  const [loadingLast, setLoadingLast] = useState(true);
  // 새로 고른 사진 (올리기 전에 줄인 것)
  const [file, setFile] = useState<File | null>(null);
  const [shrinking, setShrinking] = useState(false);

  useEffect(() => {
    getMyFitStatus().then(setStatus).catch(() => {});
    getLastPersonPhoto()
      .then((last) => {
        if (!last) return;
        setSavedPath(last.path);
        setPreview((p) => p ?? last.url); // 그 사이 새 사진을 골랐으면 유지
      })
      .catch(() => {})
      .finally(() => setLoadingLast(false));
  }, []);

  const pass = status ? activePass(status, status.pass_mode) : null;
  const canBuy = status ? status.pass_mode === "pi" && !status.pi_bought_today : false;
  const refreshStatus = () => getMyFitStatus().then(setStatus).catch(() => {});
  const soldOut = status ? status.global_left <= 0 : false;
  const needFit = status ? status.free_left <= 0 : false;
  const enoughFit = status ? status.balance >= status.fit_cost : false;

  // 사진 처리 안내를 한 번 확인해야 사진을 고를 수 있음 (기기에 기억)
  // 서버 렌더 때는 확인한 것으로 두고(깜빡임 방지), 브라우저에서 기기 기록을 읽음
  const storedOk = useSyncExternalStore(
    () => () => {},
    () => { try { return localStorage.getItem(PHOTO_OK_KEY) === "1"; } catch { return false; } },
    () => true,
  );
  const [agreedNow, setAgreedNow] = useState(false);
  const agreed = storedOk || agreedNow;
  const [needAgree, setNeedAgree] = useState(false);
  function agree() {
    try { localStorage.setItem(PHOTO_OK_KEY, "1"); } catch {}
    setAgreedNow(true);
    setNeedAgree(false);
    fileRef.current?.click();
  }
  function pickPhoto() {
    if (!agreed) { setNeedAgree(true); return; }
    fileRef.current?.click();
  }

  // 저장된 전신 사진 바로 삭제
  const [deletingPhotos, setDeletingPhotos] = useState(false);
  const [photoMsg, setPhotoMsg] = useState("");
  async function handleDeletePhotos() {
    if (!confirm(t("photo.deleteConfirm"))) return;
    setDeletingPhotos(true);
    const r = await deleteMyPersonPhotos();
    setDeletingPhotos(false);
    if ("error" in r) { setPhotoMsg(r.error); return; }
    setSavedPath(null);
    if (!file) setPreview(null);
    setPhotoMsg(t("photo.deleted"));
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setError("");
    setSavedPath(null); // 새 사진을 골랐으면 지난번 사진 대신 사용
    setPreview(URL.createObjectURL(picked));
    setShrinking(true);
    const small = await shrinkImage(picked); // 폰 사진이 커서 업로드가 거부되던 문제 방지
    setShrinking(false);
    if (small.size > 4 * 1024 * 1024) { setFile(null); setError(t("err.fileTooLarge")); return; }
    setFile(small);
  }

  function handleSubmit() {
    if (shrinking) return;
    if (!file && !savedPath) { setError(t("err.photoRequired")); return; }
    const fd = new FormData();
    fd.append("garmentId", garmentId);
    if (file) fd.append("file", file);
    else fd.append("personPath", savedPath!);
    fd.append("useFit", needFit ? "true" : "false");
    startTransition(async () => {
      const result = await startTryOn(fd);
      if (result?.error) {
        setError(result.error);
        getMyFitStatus().then(setStatus).catch(() => {});
      }
    });
  }

  return (
    <div className="px-4 pt-6 pb-4">
      {/* 헤더 */}
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.back()} className="text-gray-400 hover:text-gray-600">
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </button>
        <h1 className="text-lg font-bold text-gray-900">{t("fitnew.title")}</h1>
      </div>

      {/* 안내 */}
      <div className="bg-violet-50 rounded-2xl p-4 mb-4">
        <p className="text-sm font-bold text-violet-700 mb-2">📸 {t("fitnew.tipsTitle")}</p>
        <ul className="text-sm text-violet-700 space-y-1.5">
          {(["fitnew.tip1", "fitnew.tip2", "fitnew.tip4", "fitnew.tip3"] as const).map((k) => (
            <li key={k} className="flex gap-2">
              <span className="text-violet-400">✓</span>
              {t(k)}
            </li>
          ))}
        </ul>
      </div>

      {/* 올리기 전에: 내 사진이 어떻게 처리되는지 */}
      <PhotoPrivacyCard agreed={agreed} onAgree={agree} attention={needAgree} />


      {/* 업로드 영역 */}
      <div
        onClick={pickPhoto}
        className={`rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition min-h-72 ${savedPath ? "mb-2" : "mb-6"} ${
          preview ? "border-violet-300 bg-violet-50" : "border-gray-200 hover:border-violet-300 hover:bg-violet-50"
        }`}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt={t("alt.myPhoto")} className="max-h-80 object-contain rounded-xl" />
        ) : loadingLast ? (
          <span className="w-8 h-8 border-2 border-violet-300 border-t-transparent rounded-full animate-spin" />
        ) : (
          <div className="text-center py-12">
            <p className="text-4xl mb-3">🧍</p>
            <p className="text-sm font-medium text-gray-600">{t("fitnew.uploadPrompt")}</p>
            <p className="text-xs text-gray-400 mt-1">{t("fitnew.formats")}</p>
          </div>
        )}
      </div>

      {savedPath && (
        <div className="mb-6">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500">✓ {t("fitnew.savedPhoto")}</span>
            <button onClick={pickPhoto} className="font-semibold text-violet-600 underline underline-offset-2">
              {t("fitnew.changePhoto")}
            </button>
          </div>
          <button
            onClick={handleDeletePhotos}
            disabled={deletingPhotos}
            className="mt-2 text-xs text-gray-400 underline underline-offset-2 disabled:opacity-50"
          >
            🗑️ {t("photo.delete")}
          </button>
        </div>
      )}
      {photoMsg && <p className="-mt-4 mb-6 text-xs text-gray-500">{photoMsg}</p>}

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFile}
        className="hidden"
      />

      {/* 남은 이용권 */}
      {status && pass && (
        <div className="mb-4 rounded-2xl border border-gray-100 bg-white px-4 py-3 text-sm text-gray-600">
          {PASS_LABELS[pass.kind].emoji} {t(PASS_LABELS[pass.kind].name)}{" "}
          {needFit ? (
            <b className="text-gray-400">{t("pass.usedUp")}</b>
          ) : (
            <b className="text-violet-600">{status.free_left}{t("unit.left")}</b>
          )}
        </div>
      )}

      {/* 이용권을 다 쓴 경우: ① Pi 유료 이용권 ② FIT 무료 보상 — 서로 다른 칸으로 나눠 보여줌 */}
      {status && needFit && !soldOut && canBuy && (
        <PiPassOffer
          className="mb-3"
          price={status.pi_price}
          tryOns={status.pi_tryons}
          bonus={status.pi_bonus}
          onBought={refreshStatus}
        />
      )}
      {status && needFit && !soldOut && status.pass_mode === "pi" && status.pi_bought_today && (
        <p className="mb-3 rounded-2xl bg-gray-50 px-4 py-3 text-xs text-gray-500">{t("pass.pi_daily.tomorrow")}</p>
      )}

      {status && needFit && !soldOut && (
        <div className="mb-4 rounded-2xl border border-fuchsia-100 bg-fuchsia-50 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-fuchsia-800">{t("fit.boxTitle")}</p>
            <span className="shrink-0 text-xs text-fuchsia-700">
              💎 <b>{status.balance}</b> FIT
            </span>
          </div>
          <p className="mt-1 text-[11px] text-fuchsia-600/80">{t("fit.freeNote")}</p>
          <p className="mt-2 text-sm text-fuchsia-700">
            {enoughFit ? (
              <>{t("fitnew.needFitEnough", { cost: status.fit_cost })}</>
            ) : (
              <>
                {t("fitnew.needFitShort", { cost: status.fit_cost })}{" "}
                <Link href="/home" className="underline font-semibold">{t("fitnew.earnFit")}</Link>
              </>
            )}
          </p>
        </div>
      )}

      {soldOut && (
        <div className="mb-4 rounded-2xl bg-gray-100 px-4 py-3 text-sm text-gray-600">
          {t("tryon.soldOut")}
        </div>
      )}

      {error && (
        <p className="mb-4 text-sm text-red-500 bg-red-50 rounded-xl px-4 py-3">{error}</p>
      )}

      <button
        onClick={handleSubmit}
        disabled={isPending || shrinking || !preview || soldOut || (needFit && !enoughFit)}
        className="w-full py-4 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-semibold rounded-2xl disabled:opacity-50 transition shadow-md text-base"
      >
        {isPending
          ? t("fitnew.pending")
          : needFit && status
            ? t("fitnew.useFit", { cost: status.fit_cost })
            : t("fitnew.start")}
      </button>
      {needFit && enoughFit && !soldOut && (
        <p className="mt-2 text-center text-xs text-gray-400">{t("fitnew.refundNote")}</p>
      )}
    </div>
  );
}

export default function FittingNewPage() {
  return (
    <Suspense>
      <FittingNewInner />
    </Suspense>
  );
}
