"use client";

import { useEffect, useState } from "react";

export default function LotteryDrawReveal({
  ticketNumber,
  spinning = false,
  autoSpin = false,
}: {
  ticketNumber?: string | null;
  spinning?: boolean;
  autoSpin?: boolean;
}) {
  const finalDigits = ticketNumber?.match(/(\d+)$/)?.[1] ?? "000000";
  const visibleDigits = finalDigits.padStart(6, "0").slice(-6);
  const [digits, setDigits] = useState("000000");
  const [rolling, setRolling] = useState(spinning || autoSpin);

  useEffect(() => {
    const shouldAnimate = spinning || (autoSpin && Boolean(ticketNumber));
    if (!shouldAnimate) {
      setDigits(visibleDigits);
      setRolling(false);
      return;
    }

    setRolling(true);
    let tick = 0;
    const interval = window.setInterval(() => {
      tick += 1;
      setDigits(Array.from({ length: 6 }, (_, index) => String((tick * (index + 3) + index * 7) % 10)).join(""));
    }, 65);

    if (spinning) {
      return () => window.clearInterval(interval);
    }

    const timeout = window.setTimeout(() => {
      window.clearInterval(interval);
      setDigits(visibleDigits);
      setRolling(false);
    }, 4500);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [spinning, autoSpin, ticketNumber, visibleDigits]);

  return (
    <section className="mx-auto w-full max-w-4xl text-center" aria-label={ticketNumber ? `Winning ticket ${ticketNumber}` : "Lottery draw in progress"}>
      <h3 className="mb-5 text-lg font-black tracking-[0.12em] text-slate-900 sm:text-2xl">
        {rolling ? "DRAWING LOTTERY NUMBERS" : "🏆 WINNING NUMBERS"}
      </h3>

      {rolling ? (
        <div className="mx-auto grid max-w-5xl grid-cols-6 gap-2 sm:gap-4" aria-hidden="true">
          {digits.split("").map((digit, index) => (
            <div key={index} className="relative grid h-24 place-items-center overflow-hidden rounded-2xl border-2 border-amber-500 bg-gradient-to-b from-slate-900 via-blue-950 to-slate-900 font-mono text-5xl font-black text-white shadow-[0_0_24px_rgba(37,99,235,0.35)] sm:h-36 sm:text-7xl">
              <span className="absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-white/20 to-transparent" />
              <span className="absolute top-0 -translate-y-5 scale-90 text-white/20 blur-[2px] sm:-translate-y-8">{(Number(digit) + 9) % 10}</span>
              <span className="relative drop-shadow-[0_0_12px_rgba(59,130,246,0.9)]">{digit}</span>
              <span className="absolute bottom-0 translate-y-5 scale-90 text-white/20 blur-[2px] sm:translate-y-8">{(Number(digit) + 1) % 10}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-slate-950 to-blue-950 px-4 py-6 text-white shadow-[0_0_32px_rgba(245,158,11,0.2)] sm:px-8 sm:py-8">
          <p className="mb-5 text-lg font-black tracking-wide text-amber-300 sm:text-2xl">🏆 WINNING TICKET</p>
          <div className="flex flex-wrap justify-center gap-2 sm:gap-4" aria-label={`Winning digits ${visibleDigits}`}>
            {visibleDigits.split("").map((digit, index) => (
              <span key={index} className="grid h-14 w-14 place-items-center rounded-full border-4 border-amber-300 bg-gradient-to-b from-yellow-300 to-amber-500 font-mono text-3xl font-black text-slate-950 shadow-[0_6px_0_#92400e,0_0_22px_rgba(250,204,21,0.55)] sm:h-20 sm:w-20 sm:text-5xl">
                {digit}
              </span>
            ))}
          </div>
          {ticketNumber && <p className="mt-6 break-all font-mono text-base font-bold text-white sm:text-xl">Ticket: {ticketNumber}</p>}
          <p className="mt-3 text-sm text-slate-200">Congratulations to the winning ticket!</p>
        </div>
      )}

      {rolling && <p className="mt-4 text-sm font-medium text-slate-500">The server will select and verify the winner when the animation finishes.</p>}
    </section>
  );
}
