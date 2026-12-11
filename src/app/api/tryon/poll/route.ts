import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { failTryOn, completeReferral } from "@/lib/rewards/server";
import { getT } from "@/lib/i18n/server";
import { signUrl, storageUrl } from "@/lib/storage";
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
    const output = prediction.output;
    const replicateUrl = Array.isArray(output) ? String(output[0]) : String(output);

    // Replicate URL은 24시간 후 만료 → Supabase Storage에 영구 저장
    let resultUrl = replicateUrl;
    try {
      const imgRes = await fetch(replicateUrl);
      if (imgRes.ok) {
        const buffer = await imgRes.arrayBuffer();
        const path = `${user.id}/results/${tryOnId}.jpg`;
        const { error: uploadErr } = await supabaseAdmin.storage
          .from("garments")
          .upload(path, buffer, { contentType: "image/jpeg", upsert: true });
        if (!uploadErr) {
          resultUrl = storageUrl(path);
        } else {
          console.error("[poll] Storage upload failed:", uploadErr.message);
        }
      }
    } catch (e) {
      console.error("[poll] Image download failed:", e);
    }

    const { error: updateError } = await supabaseAdmin
      .from("try_ons")
      .update({ status: "done", result_url: resultUrl })
      .eq("id", tryOnId)
      .eq("user_id", user.id);

    if (updateError) console.error("[poll] DB update failed:", updateError.message);
    else await completeReferral(user.id); // 초대받은 사람의 첫 피팅 완료 → 초대 완료 처리 (대상 아니면 무시)

    return NextResponse.json({ status: "done", resultUrl: await signUrl(resultUrl, user.id) });
  }

  if (prediction.status === "failed" || prediction.status === "canceled") {
    await failTryOn(user.id, tryOnId);
    return NextResponse.json({ status: "failed", error: prediction.error ?? t("tryon.aiFailed") });
  }

  // starting | processing
  return NextResponse.json({ status: "processing" });
}
