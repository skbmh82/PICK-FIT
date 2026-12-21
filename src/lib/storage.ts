// 서버 전용 — Storage(garments 버킷) 목록 조회·삭제·서명 URL 도우미
import { supabaseAdmin } from "@/lib/supabase/admin";

const BUCKET = "garments";
const PAGE = 1000;

export type StorageItem = { name: string; id: string | null; created_at: string | null };

// 한 폴더의 모든 항목 (폴더는 id가 null)
export async function listAll(prefix: string): Promise<StorageItem[]> {
  const items: StorageItem[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .list(prefix, { limit: PAGE, offset, sortBy: { column: "name", order: "asc" } });
    if (error) {
      console.error(`[storage] list "${prefix}" failed:`, error.message);
      break;
    }
    items.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return items;
}

// 하위 폴더까지 모든 파일 경로
export async function listFilesRecursive(prefix: string): Promise<string[]> {
  const files: string[] = [];
  for (const item of await listAll(prefix)) {
    const path = `${prefix}/${item.name}`;
    if (item.id === null) files.push(...(await listFilesRecursive(path)));
    else files.push(path);
  }
  return files;
}

export async function removeFiles(paths: string[]): Promise<number> {
  let removed = 0;
  for (let i = 0; i < paths.length; i += 100) {
    const batch = paths.slice(i, i + 100);
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).remove(batch);
    if (error) console.error("[storage] remove failed:", error.message);
    else removed += data?.length ?? 0; // 실제로 지워진 파일 수
  }
  return removed;
}

// Storage URL(공개형 또는 서명형) → 버킷 내 경로. 외부 URL이면 null
// DB에는 공개형 URL을 그대로 저장하고, 화면에 보낼 때만 서명 URL로 바꾼다 (버킷은 비공개)
export function pathFromPublicUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  for (const kind of ["public", "sign"]) {
    const marker = `/object/${kind}/${BUCKET}/`;
    const i = url.indexOf(marker);
    if (i >= 0) return decodeURIComponent(url.slice(i + marker.length).split("?")[0]);
  }
  return null;
}

// 경로 → DB 저장용 표준 URL (공개형 형식, 버킷이 비공개라 이 주소만으로는 열리지 않음)
export function storageUrl(path: string): string {
  return supabaseAdmin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// 이 사용자가 볼 수 있는 경로인지: 본인 폴더 또는 URL 파싱으로 저장된 옷 이미지(추측 불가한 파일명)
export function canAccessPath(path: string, userId: string): boolean {
  return path.startsWith(`${userId}/`) || path.startsWith("parsed/");
}

export const SIGNED_URL_TTL = 60 * 60; // 1시간

// 여러 URL을 한 번에 서명 URL로 변환. 외부 URL은 그대로, 남의 파일은 null
export async function signUrls(
  urls: (string | null | undefined)[],
  userId: string,
  ttl = SIGNED_URL_TTL,
): Promise<(string | null)[]> {
  const out: (string | null)[] = urls.map((u) => u ?? null);
  const targets: { idx: number; path: string }[] = [];
  urls.forEach((u, idx) => {
    const path = pathFromPublicUrl(u);
    if (path === null) return; // 외부 URL 또는 빈 값
    if (canAccessPath(path, userId)) targets.push({ idx, path });
    else out[idx] = null;
  });
  if (targets.length === 0) return out;

  const unique = [...new Set(targets.map((t) => t.path))];
  const signed = new Map<string, string>();
  for (let i = 0; i < unique.length; i += 100) {
    const { data, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUrls(unique.slice(i, i + 100), ttl);
    if (error) console.error("[storage] sign failed:", error.message);
    for (const d of data ?? []) if (d.path && d.signedUrl) signed.set(d.path, d.signedUrl);
  }
  for (const { idx, path } of targets) out[idx] = signed.get(path) ?? null;
  return out;
}

export async function signUrl(url: string | null | undefined, userId: string, ttl = SIGNED_URL_TTL) {
  return (await signUrls([url], userId, ttl))[0];
}
