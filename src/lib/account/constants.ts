import type { Lang } from "@/lib/i18n/messages";

// 탈퇴 확인 문구 — 화면 언어에 맞춰 보여주고, 서버는 둘 다 인정
export const DELETE_CONFIRM_WORDS: Record<Lang, string> = { ko: "탈퇴", en: "DELETE" };

export function isDeleteConfirmed(word: string) {
  const w = word.trim();
  return w === DELETE_CONFIRM_WORDS.ko || w.toUpperCase() === DELETE_CONFIRM_WORDS.en;
}
