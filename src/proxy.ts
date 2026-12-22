import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseCookieOptions } from "@/lib/supabase/cookie-options";

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: supabaseCookieOptions,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // 인증 불필요 경로 (/api/cleanup은 로그인 대신 CRON_SECRET으로 자체 인증)
  const publicPaths = [
    "/login",
    "/signup",
    "/auth/callback",
    "/i/",
    "/samples/", // 샘플 옷 이미지 — AI 서버(Replicate)가 로그인 없이 내려받음
    "/privacy",
    "/terms",
    "/api/cleanup",
    "/api/tryon/webhook", // Replicate 완료 알림 — 내용은 믿지 않고 Replicate에 직접 다시 조회
    "/validation-key.txt",
    "/api/auth/pi",
  ];
  const isPublic = publicPaths.some((p) => pathname.startsWith(p));

  // 배포 환경: 이메일 가입 화면 없음 (Pi 로그인만)
  if (process.env.NODE_ENV === "production" && pathname.startsWith("/signup")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (!user && !isPublic) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (user && (pathname === "/login" || pathname === "/signup")) {
    return NextResponse.redirect(new URL("/home", request.url));
  }

  return supabaseResponse;
}

export const config = {
  // samples/: 공개 샘플 이미지 — 로그인 확인이 필요 없어 서버를 거치지 않게 제외
  matcher: ["/((?!_next/static|_next/image|favicon.ico|samples/|.*\\.svg).*)"],
};
