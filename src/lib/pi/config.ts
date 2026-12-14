// Pi 앱 공개 정보 (비밀값 아님)
// PiNet 주소: Pi Browser에서 앱을 여는 주소. 초대 링크 등 공유 링크는 이 주소 기준
export const PI_APP_URL = "https://apppickfit9533.pinet.com";

// 메인넷 앱이라 기본 sandbox=false. 로컬에서 Pi Sandbox로 테스트할 때만 NEXT_PUBLIC_PI_SANDBOX=true
export const PI_SANDBOX = process.env.NEXT_PUBLIC_PI_SANDBOX === "true";

// 로그인 시 요청하는 권한: 사용자 이름 + 결제 (결제 기능 붙일 때 다시 동의받지 않도록 미리 요청)
export const PI_SCOPES = ["username", "payments"] as const;
