import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { approvePiPayment, completePiPayment, resolveIncompletePiPayment } from "@/lib/pi/payments";

// Pi 결제 서버 처리 (로그인한 사용자 본인 결제만)
// body: { action: "approve" | "complete" | "incomplete", paymentId, txid? }
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const action = body?.action;
  const paymentId = typeof body?.paymentId === "string" ? body.paymentId : "";
  const txid = typeof body?.txid === "string" ? body.txid : "";
  if (!paymentId || paymentId.length > 200) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  try {
    const r =
      action === "approve"
        ? await approvePiPayment(user.id, paymentId)
        : action === "complete"
          ? await completePiPayment(user.id, paymentId, txid)
          : action === "incomplete"
            ? await resolveIncompletePiPayment(user.id, paymentId)
            : ({ ok: false, error: "bad_action", status: 400 } as const);

    if (!r.ok) {
      console.error(`[pi-pay] ${action} 거절`, paymentId, r.error);
      return NextResponse.json({ error: r.error }, { status: r.status ?? 400 });
    }
    return NextResponse.json({ ok: true, status: r.status });
  } catch (e) {
    console.error(`[pi-pay] ${action} 실패`, paymentId, e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
