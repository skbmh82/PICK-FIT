import { createClient } from "@/lib/supabase/server";
import Link from "@/components/AppLink";
import FittingHistoryGrid from "@/components/FittingHistoryGrid";
import { getT } from "@/lib/i18n/server";
import { signUrls } from "@/lib/storage";
import { settleStuckTryOns } from "@/lib/tryon/settle";

export default async function FittingHistoryPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  // 뒤로 가기로 떠나 진행 중으로 남은 피팅 → 결과 저장 또는 이용권 반환
  const [{ t }] = await Promise.all([getT(), settleStuckTryOns(user!.id)]);

  const { data: rawTryOns } = await supabase
    .from("try_ons")
    .select("id, result_url, status, created_at, garments(image_url, shop_name, category)")
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false });
  const signed = await signUrls((rawTryOns ?? []).map((r) => r.result_url), user!.id);
  const tryOns = rawTryOns?.map((r, i) => ({ ...r, result_url: signed[i] }));

  return (
    <div className="px-4 pt-6 pb-4">
      <h1 className="text-xl font-bold text-gray-900 mb-5">{t("history.title")}</h1>


      {!tryOns || tryOns.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-gray-200 p-12 text-center mt-6">
          <p className="text-3xl mb-2">✨</p>
          <p className="text-sm text-gray-400 font-medium">{t("history.empty")}</p>
          <Link
            href="/add"
            className="mt-4 inline-block px-5 py-2 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-medium"
          >
            {t("common.firstTryOn")}
          </Link>
        </div>
      ) : (
        <FittingHistoryGrid tryOns={tryOns} />
      )}
    </div>
  );
}
