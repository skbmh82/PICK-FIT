// 서버 전용: Pi 결제(사용자 → 앱) 승인·완료·미완료 처리
// 금액·상품·사용자는 모두 서버 기준으로 검증하고, 이용권은 '완료'가 확인된 뒤 정확히 한 번만 지급
import { supabaseAdmin } from "@/lib/supabase/admin";
import { REWARDS } from "@/lib/rewards/config";
import {
  piApprovePayment,
  piCancelPayment,
  piCompletePayment,
  piGetPayment,
  type PiPaymentDTO,
} from "./server";

export const DAILY_PASS = "daily_pass";

type Result = { ok: true; status: string } | { ok: false; error: string; status?: number };

// 이번 결제로 받을 피팅 횟수: 기본 + (완료된 결제가 한 번도 없으면 첫 구매 보너스)
export async function passTryOnsFor(userId: string): Promise<number> {
  const { count } = await supabaseAdmin
    .from("pi_payments")
    .select("payment_id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "completed");
  return REWARDS.piPassTryOns + ((count ?? 0) === 0 ? REWARDS.piFirstBonus : 0);
}

async function getPiUid(userId: string): Promise<string | null> {
  const { data } = await supabaseAdmin.from("users").select("pi_uid").eq("id", userId).single();
  return data?.pi_uid ?? null;
}

// 결제 내용이 우리 상품·가격·사용자와 맞는지
function validate(p: PiPaymentDTO, piUid: string): string | null {
  if (p.user_uid !== piUid) return "user_mismatch";
  if (p.direction && p.direction !== "user_to_app") return "wrong_direction";
  if (p.metadata?.product !== DAILY_PASS) return "wrong_product";
  if (Math.abs(Number(p.amount) - REWARDS.piPassPrice) > 1e-9) return "wrong_amount";
  if (p.status.cancelled || p.status.user_cancelled) return "cancelled";
  return null;
}

// onReadyForServerApproval
export async function approvePiPayment(userId: string, paymentId: string): Promise<Result> {
  const piUid = await getPiUid(userId);
  if (!piUid) return { ok: false, error: "no_pi_account", status: 403 };

  const p = await piGetPayment(paymentId);
  const bad = validate(p, piUid);
  if (bad) return { ok: false, error: bad, status: 400 };

  // 결제 ID를 먼저 저장 (같은 ID를 다른 사용자가 쓰지 못하게)
  const { data: existing } = await supabaseAdmin
    .from("pi_payments")
    .select("user_id, status")
    .eq("payment_id", paymentId)
    .maybeSingle();
  if (existing && existing.user_id !== userId) return { ok: false, error: "payment_owner_mismatch", status: 403 };
  if (!existing) {
    // 1인 하루 구매 횟수 제한 (KST): 넘으면 Pi 결제 자체를 취소
    const { data: kst } = await supabaseAdmin.rpc("kst_today");
    const { count } = await supabaseAdmin
      .from("pi_payments")
      .select("payment_id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "completed")
      .eq("day", kst);
    if ((count ?? 0) >= REWARDS.piPassPerDay) {
      await piCancelPayment(paymentId).catch((e) => console.error("[pi] 한도 초과 결제 취소 실패", e));
      return { ok: false, error: "daily_limit", status: 409 };
    }

    const { error } = await supabaseAdmin.from("pi_payments").insert({
      payment_id: paymentId,
      user_id: userId,
      pi_uid: piUid,
      product: DAILY_PASS,
      amount: p.amount,
      tryons: await passTryOnsFor(userId),
      status: "approved",
    });
    if (error && error.code !== "23505") return { ok: false, error: "db_insert_failed", status: 500 };
  }

  if (!p.status.developer_approved) await piApprovePayment(paymentId);
  return { ok: true, status: "approved" };
}

// onReadyForServerCompletion (또는 미완료 결제 이어서 처리)
export async function completePiPayment(userId: string, paymentId: string, txid: string): Promise<Result> {
  const piUid = await getPiUid(userId);
  if (!piUid) return { ok: false, error: "no_pi_account", status: 403 };

  const p = await piGetPayment(paymentId);
  const bad = validate(p, piUid);
  if (bad) return { ok: false, error: bad, status: 400 };
  if (!p.transaction?.txid || p.transaction.txid !== txid) return { ok: false, error: "txid_mismatch", status: 400 };

  const { data: row } = await supabaseAdmin
    .from("pi_payments")
    .select("user_id, status, tryons")
    .eq("payment_id", paymentId)
    .maybeSingle();
  if (row && row.user_id !== userId) return { ok: false, error: "payment_owner_mismatch", status: 403 };
  if (row?.status === "completed") return { ok: true, status: "completed" }; // 이미 지급됨

  if (!row) {
    // 승인 단계 기록이 없으면 (미완료 결제 복구 등) 지금 저장
    await supabaseAdmin.from("pi_payments").insert({
      payment_id: paymentId,
      user_id: userId,
      pi_uid: piUid,
      product: DAILY_PASS,
      amount: p.amount,
      tryons: await passTryOnsFor(userId),
      status: "approved",
    });
  }

  if (!p.status.developer_completed) await piCompletePayment(paymentId, txid);

  // 지급: approved → completed 로 한 번만 바뀜 (그날 KST 날짜의 이용권)
  const { data: kst } = await supabaseAdmin.rpc("kst_today");
  const { error } = await supabaseAdmin
    .from("pi_payments")
    .update({ status: "completed", txid, day: kst, completed_at: new Date().toISOString() })
    .eq("payment_id", paymentId)
    .eq("status", "approved");
  if (error) return { ok: false, error: "db_update_failed", status: 500 };
  return { ok: true, status: "completed" };
}

// onIncompletePaymentFound: 블록체인 거래가 있으면 완료 처리, 없으면 취소해서 다음 결제가 막히지 않게
export async function resolveIncompletePiPayment(userId: string, paymentId: string): Promise<Result> {
  const piUid = await getPiUid(userId);
  if (!piUid) return { ok: false, error: "no_pi_account", status: 403 };
  const p = await piGetPayment(paymentId);
  if (p.user_uid !== piUid) return { ok: false, error: "user_mismatch", status: 403 };

  if (p.transaction?.txid) return completePiPayment(userId, paymentId, p.transaction.txid);

  if (!p.status.cancelled && !p.status.user_cancelled) {
    await piCancelPayment(paymentId);
  }
  await supabaseAdmin
    .from("pi_payments")
    .update({ status: "cancelled" })
    .eq("payment_id", paymentId)
    .eq("status", "approved");
  return { ok: true, status: "cancelled" };
}
