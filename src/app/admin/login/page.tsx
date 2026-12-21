"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { adminApi, setToken } from "@/lib/admin-api-client";
import { LanguageSwitcher, useLanguage } from "@/lib/admin-i18n";

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export default function AdminLogin() {
  const { t } = useLanguage();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [setupCheckError, setSetupCheckError] = useState<string | null>(null);
  const [setupAvailable, setSetupAvailable] = useState(false);
  const [setupChecked, setSetupChecked] = useState(false);
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    adminApi
      .adminSetupStatus()
      .then(({ available }) => {
        if (active) setSetupAvailable(available);
      })
      .catch((err: unknown) => {
        if (active) setSetupCheckError(getErrorMessage(err));
      })
      .finally(() => {
        if (active) setSetupChecked(true);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (creatingAdmin && password !== confirmPassword) {
        throw new Error("Passwords do not match.");
      }
      const res = creatingAdmin
        ? await adminApi.createFirstAdmin(phone, password, confirmPassword)
        : await adminApi.login(phone, password);
      setToken(res.token);
      router.push("/admin/raffles");
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-900 p-4">
      <div className="bg-white rounded-xl shadow p-8 w-full max-w-sm">
        <div className="mb-4 flex justify-end"><LanguageSwitcher /></div>
        <h1 className="text-2xl font-bold mb-1 text-center">{t("admin")}</h1>
        <p className="text-sm text-gray-500 text-center mb-6">
          {creatingAdmin ? t("creating") : t("loginSubtitle")}
        </p>

        {setupCheckError && (
          <div className="bg-amber-50 text-amber-800 text-sm p-3 rounded mb-4">
            Could not check first-time setup: {setupCheckError}
          </div>
        )}
        {error && (
          <div className="bg-red-50 text-red-700 text-sm p-3 rounded mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="tel"
            autoComplete="tel"
            placeholder={t("phone")}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            className="w-full border rounded-lg px-3 py-2"
          />
          <input
            type="password"
            autoComplete={creatingAdmin ? "new-password" : "current-password"}
            placeholder={creatingAdmin ? `${t("password")} (12+ characters)` : t("password")}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full border rounded-lg px-3 py-2"
          />
          {creatingAdmin && (
            <input
              type="password"
              autoComplete="new-password"
              placeholder={t("confirm")}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="w-full border rounded-lg px-3 py-2"
            />
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2 rounded-lg disabled:opacity-50"
          >
            {loading
              ? creatingAdmin ? "Creating account..." : "Signing in..."
              : creatingAdmin ? t("createAccount") : t("submit")}
          </button>
        </form>

        {setupChecked && setupAvailable && (
          <button
            type="button"
            onClick={() => {
              setCreatingAdmin((current) => !current);
              setError(null);
            }}
            className="w-full mt-4 border border-slate-300 hover:bg-slate-50 text-slate-800 font-semibold py-2 rounded-lg"
          >
            {creatingAdmin ? t("back") : t("createFirst")}
          </button>
        )}

        {setupChecked && setupAvailable && (
          <p className="text-xs text-gray-500 text-center mt-3">
            First-time setup is only available on this computer and only once.
          </p>
        )}
      </div>
    </main>
  );
}
