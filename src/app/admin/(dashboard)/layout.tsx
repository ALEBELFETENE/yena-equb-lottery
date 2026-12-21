"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LanguageSwitcher, useLanguage } from "@/lib/admin-i18n";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [authorized, setAuthorized] = useState(false);
  const { t } = useLanguage();

  useEffect(() => {
    if (!localStorage.getItem("admin_token")) {
      router.replace("/admin/login");
      return;
    }
    setAuthorized(true);
  }, [router]);

 const nav = [
   { href: "/admin/raffles", label: t("raffles"), icon: "◈" },
   { href: "/admin/raffles/new", label: t("newRaffle"), icon: "+" },
   { href: "/admin/orders", label: t("orders"), icon: "↗" },
 ];

  if (!authorized) {
    return <main className="p-6 text-sm text-slate-500">{t("checking")}</main>;
  }

  return (
   <div className="min-h-screen bg-slate-50 md:flex">
     <aside className="flex flex-col bg-slate-950 text-white md:min-h-screen md:w-64 md:shrink-0">
       <div className="border-b border-white/10 px-5 py-5">
         <Link href="/admin/raffles" className="flex items-center gap-3">
           <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-lg font-black">R</span>
           <span>
             <span className="block font-bold tracking-tight">ዕጣ Admin</span>
             <span className="mt-0.5 block text-xs text-slate-400">{t("workspace")}</span>
           </span>
         </Link>
        </div>
       <div className="flex items-center justify-between px-4 pt-3"><LanguageSwitcher /></div>
       <nav className="flex gap-2 overflow-x-auto p-3 md:flex-1 md:flex-col md:gap-1" aria-label="Admin navigation">
         {nav.map((n) => {
           const active = n.href === "/admin/raffles"
             ? pathname === n.href || (pathname.startsWith("/admin/raffles/") && !pathname.startsWith("/admin/raffles/new"))
             : pathname === n.href || pathname.startsWith(`${n.href}/`);
           return (
             <Link
               key={n.href}
               href={n.href}
               aria-current={active ? "page" : undefined}
               className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                 active
                   ? "bg-blue-600 font-semibold text-white shadow-lg shadow-blue-950/30"
                   : "text-slate-300 hover:bg-white/10 hover:text-white"
               }`}
             >
               <span className="grid h-6 w-6 place-items-center rounded-md bg-white/10 font-bold">{n.icon}</span>
               {n.label}
             </Link>
           );
         })}
        </nav>
        <button
          onClick={() => {
            localStorage.removeItem("admin_token");
            router.push("/admin/login");
          }}
          className="m-3 rounded-xl border border-white/10 px-3 py-2.5 text-left text-sm font-semibold text-slate-300 transition hover:border-red-400/30 hover:bg-red-500/10 hover:text-white"
        >
          {t("signOut")}
        </button>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
