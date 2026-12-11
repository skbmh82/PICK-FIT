"use client";

import { checkIn } from "@/lib/rewards/actions";
import { PASS_LABELS, type PassKind } from "@/lib/rewards/config";
import { useT } from "@/lib/i18n/client";
import { useState, useTransition } from "react";

type Props = {
  balance: number;
  streak: number;
  checkedInToday: boolean;
  passKind: PassKind;
  passLeft: number;
  passTotal: number;
  fitCost: number;
  daily: number;
  bonus7: number;
  bonus14: number;
};

export default function CheckInCard(props: Props) {
  const { t } = useT();
  const [balance, setBalance] = useState(props.balance);
  const [streak, setStreak] = useState(props.streak);
  const [done, setDone] = useState(props.checkedInToday);
  const [toast, setToast] = useState("");
  const [isPending, startTransition] = useTransition();

  const pass = PASS_LABELS[props.passKind];
  const passEmpty = props.passLeft <= 0;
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
              <p className="mt-1 text-[11px] text-gray-400 leading-snug">{t(pass.refill)}</p>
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

        {toast && <p className="text-xs text-center font-medium text-fuchsia-600 mt-2">{toast}</p>}

        <p className="mt-3 pt-3 border-t border-gray-50 text-[11px] text-center text-gray-400">
          {t("checkin.rules", { d: props.daily, b7: props.bonus7, b14: props.bonus14 })}
        </p>
      </div>
    </div>
  );
}
