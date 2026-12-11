import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { getLang } from "@/lib/i18n/server";
import { isLang } from "@/lib/i18n/messages";
import { PRIVACY } from "@/lib/legal/privacy";

export const metadata: Metadata = { title: "Privacy Policy · PICK FIT" };

export default async function PrivacyPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const q = (await searchParams).lang;
  const lang = isLang(q) ? q : await getLang();
  return <LegalPage doc={PRIVACY[lang]} lang={lang} path="/privacy" />;
}
