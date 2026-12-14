// Pi Browser는 우리 앱을 pinet.com 화면 안(iframe)에 띄움 → 브라우저 입장에선 "다른 사이트 안의 쿠키"
// 기본값(SameSite=Lax) 쿠키는 이런 상황에서 요청에 실리지 않아 탭을 옮기면 로그인이 풀림
// 배포 환경(https)에서는 SameSite=None; Secure 로 설정 (로컬 http 개발은 기본값 유지)
export const supabaseCookieOptions =
  process.env.NODE_ENV === "production"
    ? ({ sameSite: "none", secure: true } as const)
    : undefined;
