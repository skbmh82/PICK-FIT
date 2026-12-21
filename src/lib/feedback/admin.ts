// 운영자 계정 (users.id) — Pi 사용자 이름은 바뀔 수 있어 id로 확인. 비밀값 아님.
// 서버에서만 사용: 화면(page)과 서버 액션 양쪽에서 반드시 확인할 것
const ADMIN_USER_IDS = ["bc2094d9-0dee-444f-9a2e-1afe9be6bd04"];

export function isAdmin(userId: string | null | undefined): boolean {
  return !!userId && ADMIN_USER_IDS.includes(userId);
}
