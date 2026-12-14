"use client";

import { buyDailyPass } from "@/lib/pi/client";
import { useT } from "@/lib/i18n/client";
import { useState } from "react";

type Props = {
  price: number;
  tryOns: number;
  onBought?: () => void;
  className?: string;
};

// 오늘의 이용권 결제 버튼 (Pi Browser 전용)
export default function BuyPassButton({ price, tryOns, onBought, className }: Props) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function handleBuy() {
    setBusy(true);
    setMsg("");
    const r = await buyDailyPass(price, t("buy.memo", { n: tryOns }));
    setBusy(false);
    if (r.ok) {
      setMsg(t("buy.done", { n: tryOns }));
      onBought?.();
    } else {
      setMsg(t(`buy.err.${r.error}`));
    }
  }

  return (
    <div className={className}>
      <button
        onClick={handleBuy}
        disabled={busy}
        className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-60"
      >
        {busy ? t("buy.pending") : t("buy.button", { price, n: tryOns })}
      </button>
      {msg && <p className="mt-1.5 text-[11px] leading-snug text-fuchsia-600">{msg}</p>}
    </div>
  );
}
