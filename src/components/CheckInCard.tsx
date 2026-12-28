"use client";

import { checkIn } from "@/lib/rewards/actions";
import { PASS_LABELS, type PassKind } from "@/lib/rewards/config";
import { useT } from "@/lib/i18n/client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import BuyPassButton from "./BuyPassButton";
import SampleGarments from "./SampleGarments";
import Link from "./AppLink";

// 마감일까지 남은 일수 (KST 날짜 기준, 오늘 마감 = 0)
function daysUntil(iso: string) {
  const kst = (d: Date) => new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
  const diff = Date.parse(kst(new Date(iso))) - Date.parse(kst(new Date()));
  return Math.max(0, Math.round(diff / 86400_000));
}

type Props = {
  balance: number;
  streak: number;
  checkedInToday: boolean;
  passKind: PassKind;
  passLeft: number;
  passTotal: number;
  welcomeUntil?: string | null; // 가입 환영 이용권 마감일
  buy?: { price: number; tryOns: number }; // 다 쓰면 Pi 이용권 구매
  boughtToday?: boolean; // 오늘 이미 구매함 (하루 1번)
  fitCost: number;
  daily: number;
  bonus7: number;
  bonus14: number;
  suggestSamples?: boolean; // 아직 피팅을 안 해 본 사람 → 출석 후 샘플 옷으로 이어 줌
  myGarments?: { id: string; url: string; tried: boolean }[]; // 올려둔 옷 (안 입어 본 옷 먼저)
};

