"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LanguageSwitcher, useLanguage } from "@/lib/i18n";

export default function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);
  const { t } = useLanguage();

  useEffect(() => {
    setSignedIn(Boolean(localStorage.getItem("token")));
  }, [pathname]);

  function signOut() {
    localStorage.removeItem("token");
    setSignedIn(false);
    router.push("/");
  }

  const links = [
    { href: "/", label: t("home") },
    ...(signedIn ? [{ href: "/my-tickets", label: t("myTickets") }] : []),
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="Alex እቁብ home">
          <Image src="/alex-lottery.svg" alt="Alex እቁብ logo" width={64} height={64} priority />
          <span className="whitespace-nowrap text-sm font-extrabold tracking-[0.08em] text-slate-950 sm:text-lg">ALEX እቁብ</span>
        </Link>

        <nav className="flex items-center gap-5 sm:gap-7 lg:gap-12" aria-label="Main navigation">
          {links.map((link) => {
            const active = pathname === link.href || (link.href !== "/" && pathname.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`hidden px-0 py-2 text-sm font-semibold transition sm:inline sm:px-2 ${
                  active ? "text-blue-700" : "text-slate-600 hover:text-slate-950"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          {signedIn ? (
            <button type="button" onClick={signOut} className="button-secondary !px-4 !py-2 text-sm">
              {t("signOut")}
            </button>
          ) : (
            <Link href="/login" className="button-primary !px-4 !py-2 text-sm sm:!px-5">
              {t("signIn")}
            </Link>
          )}
          <LanguageSwitcher />
        </nav>
      </div>
      {signedIn && (
        <Link href="/my-tickets" className="block border-t border-slate-100 px-4 py-2 text-center text-xs font-semibold text-slate-600 sm:hidden">
          {t("myTickets")}
        </Link>
      )}
    </header>
  );
}
