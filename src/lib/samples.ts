// 샘플 옷: 가입 직후 옷 사진이 없어도 바로 피팅해 볼 수 있게 (이미지: public/samples/)
// AI 서버가 직접 내려받으므로 외부에서 열리는 절대 주소로 저장
export const SAMPLE_BASE = "https://pick-fit.vercel.app/samples/";

// result: 샘플 모델(model.jpg)에 미리 입혀 둔 결과 — 내 사진 없이 먼저 구경
export const SAMPLE_GARMENTS = [
  { id: "s1", file: "s1.jpg", result: "r1.jpg", category: "top" },
  { id: "s2", file: "s2.jpg", result: "r2.jpg", category: "top" },
  { id: "s3", file: "s3.jpg", result: "r3.jpg", category: "top" },
  { id: "s4", file: "s4.jpg", result: "r4.jpg", category: "outer" },
  { id: "s5", file: "s5.jpg", result: "r5.jpg", category: "dress" },
  { id: "s6", file: "s6.jpg", result: "r6.jpg", category: "bottom" },
] as const;

export type SampleId = (typeof SAMPLE_GARMENTS)[number]["id"];

export const sampleUrl = (file: string) => `/samples/${file}`;
