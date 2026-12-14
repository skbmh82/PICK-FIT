"use client";

import { PI_SANDBOX, PI_SCOPES } from "./config";

// Pi SDK 최소 타입 (https://sdk.minepi.com/pi-sdk.js)
type AuthResult = {
  accessToken: string;
  user: { uid: string; username?: string };
};
type PiSdk = {
  init: (opts: { version: string; sandbox?: boolean }) => void;
  authenticate: (
    scopes: string[],
    onIncompletePaymentFound: (payment: unknown) => void,
  ) => Promise<AuthResult>;
};

declare global {
  interface Window {
    Pi?: PiSdk;
  }
}

const SDK_URL = "https://sdk.minepi.com/pi-sdk.js";
let loading: Promise<PiSdk> | null = null;
let initialized = false;

// SDK를 한 번만 불러오고 Pi.init도 한 번만 실행
export function loadPi(): Promise<PiSdk> {
  if (loading) return loading;
  loading = new Promise<PiSdk>((resolve, reject) => {
    const ready = () => {
      if (!window.Pi) return reject(new Error("pi_sdk_missing"));
      if (!initialized) {
        window.Pi.init({ version: "2.0", sandbox: PI_SANDBOX });
        initialized = true;
      }
      resolve(window.Pi);
    };
    if (window.Pi) return ready();
    const s = document.createElement("script");
    s.src = SDK_URL;
    s.async = true;
    s.onload = ready;
    s.onerror = () => {
      loading = null;
      reject(new Error("pi_sdk_load_failed"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

// Pi Browser 여부 (밖에서는 Pi.authenticate가 응답 없이 멈춤)
export function isPiBrowser() {
  if (typeof window === "undefined") return false;
  return (
    /PiBrowser/i.test(navigator.userAgent) ||
    /\.pinet\.com$/.test(location.hostname) ||
    document.documentElement.classList.contains("pi-browser") ||
    // PiNet은 앱을 pinet.com 안(iframe)에 띄움
    (window.self !== window.top &&
      /pinet\.com|minepi\.com/.test(document.referrer))
  );
}

// 로그인: Pi 동의 → 토큰을 서버로 보내 확인·세션 발급
export async function piSignIn(
  timeoutMs = 60_000,
): Promise<{ ok: true; isNew: boolean } | { ok: false; error: string }> {
  try {
    const Pi = await loadPi();
    const auth = await Promise.race([
      Pi.authenticate([...PI_SCOPES], () => {
        // 미완료 결제 처리는 결제 기능을 붙일 때 서버로 넘김
      }),
      new Promise<never>((_, rej) =>
        setTimeout(() => rej(new Error("timeout")), timeoutMs),
      ),
    ]);
    const res = await fetch("/api/auth/pi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken: auth.accessToken }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error ?? "server" };
    return { ok: true, isNew: !!data.isNew };
  } catch (e) {
    return { ok: false, error: (e as Error).message || "unknown" };
  }
}
