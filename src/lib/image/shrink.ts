// 폰 사진(보통 2~5MB)을 올리기 전에 줄임 — 서버 업로드 한도(4MB)를 넘지 않게.
// AI는 768×1024로 쓰므로 긴 변 1600px이면 화질 손해 없음. 실패하면 원본 그대로 반환.
export async function shrinkImage(file: File, maxSide = 1600, quality = 0.88): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url; // <img>는 사진의 회전(EXIF) 정보를 반영해서 그림
    });
    URL.revokeObjectURL(url);

    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const scale = Math.min(1, maxSide / Math.max(w, h));
    // 이미 작고 가벼운 사진은 그대로
    if (scale === 1 && file.size <= 900 * 1024) return file;

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff"; // 투명 PNG → JPG 변환 시 검은 배경 방지
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg" });
  } catch {
    return file;
  }
}
