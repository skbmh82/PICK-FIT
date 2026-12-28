import { createClient } from "@/lib/supabase/server";
import { settleStuckTryOns } from "@/lib/tryon/settle";
import Link from "@/components/AppLink";
import CheckInCard from "@/components/CheckInCard";
import SampleGarments from "@/components/SampleGarments";
import { getFitStatus } from "@/lib/rewards/server";
import { REWARDS, activePass } from "@/lib/rewards/config";
import { getT } from "@/lib/i18n/server";
import { passTryOnsFor } from "@/lib/pi/payments";
import { signUrls } from "@/lib/storage";

// 마감까지 남은 일수 (요청 시점 기준, 서버에서 한 번 계산)
function daysLeft(until: string) {
  return Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 86_400_000));
}

export default async function HomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  // 뒤로 가기로 떠나 진행 중으로 남은 피팅 → 결과 저장 또는 이용권 반환 (이용권·목록 조회 전에)
  await settleStuckTryOns(user!.id);
  // 서로 의존하지 않는 조회는 동시에 실행
  const [fit, { t }, { data: rawTryOns }, passTryOns, { data: myGarmentRows }, { data: triedRows }] = await Promise.all([
    getFitStatus(user!.id),
    getT(),
    supabase
      .from("try_ons")
      .select("id, result_url, status, created_at, garments(image_url, shop_name)")
      .eq("user_id", user!.id)
      .eq("status", "done")
      .order("created_at", { ascending: false })
      .limit(6),
    passTryOnsFor(user!.id), // 첫 구매면 보너스 포함
    // 출석 직후 "올려둔 옷 바로 입어보기"용
    supabase
      .from("garments")
      .select("id, image_url")
      .eq("user_id", user!.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.from("try_ons").select("garment_id").eq("user_id", user!.id).not("garment_id", "is", null),
  ]);
  // 아직 안 입어 본 옷을 먼저, 최대 6벌
  const tried = new Set((triedRows ?? []).map((r) => r.garment_id));
  const pickedGarments = [...(myGarmentRows ?? [])]
    .sort((a, b) => Number(tried.has(a.id)) - Number(tried.has(b.id)))
    .slice(0, 6);
  const [signed, garmentUrls] = await Promise.all([
    signUrls((rawTryOns ?? []).map((r) => r.result_url), user!.id),
    signUrls(pickedGarments.map((g) => g.image_url), user!.id),
  ]);
  const myGarments = pickedGarments
    .map((g, i) => ({ id: g.id, url: garmentUrls[i], tried: tried.has(g.id) }))
    .filter((g): g is { id: string; url: string; tried: boolean } => !!g.url);
  const tryOns = rawTryOns?.map((r, i) => ({ ...r, result_url: signed[i] }));
  const pass = activePass(fit);
  // 가입 환영권 남은 일수 (당일 마감이면 0)
  const welcomeDays = fit.welcome_until ? daysLeft(fit.welcome_until) : null;

  return (
    <div className="px-4 pt-6 pb-4">
      {/* 헤더: 로고 + 베타 버전 안내 (배너 바로 위) */}
      <div className="flex items-center justify-between gap-2 mt-2 mb-3">
        <h1 className="text-4xl font-extrabold tracking-tight text-gray-900">
          PICK<span className="text-violet-600">FIT</span>
        </h1>
        <Link
          href="/beta?from=home"
          className="inline-flex items-center gap-1 rounded-full bg-violet-50 border border-violet-200 pl-2.5 pr-2 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100 transition"
        >
          <span>🧪</span>
          {t("beta.badgeLink")}
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-violet-400" fill="none" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
          </svg>
        </Link>
      </div>

      {/* 피팅 시작 배너 */}
      <Link href="/add">
        <div className="rounded-3xl bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-500 p-6 mb-6 shadow-lg shadow-violet-200 relative overflow-hidden">
          {/* 배경 장식 */}
          <div className="absolute -right-6 -top-6 w-32 h-32 rounded-full bg-white/10" />
          <div className="absolute -right-2 -bottom-8 w-24 h-24 rounded-full bg-fuchsia-400/20" />

          <div className="relative z-10 flex items-center justify-between">
            <div>
              <p className="text-white/70 text-xs font-semibold tracking-widest uppercase mb-2">
                {t("home.kicker")}
              </p>
              <p className="text-white text-2xl font-extrabold leading-tight tracking-tight">
                {t("home.line1")}<br />
                <span className="text-fuchsia-200">{t("home.line2")}</span>
              </p>
              <div className="mt-4 inline-flex items-center gap-1.5 bg-white/20 backdrop-blur-sm rounded-full px-3 py-1.5">
                <span className="text-white text-xs font-semibold">{t("home.cta")}</span>
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </div>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-16 h-16 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center text-4xl shadow-inner">
                👗
              </div>
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-2xl">
                ✨
              </div>
            </div>
          </div>
        </div>
      </Link>

      {/* 첫 피팅 전: 무료 피팅 안내 + 3단계 + 샘플 옷으로 바로 체험 */}
      {(!tryOns || tryOns.length === 0) && (
        <div className="mb-6">
          <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-fuchsia-50 border border-amber-200 p-4 mb-3">
            {pass.left > 0 && (
              <p className="text-base font-extrabold text-gray-900">
                🎁 {t("first.free", { n: pass.left })}
                {pass.kind === "welcome" && welcomeDays !== null && (
                  <span className="ml-1.5 align-middle text-[11px] font-bold text-white bg-fuchsia-500 rounded-full px-2 py-0.5">
                    D-{welcomeDays}
                  </span>
                )}
              </p>
            )}
            <p className="text-xs text-gray-500 mt-0.5 mb-3">{t("first.sub")}</p>
            <ol className="grid grid-cols-3 gap-2">
              {(["first.step1", "first.step2", "first.step3"] as const).map((k, i) => (
                <li key={k} className="rounded-xl bg-white/80 px-2 py-2.5 text-center">
                  <span className="block text-xl mb-1">{["👚", "🧍", "✨"][i]}</span>
                  <span className="block text-[11px] font-semibold text-gray-700 leading-tight">
                    {i + 1}. {t(k)}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <SampleGarments />
        </div>
      )}

      {/* 출석 체크 + FIT */}
      <CheckInCard
        balance={fit.balance}
        streak={fit.streak}
        checkedInToday={fit.checked_in_today}
        passKind={pass.kind}
        passLeft={pass.left}
        passTotal={pass.total}
        welcomeUntil={fit.welcome_until}
        buy={
          REWARDS.passMode === "pi" && fit.free_left <= 0 && !fit.pi_bought_today
            ? { price: REWARDS.piPassPrice, tryOns: passTryOns }
            : undefined
        }
        boughtToday={fit.pi_bought_today}
        fitCost={REWARDS.fitPerExtraTryOn}
        daily={REWARDS.dailyCheckIn}
        bonus7={REWARDS.streak7Bonus}
        bonus14={REWARDS.streak14Bonus}
        suggestSamples={!tryOns || tryOns.length === 0}
        myGarments={myGarments}
      />

      {/* 최근 피팅 */}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-gray-900">{t("home.recent")}</h2>
        <Link href="/fitting" className="text-xs text-violet-600 font-medium">
          {t("common.seeAll")}
        </Link>
      </div>

      {!tryOns || tryOns.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-gray-200 p-10 text-center">
          <p className="text-3xl mb-2">👗</p>
          <p className="text-sm text-gray-400 font-medium">{t("home.empty")}</p>
          <p className="text-xs text-gray-300 mt-1">{t("home.emptySub")}</p>
          <Link
            href="/add"
            className="mt-4 inline-block px-5 py-2 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-medium"
          >
            {t("common.firstTryOn")}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {tryOns.map((item) => (
            <div key={item.id} className="rounded-xl overflow-hidden bg-white border border-gray-100 shadow-sm aspect-[3/4] relative">
              {item.result_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.result_url} alt={t("alt.result")} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-50">
                  <div className="text-center">
                    <div className="w-6 h-6 border-2 border-violet-400 border-t-transparent rounded-full animate-spin mx-auto mb-1" />
                    <p className="text-xs text-gray-400">{t("common.processing")}</p>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
