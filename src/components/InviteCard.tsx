"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/client";
import { PI_APP_URL } from "@/lib/pi/config";

type Props = { code: string; rewardEnabled: boolean; reward: number; invitedCount: number };

export default function InviteCard({ code, rewardEnabled, reward, invitedCount }: Props) {
  const { t } = useT();
  const [copied, setCopied] = useState<"" | "link">("");

  function flash(kind: "link") {
    setCopied(kind);
    setTimeout(() => setCopied(""), 2000);
  }

  async function share() {
    // 공유 링크는 Pi Browser에서 열리는 PiNet 주소 기준
    const url = `${PI_APP_URL}/i/${code}`;
    // 카톡 등에서 링크를 누르면 일반 브라우저로 열려 Pi 로그인이 안 됨
    // → "Pi Browser에 붙여 넣기" 안내 + 안 될 때를 위한 초대 코드까지 한 메시지로
    const text = `${t("invite.shareText")}\n\n${t("invite.shareGuide", { url, code: code.toUpperCase() })}`;
    if (navigator.share) {
      // url을 따로 넘기면 앱마다 위치가 달라져 안내 순서가 섞임 → 본문에 포함
      try { await navigator.share({ title: "PICK FIT", text }); return; } catch { /* 취소 → 복사로 */ }
    }
    await navigator.clipboard.writeText(text);
    flash("link");
  }

  const steps = [t("invite.step1"), t("invite.step2"), t("invite.step3")];

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-100 via-amber-50 to-yellow-100 border border-amber-300 shadow-sm p-5 mb-6">
      {/* 배경 장식 */}
      <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-amber-300/30" />
      <div className="absolute right-6 top-10 w-10 h-10 rounded-full bg-yellow-300/40" />

      <div className="relative">
        {/* 헤더 */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-xl shadow-md shadow-amber-300">
              💌
            </div>
            <div>
              <p className="text-base font-extrabold text-gray-900 leading-tight">{t("invite.title")}</p>
              <p className="text-xs text-gray-500 mt-0.5">
                {rewardEnabled ? (
                  t("invite.reward", { r: reward })
                ) : (
                  t("invite.intro")
                )}
              </p>
            </div>
          </div>
          {rewardEnabled ? (
            invitedCount > 0 && (
              <span className="shrink-0 text-[11px] font-bold text-violet-800 bg-white/80 border border-amber-200 rounded-full px-2.5 py-1">
                {t("invite.count", { n: invitedCount })}
              </span>
            )
          ) : (
            <span className="shrink-0 text-[11px] font-bold text-violet-800 bg-white/80 border border-amber-200 rounded-full px-2.5 py-1">
              {t("invite.soon")}
            </span>
          )}
        </div>

        {/* 진행 단계 */}
        <div className="flex items-center mb-4">
          {steps.map((s, i) => (
            <div key={s} className="flex items-center flex-1">
              <div className="flex flex-col items-center">
                <span className="w-6 h-6 rounded-full bg-white border border-amber-400 text-amber-700 text-[11px] font-bold flex items-center justify-center">
                  {i + 1}
                </span>
                <span className="text-[10px] text-gray-500 mt-1 whitespace-nowrap">{s}</span>
              </div>
              <div className="flex-1 h-px bg-amber-300 mx-1.5 -mt-4" />
            </div>
          ))}
          <div className="flex flex-col items-center">
            <span className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 text-white text-[11px] flex items-center justify-center">
              💎
            </span>
            <span className="text-[10px] font-bold text-amber-700 mt-1 whitespace-nowrap">
              {rewardEnabled ? t("invite.both", { r: reward }) : t("invite.rewardStep")}
            </span>
          </div>
        </div>

        {/* 초대 링크 공유 (링크에 초대 코드가 들어 있음) */}
        <button
          onClick={share}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-violet-900 text-sm font-bold shadow-md shadow-amber-300 transition active:scale-[0.99]"
        >
          {copied === "link" ? t("invite.linkCopied") : t("invite.share")}
        </button>
        {/* 링크 대신 코드로 알려 줄 때 (친구가 프로필에서 입력) */}
        <p className="mt-2.5 text-center text-xs text-gray-500">
          {t("invite.myCode")}{" "}
          <b className="select-all font-black tracking-[0.2em] text-gray-700">{code.toUpperCase()}</b>
        </p>
      </div>
    </div>
  );
}
