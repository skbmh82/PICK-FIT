import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { verifyPiAccessToken } from "@/lib/pi/server";
import { attachReferralFromCookie } from "@/lib/rewards/server";

// Pi 로그인
// 1) 클라이언트의 Pi access token을 Pi 서버(/me)로 확인 → 진짜 uid·username
// 2) 그 uid의 PICK FIT 계정을 찾거나 만듦 (이메일 로그인 중이던 계정이면 그 계정에 Pi를 연결)
// 3) Supabase 세션 쿠키 발급 (관리자 매직링크 토큰을 서버에서 바로 검증 — 메일은 보내지 않음)
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const accessToken =
    typeof body?.accessToken === "string" ? body.accessToken : "";

  const me = await verifyPiAccessToken(accessToken);
  if (!me)
    return NextResponse.json({ error: "invalid_token" }, { status: 401 });

  const supabase = await createClient();

  // 이미 연결된 계정
  const { data: linked } = await supabaseAdmin
    .from("users")
    .select("id")
    .eq("pi_uid", me.uid)
    .maybeSingle();

  let userId = linked?.id as string | undefined;
  let isNew = false;

  if (!userId) {
    // 기존 이메일 계정으로 로그인한 상태면 그 계정에 Pi 연결 (기록·FIT 유지)
    const {
      data: { user: current },
    } = await supabase.auth.getUser();
    if (current) {
      const { data: row } = await supabaseAdmin
        .from("users")
        .select("pi_uid")
        .eq("id", current.id)
        .single();
      if (row && !row.pi_uid) userId = current.id;
    }
  }

  if (!userId) {
    // 새 계정: 실제 이메일은 받지 않음 (Pi 메인넷 기준: 불필요한 개인정보 수집 금지) → 내부용 주소
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: piEmail(me.uid),
      email_confirm: true,
      user_metadata: { pi_uid: me.uid, pi_username: me.username },
    });
    if (error || !data.user) {
      console.error("[pi-login] 계정 생성 실패", error);
      return NextResponse.json({ error: "create_failed" }, { status: 500 });
    }
    userId = data.user.id;
    isNew = true;
  }

  const { error: linkErr } = await supabaseAdmin
    .from("users")
    .update({ pi_uid: me.uid, pi_username: me.username })
    .eq("id", userId);
  if (linkErr) {
    console.error("[pi-login] Pi 연결 저장 실패", linkErr);
    return NextResponse.json({ error: "link_failed" }, { status: 500 });
  }

  // 세션 발급: 해당 계정의 이메일로 매직링크 토큰 생성 → 서버에서 바로 검증해 쿠키 설정
  const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(userId);
  const email = authUser.user?.email;
  if (!email)
    return NextResponse.json({ error: "no_account" }, { status: 500 });

  const { data: link, error: genErr } =
    await supabaseAdmin.auth.admin.generateLink({ type: "magiclink", email });
  if (genErr || !link.properties?.hashed_token) {
    console.error("[pi-login] 토큰 생성 실패", genErr);
    return NextResponse.json({ error: "session_failed" }, { status: 500 });
  }
  const { error: otpErr } = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: link.properties.hashed_token,
  });
  if (otpErr) {
    console.error("[pi-login] 세션 발급 실패", otpErr);
    return NextResponse.json({ error: "session_failed" }, { status: 500 });
  }

  if (isNew) {
    const ref = typeof body?.ref === "string" && /^[a-z0-9]{4,32}$/i.test(body.ref) ? body.ref.toLowerCase() : undefined;
    await attachReferralFromCookie(userId, ref);
  }

  return NextResponse.json({ ok: true, isNew });
}

function piEmail(uid: string) {
  return `pi-${uid.toLowerCase().replace(/[^a-z0-9-]/g, "")}@users.pick-fit.app`;
}
