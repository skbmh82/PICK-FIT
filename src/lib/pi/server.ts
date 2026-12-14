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
