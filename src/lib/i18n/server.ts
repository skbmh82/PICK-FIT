// 서버 컴포넌트·서버 액션·API 라우트용
import { cookies, headers } from "next/headers";
import { LANG_COOKIE, isLang, makeT, type Lang } from "./messages";

// 쿠키에 저장된 언어 → 없으면 브라우저 언어 (한국어가 아니면 영어)
export async function getLang(): Promise<Lang> {
  const saved = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLang(saved)) return saved;
  const accept = (await headers()).get("accept-language") ?? "";
  return accept.toLowerCase().startsWith("ko") ? "ko" : "en";
}

export async function getT() {
  const lang = await getLang();
  return { lang, t: makeT(lang) };
}
