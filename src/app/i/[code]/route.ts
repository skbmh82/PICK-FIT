import { NextRequest, NextResponse } from "next/server";
import { REF_COOKIE } from "@/lib/rewards/server";
import { supabaseCookieOptions } from "@/lib/supabase/cookie-options";

// 초대 링크: /i/{초대코드} → 코드를 쿠키에 저장하고 로그인 화면으로 (Pi 로그인 시 새 계정에 연결)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const valid = /^[a-z0-9]{4,32}$/i.test(code);
  // ?ref= : Pi Browser 밖에서 열린 경우 로그인 화면이 초대 링크를 그대로 안내할 수 있게
  const res = NextResponse.redirect(
    new URL(valid ? `/login?ref=${code.toLowerCase()}` : "/login", request.url),
  );
  if (valid) {
    res.cookies.set(REF_COOKIE, code.toLowerCase(), {
      httpOnly: true,
      // Pi Browser(pinet.com 안 iframe)에서도 전달되도록 배포 환경은 SameSite=None; Secure
      ...(supabaseCookieOptions ?? { sameSite: "lax" as const }),
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
  }
  return res;
}
