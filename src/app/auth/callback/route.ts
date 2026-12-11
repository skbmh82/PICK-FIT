import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { attachReferralFromCookie } from "@/lib/rewards/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (data.user) await attachReferralFromCookie(data.user.id);
      return NextResponse.redirect(`${origin}/home`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
