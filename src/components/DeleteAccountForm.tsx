"use client";

import { deleteAccount } from "@/lib/account/actions";
import { DELETE_CONFIRM_WORDS, isDeleteConfirmed } from "@/lib/account/constants";
import { useT } from "@/lib/i18n/client";
import Link from "@/components/AppLink";
import { useState, useTransition } from "react";

type Props = { garmentCount: number; tryOnCount: number; fitBalance: number; streak: number };

export default function DeleteAccountForm({ garmentCount, tryOnCount, fitBalance, streak }: Props) {
  const { t, lang } = useT();
  const confirmWord = DELETE_CONFIRM_WORDS[lang];
  const [step, setStep] = useState<1 | 2>(1);
  const [agreed, setAgreed] = useState(false);
  const [word, setWord] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const losses = [
    { icon: "👗", label: t("del.items"), value: t("del.itemsValue", { n: garmentCount }) },
    { icon: "🪄", label: t("del.tryons"), value: t("del.tryonsValue", { n: tryOnCount }) },
    { icon: "💎", label: t("del.fit"), value: `${fitBalance} FIT` },
    { icon: "🔥", label: t("del.streak"), value: t("del.streakValue", { n: streak }) },
    { icon: "🧍", label: t("del.photos"), value: t("del.all") },
    { icon: "💌", label: t("del.referrals"), value: t("del.all") },
  ];

  function handleDelete() {
    setError("");
    startTransition(async () => {
      const r = await deleteAccount(word);
      if (r?.error) setError(r.error);
    });
  }

  return (
    <div>
      {/* 경고 */}
      <div className="rounded-2xl bg-red-50 border border-red-100 p-4 mb-4">
        <p className="text-sm font-bold text-red-600 mb-1">{t("del.warnTitle")}</p>
        <p className="text-xs text-red-500/90 leading-relaxed">
          {t("del.warn")}
        </p>
      </div>

      {/* 삭제되는 정보 */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-50 mb-4">
        {losses.map((l) => (
          <div key={l.label} className="flex items-center justify-between px-4 py-3">
            <span className="flex items-center gap-3 text-sm text-gray-700">
              <span className="w-8 h-8 rounded-xl bg-gray-50 flex items-center justify-center">{l.icon}</span>
              {l.label}
            </span>
            <span className="text-sm font-semibold text-gray-900">{l.value}</span>
          </div>
        ))}
      </div>

      {step === 1 ? (
        <>
          <label className="flex items-start gap-2.5 px-1 mb-5 cursor-pointer">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-red-500"
            />
            <span className="text-sm text-gray-600">{t("del.agree")}</span>
          </label>
          <div className="flex gap-2">
            <Link
              href="/profile"
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-semibold text-center"
            >
              {t("del.keep")}
            </Link>
            <button
              onClick={() => setStep(2)}
              disabled={!agreed}
              className="flex-1 py-3 rounded-xl border border-gray-200 text-sm font-semibold text-gray-500 disabled:opacity-40"
            >
              {t("common.next")}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-gray-700 px-1 mb-2">
            {t("del.typePre")}<b className="text-red-500">{confirmWord}</b>{t("del.typePost")}
          </p>
          <input
            value={word}
            onChange={(e) => setWord(e.target.value)}
            placeholder={confirmWord}
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm mb-3 focus:outline-none focus:border-red-300"
          />
          {error && <p className="mb-3 text-sm text-red-500 bg-red-50 rounded-xl px-4 py-3">{error}</p>}
          <div className="flex gap-2">
            <Link
              href="/profile"
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-semibold text-center"
            >
              {t("common.cancel")}
            </Link>
            <button
              onClick={handleDelete}
              disabled={!isDeleteConfirmed(word) || isPending}
              className="flex-1 py-3 rounded-xl bg-red-500 text-white text-sm font-semibold disabled:opacity-40"
            >
              {isPending ? t("del.deleting") : t("del.submit")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
