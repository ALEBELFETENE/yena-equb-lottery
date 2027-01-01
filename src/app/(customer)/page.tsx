import Link from "next/link";
import CustomerRaffleCatalog from "@/components/customer-raffle-catalog";

export default function HomePage() {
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

      <CustomerRaffleCatalog />
    </main>
  );
}
