import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { failTryOn } from "@/lib/rewards/server";
import { getT } from "@/lib/i18n/server";
import { signUrl, signUrls } from "@/lib/storage";
import { fitToThreeFour } from "@/lib/tryon/fit34";
import Replicate from "replicate";
import { NextRequest, NextResponse } from "next/server";

const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

// 예측 생성 (즉시 반환 — 블로킹 없음)
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { t } = await getT();

  const { tryOnId, userImageUrl, garmentImageUrl } = await request.json();

  const { data: tryOn } = await supabase
    .from("try_ons")
    .select("status, result_url, prediction_id, created_at, garments(category)")
    .eq("id", tryOnId)
    .eq("user_id", user.id)
    .single();

  if (!tryOn) return NextResponse.json({ error: t("err.tryonNotFound") }, { status: 404 });

  // 중복 실행 방지: pending 상태일 때만 새 예측 생성 (새로고침·뒤로가기로 다시 열려도 과금 없음)
  if (tryOn.status === "done") {
    return NextResponse.json({ status: "done", resultUrl: await signUrl(tryOn.result_url, user.id) });
  }
  if (tryOn.status === "failed") {
    return NextResponse.json({ error: t("tryon.prevFailed") }, { status: 409 });
  }
  if (tryOn.status === "processing") {
    // 이미 실행 중 → 기존 예측을 이어서 폴링
    if (tryOn.prediction_id) return NextResponse.json({ predictionId: tryOn.prediction_id });
    // 예측 ID가 아직 없음: 다른 요청이 생성 중이면 잠시 후 재요청, 3분 넘게 멈춰 있으면 실패 처리
    const stuck = Date.now() - new Date(tryOn.created_at).getTime() > 3 * 60 * 1000;
    if (!stuck) return NextResponse.json({ status: "starting" }, { status: 202 });
    await failTryOn(user.id, tryOnId);
    return NextResponse.json({ error: t("tryon.stuck") }, { status: 409 });
  }

  // 버킷이 비공개 → AI가 받을 수 있게 새로 서명 (본인 파일이 아니면 null → 거부)
  const [humanImg, garmImg] = await signUrls([userImageUrl, garmentImageUrl], user.id);
  if (!humanImg || !garmImg) {
    return NextResponse.json({ error: t("err.noImages") }, { status: 400 });
  }

  // pending → processing 원자적 전환: 동시에 두 요청이 와도 한 쪽만 통과
  const { data: claimed } = await supabaseAdmin
    .from("try_ons")
    .update({ status: "processing" })
    .eq("id", tryOnId)
    .eq("user_id", user.id)
    .eq("status", "pending")
    .select("id");

  if (!claimed?.length) {
    return NextResponse.json({ status: "starting" }, { status: 202 });
  }

  // 카테고리 → IDM-VTON category 매핑
  const rawCategory = (tryOn.garments as { category?: string } | null)?.category ?? "top";
  const categoryMap: Record<string, string> = {
    top:    "upper_body",
    outer:  "upper_body",
    bottom: "lower_body",
    dress:  "dresses",
    etc:    "upper_body",
  };
  const idmCategory = categoryMap[rawCategory] ?? "upper_body";

  // AI가 끝나면 Replicate가 서버에 알려줌 → 사용자가 화면을 떠나도 결과를 저장 (api/tryon/webhook)
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const webhook = host ? { webhook: `https://${host}/api/tryon/webhook`, webhook_events_filter: ["completed" as const] } : {};

  // 사진을 3:4로 맞춰 보냄 (찌그러짐 방지). 실패하면 원본 주소 + 모델 자체 자르기로 대체
  const [human34, garm34] = await Promise.all([fitToThreeFour(humanImg), fitToThreeFour(garmImg)]);

  const maxAttempts = 4;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const prediction = await replicate.predictions.create({
        version: "0513734a452173b8173e907e3a59d19a36266e55b48528559432bd21c7d7e985",
        input: {
          human_img: human34 ?? humanImg,
          garm_img: garm34 ?? garmImg,
          garment_des: idmCategory === "lower_body" ? "pants/skirt" : idmCategory === "dresses" ? "dress" : "top/jacket",
          category: idmCategory,
          // 이 모델 버전의 옵션 이름은 crop/steps (예전 is_checked_crop/denoise_steps는 무시돼 왔음)
          // 3:4로 맞춘 경우 자르지 않음, 대체 경로(원본 주소)일 때만 모델이 3:4로 잘라 처리
          crop: !human34,
          steps: 40,
          seed: 42,
        },
        ...webhook,
      });
      await supabaseAdmin.from("try_ons").update({ prediction_id: prediction.id }).eq("id", tryOnId).eq("user_id", user.id);
      return NextResponse.json({ predictionId: prediction.id });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`[tryon] attempt=${attempt} category=${idmCategory} error:`, msg);
      const is429 = msg.includes("429") || msg.toLowerCase().includes("rate limit") || msg.toLowerCase().includes("too many");
      if (is429 && attempt < maxAttempts - 1) {
        const wait = (attempt + 1) * 15000;
        console.log(`[tryon] Replicate 429 — ${wait / 1000}초 후 재시도 (${attempt + 1}/${maxAttempts - 1})`);
        await new Promise((r) => setTimeout(r, wait));
        continue;
      }
      await failTryOn(user.id, tryOnId);
      return NextResponse.json({ error: msg }, { status: 500 });
    }
  }
  await failTryOn(user.id, tryOnId);
  return NextResponse.json({ error: t("tryon.busy") }, { status: 500 });
}
