import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getLang } from "@/lib/i18n/server";
import { isReason, joinReason, splitReason } from "@/lib/feedback/reasons";
import { NextRequest, NextResponse } from "next/server";

const MAX_LEN = 1000;
const DAILY_LIMIT = 10; // 한 사람이 하루에 보낼 수 있는 한마디 수 (도배 방지)

// 의견 보내기: { message } = 한마디, { tryOnId, rating(1|-1), reason?, message? } = 피팅 결과 평가
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const message =
    typeof body.message === "string" ? body.message.trim().slice(0, MAX_LEN) : "";
  const lang = await getLang();

  // ── "이 옷, 나랑 어울려요?" (피팅 하나당 1개, 다시 보내면 수정) ──
  if (body.tryOnId && body.suit !== undefined) {
    const suit = body.suit === 1 || body.suit === -1 ? body.suit : null;
    if (!suit || typeof body.tryOnId !== "string") {
      return NextResponse.json({ error: "bad_request" }, { status: 400 });
    }
    const { data: tryOn } = await supabase
      .from("try_ons")
      .select("id")
      .eq("id", body.tryOnId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!tryOn) return NextResponse.json({ error: "not_found" }, { status: 404 });

    const { data: existing } = await supabaseAdmin
      .from("feedback")
      .select("id")
      .eq("user_id", user.id)
      .eq("try_on_id", tryOn.id)
      .eq("kind", "suit")
      .maybeSingle();
    const { error } = existing
      ? await supabaseAdmin.from("feedback").update({ rating: suit }).eq("id", existing.id)
      : await supabaseAdmin
          .from("feedback")
          .insert({ user_id: user.id, kind: "suit", rating: suit, try_on_id: tryOn.id, lang });
    if (error) return NextResponse.json({ error: "failed" }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  // ── 피팅 결과 평가 (피팅 하나당 1개, 다시 보내면 수정) ──
  if (body.tryOnId) {
    const rating = body.rating === 1 || body.rating === -1 ? body.rating : null;
    if (!rating || typeof body.tryOnId !== "string") {
      return NextResponse.json({ error: "bad_request" }, { status: 400 });
    }
    const { data: tryOn } = await supabase
      .from("try_ons")
      .select("id")
      .eq("id", body.tryOnId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!tryOn) return NextResponse.json({ error: "not_found" }, { status: 404 });

    const row = { user_id: user.id, kind: "rating", rating, try_on_id: tryOn.id, lang };
    const { data: existing } = await supabaseAdmin
      .from("feedback")
      .select("id, message")
      .eq("user_id", user.id)
      .eq("try_on_id", tryOn.id)
      .eq("kind", "rating")
      .maybeSingle();
    // 이유는 👎일 때만. 새로 보낸 값이 없으면 앞서 저장한 이유·글을 유지
    const old = splitReason(existing?.message ?? null);
    const reason = rating === 1 ? null : isReason(body.reason) ? body.reason : old.reason;
    const saved = joinReason(reason, (message || old.text).slice(0, MAX_LEN - 20));
    const { error } = existing
      ? await supabaseAdmin.from("feedback").update({ rating, message: saved }).eq("id", existing.id)
      : await supabaseAdmin.from("feedback").insert({ ...row, message: saved });
    if (error) return NextResponse.json({ error: "failed" }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  // ── 한마디 ──
  if (message.length < 2) return NextResponse.json({ error: "too_short" }, { status: 400 });

  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count } = await supabaseAdmin
    .from("feedback")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("kind", "voice")
    .gte("created_at", since);
  if ((count ?? 0) >= DAILY_LIMIT) {
    return NextResponse.json({ error: "too_many" }, { status: 429 });
  }

  const { error } = await supabaseAdmin
    .from("feedback")
    .insert({ user_id: user.id, kind: "voice", message, lang });
  if (error) return NextResponse.json({ error: "failed" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
