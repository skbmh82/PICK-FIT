import type { Lang } from "@/lib/i18n/messages";

// 탈퇴 확인 문구 — 한국어 화면은 "탈퇴", 그 외 언어는 "DELETE". 서버는 둘 다 인정
export const DELETE_CONFIRM_WORDS: Record<Lang, string> = {
  ko: "탈퇴",
  en: "DELETE",
  vi: "DELETE",
  zh: "DELETE",
  id: "DELETE",
  ja: "DELETE",
  th: "DELETE",
  hi: "DELETE",
  fil: "DELETE",
};

export function isDeleteConfirmed(word: string) {
  const w = word.trim();
  return w === DELETE_CONFIRM_WORDS.ko || w.toUpperCase() === DELETE_CONFIRM_WORDS.en;
}
