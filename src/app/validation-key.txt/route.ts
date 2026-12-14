// Pi 개발자 콘솔 도메인 인증: {frontend_url}/validation-key.txt 가 앱의 검증 키와 일치해야 함
// 키는 코드에 넣지 않고 Vercel 환경변수 PI_VALIDATION_KEY 로 관리
export function GET() {
  const key = process.env.PI_VALIDATION_KEY?.trim();
  if (!key) return new Response("Not found", { status: 404 });
  return new Response(key, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
