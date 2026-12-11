"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { attachReferralFromCookie } from "@/lib/rewards/server";
import { getT } from "@/lib/i18n/server";

export async function login(formData: FormData) {
  const supabase = await createClient();
  const { t } = await getT();

  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: t("auth.err.invalid") };
  }
  if (data.user) await attachReferralFromCookie(data.user.id);

  redirect("/home");
}

export async function signup(formData: FormData) {
  const supabase = await createClient();
  const { t } = await getT();

  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`,
    },
  });

  if (error) {
    if (error.message.includes("already registered")) {
      return { error: t("auth.err.exists") };
    }
    return { error: t("auth.err.signup") };
  }

  return { success: t("auth.mailSent") };
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
