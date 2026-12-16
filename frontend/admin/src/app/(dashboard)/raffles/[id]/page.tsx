"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { adminApi, type Raffle, type Draw } from "@/lib/api-client";
import LotteryDrawReveal from "@/components/lottery-draw-reveal";

export default function RaffleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [raffle, setRaffle] = useState<Raffle | null>(null);
  const [draw, setDraw] = useState<Draw | null>(null);
  const [winner, setWinner] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(60);

  async function load() {
    try {
      const r = await adminApi.getRaffle(id);
      setRaffle(r);
      if (r.status === "closed" || r.status === "drawn") {
        setDraw(await adminApi.getDrawProof(id));
      } else {
        setDraw(null);
      }
    } catch (e: any) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  async function prepare() {
    if (!confirm("This will LOCK sales. Continue?")) return;
    setBusy(true);
    try {
      const d = await adminApi.prepareDraw(id);
      setDraw(d);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function execute() {
    if (!confirm("Start the one-minute draw animation? The server will choose the winner when it finishes.")) return;
    setBusy(true);
    setDrawing(true);
    setRemainingSeconds(60);
    let countdown: number | undefined;
    try {
      countdown = window.setInterval(() => {
        setRemainingSeconds((seconds) => Math.max(0, seconds - 1));
      }, 1000);
      await new Promise((resolve) => window.setTimeout(resolve, 60_000));
      const res = await adminApi.executeDraw(id);
      setWinner(res);
      await load();
    } catch (e: any) {
      alert(e.message);
    } finally {
      if (countdown !== undefined) window.clearInterval(countdown);
      setDrawing(false);
      setBusy(false);
    }
  }

  if (error) return <div className="text-red-600">{error}</div>;
  if (!raffle) return <div className="text-gray-500">Loading...</div>;

  const winnerTicket = winner?.winner?.ticketNumber ?? draw?.winnerTicket;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <Link href="/raffles" className="text-sm text-blue-600 hover:underline">
            ← ዕጣዎች
          </Link>
          <h2 className="text-2xl font-bold mt-2">{raffle.title}</h2>
        </div>
        <div className="flex items-center gap-3">
          {["draft", "active"].includes(raffle.status) && (
            <Link
              href={`/raffles/${raffle.id}/edit`}
              className="px-3 py-2 rounded text-sm bg-slate-900 text-white"
            >
              ዕጣ አርም
            </Link>
          )}
          <span className="px-3 py-1 rounded text-sm bg-slate-100 font-medium">
            {raffle.status}
          </span>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6 grid grid-cols-2 gap-4 text-sm">
        <Info label="Type" value={raffle.itemType === "birr" ? "Birr" : raffle.itemType} />
        <Info label="Price" value={`${Number(raffle.ticketPrice).toLocaleString()} ETB`} />
        <Info label="Total Tickets" value={raffle.totalTickets} />
        <Info label="Sales End" value={new Date(raffle.salesEndAt).toLocaleString()} />
        <Info label="Description" value={raffle.description || "—"} />
        <Info label="Specs" value={raffle.itemDetails?.specs || "—"} />
      </div>

      {/* Draw Panel */}
      {["active", "closed", "drawn"].includes(raffle.status) && (
        <div className="bg-white rounded-lg shadow p-6 space-y-4">
          <h3 className="text-lg font-semibold">Draw Control</h3>

          {(drawing || winnerTicket) && (
            <div className="rounded-xl border border-amber-200 bg-slate-50 p-5 sm:p-8">
              <LotteryDrawReveal ticketNumber={drawing ? null : winnerTicket} spinning={drawing} />
            </div>
          )}

          {winnerTicket && !drawing && (
            <div className="bg-green-50 border border-green-200 rounded p-4">
              {winner && (
                <div className="mt-4 text-center text-xs text-gray-600">
                  Index: {winner.winnerIndex} · Source: {winner.proof.source}
                </div>
              )}
            </div>
          )}

          {draw && (
            <div className="bg-gray-50 rounded p-4 text-xs space-y-2 font-mono break-all">
              <div>
                <span className="text-gray-500">ticketListHash:</span>{" "}
                {draw.ticketListHash}
              </div>
              {draw.randomSeed && (
                <div>
                  <span className="text-gray-500">randomSeed:</span>{" "}
                  {draw.randomSeed}
                </div>
              )}
              {draw.winnerTicket && (
                <div>
                  <span className="text-gray-500">winnerTicket:</span>{" "}
                  {draw.winnerTicket}
                </div>
              )}
            </div>
          )}

          <div className="flex gap-3">
            {raffle.status === "active" && (
              <button
                onClick={prepare}
                disabled={busy}
                className="px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white rounded text-sm disabled:opacity-50"
              >
                Step 1: Lock Sales & Publish Hash
              </button>
            )}
            {raffle.status === "closed" && (
              <button
                onClick={execute}
                disabled={busy}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm disabled:opacity-50"
              >
                {busy ? `Spinning… ${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, "0")}` : "Step 2: Start 1-minute draw"}
              </button>
            )}
            {raffle.status === "drawn" && (
              <Link
                href={`${process.env.NEXT_PUBLIC_WEB_URL || "http://localhost:3000"}/verify-draw/${encodeURIComponent(raffle.id)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-slate-700 text-white rounded text-sm"
              >
                View Public Proof ↗
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Info({ label, value }: { label: string; value: any }) {
  return (
    <div>
      <div className="text-gray-500 text-xs">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
