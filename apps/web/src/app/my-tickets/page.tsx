"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, type Ticket } from "@/lib/api-client";
import { useLanguage } from "@/lib/i18n";

export default function MyTicketsPage() {
  const { t, language } = useLanguage();
  const router = useRouter();
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      router.push("/login");
      return;
    }
    api.myTickets().then(setTickets).catch((e) => setError(e.message));
  }, [router]);

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto px-4 py-10">
        <Link href="/" className="text-sm text-blue-600 hover:underline">
          {t("back")}
        </Link>
        <h1 className="text-2xl font-bold mt-4 mb-6">{t("myTicketsTitle")}</h1>

        {error && (
          <div className="bg-red-50 text-red-700 text-sm p-3 rounded">
            {error}
          </div>
        )}

        {tickets === null && !error && (
          <p className="text-gray-500">{t("loading")}</p>
        )}

        {tickets && tickets.length === 0 && (
          <div className="bg-white rounded-lg p-8 text-center text-gray-500">
            {t("noTickets")}
          </div>
        )}

        {tickets && tickets.length > 0 && (
          <div className="space-y-2">
            {tickets.map((t) => (
              <div
                key={t.id}
                className="bg-white rounded-lg shadow px-4 py-3 flex justify-between items-center"
              >
                <span className="font-mono font-bold">{t.ticketNumber}</span>
                <span className="text-xs text-gray-500">
                  {new Date(t.createdAt).toLocaleDateString(language === "am" ? "am-ET" : language === "om" ? "om-ET" : "en-US")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
