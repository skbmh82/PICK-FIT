"use client";

import { login } from "@/lib/auth/actions";
import { useT } from "@/lib/i18n/client";
import PiLoginButton from "@/components/PiLoginButton";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useActionState } from "react";

const initialState = { error: "" };

// Pi 메인넷 기준: 이메일 로그인 금지 → 배포 환경에선 Pi 로그인만. 이메일 로그인은 로컬 개발용으로만 남김
const DEV_EMAIL_LOGIN = process.env.NODE_ENV !== "production";

function DeletedNotice() {
  const { t } = useT();
  const deleted = useSearchParams().get("deleted") === "1";
  if (!deleted) return null;
  return (
    <p className="mb-4 text-sm text-center text-gray-600 bg-white border border-gray-100 rounded-xl px-4 py-3">
      {t("auth.deleted")}
    </p>
  );
}

export default function LoginPage() {
  const { t } = useT();
  const [state, formAction, isPending] = useActionState(
    async (_: typeof initialState, formData: FormData) => {
      const result = await login(formData);
      return result ?? initialState;
    },
    initialState,
  );

  return (
    <div className="w-full max-w-sm">
      {/* 로고 */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">
          PICK<span className="text-violet-600">FIT</span>
        </h1>
        <p className="mt-2 text-sm text-fuchsia-500 font-medium">
          {t("brand.tagline")}
        </p>
      </div>

      <Suspense>
        <DeletedNotice />
      </Suspense>

      {/* 카드 */}
      <div className="bg-white rounded-2xl shadow-sm border border-purple-100 p-8">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">
          {t("auth.login.title")}
        </h2>

        <PiLoginButton />

        {DEV_EMAIL_LOGIN && (
          <details className="mt-6 border-t border-gray-100 pt-4">
            <summary className="text-xs text-gray-400 cursor-pointer mb-4">
              {t("auth.devEmail")}
            </summary>
            <form action={formAction} className="space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-gray-700 mb-1.5"
                >
                  {t("auth.email")}
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="example@email.com"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-gray-700 mb-1.5"
                >
                  {t("auth.password")}
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  placeholder={t("auth.passwordPh")}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition"
                />
              </div>

              {state?.error && (
                <p className="text-sm text-red-500 bg-red-50 rounded-lg px-3 py-2">
                  {state.error}
                </p>
              )}

              <button
                type="submit"
                disabled={isPending}
                className="w-full py-3 px-4 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-medium rounded-xl hover:from-violet-700 hover:to-fuchsia-700 disabled:opacity-50 disabled:cursor-not-allowed transition mt-2"
              >
                {isPending ? t("auth.login.pending") : t("auth.login.submit")}
              </button>
            </form>
          </details>
        )}
      </div>

      {DEV_EMAIL_LOGIN && (
        <p className="text-center text-sm text-gray-500 mt-6">
          {t("auth.noAccount")}{" "}
          <Link
            href="/signup"
            className="font-medium text-violet-600 hover:text-violet-700"
          >
            {t("auth.signup.title")}
          </Link>
        </p>
      )}
    </div>
  );
}
