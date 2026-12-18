// 피팅 결과 저장 + 멈춘 피팅 정리
// 피팅 화면을 뒤로 가기로 떠나면 폴링이 멈춰 결과가 저장되지 않음 →
// 홈·내 피팅을 열 때 진행 중으로 남은 피팅을 확인해 결과를 저장하거나(성공) 이용권을 돌려줌(실패)
import Replicate from "replicate";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { failTryOn, completeReferral } from "@/lib/rewards/server";
import { storageUrl } from "@/lib/storage";

const replicate = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

const STUCK_MS = 3 * 60 * 1000;

// AI 결과를 Storage에 영구 저장하고 피팅을 완료 처리. 저장된 주소(또는 실패 시 원본 주소)를 반환
export async function saveTryOnResult(userId: string, tryOnId: string, output: unknown): Promise<string> {
  const replicateUrl = Array.isArray(output) ? String(output[0]) : String(output);

  // Replicate URL은 24시간 후 만료 → Supabase Storage에 영구 저장
  let resultUrl = replicateUrl;
  try {
    const imgRes = await fetch(replicateUrl);
    if (imgRes.ok) {
      const buffer = await imgRes.arrayBuffer();
      const path = `${userId}/results/${tryOnId}.jpg`;
      const { error: uploadErr } = await supabaseAdmin.storage
        .from("garments")
        .upload(path, buffer, { contentType: "image/jpeg", upsert: true });
      if (!uploadErr) resultUrl = storageUrl(path);
      else console.error("[tryon] Storage upload failed:", uploadErr.message);
    }
  } catch (e) {
    console.error("[tryon] Image download failed:", e);
  }

  const { error } = await supabaseAdmin
    .from("try_ons")
    .update({ status: "done", result_url: resultUrl })
    .eq("id", tryOnId)
    .eq("user_id", userId)
    .neq("status", "done");

  if (error) console.error("[tryon] DB update failed:", error.message);
  else await completeReferral(userId); // 초대받은 사람의 첫 피팅 완료 → 초대 완료 처리 (대상 아니면 무시)

  return resultUrl;
}

// 진행 중으로 남은 내 피팅 정리 (페이지 로드 시 호출). 바뀐 게 있으면 true
export async function settleStuckTryOns(userId: string): Promise<boolean> {
  const { data: rows } = await supabaseAdmin
    .from("try_ons")
    .select("id, status, prediction_id, created_at")
    .eq("user_id", userId)
    .in("status", ["pending", "processing"])
    .limit(10);
  if (!rows?.length) return false;

  let changed = false;
  await Promise.all(
    rows.map(async (r) => {
      const old = Date.now() - new Date(r.created_at).getTime() > STUCK_MS;
      try {
        if (r.prediction_id) {
          const p = await replicate.predictions.get(r.prediction_id);
          if (p.status === "succeeded") {
            await saveTryOnResult(userId, r.id, p.output);
            changed = true;
          } else if (p.status === "failed" || p.status === "canceled") {
            await failTryOn(userId, r.id);
            changed = true;
          }
          // starting | processing → 아직 진행 중, 그대로 둠
        } else if (old) {
          // 예측을 시작하기 전에 화면을 떠남 → 이용권 반환
          await failTryOn(userId, r.id);
          changed = true;
        }
      } catch (e) {
        console.error("[tryon] settle failed:", r.id, e);
        // 예측을 조회할 수 없는 오래된 피팅(만료 등) → 이용권 반환
        if (old) {
          await failTryOn(userId, r.id);
          changed = true;
        }
      }
    }),
  );
  return changed;
}
