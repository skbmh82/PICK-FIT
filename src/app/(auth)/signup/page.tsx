"use client";

import { signup } from "@/lib/auth/actions";
import { useT } from "@/lib/i18n/client";
import Link from "next/link";
import { useActionState } from "react";

const initialState = { error: "", success: "" };

export default function SignupPage() {
  const { t } = useT();
  const [state, formAction, isPending] = useActionState(
    async (_: typeof initialState, formData: FormData) => {
      const password = formData.get("password") as string;
      const confirm = formData.get("confirm") as string;
      if (password !== confirm) {
        return { error: t("auth.err.mismatch"), success: "" };
      }
      if (password.length < 8) {
        return { error: t("auth.err.tooShort"), success: "" };
      }
      const result = await signup(formData);
      return { ...initialState, ...result };
    },
    initialState
  );

  if (state?.success) {
    return (
      <div className="w-full max-w-sm text-center">
        <div className="bg-white rounded-2xl shadow-sm border border-purple-100 p-10">
          <div className="text-4xl mb-4">📬</div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">{t("auth.mailSent.title")}</h2>
          <p className="text-sm text-gray-500 leading-relaxed">{state.success}</p>
          <Link
            href="/login"
            className="mt-6 inline-block text-sm font-medium text-violet-600 hover:text-violet-700"
          >
            {t("auth.backToLogin")}
          </Link>
        </div>
      </div>
    );
  }

  const inputCls =
    "w-full px-4 py-3 rounded-xl border border-gray-200 text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition";

  return (
    <div className="w-full max-w-sm">
      {/* 로고 */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">
          PICK<span className="text-violet-600">FIT</span>
        </h1>
        <p className="mt-2 text-sm text-fuchsia-500 font-medium">{t("brand.tagline")}</p>
      </div>

      {/* 카드 */}
      <div className="bg-white rounded-2xl shadow-sm border border-purple-100 p-8">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">{t("auth.signup.title")}</h2>

        <form action={formAction} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1.5">
              {t("auth.email")}
            </label>
            <input id="email" name="email" type="email" autoComplete="email" required placeholder="example@email.com" className={inputCls} />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1.5">
              {t("auth.password")}
            </label>
            <input id="password" name="password" type="password" autoComplete="new-password" required placeholder={t("auth.passwordNewPh")} className={inputCls} />
          </div>

          <div>
            <label htmlFor="confirm" className="block text-sm font-medium text-gray-700 mb-1.5">
              {t("auth.confirm")}
            </label>
            <input id="confirm" name="confirm" type="password" autoComplete="new-password" required placeholder={t("auth.confirmPh")} className={inputCls} />
          </div>

          {state?.error && (
            <p className="text-sm text-red-500 bg-red-50 rounded-lg px-3 py-2">{state.error}</p>
          )}

          <p className="text-xs text-gray-400 leading-relaxed">
            {t("auth.agree.pre")}
            <Link href="/terms" target="_blank" className="underline">{t("menu.terms")}</Link>
            {t("auth.agree.and")}
            <Link href="/privacy" target="_blank" className="underline">{t("menu.privacy")}</Link>
            {t("auth.agree.post")}
          </p>

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 px-4 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-medium rounded-xl hover:from-violet-700 hover:to-fuchsia-700 disabled:opacity-50 disabled:cursor-not-allowed transition mt-2"
          >
            {isPending ? t("auth.signup.pending") : t("auth.signup.submit")}
          </button>
        </form>
      </div>

      <p className="text-center text-sm text-gray-500 mt-6">
        {t("auth.haveAccount")}{" "}
        <Link href="/login" className="font-medium text-violet-600 hover:text-violet-700">
          {t("auth.login.title")}
        </Link>
      </p>
    </div>
  );
}
