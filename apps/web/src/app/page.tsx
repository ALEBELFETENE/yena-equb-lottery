import Link from "next/link";
import { serverFetch } from "@/lib/server-api";
import type { PublicWinner, Raffle } from "@/lib/api-client";

export default async function HomePage() {
  let raffles: Raffle[];
  let winners: PublicWinner[] = [];
  try {
    raffles = await serverFetch<Raffle[]>("/api/raffles");
  } catch (error) {
    console.error("Failed to load active raffles", error);
    return (
      <main className="mx-auto flex min-h-[65vh] max-w-7xl items-center px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-50 text-2xl text-amber-700">!</span>
          <p className="mt-6 text-sm font-bold uppercase tracking-[0.16em] text-blue-700">Service update</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">ዕጣዎች ለጊዜው አይገኙም</h1>
          <p className="mt-3 text-slate-600">
            የቅርብ ጊዜ ዕጣዎችን መጫን አልቻልንም። እባክዎ ቆይተው ይሞክሩ።
          </p>
          <a href="/" className="button-primary mt-7">Try again</a>
        </div>
      </main>
    );
  }

  try {
    winners = await serverFetch<PublicWinner[]>("/api/raffles/winners");
  } catch (error) {
    console.error("Failed to load public winners", error);
  }

  return (
    <main>
      <section className="relative isolate overflow-hidden bg-slate-950">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-700/60 via-slate-950 to-slate-950" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:py-28">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-300/25 bg-blue-400/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-blue-200">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Live experiences. Real prizes.
            </span>
            <h1 className="mt-6 text-4xl font-black leading-tight tracking-tight text-white sm:text-6xl">
              እድል ከተግባር <span className="text-blue-300">ይጀምራል</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-slate-300">
              የሚያስደስቱ ዕጣዎችን ይመልከቱ፣ ትኬትዎን በደቂቃዎች ይግዙ፣ ግልጽ የዕጣ ውጤቶችንም ይከታተሉ።
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#live-raffles" className="button-primary">የሚካሄዱ ዕጣዎችን ይመልከቱ <span aria-hidden="true" className="ml-2">↓</span></a>
              <Link href="/my-tickets" className="inline-flex items-center justify-center rounded-lg border border-white/20 px-5 py-3 font-semibold text-white transition hover:bg-white/10">
                View my tickets
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-slate-300">
              <span><strong className="text-white">Clear</strong> ticket pricing</span>
              <span><strong className="text-white">Public</strong> draw verification</span>
              <span><strong className="text-white">Simple</strong> checkout</span>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-lg">
            <div className="absolute -inset-5 rounded-[2rem] bg-blue-500/20 blur-3xl" />
            <div className="relative rounded-[2rem] border border-white/10 bg-white/5 p-3 shadow-2xl backdrop-blur">
              <div className="flex min-h-[300px] flex-col justify-between rounded-[1.5rem] bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-950 p-7 sm:min-h-[360px] sm:p-9">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">Featured experience</span>
                  <span className="text-3xl" aria-hidden="true">✦</span>
                </div>
                <div>
                  <p className="text-sm font-semibold text-blue-100">One ticket can change everything</p>
                  <p className="mt-2 text-3xl font-black leading-tight text-white sm:text-4xl">ትልቁ የሂወት መሰናክል ተስፋ መቁረጥ ነው!!</p>
                  <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-white/20">
                    <div className="h-full w-2/3 rounded-full bg-cyan-300" />
                  </div>
                  <p className="mt-2 text-xs text-blue-100">አሁያኑ ዕጣዎችን ከታች ይመልከቱ</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {winners.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8" aria-labelledby="recent-winners-title">
          <div className="mb-6">
            <p className="text-sm font-bold uppercase tracking-[0.15em] text-amber-700">Verified draw results</p>
            <h2 id="recent-winners-title" className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">Recent winners</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {winners.map((winner) => (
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
          <span className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-600">
            {raffles.length} ዕጣዎች ይገኛሉ
          </span>
        </div>
        {raffles.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-2xl">🎟️</span>
            <h3 className="mt-5 text-lg font-bold text-slate-900">እስካሁን የሚካሄዱ ዕጣዎች የሉም</h3>
            <p className="mt-2 text-sm text-slate-600">New prizes are on the way. Check back soon.</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {raffles.map((raffle) => {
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
                  {raffle.description && (
                    <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-slate-600">
                      {raffle.description}
                    </p>
                  )}
                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Ticket price</p>
                      <p className="mt-1 text-lg font-extrabold text-blue-700">{Number(raffle.ticketPrice).toLocaleString()} ETB</p>
                    </div>
                    {raffle.remaining !== undefined && (
                      <p className="text-right text-xs text-slate-500"><strong className="block text-sm text-slate-800">{raffle.remaining}</strong> remaining</p>
                    )}
                  </div>
                  <Link
                    href={`/raffle/${encodeURIComponent(raffle.id)}`}
                    className="button-primary mt-5 w-full"
                  >
                    View prize <span aria-hidden="true" className="ml-2 transition group-hover:translate-x-1">→</span>
                  </Link>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
