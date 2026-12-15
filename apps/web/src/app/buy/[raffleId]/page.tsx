"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api, type Raffle, type Order } from "@/lib/api-client";

export default function BuyPage() {
  const { raffleId } = useParams<{ raffleId: string }>();
  const router = useRouter();
  const [raffle, setRaffle] = useState<Raffle | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      router.push("/login");
      return;
    }
    api.getRaffle(raffleId).then(setRaffle).catch((e) => setError(e.message));
  }, [raffleId, router]);

  if (error && !raffle) {
    return (
      <main className="min-h-screen flex items-center justify-center text-red-600">
        {error}
      </main>
    );
  }

  if (!raffle) {
    return (
      <main className="min-h-screen flex items-center justify-center text-gray-500">
        Loading...
      </main>
    );
  }

  const remaining = raffle.remaining ?? raffle.totalTickets - (raffle.ticketsSold ?? 0);
  const total = Number(raffle.ticketPrice) * quantity;
  const maxQty = Math.min(10, remaining);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const order = await api.createOrder(raffleId, quantity);
      router.push(`/buy/${raffleId}/verify?orderId=${order.id}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-lg mx-auto px-4 py-10">
        <Link href={`/raffle/${raffleId}`} className="text-sm text-blue-600 hover:underline">
          ← Back
        </Link>

        <div className="mt-6 bg-white rounded-xl shadow p-6">
          <h1 className="text-2xl font-bold mb-1">{raffle.title}</h1>
          <p className="text-sm text-gray-500 mb-6">
            {Number(raffle.ticketPrice).toLocaleString()} ETB per ticket
          </p>

          {error && (
            <div className="bg-red-50 text-red-700 text-sm p-3 rounded mb-4">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">
                Number of tickets
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="w-10 h-10 rounded border text-lg"
                >
                  −
                </button>
                <input
                  type="number"
                  min={1}
                  max={maxQty}
                  value={quantity}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setQuantity(Math.min(maxQty, Math.max(1, v)));
                  }}
                  className="w-20 text-center border rounded h-10"
                />
                <button
                  type="button"
                  onClick={() => setQuantity(Math.min(maxQty, quantity + 1))}
                  className="w-10 h-10 rounded border text-lg"
                >
                  +
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Max {maxQty} per order
              </p>
            </div>

            <div className="border-t pt-4 flex justify-between font-semibold">
              <span>Total</span>
              <span className="text-blue-600">
                {total.toLocaleString()} ETB
              </span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg disabled:opacity-50"
            >
              {loading ? "Creating order..." : "Continue to Payment"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}