import { createClient } from "@/lib/supabase/server";
import { getFitStatus } from "@/lib/rewards/server";
import DeleteAccountForm from "@/components/DeleteAccountForm";
import Link from "@/components/AppLink";
import { getT } from "@/lib/i18n/server";

export default async function DeleteAccountPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { t } = await getT();

  const [{ count: garmentCount }, { count: tryOnCount }, fit] = await Promise.all([
    supabase.from("garments").select("*", { count: "exact", head: true }).eq("user_id", user!.id),
    supabase.from("try_ons").select("*", { count: "exact", head: true }).eq("user_id", user!.id),
    getFitStatus(user!.id),
  ]);

  return (
    <div className="px-4 pt-6 pb-6">
      <div className="flex items-center gap-3 mb-5">
        <Link href="/profile" className="text-gray-400 hover:text-gray-600">
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </Link>
        <h1 className="text-lg font-bold text-gray-900">{t("del.title")}</h1>
      </div>

      <DeleteAccountForm
        garmentCount={garmentCount ?? 0}
        tryOnCount={tryOnCount ?? 0}
        fitBalance={fit.balance}
        streak={fit.streak}
      />
    </div>
  );
}
