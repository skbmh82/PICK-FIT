import { NextRequest, NextResponse } from "next/server";
import { REF_COOKIE } from "@/lib/rewards/server";

// 초대 링크: /i/{초대코드} → 코드를 쿠키에 저장하고 가입 화면으로
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const res = NextResponse.redirect(new URL("/signup", request.url));
  if (/^[a-z0-9]{4,32}$/i.test(code)) {
    res.cookies.set(REF_COOKIE, code.toLowerCase(), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
  }
  return res;
}
