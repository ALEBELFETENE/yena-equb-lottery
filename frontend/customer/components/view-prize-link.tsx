"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n";

export default function ViewPrizeLink({ href }: { href: string }) {
  const { t } = useLanguage();

  return (
    <Link href={href} className="button-primary mt-5 w-full">
      {t("viewPrize")}
      <span aria-hidden="true" className="ml-2 transition group-hover:translate-x-1">→</span>
    </Link>
  );
}
