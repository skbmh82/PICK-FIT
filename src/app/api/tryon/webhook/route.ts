import { supabaseAdmin } from "@/lib/supabase/admin";
import { failTryOn } from "@/lib/rewards/server";
import { saveTryOnResult } from "@/lib/tryon/settle";
import Replicate from "replicate";
import { NextRequest, NextResponse } from "next/server";

const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

// Replicate 완료 알림 (예측 생성 시 webhook으로 등록, api/tryon 참고)
// 사용자가 결과 화면을 떠나도 결과 사진을 바로 저장한다. Replicate는 결과를 1시간 뒤 지움
// 보낸 내용은 믿지 않음: 예측 ID만 꺼내 우리 토큰으로 Replicate에 직접 다시 조회하고,
// 우리 DB에 연결된 예측일 때만 처리 → 위조 요청으로는 아무것도 바꿀 수 없음
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  const predictionId = typeof body?.id === "string" ? body.id : null;
  if (!predictionId || !/^[a-z0-9]{10,64}$/.test(predictionId)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const { data: tryOn } = await supabaseAdmin
    .from("try_ons")
    .select("id, user_id, status")
    .eq("prediction_id", predictionId)
    .maybeSingle();
  // 이미 끝났거나 모르는 예측 → 할 일 없음 (Replicate가 다시 보내지 않도록 200)
  if (!tryOn || (tryOn.status !== "processing" && tryOn.status !== "pending")) {
    return NextResponse.json({ ok: true });
  }

  let prediction;
  try {
    prediction = await replicate.predictions.get(predictionId);
  } catch (e) {
    console.error("[webhook] prediction get failed:", e);
    return NextResponse.json({ error: "retry" }, { status: 500 }); // Replicate가 다시 보냄
  }

  if (prediction.status === "succeeded") {
    await saveTryOnResult(tryOn.user_id, tryOn.id, prediction.output);
  } else if (prediction.status === "failed" || prediction.status === "canceled") {
    await failTryOn(tryOn.user_id, tryOn.id);
  }
  return NextResponse.json({ ok: true });
}
