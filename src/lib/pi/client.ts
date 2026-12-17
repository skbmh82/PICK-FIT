"use client";

import { PI_SANDBOX, PI_SCOPES } from "./config";

// Pi SDK 최소 타입 (https://sdk.minepi.com/pi-sdk.js)
type AuthResult = {
  accessToken: string;
  user: { uid: string; username?: string };
};
type PiPayment = { identifier: string; transaction?: { txid: string } | null };
type PiSdk = {
  init: (opts: { version: string; sandbox?: boolean }) => void;
  createPayment: (
    data: { amount: number; memo: string; metadata: Record<string, unknown> },
    callbacks: {
      onReadyForServerApproval: (paymentId: string) => void;
      onReadyForServerCompletion: (paymentId: string, txid: string) => void;
      onCancel: (paymentId: string) => void;
      onError: (error: Error, payment?: PiPayment) => void;
    },
  ) => void;
  authenticate: (
    scopes: string[],
    onIncompletePaymentFound: (payment: PiPayment) => void,
  ) => Promise<AuthResult>;
  // 네이티브 유틸 (Pi Browser 전용, 없으면 undefined)
  openUrlInSystemBrowser?: (url: string) => Promise<unknown>;
};

// Pi Browser 안에서 주소를 휴대폰 기본 브라우저로 열기 (iframe이라 새 탭·다운로드가 막힘)
export async function openInSystemBrowser(url: string): Promise<boolean> {
  try {
    const Pi = await loadPi();
    if (typeof Pi.openUrlInSystemBrowser !== "function") return false;
    await Pi.openUrlInSystemBrowser(url);
    return true;
  } catch {
    return false;
  }
}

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
  let incomplete: PiPayment | null = null;
  try {
    const Pi = await loadPi();
    const auth = await Promise.race([
      Pi.authenticate([...PI_SCOPES], (p) => {
        incomplete = p; // 로그인 세션이 생긴 뒤 서버로 넘김
      }),
      new Promise<never>((_, rej) =>
        setTimeout(() => rej(new Error("timeout")), timeoutMs),
      ),
    ]);
    const res = await fetch("/api/auth/pi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // ref: 초대 링크(/i/코드 → /login?ref=코드)로 들어온 경우 — 쿠키가 막힌 환경 대비
      body: JSON.stringify({
        accessToken: auth.accessToken,
        ref: new URLSearchParams(location.search).get("ref") ?? undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error ?? "server" };
    if (incomplete) await resolveIncomplete(incomplete);
    return { ok: true, isNew: !!data.isNew };
  } catch (e) {
    return { ok: false, error: (e as Error).message || "unknown" };
  }
}

// ── 결제 (사용자 → 앱) ──

async function payApi(body: Record<string, string>) {
  const res = await fetch("/api/pi/payments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "server");
  return data as { ok: true; status: string };
}

// 끝나지 않은 예전 결제: 서버가 완료하거나 취소 (안 하면 새 결제가 막힘)
async function resolveIncomplete(p: PiPayment) {
  try {
    await payApi({ action: "incomplete", paymentId: p.identifier });
  } catch (e) {
    console.error("[pi] 미완료 결제 처리 실패", e);
  }
}

// 결제 전에 이번 화면에서 Pi 인증을 한 번 해 둬야 함 (payments 권한)
let authed: Promise<void> | null = null;
function ensureAuth(Pi: PiSdk) {
  if (!authed) {
    authed = Pi.authenticate([...PI_SCOPES], (p) => {
      void resolveIncomplete(p);
    }).then(
      () => undefined,
      (e) => {
        authed = null;
        throw e;
      },
    );
  }
  return authed;
}

export type BuyResult = { ok: true } | { ok: false; error: "cancelled" | "failed" | "not_pi_browser" | "limit" };

// 오늘의 이용권 결제: 금액·상품은 서버에서 다시 검증함
export async function buyDailyPass(amount: number, memo: string): Promise<BuyResult> {
  if (!PI_SANDBOX && !isPiBrowser()) return { ok: false, error: "not_pi_browser" };
  try {
    const Pi = await loadPi();
    await ensureAuth(Pi);
    return await new Promise<BuyResult>((resolve) => {
      Pi.createPayment(
        { amount, memo, metadata: { product: "daily_pass" } },
        {
          onReadyForServerApproval: (paymentId) => {
            payApi({ action: "approve", paymentId }).catch((e) => {
              console.error("[pi] 승인 실패", e);
              resolve({ ok: false, error: (e as Error).message === "daily_limit" ? "limit" : "failed" });
            });
          },
          onReadyForServerCompletion: (paymentId, txid) => {
            payApi({ action: "complete", paymentId, txid }).then(
              () => resolve({ ok: true }),
              (e) => {
                console.error("[pi] 완료 처리 실패", e);
                resolve({ ok: false, error: "failed" });
              },
            );
          },
          onCancel: () => resolve({ ok: false, error: "cancelled" }),
          onError: (e, payment) => {
            console.error("[pi] 결제 오류", e);
            if (payment) void resolveIncomplete(payment);
            resolve({ ok: false, error: "failed" });
          },
        },
      );
    });
  } catch (e) {
    console.error("[pi] 결제 시작 실패", e);
    return { ok: false, error: "failed" };
  }
}