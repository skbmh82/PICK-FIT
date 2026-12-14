// 서버 전용 (API Route에서만 import)
const PI_API = "https://api.minepi.com/v2";

export type PiMe = { uid: string; username: string | null };

// 클라이언트가 보낸 access token을 Pi 서버에 직접 확인 (클라이언트가 주는 uid는 믿지 않음)
// /me 는 사용자 토큰(Bearer)만 필요하고 서버 API Key는 필요 없음
export async function verifyPiAccessToken(
  accessToken: string,
): Promise<PiMe | null> {
  if (!accessToken || accessToken.length > 4096) return null;
  try {
    const res = await fetch(`${PI_API}/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    // 문서상 응답이 평평한 형태({uid})와 중첩 형태({user:{uid}}) 두 가지로 적혀 있어 둘 다 처리
    const u = data?.uid ? data : data?.user;
    if (!u?.uid || typeof u.uid !== "string") return null;
    return {
      uid: u.uid,
      username: typeof u.username === "string" ? u.username : null,
    };
  } catch (e) {
    console.error("[pi] /me 확인 실패", e);
    return null;
  }
}

// ── Pi Platform API (서버 API Key 필요: PI_NETWORK_API_KEY, 서버 환경변수로만) ──
export type PiPaymentDTO = {
  identifier: string;
  user_uid: string;
  amount: number;
  memo: string;
  metadata: Record<string, unknown> | null;
  direction?: string;
  network?: string;
  status: {
    developer_approved: boolean;
    transaction_verified: boolean;
    developer_completed: boolean;
    cancelled: boolean;
    user_cancelled: boolean;
  };
  transaction: { txid: string; verified: boolean; _link: string } | null;
};

async function piServerApi<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const key = process.env.PI_NETWORK_API_KEY;
  if (!key) throw new Error("PI_NETWORK_API_KEY is not set");
  const res = await fetch(`${PI_API}${path}`, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Key ${key}`, "Content-Type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Pi API ${init?.method ?? "GET"} ${path} → ${res.status} ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

export const piGetPayment = (id: string) => piServerApi<PiPaymentDTO>(`/payments/${encodeURIComponent(id)}`);
export const piApprovePayment = (id: string) =>
  piServerApi<PiPaymentDTO>(`/payments/${encodeURIComponent(id)}/approve`, { method: "POST" });
export const piCompletePayment = (id: string, txid: string) =>
  piServerApi<PiPaymentDTO>(`/payments/${encodeURIComponent(id)}/complete`, { method: "POST", body: { txid } });
export const piCancelPayment = (id: string) =>
  piServerApi<PiPaymentDTO>(`/payments/${encodeURIComponent(id)}/cancel`, { method: "POST" });
