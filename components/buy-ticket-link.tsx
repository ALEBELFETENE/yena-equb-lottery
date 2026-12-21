"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n";

export default function BuyTicketLink({ href }: { href: string }) {
  const { t } = useLanguage();

  return (
    <Link
      href={href}
      className="block w-full rounded-lg bg-blue-600 py-3 text-center font-semibold text-white hover:bg-blue-700"
    >
      {t("buyTicket")}
    </Link>
  );
}
