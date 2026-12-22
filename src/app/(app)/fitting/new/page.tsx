"use client";

import { startTryOn, getLastPersonPhoto } from "@/lib/tryon/actions";
import { getMyFitStatus, type MyFitStatus } from "@/lib/rewards/actions";
import { PASS_LABELS, activePass } from "@/lib/rewards/config";
import BuyPassButton from "@/components/BuyPassButton";
import { shrinkImage } from "@/lib/image/shrink";
import { useT } from "@/lib/i18n/client";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "@/components/AppLink";
import { useEffect, useRef, useState, useTransition, Suspense } from "react";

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
        <p className="mt-3 pt-3 border-t border-violet-100 text-xs font-semibold text-violet-500">🔒 {t("fitnew.reassure")}</p>
      </div>

      {/* 업로드 영역 */}
      <div
        onClick={() => fileRef.current?.click()}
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
        <div className="mb-6 flex items-center justify-between text-xs">
          <span className="text-gray-500">✓ {t("fitnew.savedPhoto")}</span>
          <button onClick={() => fileRef.current?.click()} className="font-semibold text-violet-600 underline underline-offset-2">
            {t("fitnew.changePhoto")}
          </button>
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFile}
        className="hidden"
      />

      {/* 오늘 남은 피팅 / FIT */}
      {status && pass && (
        <div className="mb-4 flex items-center justify-between rounded-2xl border border-gray-100 bg-white px-4 py-3 text-sm">
          <span className="text-gray-600">
            {PASS_LABELS[pass.kind].emoji} {t(PASS_LABELS[pass.kind].name)}{" "}
            {needFit ? (
              <b className="text-gray-400">{t("pass.usedUp")}</b>
            ) : (
              <b className="text-violet-600">{status.free_left}{t("unit.left")}</b>
            )}
          </span>
          <span className="text-gray-600">
            💎 <b className="text-fuchsia-600">{status.balance}</b> FIT
          </span>
        </div>
      )}

      {status && needFit && !soldOut && canBuy && (
        <div className="mb-3 rounded-2xl border border-violet-100 bg-violet-50 px-4 py-3">
          <p className="mb-2 text-sm text-violet-700">
            {t("buy.offer", { price: status.pi_price, n: status.pi_tryons })}
          </p>
          <BuyPassButton price={status.pi_price} tryOns={status.pi_tryons} onBought={refreshStatus} />
        </div>
      )}

      {status && needFit && !soldOut && (
        <div className="mb-4 rounded-2xl bg-fuchsia-50 px-4 py-3 text-sm text-fuchsia-700">
          {enoughFit ? (
            <>{t("fitnew.needFitEnough", { cost: status.fit_cost })}</>
          ) : (
            <>
              {t("fitnew.needFitShort", { cost: status.fit_cost })}{" "}
              <Link href="/home" className="underline font-semibold">{t("fitnew.earnFit")}</Link>
            </>
          )}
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