export default function CheckInCard(props: Props) {
  const { t } = useT();
  const router = useRouter();
  const [balance, setBalance] = useState(props.balance);
  const [streak, setStreak] = useState(props.streak);
  const [done, setDone] = useState(props.checkedInToday);
  const [toast, setToast] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const pass = PASS_LABELS[props.passKind];
  const passEmpty = props.passLeft <= 0;
  // 이용권이 없으면 샘플을 골라도 바로 입어 볼 수 없으므로 권하지 않음
  const canSuggestSamples = !!props.suggestSamples && !passEmpty;
  // 올려둔 옷이 있으면 이용권이 없어도 권함 (피팅 화면에서 Pi 이용권·FIT 안내)
  const myGarments = props.myGarments ?? [];
  const hasMine = myGarments.length > 0;
  const canSuggest = hasMine || canSuggestSamples;
  const extraTryOns = Math.floor(balance / props.fitCost);

  function handleCheckIn() {
    startTransition(async () => {
      const r = await checkIn();
      if (r.ok) {
        setBalance(r.balance);
        setStreak(r.streak);
        setDone(true);
        setToast(
          r.bonus > 0
            ? t("checkin.toastBonus", { n: r.streak, amt: r.daily + r.bonus })
            : t("checkin.toast", { d: r.daily })
        );
        if (canSuggest) setSheetOpen(true);
      } else {
        setToast(r.error);
        if (r.already) setDone(true);
      }
    });
  }

  // 오늘이 연속 며칠째인지 (출석 전이면 오늘 출석 시의 날짜)
  const todayDay = done ? streak : (streak % 14) + 1;
  const stage = todayDay <= 7 ? 0 : 1;            // 1~7일 / 8~14일 구간
  const milestone = stage === 0 ? 7 : 14;
  const milestoneBonus = stage === 0 ? props.bonus7 : props.bonus14;
  const daysLeft = milestone - todayDay + (done ? 0 : 1);

  let guide: string;
  if (done && todayDay === milestone) guide = t("checkin.guideDone", { m: milestone, b: milestoneBonus });
  else if (!done && todayDay === milestone) guide = t("checkin.guideToday", { m: milestone, b: milestoneBonus });
  else guide = t("checkin.guideMore", { d: daysLeft, b: milestoneBonus });

  return (
    <div className="mb-6 space-y-3">
      {/* ── 이용권 + FIT ── */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-4">
          <p className="text-[11px] font-semibold text-gray-500 flex items-center gap-1">
            <span>{pass.emoji}</span>{t(pass.name)}
          </p>
          {passEmpty ? (
            <>
              <p className="mt-2 text-lg font-extrabold text-gray-300 leading-tight">{t("pass.empty")}</p>
              {props.buy ? (
                <BuyPassButton
                  className="mt-2"
                  price={props.buy.price}
                  tryOns={props.buy.tryOns}
                  onBought={() => router.refresh()}
                />
              ) : (
                <p className="mt-1 text-[11px] text-gray-400 leading-snug">
                  {t(props.passKind === "pi_daily" && props.boughtToday ? "pass.pi_daily.tomorrow" : pass.refill)}
                </p>
              )}
            </>
          ) : (
            <>
              <p className="mt-1.5 text-3xl font-extrabold text-violet-600 leading-none">
                {props.passLeft}<span className="text-base font-bold ml-0.5">{t("unit.left")}</span>
              </p>
              <div className="mt-2.5 flex gap-1.5">
                {Array.from({ length: props.passTotal }, (_, i) => (
                  <span
                    key={i}
                    className={`h-2 flex-1 rounded-full ${
                      i < props.passLeft ? "bg-gradient-to-r from-violet-500 to-fuchsia-500" : "bg-gray-100"
                    }`}
                  />
                ))}
              </div>
              {props.passKind === "welcome" && props.welcomeUntil && (
                <p className="mt-2 text-[11px] text-gray-400">
                  {t("pass.welcome.dday", { d: daysUntil(props.welcomeUntil) })}
                </p>
              )}
            </>
          )}
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-500 shadow-sm shadow-violet-200 p-4 text-white">
          <p className="text-[11px] font-semibold text-white/80">{t("fit.my")}</p>
          <p className="mt-1.5 text-3xl font-extrabold leading-none">
            {balance}<span className="text-base font-bold ml-0.5">FIT</span>
          </p>
          <p className="mt-2.5 text-[11px] text-white/80 leading-snug">
            {extraTryOns > 0
              ? t("fit.extraAvailable", { n: extraTryOns })
              : t("fit.costHint", { cost: props.fitCost })}
          </p>
          {/* FIT은 무료 보상 — Pi 결제와 섞이지 않게 */}
          <p className="mt-1.5 text-[10px] text-white/70 leading-snug">{t("fit.freeNote")}</p>
        </div>
      </div>

      {/* ── 출석 도장판 ── */}
      <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-4">
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm font-bold text-gray-900">{t("checkin.title")}</p>
          <span className="text-xs font-semibold text-violet-600 bg-violet-50 rounded-full px-2.5 py-1">
            {streak > 0 ? t("checkin.streak", { n: streak }) : t("checkin.challenge")}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 mb-3">
          {Array.from({ length: 7 }, (_, i) => {
            const day = stage * 7 + i + 1;
            const checked = day < todayDay || (done && day === todayDay);
            const isToday = day === todayDay;
            const isMilestone = day === milestone;
            return (
              <div key={day} className="flex flex-col items-center gap-1">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition ${
                    checked
                      ? "bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-sm"
                      : isToday
                        ? "border-2 border-violet-400 text-violet-600 bg-violet-50"
                        : isMilestone
                          ? "bg-fuchsia-50 text-fuchsia-500"
                          : "bg-gray-50 text-gray-300"
                  }`}
                >
                  {checked ? "✓" : isMilestone ? "🎁" : day}
                </div>
                <span className={`text-[10px] ${isMilestone ? "font-bold text-fuchsia-500" : isToday ? "font-semibold text-violet-600" : "text-gray-400"}`}>
                  {isMilestone ? `+${milestoneBonus}` : isToday ? t("checkin.today") : t("checkin.day", { n: day })}
                </span>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-center text-gray-600 mb-3">{guide}</p>

        <button
          onClick={handleCheckIn}
          disabled={done || isPending}
          className="w-full py-3 rounded-xl text-sm font-semibold transition bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md shadow-violet-200 disabled:shadow-none disabled:from-gray-100 disabled:to-gray-100 disabled:text-gray-400"
        >
          {isPending ? t("checkin.pending") : done ? t("checkin.done") : t("checkin.button", { d: props.daily })}
        </button>

        {/* 출석을 마친 뒤에도 다시 열 수 있게 */}
        {done && canSuggest && (
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="mt-2 w-full py-3 rounded-xl text-sm font-semibold border border-violet-200 bg-violet-50 text-violet-700"
          >
            👚 {hasMine ? t("mine.title") : t("sample.title")}
          </button>
        )}

        {toast && <p className="text-xs text-center font-medium text-fuchsia-600 mt-2">{toast}</p>}

        <p className="mt-3 pt-3 border-t border-gray-50 text-[11px] text-center text-gray-400">
          {t("checkin.rules", { d: props.daily, b7: props.bonus7, b14: props.bonus14 })}
        </p>
      </div>

      {/* ── 출석 직후: 샘플 옷 고르기 ── */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60"
          onClick={() => setSheetOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 pb-[calc(1.25rem+var(--safe-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            {toast && <p className="text-lg font-extrabold text-gray-900 text-center">{toast}</p>}
            {props.passKind === "welcome" && (
              <p className="mt-1 text-sm text-violet-600 font-semibold text-center">
                🎁 {t("first.free", { n: props.passLeft })}
              </p>
            )}
            {hasMine && (
              <div className="mt-4 rounded-2xl border border-violet-100 bg-white p-4">
                <p className="text-sm font-bold text-gray-900">👗 {t("mine.title")}</p>
                <p className="mt-0.5 mb-3 text-xs text-gray-500">{t("mine.sub")}</p>
                <div className="-mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1">
                  {myGarments.map((g) => (
                    <Link
                      key={g.id}
                      href={`/fitting/new?garmentId=${g.id}`}
                      className="relative aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-xl border border-gray-100 bg-gray-50"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={g.url} alt={t("alt.garment")} className="h-full w-full object-cover" />
                      <span
                        className={`absolute inset-x-0 bottom-0 py-1 text-center text-[10px] font-bold text-white ${
                          g.tried ? "bg-black/45" : "bg-gradient-to-r from-violet-600 to-fuchsia-500"
                        }`}
                      >
                        {g.tried ? t("mine.again") : t("mine.try")}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {canSuggestSamples && <SampleGarments className="mt-4" />}
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="mt-3 w-full py-3 text-sm font-semibold text-gray-500"
            >
              {t("common.close")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
