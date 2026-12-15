"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, setToken } from "@/lib/api-client";
import { LanguageSwitcher, useLanguage } from "@/lib/i18n";

export default function LoginPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "register" && password !== confirmPassword) {
        throw new Error("Passwords do not match.");
      }
      const res = mode === "register"
        ? await api.registerCustomer(fullName, phone, password)
        : await api.customerLogin(phone, password);
      setToken(res.token);
      router.push("/");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="bg-white rounded-xl shadow p-8 w-full max-w-sm">
        <div className="mb-4 flex justify-end"><LanguageSwitcher /></div>
        <h1 className="text-2xl font-bold mb-2 text-center">
          {mode === "register" ? t("createAccount") : t("signIn")}
        </h1>
        <p className="text-sm text-gray-500 text-center mb-6">
          {t("noOtp")}
        </p>

        {error && (
          <div className="bg-red-50 text-red-700 text-sm p-3 rounded mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <input
              type="text"
              autoComplete="name"
              placeholder={t("fullName")}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              maxLength={100}
              required
              className="w-full border rounded-lg px-3 py-2"
            />
          )}
          <input
            type="tel"
            autoComplete="tel"
            placeholder={`${t("phone")} (e.g. 0912345678)`}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            className="w-full border rounded-lg px-3 py-2"
          />
          <input
            type="password"
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            placeholder={mode === "register" ? `${t("password")} (${t("passwordHint")})` : t("password")}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={mode === "register" ? 4 : undefined}
            required
            className="w-full border rounded-lg px-3 py-2"
          />
          {mode === "register" && (
            <input
              type="password"
              autoComplete="new-password"
              placeholder={t("confirmPassword")}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="w-full border rounded-lg px-3 py-2"
            />
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded-lg disabled:opacity-50"
          >
            {loading
              ? mode === "register" ? t("creatingAccount") : t("signingIn")
              : mode === "register" ? t("createAccount") : t("signIn")}
          </button>
        </form>
        <button
          type="button"
          onClick={() => {
            setMode((current) => current === "login" ? "register" : "login");
            setError(null);
          }}
          className="mt-5 w-full rounded-lg border-2 border-blue-600 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-800 shadow-sm transition hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
        >
          {mode === "register" ? t("existingCustomer") : t("newCustomer")}
        </button>
      </div>
    </main>
  );
}
