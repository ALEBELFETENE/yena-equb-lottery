"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { defaultClient, fetchBeacon } from "drand-client";
import LotteryDrawReveal from "@/components/lottery-draw-reveal";

const DRAND_DEFAULT_CHAIN =
  "8990e7a9aaed2ffed73dbd7092123d6f289930540d7651336225dc172e51b2ce";

type DrawProof = {
  raffleId: string;
  raffleTitle: string;
  itemType: "car" | "house" | "birr";
  ticketListHash: string;
  randomSeed: string;
  randomSource: string;
  winnerTicket: string;
  executedAt: string;
  proof: {
    signature: string;
    round: number;
    randomness: string;
    previousSignature: string;
    winnerIndex: number;
    totalTickets: number;
    ticketListHash: string;
    source: string;
  };
  ticketNumbers: string[];
};

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export default function VerifyDrawPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [proof, setProof] = useState<DrawProof | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    hashOk: boolean;
    winnerOk: boolean;
    beaconOk: boolean;
  } | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    fetch(`/api/draws/${encodeURIComponent(id)}/public-proof`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load draw proof");
        return data as DrawProof;
      })
      .then(setProof)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load draw proof"));
  }, [id]);

  async function verify() {
    if (!proof) return;
    setChecking(true);
    setVerificationError(null);
    try {
      const ticketListHash = await sha256(proof.ticketNumbers.join("\n"));
      if (proof.ticketNumbers.length === 0) throw new Error("Published ticket list is empty");
      const winnerIndex = Number(BigInt(proof.randomSeed) % BigInt(proof.ticketNumbers.length));
      const expectedSource = `drand:${DRAND_DEFAULT_CHAIN}`;
      let beaconOk = false;
      try {
        const beacon = await fetchBeacon(defaultClient(), proof.proof.round);
        beaconOk =
          beacon.round === proof.proof.round &&
          beacon.randomness.toLowerCase() === proof.proof.randomness.toLowerCase() &&
          beacon.signature.toLowerCase() === proof.proof.signature.toLowerCase() &&
          "previous_signature" in beacon &&
          beacon.previous_signature.toLowerCase() === proof.proof.previousSignature.toLowerCase() &&
          BigInt(`0x${beacon.randomness}`) === BigInt(proof.randomSeed) &&
          proof.randomSource === expectedSource &&
          proof.proof.source === expectedSource &&
          proof.proof.ticketListHash === proof.ticketListHash &&
          proof.proof.totalTickets === proof.ticketNumbers.length &&
          proof.proof.winnerIndex === winnerIndex;
      } catch (reason: unknown) {
        setVerificationError(
          reason instanceof Error ? reason.message : "Could not verify the drand beacon"
        );
      }

      setResult({
        hashOk: ticketListHash === proof.ticketListHash,
        winnerOk:
          proof.ticketNumbers[winnerIndex] === proof.winnerTicket &&
          proof.proof.winnerIndex === winnerIndex &&
          proof.proof.totalTickets === proof.ticketNumbers.length,
        beaconOk,
      });
    } catch (reason: unknown) {
      setResult(null);
      setVerificationError(
        reason instanceof Error ? reason.message : "Published draw proof is invalid"
      );
    } finally {
      setChecking(false);
    }
  }

  if (error) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="max-w-md bg-white p-8 rounded-xl shadow text-center">
          <h1 className="font-bold text-lg mb-2">Draw proof unavailable</h1>
          <p className="text-sm text-gray-600">{error}</p>
          <Link href="/" className="text-blue-600 text-sm hover:underline mt-4 inline-block">← Home</Link>
        </div>
      </main>
    );
  }
  if (!proof) {
    return <main className="min-h-screen flex items-center justify-center text-gray-500">Loading proof...</main>;
  }

  const verified = result?.hashOk && result.winnerOk && result.beaconOk;
  return (
    <main className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <header className="text-center">
          <Link href="/" className="text-sm text-blue-600 hover:underline">← Home</Link>
          <h1 className="text-3xl font-bold mt-3">Draw Proof</h1>
          <p className="text-gray-600">{proof.raffleTitle}</p>
        </header>

        <section className="bg-white rounded-xl shadow p-6 text-center">
          <LotteryDrawReveal ticketNumber={proof.winnerTicket} autoSpin />
          <p className="text-xs text-gray-500 mt-2">{new Date(proof.executedAt).toLocaleString()}</p>
        </section>

        <section className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-bold text-lg">Verify published result</h2>
            <button
              onClick={verify}
              disabled={checking}
              className="bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded disabled:opacity-50"
            >
              {checking ? "Checking..." : "Run verification"}
            </button>
          </div>
          <p className="text-sm text-gray-600">
            Recomputes the ticket-list hash and winner, then verifies the drand signature and seed against the pinned default chain.
          </p>
          {result && (
            <div className={`mt-4 rounded p-3 ${verified ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
              Ticket list hash: {result.hashOk ? "verified" : "mismatch"}; winner: {result.winnerOk ? "verified" : "mismatch"}; drand beacon: {result.beaconOk ? "verified" : "mismatch"}.
            </div>
          )}
          {verificationError && (
            <p role="alert" className="mt-3 text-sm text-red-700">{verificationError}</p>
          )}
        </section>

        <details className="bg-white rounded-xl shadow p-6">
          <summary className="cursor-pointer font-semibold">Published proof details</summary>
          <dl className="mt-4 space-y-2 break-all text-xs font-mono">
            <div>Ticket-list hash: {proof.ticketListHash}</div>
            <div>Random seed: {proof.randomSeed}</div>
            <div>Random source: {proof.randomSource}</div>
            <div>Winner index: {proof.proof.winnerIndex}</div>
            <div>Beacon round: {proof.proof.round}</div>
            <div>Beacon randomness: {proof.proof.randomness}</div>
            <div>Previous signature: {proof.proof.previousSignature || "—"}</div>
            <div>Beacon signature: {proof.proof.signature || "—"}</div>
          </dl>
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold">Tickets ({proof.ticketNumbers.length})</summary>
            <pre className="mt-2 max-h-64 overflow-auto bg-gray-50 p-3 text-xs">{proof.ticketNumbers.join("\n")}</pre>
          </details>
        </details>
      </div>
    </main>
  );
}
