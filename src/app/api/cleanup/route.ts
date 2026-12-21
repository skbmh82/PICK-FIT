import { supabaseAdmin } from "@/lib/supabase/admin";
import { listAll, pathFromPublicUrl, removeFiles, storageUrl, type StorageItem } from "@/lib/storage";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 300;

const DAY = 24 * 60 * 60 * 1000;
const PAGE = 1000;

// Vercel Cron: 매일 03:00 UTC(한국 낮 12시) 실행 (vercel.json 참고)
// - 피팅 결과: 30일 후 삭제 (Pro 플랜은 보존)
// - 전신 사진: 플랜과 관계없이 30일 후 삭제 (개인정보처리방침 고지 내용)
// - 옷 사진: 옷장에 없는 파일만 하루 뒤 삭제
// ?dry=1 이면 지우지 않고 대상 목록만 돌려준다
export async function GET(request: NextRequest) {
  // CRON_SECRET이 비어 있으면 "Bearer undefined"로 통과되는 것을 막음
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const dry = request.nextUrl.searchParams.get("dry") === "1";
  const cutoff = new Date(Date.now() - 30 * DAY);

  const proIds = await fetchAll<{ id: string }>("users", "id", (q) => q.eq("plan", "pro"));
  if (!proIds) return NextResponse.json({ error: "users query failed" }, { status: 500 });
  const pro = new Set(proIds.map((u) => u.id));

  const expired = await expireOldResults(cutoff, pro, dry);
  if (!expired) return NextResponse.json({ error: "try_ons query failed" }, { status: 500 });

  // DB 기록이 이미 없는 파일도 빠지지 않도록 저장소를 직접 훑는다
  const oldResults: string[] = [];
  const oldPersons: string[] = [];
  const garmentFiles: string[] = [];
  const dayAgo = new Date(Date.now() - DAY); // 링크 미리보기 후 아직 저장 전인 옷은 하루 기다림

  for (const folder of (await listAll("")).filter((f) => f.id === null)) {
    garmentFiles.push(...olderThan(await listAll(folder.name), folder.name, dayAgo));
    if (folder.name === "parsed") continue;

    const person = `${folder.name}/person`;
    oldPersons.push(...olderThan(await listAll(person), person, cutoff));
    if (!pro.has(folder.name)) {
      const results = `${folder.name}/results`;
      oldResults.push(...olderThan(await listAll(results), results, cutoff));
    }
  }
  const unusedGarments = await filterUnused(garmentFiles);

  if (dry) {
    return NextResponse.json({ dry, expired: expired.done, oldResults, oldPersons, unusedGarments });
  }

  const summary = {
    expired: expired.done,
    expireFailed: expired.failed,
    resultFiles: await removeFiles(oldResults),
    personFiles: await removeFiles(oldPersons),
    garmentFiles: await removeFiles(unusedGarments),
  };
  console.log("[cleanup]", JSON.stringify(summary));
  return NextResponse.json(summary);
}

// 30일 지난 결과: 파일이 지워진 것만 "기간 만료"로 표시. 실패하면 그대로 두어 다음 날 다시 시도
async function expireOldResults(cutoff: Date, pro: Set<string>, dry: boolean) {
  const { data, error } = await supabaseAdmin
    .from("try_ons")
    .select("id, result_url, user_id")
    .eq("status", "done")
    .lt("created_at", cutoff.toISOString())
    .not("result_url", "is", null)
    .order("created_at");
  if (error) {
    console.error("[cleanup] try_ons query failed:", error.message);
    return null;
  }

  let done = 0;
  let failed = 0;
  for (const item of data ?? []) {
    if (pro.has(item.user_id)) continue;
    if (dry) {
      done++;
      continue;
    }

    const path = pathFromPublicUrl(item.result_url);
    if (path) {
      const { error: removeError } = await supabaseAdmin.storage.from("garments").remove([path]);
      if (removeError) {
        console.error("[cleanup] result remove failed:", item.id, removeError.message);
        failed++;
        continue;
      }
    }

    const { error: updateError } = await supabaseAdmin
      .from("try_ons")
      .update({ result_url: null, status: "expired" })
      .eq("id", item.id);
    if (updateError) {
      console.error("[cleanup] try_on update failed:", item.id, updateError.message);
      failed++;
    } else done++;
  }
  return { done, failed };
}

function olderThan(items: StorageItem[], prefix: string, limit: Date): string[] {
  return items
    .filter((f) => f.id !== null && f.created_at && new Date(f.created_at) < limit)
    .map((f) => `${prefix}/${f.name}`);
}

// 어느 옷장에도 없는 옷 사진만 고른다. 옷장 조회가 실패하면 아무것도 지우지 않음
async function filterUnused(files: string[]): Promise<string[]> {
  if (files.length === 0) return [];
  const rows = await fetchAll<{ image_url: string }>("garments", "id, image_url");
  if (!rows) return [];
  const urls = new Set(rows.map((r) => r.image_url));
  const paths = new Set(rows.map((r) => pathFromPublicUrl(r.image_url)));
  return files.filter((f) => !paths.has(f) && !urls.has(storageUrl(f)));
}

// 1,000행 제한을 넘어 전부 조회. 도중에 실패하면 null (일부만 보고 지우는 일을 막음)
async function fetchAll<T>(
  table: string,
  columns: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  refine: (q: any) => any = (q) => q,
): Promise<T[] | null> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await refine(supabaseAdmin.from(table).select(columns))
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) {
      console.error(`[cleanup] ${table} query failed:`, error.message);
      return null;
    }
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) return rows;
  }
}
