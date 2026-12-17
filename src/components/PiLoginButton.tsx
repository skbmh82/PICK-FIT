"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { isPiBrowser, piSignIn } from "@/lib/pi/client";
import { PI_APP_URL, PI_SANDBOX } from "@/lib/pi/config";

const noop = () => () => {};

export default function PiLoginButton() {
  const { t } = useT();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  // 서버 렌더 땐 "Pi Browser"로 가정 (안내 문구 깜빡임 방지), 브라우저에서 실제 판별
  const inPi = useSyncExternalStore(
    noop,
    () => PI_SANDBOX || isPiBrowser(),
    () => true,
  );
  // 초대 링크로 들어왔으면(?ref=코드) 안내·복사 주소에도 초대 코드를 유지
  const ref = useSyncExternalStore(
    noop,
    () => new URLSearchParams(location.search).get("ref") ?? "",
    () => "",
  );
  const isAndroid = useSyncExternalStore(noop, () => /Android/i.test(navigator.userAgent), () => false);
  const openUrl = /^[a-z0-9]{4,32}$/i.test(ref) ? `${PI_APP_URL}/i/${ref.toLowerCase()}` : PI_APP_URL;
  // 안드로이드: Pi Browser 앱(패키지 pi.browser)으로 바로 열기
  const androidIntent = `intent://${openUrl.replace(/^https:\/\//, "")}#Intent;scheme=https;package=pi.browser;end`;

  async function onClick() {
    if (pending) return;
    setPending(true);
    setError("");
    const r = await piSignIn();
    if (r.ok) {
      router.replace("/home");
      router.refresh();
      return;
    }
    setPending(false);
    setError(r.error === "timeout" ? t("auth.pi.timeout") : t("auth.pi.fail"));
  }

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(openUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <div className="space-y-3">
      <button
        onClick={onClick}
        disabled={pending}
        className="w-full flex items-center justify-center gap-2 py-3.5 px-4 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-base font-semibold rounded-xl hover:from-violet-700 hover:to-fuchsia-700 disabled:opacity-60 transition"
      >
        <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-sm font-bold">
          π
        </span>
        {pending ? t("auth.pi.pending") : t("auth.pi.button")}
      </button>
      <p className="text-xs text-gray-400 text-center">{t("auth.pi.desc")}</p>

      {error && (
        <p className="text-sm text-red-500 bg-red-50 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {!inPi && (
        <div className="rounded-xl bg-amber-50 border border-amber-100 px-4 py-3 text-sm">
          <p className="font-semibold text-amber-800 mb-1">
            {t("auth.pi.notPiBrowser")}
          </p>
          {openUrl !== PI_APP_URL && (
            <p className="text-xs text-amber-800 mb-2">{t("auth.pi.inviteKept")}</p>
          )}
          {isAndroid && (
            <a
              href={androidIntent}
              className="block w-full text-center py-2.5 mb-2 rounded-lg bg-amber-500 text-white text-sm font-bold"
            >
              {t("auth.pi.openApp")}
            </a>
          )}
          <p className="text-xs text-amber-700 mb-2">
            {isAndroid ? t("auth.pi.copyHint") : t("auth.pi.openIn")}
          </p>
          <button
            onClick={copyUrl}
            className="w-full flex items-center justify-between gap-2 bg-white rounded-lg px-3 py-2 border border-amber-200"
          >
            <span className="text-xs text-gray-700 truncate">{openUrl}</span>
            <span className="text-xs font-semibold text-amber-700 shrink-0">
              {copied ? t("common.copied") : t("common.copy")}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
