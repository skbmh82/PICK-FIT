import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { signUrl, storageUrl } from "@/lib/storage";

function getShopName(host: string): string {
  const map: Record<string, string> = {
    "www.musinsa.com":      "무신사",
    "www.29cm.co.kr":       "29CM",
    "zigzag.kr":            "지그재그",
    "www.wconcept.co.kr":   "W컨셉",
    "www.coupang.com":      "쿠팡",
    "www.ssg.com":          "SSG",
    "shopping.naver.com":   "네이버쇼핑",
    "smartstore.naver.com": "네이버스마트스토어",
    "kr.shein.com":         "쉬인",
    "www.ably.kr":          "에이블리",
    "www.stylenanda.com":   "스타일난다",
    "www.lotte.com":        "롯데온",
  };
  if (map[host]) return map[host];
  if (host.includes("29cm")) return "29CM"; // 29cm.onelink.me 등 앱 공유 링크
  if (host.includes("musinsa")) return "무신사";
  if (host.includes("coupang")) return "쿠팡";
  return host.replace(/^www\./, "");
}

// og:title 등에 들어 있는 HTML 엔티티(&amp; 등) 풀기
function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

// 이미지 바이트를 Supabase Storage에 저장 → 영구 URL 반환 (실패 시 null)
async function storeImage(buffer: ArrayBuffer, contentType: string): Promise<string | null> {
  const ext = contentType.includes("png") ? "png" : contentType.includes("webp") ? "webp" : "jpg";
  const path = `parsed/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;

  const { error } = await supabaseAdmin.storage
    .from("garments")
    .upload(path, buffer, { contentType, upsert: false });

  if (error) return null;
  return storageUrl(path);
}

// 외부 이미지를 Supabase Storage에 복사 → 영구 URL 반환
async function proxyImage(externalUrl: string): Promise<string> {
  try {
    const res = await fetch(externalUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36",
        "Referer": new URL(externalUrl).origin,
      },
      signal: AbortSignal.timeout(10000),
    });
    const contentType = res.headers.get("content-type") ?? "image/jpeg";
    if (!res.ok || !contentType.startsWith("image/")) {
      console.error(`[parse-url] image fetch failed: ${res.status} ${contentType} ${new URL(externalUrl).host}`);
      return externalUrl;
    }
    const stored = await storeImage(await res.arrayBuffer(), contentType);
    if (!stored) console.error("[parse-url] image store failed");
    return stored ?? externalUrl;
  } catch (e) {
    console.error("[parse-url] image fetch error:", e instanceof Error ? e.message : e);
    return externalUrl; // 실패 시 원본 URL 반환 (휴대폰에선 쇼핑몰이 막을 수 있음 → 화면에서 사진으로 가져오기 안내)
  }
}

// HTML에서 이미지 URL 추출 (다양한 방법 시도)
function extractImageUrl(html: string, host: string): string | null {
  // 1. og:image (표준)
  const ogImage =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] ??
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i)?.[1];
  if (ogImage) return ogImage;

  // 2. JSON-LD schema.org (네이버 스마트스토어 등)
  const jsonLdMatch = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  if (jsonLdMatch) {
    for (const block of jsonLdMatch) {
      try {
        const json = JSON.parse(block.replace(/<\/?script[^>]*>/gi, ""));
        const img = json.image ?? json.offers?.image ?? json.thumbnail;
        if (img) return Array.isArray(img) ? img[0] : img;
      } catch { /* skip */ }
    }
  }

  // 3. __NEXT_DATA__ (Next.js 기반 쇼핑몰 — 29CM 등)
  const nextData = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (nextData) {
    try {
      const data = JSON.parse(nextData);
      const str = JSON.stringify(data);
      // 이미지 URL 패턴 검색
      const imgMatch = str.match(/"(https?:\/\/[^"]+\.(?:jpg|jpeg|png|webp))[^"]*"/i);
      if (imgMatch) return imgMatch[1];
    } catch { /* skip */ }
  }

  // 4. 쿠팡 전용 — 모바일 API 이미지 패턴
  if (host === "www.coupang.com") {
    const cpMatch = html.match(/thumbnail['":\s]+["'](https?:\/\/[^"']+\.(?:jpg|jpeg|png|webp))/i);
    if (cpMatch) return cpMatch[1];
  }

  // 5. 일반 큰 이미지 추출 (최후 수단)
  const imgMatch = html.match(/<img[^>]+src=["'](https?:\/\/[^"']+\.(?:jpg|jpeg|png|webp))[^"']*["'][^>]+(?:width|class)[^>]*(?:product|main|detail|thumb)/i);
  if (imgMatch) return imgMatch[1];

  return null;
}

function extractTitle(html: string): string {
  return (
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] ??
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i)?.[1] ??
    html.match(/<title>([^<]+)<\/title>/i)?.[1] ??
    ""
  );
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { url } = await request.json();
  const { t } = await getT();

  if (!url || typeof url !== "string") {
    return NextResponse.json({ error: t("err.urlRequired") }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return NextResponse.json({ error: t("err.urlInvalid") }, { status: 400 });
  }

  const host = parsed.hostname;

  // 쿠팡: 모바일 URL로 전환 (더 많은 정적 HTML)
  const fetchUrl = host === "www.coupang.com"
    ? url.replace("www.coupang.com", "m.coupang.com")
    : url;

  let html: string;
  let finalHost = host; // 단축·앱 공유 링크는 리다이렉트 후 실제 쇼핑몰 주소로 판단
  try {
    const res = await fetch(fetchUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8",
        "Accept-Encoding": "gzip, deflate, br",
        "Referer": `https://${host}/`,
        "sec-fetch-dest": "document",
        "sec-fetch-mode": "navigate",
        "sec-fetch-site": "same-origin",
        "Cache-Control": "no-cache",
      },
      signal: AbortSignal.timeout(10000),
    });

    try { finalHost = new URL(res.url).hostname; } catch { /* 원래 주소 유지 */ }

    // 이미지 주소를 직접 붙여넣은 경우 → 그 이미지를 그대로 사용
    const contentType = res.headers.get("content-type") ?? "";
    if (res.ok && contentType.startsWith("image/")) {
      const stored = await storeImage(await res.arrayBuffer(), contentType);
      if (!stored) {
        return NextResponse.json({ error: t("err.imageStore") }, { status: 502 });
      }
      // 버킷이 비공개 → 미리보기·저장용으로 서명 URL 전달 (저장 시 표준 URL로 되돌림)
      return NextResponse.json({ imageUrl: await signUrl(stored, user.id), title: "", shopName: getShopName(finalHost), sourceUrl: url });
    }

    html = await res.text();
  } catch {
    return NextResponse.json({ error: t("err.pageLoad") }, { status: 502 });
  }

  const rawImage = extractImageUrl(html, host);

  if (!rawImage) {
    return NextResponse.json({
      error: t("err.shopUnsupported"),
    }, { status: 404 });
  }

  // protocol-relative URL 처리
  const absoluteImage = rawImage.startsWith("//") ? `https:${rawImage}` : rawImage;

  // 외부 CDN 이미지 → Supabase Storage에 복사 (Replicate 접근 보장)
  const imageUrl = await proxyImage(absoluteImage);
  const title = extractTitle(html);

  return NextResponse.json({
    imageUrl: (await signUrl(imageUrl, user.id)) ?? imageUrl,
    title: decodeEntities(title).trim(),
    shopName: getShopName(finalHost),
    sourceUrl: url,
  });
}
