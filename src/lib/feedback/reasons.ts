// 👎 이유 (버튼으로 선택). DB에는 feedback.message 앞에 "[코드] "로 붙여 저장한다
export const REASONS = ["garment", "body", "cut"] as const;
// "나랑 어울려요?" 는 품질 문제가 아니라 피팅의 목적이므로 따로 받는다 (feedback.kind = "suit", rating 1 / -1)
export type Reason = (typeof REASONS)[number];

export function isReason(v: unknown): v is Reason {
  return REASONS.includes(v as Reason);
}

export function splitReason(message: string | null): { reason: Reason | null; text: string } {
  const m = message?.match(/^\[(\w+)\] ?([\s\S]*)$/);
  return m && isReason(m[1]) ? { reason: m[1], text: m[2] } : { reason: null, text: message ?? "" };
}

export function joinReason(reason: Reason | null, text: string): string | null {
  return (reason ? `[${reason}] ${text}` : text).trim() || null;
}
