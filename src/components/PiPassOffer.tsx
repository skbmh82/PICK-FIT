"use client";

import BuyPassButton from "@/components/BuyPassButton";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/messages";

type Props = {
  price: number;
  tryOns: number; // 기본 횟수
  bonus: number;  // 첫 구매 보너스 (없으면 0)
  onBought?: () => void;
  className?: string;
};

const INCLUDES: MessageKey[] = ["pi.incl.2", "pi.incl.3", "pi.incl.4", "pi.incl.5"];

// Pi 유료 이용권 안내 + 구매 (결제 전에 무엇이 포함되는지 보여줌)
export default function PiPassOffer({ price, tryOns, bonus, onBought, className = "" }: Props) {
  const { t } = useT();
  const total = tryOns + bonus;

  return (
    <div className={`rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-violet-800">{t("pi.boxTitle")}</p>
        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-violet-700 border border-violet-200">
          {price}π
        </span>
      </div>

      <ul className="mt-2 space-y-1 text-xs text-violet-800">
        <li className="flex gap-1.5">
          <span className="text-violet-400">✓</span>
          <span>
            <b>{t("pi.incl.1", { n: tryOns })}</b>
            {bonus > 0 && <b className="ml-1 text-fuchsia-600">{t("pi.firstBonus", { n: bonus })}</b>}
          </span>
        </li>
        {INCLUDES.map((k) => (
          <li key={k} className="flex gap-1.5">
            <span className="text-violet-400">✓</span>
            <span>{t(k)}</span>
          </li>
        ))}
      </ul>

      <BuyPassButton className="mt-3" price={price} tryOns={total} onBought={onBought} />
    </div>
  );
}
