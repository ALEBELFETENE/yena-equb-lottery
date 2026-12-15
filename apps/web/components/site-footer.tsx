"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n";

export default function SiteFooter() {
  const { t } = useLanguage();
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>{t("footerText")}</p>
        <div className="flex gap-5">
          <Link href="/" className="hover:text-slate-900">{t("home")}</Link>
          <Link href="/my-tickets" className="hover:text-slate-900">{t("myTickets")}</Link>
          <Link href="/login" className="hover:text-slate-900">{t("signIn")}</Link>
        </div>
      </div>
    </footer>
  );
}
