// 샘플 옷: 가입 직후 옷 사진이 없어도 바로 피팅해 볼 수 있게 (이미지: public/samples/)
// AI 서버가 직접 내려받으므로 외부에서 열리는 절대 주소로 저장
export const SAMPLE_BASE = "https://pick-fit.vercel.app/samples/";

// 이미지 출처: 옷 사진은 AI로 새로 생성(FLUX 1.1 Pro, 2026-12-29) — 외부 쇼핑몰 사진 아님
// result: AI 남성 모델(r1·r2·r4·r6, 손은 주머니)·AI 여성 모델(r3·r5)에 IDM-VTON으로 미리 입혀 둔 결과
export const SAMPLE_GARMENTS = [
  { id: "s1", file: "s1.jpg", result: "r1.jpg", category: "top" },
  { id: "s2", file: "s2.jpg", result: "r2.jpg", category: "top" },
  { id: "s3", file: "s3.jpg", result: "r3.jpg", category: "top" },
  { id: "s4", file: "s4.jpg", result: "r4.jpg", category: "outer" },
  { id: "s5", file: "s5.jpg", result: "r5.jpg", category: "dress" },
  { id: "s6", file: "s6.jpg", result: "r6.jpg", category: "bottom" },
] as const;

export type SampleId = (typeof SAMPLE_GARMENTS)[number]["id"];

// 휴대폰이 샘플 사진을 하루 저장(next.config.ts) → 사진을 바꾸면 이 숫자를 올려 새로 받게 함
const SAMPLE_VER = "3";
export const sampleUrl = (file: string) => `/samples/${file}?v=${SAMPLE_VER}`;
