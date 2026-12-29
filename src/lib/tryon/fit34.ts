import sharp from "sharp";

// IDM-VTON은 사진을 768×1024(3:4)로 강제로 늘려서 처리함
// → 세로로 긴 휴대폰 전신 사진은 몸이 뚱뚱/짧게 찌그러지고, 하의·원피스가 특히 어색해짐
// 해결: 가장자리 배경을 늘려 붙여(잘라내지 않음) 3:4로 맞춘 뒤 768×1024로 보냄
const W = 768;
const H = 1024;

export async function fitToThreeFour(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const input = Buffer.from(await res.arrayBuffer());

    // rotate(): 휴대폰 사진의 회전 정보(EXIF)를 실제 픽셀에 반영
    const rotated = await sharp(input).rotate().toBuffer();
    const { width, height } = await sharp(rotated).metadata();
    if (!width || !height) return null;

    let left = 0, right = 0, top = 0, bottom = 0;
    if (width / height < W / H) {
      const pad = Math.round((height * W) / H) - width; // 세로로 긴 사진 → 좌우를 늘림
      left = Math.floor(pad / 2);
      right = pad - left;
    } else {
      const pad = Math.round((width * H) / W) - height; // 가로로 긴 사진 → 위아래를 늘림
      top = Math.floor(pad / 2);
      bottom = pad - top;
    }

    // sharp는 한 번에 쓰면 resize를 extend보다 먼저 해버림 → 두 단계로 나눔
    const padded = await sharp(rotated).extend({ left, right, top, bottom, extendWith: "copy" }).toBuffer();
    const out = await sharp(padded)
      .resize(W, H)
      .jpeg({ quality: 90 })
      .toBuffer();
    return `data:image/jpeg;base64,${out.toString("base64")}`;
  } catch (e) {
    console.error("[tryon] fitToThreeFour failed:", e instanceof Error ? e.message : e);
    return null;
  }
}
