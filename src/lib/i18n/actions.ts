"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { LANG_COOKIE, isLang } from "./messages";
import { supabaseCookieOptions } from "@/lib/supabase/cookie-options";

export async function setLang(lang: string) {
  if (!isLang(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    // Pi Browser(pinet.com 안에 띄움)에서도 유지되도록 배포 환경은 SameSite=None; Secure
    ...(supabaseCookieOptions ?? { sameSite: "lax" as const }),
  });
  revalidatePath("/", "layout");
}
