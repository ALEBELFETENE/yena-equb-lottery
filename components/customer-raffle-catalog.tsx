"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ViewPrizeLink from "@/components/view-prize-link";
import { api, type PublicWinner, type Raffle } from "@/lib/api-client";

export default function CustomerRaffleCatalog() {
  const [raffles, setRaffles] = useState<Raffle[]>([]);
  const [winners, setWinners] = useState<PublicWinner[]>([]);
  const [rafflesLoading, setRafflesLoading] = useState(true);
  const [rafflesFailed, setRafflesFailed] = useState(false);

  useEffect(() => {
    let active = true;
    api.listRaffles().then((result) => {
      if (active) setRaffles(Array.isArray(result) ? result : []);
    }).catch((error) => {
      console.error("Failed to load active raffles", error);
      if (active) setRafflesFailed(true);
    }).finally(() => {
      if (active) setRafflesLoading(false);
    });

    api.listWinners().then((result) => {
      if (active) setWinners(Array.isArray(result) ? result : []);
    }).catch((error) => {
      console.error("Failed to load public winners", error);
    });

    return () => { active = false; };
  }, []);

  const safeWinners = Array.isArray(winners) ? winners : [];
  const safeRaffles = Array.isArray(raffles) ? raffles : [];

  return (
    <>
      {safeWinners.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8" aria-labelledby="recent-winners-title">
          <div className="mb-6">
            <p className="text-sm font-bold uppercase tracking-[0.15em] text-amber-700">Verified draw results</p>
            <h2 id="recent-winners-title" className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">Recent winners</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {safeWinners.map((winner) => (
              <article key={winner.id} className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Winner confirmed</p>
                    <h3 className="mt-1 text-lg font-bold text-slate-950">{winner.title}</h3>
                    <p className="mt-1 text-sm capitalize text-slate-500">{winner.itemType === "birr" ? "Birr" : winner.itemType} prize</p>
                  </div>
                  <span aria-hidden="true" className="text-2xl">🏆</span>
                </div>
                <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 font-mono text-lg font-bold text-slate-900">{winner.winnerTicket}</p>
                <p className="mt-2 text-xs text-slate-500">Drawn {new Date(winner.executedAt).toLocaleDateString()}</p>
                <Link href={`/verify-draw/${encodeURIComponent(winner.id)}`} className="button-primary mt-4 w-full">
                  Show Winner <span aria-hidden="true" className="ml-2">→</span>
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}

      <section id="live-raffles" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.15em] text-blue-700">የሚወዱትን ዕጣ ይምረጡ</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">የሚቀጥሉ ዕጣዎች</h2>
          </div>
          {!rafflesLoading && !rafflesFailed && (
            <span className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-600">
              {safeRaffles.length} ዕጣዎች ይገኛሉ
            </span>
          )}
        </div>

        {rafflesLoading ? (
          <div className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center text-sm text-slate-600" role="status">Loading raffles…</div>
        ) : rafflesFailed ? (
          <div className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center">
            <h3 className="text-lg font-bold text-slate-900">ዕጣዎች ለጊዜው አይገኙም</h3>
            <p className="mt-2 text-sm text-slate-600">የቅርብ ጊዜ ዕጣዎችን መጫን አልቻልንም። እባክዎ ቆይተው ይሞክሩ።</p>
            <button type="button" onClick={() => window.location.reload()} className="button-primary mt-6">Try again</button>
          </div>
        ) : safeRaffles.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-2xl">🎟️</span>
            <h3 className="mt-5 text-lg font-bold text-slate-900">እስካሁን የሚካሄዱ ዕጣዎች የሉም</h3>
            <p className="mt-2 text-sm text-slate-600">New prizes are on the way. Check back soon.</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {safeRaffles.map((raffle) => {
              const photos = Array.isArray(raffle.itemDetails?.photos) ? raffle.itemDetails.photos : [];
              const prizePhoto = photos.find((photo): photo is string => typeof photo === "string");
              const registrationOpen = raffle.status === "active" && new Date(raffle.salesEndAt).getTime() > Date.now();
              const raffleLabel = raffle.status === "closed" ? "ድልድል በመጠባበቅ ላይ" : registrationOpen ? "Live" : "ምዝገባ ተዘግቷል";
              return (
                <article key={raffle.id} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
                  <div className="relative flex h-48 items-center justify-center overflow-hidden bg-gradient-to-br from-slate-100 to-blue-100 text-7xl">
                    {prizePhoto ? (
                      <img src={prizePhoto} alt={`${raffle.title} prize`} className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <span aria-hidden="true">{raffle.itemType === "car" ? "🚗" : raffle.itemType === "birr" ? "💵" : "🏠"}</span>
                    )}
                    <span className={`absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-xs font-bold uppercase tracking-wide shadow-sm ${registrationOpen ? "text-emerald-700" : "text-amber-700"}`}>{raffleLabel}</span>
                  </div>
                  <div className="p-5 sm:p-6">
                    <h3 className="text-xl font-bold tracking-tight text-slate-950">{raffle.title}</h3>
                    {raffle.description && <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-slate-600">{raffle.description}</p>}
                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Ticket price</p>
                        <p className="mt-1 text-lg font-extrabold text-blue-700">{Number(raffle.ticketPrice).toLocaleString()} ETB</p>
                      </div>
                      {raffle.remaining !== undefined && (
                        <p className="text-right text-xs text-slate-500"><strong className="block text-sm text-slate-800">{raffle.remaining}</strong> remaining</p>
                      )}
                    </div>
                    <ViewPrizeLink href={`/raffle/${encodeURIComponent(raffle.id)}`} />
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
