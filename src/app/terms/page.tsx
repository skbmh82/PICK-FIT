import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { getLang } from "@/lib/i18n/server";
import { isLang, legalLang } from "@/lib/i18n/messages";
import { TERMS } from "@/lib/legal/terms";

export const metadata: Metadata = { title: "Terms of Service · PICK FIT" };

export default async function TermsPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const q = (await searchParams).lang;
  const lang = legalLang(isLang(q) ? q : await getLang());
  return <LegalPage doc={TERMS[lang]} lang={lang} path="/terms" />;
}
