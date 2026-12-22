import { createClient } from "@/lib/supabase/server";
import { failTryOn } from "@/lib/rewards/server";
import { saveTryOnResult } from "@/lib/tryon/settle";
import { getT } from "@/lib/i18n/server";
import { signUrl } from "@/lib/storage";
import Replicate from "replicate";
import { NextRequest, NextResponse } from "next/server";

const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

// 예측 상태 폴링
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const predictionId = searchParams.get("id");
  const tryOnId = searchParams.get("tryOnId");

  if (!predictionId || !tryOnId) {
    return NextResponse.json({ error: "Missing params" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { t } = await getT();

  // 본인 피팅이고 해당 예측이 연결된 경우만 처리
  const { data: tryOn } = await supabase
    .from("try_ons")
    .select("status, result_url, prediction_id")
    .eq("id", tryOnId)
    .eq("user_id", user.id)
    .single();

  if (!tryOn || tryOn.prediction_id !== predictionId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  // 이미 완료 → 다시 다운로드/업로드하지 않음
  if (tryOn.status === "done" && tryOn.result_url) {
    return NextResponse.json({ status: "done", resultUrl: await signUrl(tryOn.result_url, user.id) });
  }

  let prediction;
  try {
    prediction = await replicate.predictions.get(predictionId);
  } catch (e) {
    // 예측 조회 불가(만료 등) → 무한 폴링 대신 실패 처리
    console.error("[poll] prediction get failed:", e);
    await failTryOn(user.id, tryOnId);
    return NextResponse.json({ status: "failed", error: t("tryon.fetchFailed") });
  }

  if (prediction.status === "succeeded") {
    const resultUrl = await saveTryOnResult(user.id, tryOnId, prediction.output);
    if (!resultUrl) return NextResponse.json({ status: "failed", error: t("tryon.fetchFailed") });
    return NextResponse.json({ status: "done", resultUrl: await signUrl(resultUrl, user.id) });
  }

  if (prediction.status === "failed" || prediction.status === "canceled") {
    await failTryOn(user.id, tryOnId);
    return NextResponse.json({ status: "failed", error: prediction.error ?? t("tryon.aiFailed") });
  }

  // starting | processing
  return NextResponse.json({ status: "processing" });
}
