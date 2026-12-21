"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { adminApi, type AdminOrder, type OrderStats } from "@/lib/admin-api-client";

const STATUSES = ["all", "review", "paid", "pending", "failed", "expired"] as const;
const PRIZE_TYPES = ["all", "car", "house", "birr"] as const;
type PrizeTypeFilter = typeof PRIZE_TYPES[number];

function isDateInRange(value: string, from: string, to: string) {
  if (!from && !to) return true;
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return false;
  const start = from ? new Date(`${from}T00:00:00`).getTime() : Number.NEGATIVE_INFINITY;
  const end = to ? new Date(`${to}T23:59:59.999`).getTime() : Number.POSITIVE_INFINITY;
  return timestamp >= start && timestamp <= end;
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [stats, setStats] = useState<OrderStats | null>(null);
  const [filter, setFilter] = useState<typeof STATUSES[number]>("all");
  const [typeFilter, setTypeFilter] = useState<PrizeTypeFilter>("all");
  const [raffleFilter, setRaffleFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [orderDateFrom, setOrderDateFrom] = useState("");
  const [orderDateTo, setOrderDateTo] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [proofOrderId, setProofOrderId] = useState<string | null>(null);

  async function load() {
    try {
      const [o, s] = await Promise.all([
        adminApi.listOrders(),
        adminApi.orderStats(),
      ]);
      setOrders(o);
      setStats(s);
    } catch (e: any) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function failOrder(id: string) {
    if (!confirm("Reject this payment proof and mark the order as failed?")) return;
    setBusy(true);
    try {
      await adminApi.markOrderFailed(id);
      await load();
    } catch (e: any) {
      alert(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function approveOrder(id: string) {
    if (!confirm("Approve this payment and issue tickets?")) return;
    setBusy(true);
    try {
      await adminApi.approvePayment(id);
      await load();
    } catch (e: any) {
      alert(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (error) return <div className="text-red-600">{error}</div>;
  const matchingOrders = orders?.filter((order) => {
    const raffleFinished = ["drawn", "cancelled"].includes(order.raffle.status);
    const unresolved = ["pending", "review"].includes(order.status);
    const archived = raffleFinished && !unresolved;
    const query = search.trim().toLocaleLowerCase();
    const searchableText = [
      order.id,
      order.user.phone,
      order.user.fullName,
      order.paymentRef,
      order.submittedReference,
      order.raffle.title,
      ...order.tickets.map((ticket) => ticket.ticketNumber),
    ].filter(Boolean).join(" ").toLocaleLowerCase();
    return (filter === "all" || order.status === filter) &&
      (typeFilter === "all" || order.raffle.itemType === typeFilter) &&
      (raffleFilter === "all" || order.raffleId === raffleFilter) &&
      (!query || searchableText.includes(query)) &&
      isDateInRange(order.createdAt, orderDateFrom, orderDateTo);
  }) ?? null;
  const filteredOrders = matchingOrders?.filter((order) => {
    const raffleFinished = ["drawn", "cancelled"].includes(order.raffle.status);
    const unresolved = ["pending", "review"].includes(order.status);
    return showArchived || !(raffleFinished && !unresolved);
  }) ?? null;
  const raffleOptions = Array.from(new Map((orders ?? []).map((order) => [order.raffleId, order.raffle.title])).entries())
    .sort((a, b) => a[1].localeCompare(b[1]));
  const clearFilters = () => {
    setFilter("all");
    setTypeFilter("all");
    setRaffleFilter("all");
    setSearch("");
    setOrderDateFrom("");
    setOrderDateTo("");
    setShowArchived(false);
  };

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Orders</h2>

      {/* Stats cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-6">
          <Stat label="Total Orders" value={String(stats.total)} />
          <Stat label="Paid" value={String(stats.paid)} tone="green" />
          <Stat label="Pending" value={String(stats.pending)} tone="yellow" />
          <Stat label="Needs Review" value={String(stats.review)} tone="yellow" />
          <Stat label="Failed" value={String(stats.failed)} tone="red" />
          <Stat
            label="Revenue"
            value={`${Number(stats.totalRevenue).toLocaleString()} ETB`}
            tone="blue"
          />
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex gap-2 mb-4">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded text-sm font-medium ${
              filter === s
                ? "bg-slate-900 text-white"
                : "bg-white border hover:bg-gray-50"
            }`}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap gap-2" aria-label="Filter orders by prize type">
        {PRIZE_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setTypeFilter(type)}
            aria-pressed={typeFilter === type}
            className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize ${
              typeFilter === type ? "bg-blue-700 text-white" : "border bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {type === "all" ? "All prize types" : type === "birr" ? "Birr" : type === "car" ? "Car" : "House"}
          </button>
        ))}
      </div>
      <label className="mb-4 flex items-center gap-2 text-sm font-medium text-slate-700">
        <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />
        Show archived orders
      </label>

      <div className="mb-4 grid gap-3 rounded-lg border bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-sm font-medium text-slate-700 lg:col-span-2">
          Search orders
          <input value={search} onChange={(event) => setSearch(event.target.value)} type="search" placeholder="Phone, ticket, reference, raffle" className="mt-1 block w-full rounded-lg border px-3 py-2 font-normal" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Raffle
          <select value={raffleFilter} onChange={(event) => setRaffleFilter(event.target.value)} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 font-normal">
            <option value="all">All raffles</option>
            {raffleOptions.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Order date from
          <input type="date" value={orderDateFrom} max={orderDateTo || undefined} onChange={(event) => setOrderDateFrom(event.target.value)} className="mt-1 block w-full rounded-lg border px-3 py-2 font-normal" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Order date to
          <input type="date" value={orderDateTo} min={orderDateFrom || undefined} onChange={(event) => setOrderDateTo(event.target.value)} className="mt-1 block w-full rounded-lg border px-3 py-2 font-normal" />
        </label>
        <button type="button" onClick={clearFilters} className="justify-self-start text-sm font-semibold text-blue-700 hover:underline">Clear filters</button>
      </div>

      {!filteredOrders ? (
        <div className="text-gray-500">Loading...</div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white rounded-lg p-8 text-center text-gray-500">
          {orders?.length === 0
            ? `No orders ${filter !== "all" ? `with status "${filter}"` : "yet"}.`
            : !showArchived && matchingOrders?.length
              ? "No current orders in this filter. Turn on archived orders to see past entries."
            : "No orders match these filters."}
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-100 text-left">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">User</th>
                <th className="p-3">ዕጣ</th>
                <th className="p-3">Prize type</th>
                <th className="p-3">Qty</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Method</th>
                <th className="p-3">Reference</th>
                <th className="p-3">Proof</th>
                <th className="p-3">Status</th>
                <th className="p-3">Tickets</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((o) => (
                <tr key={o.id} className="border-t hover:bg-gray-50">
                  <td className="p-3 text-xs text-gray-600 whitespace-nowrap">
                    {new Date(o.createdAt).toLocaleString()}
                  </td>
                  <td className="p-3 font-mono text-xs">{o.user.phone}</td>
                  <td className="p-3 max-w-[150px] truncate" title={o.raffle.title}>
                    {o.raffle.title}
                  </td>
                  <td className="p-3 capitalize">{o.raffle.itemType === "birr" ? "Birr" : o.raffle.itemType}</td>
                  <td className="p-3">{o.quantity}</td>
                  <td className="p-3 whitespace-nowrap">
                    {Number(o.amount).toLocaleString()} ETB
                  </td>
                  <td className="p-3 font-mono text-xs">
                    {o.paymentMethod || "—"}
                  </td>
                  <td className="p-3 font-mono text-xs">
                    {o.submittedReference || o.paymentRef || "—"}
                  </td>
                  <td className="p-3">
                    {o.proofAvailable ? (
                      <button
                        onClick={() => setProofOrderId(o.id)}
                        className="text-blue-700 hover:underline text-xs"
                      >
                        View
                      </button>
                    ) : "—"}
                  </td>
                  <td className="p-3">
                    <StatusBadge status={o.status} />
                  </td>
                  <td className="p-3 text-xs font-mono">
                    {o.tickets.length === 0
                      ? "—"
                      : o.tickets.length <= 2
                      ? o.tickets.map((t) => t.ticketNumber).join(", ")
                      : `${o.tickets[0].ticketNumber} +${o.tickets.length - 1}`}
                  </td>
                  <td className="p-3">
                    {o.status === "review" && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => approveOrder(o.id)}
                          disabled={busy}
                          className="text-green-700 hover:underline text-xs disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => failOrder(o.id)}
                          disabled={busy}
                          className="text-red-600 hover:underline text-xs disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                    {o.status === "pending" && (
                      <button onClick={() => failOrder(o.id)} disabled={busy} className="text-red-600 hover:underline text-xs disabled:opacity-50">
                        Fail
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {proofOrderId && (
        <PaymentProofModal orderId={proofOrderId} onClose={() => setProofOrderId(null)} />
      )}
    </div>
  );
}

function PaymentProofModal({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    adminApi.getPaymentProof(orderId)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (active) setImageUrl(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load payment proof");
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [orderId]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-xl bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold">Payment proof</h3>
          <button onClick={onClose} className="rounded px-3 py-1 text-sm hover:bg-slate-100">Close</button>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!error && !imageUrl && <p className="text-sm text-slate-500">Loading proof…</p>}
        {imageUrl && <img src={imageUrl} alt="Customer payment proof" className="mx-auto max-h-[75vh] max-w-full object-contain" />}
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "gray",
}: {
  label: string;
  value: string;
  tone?: "gray" | "green" | "yellow" | "red" | "blue";
}) {
  const tones = {
    gray: "bg-white",
    green: "bg-green-50 border-green-200",
    yellow: "bg-yellow-50 border-yellow-200",
    red: "bg-red-50 border-red-200",
    blue: "bg-blue-50 border-blue-200",
  };
  return (
    <div className={`${tones[tone]} border rounded-lg p-4`}>
      <div className="text-xs text-gray-500 mb-1">{label}</div>
      <div className="text-lg font-bold">{value}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    paid: "bg-green-100 text-green-800",
    review: "bg-orange-100 text-orange-800",
    pending: "bg-yellow-100 text-yellow-800",
    failed: "bg-red-100 text-red-800",
    expired: "bg-gray-100 text-gray-700",
  };
  return (
    <span
      className={`px-2 py-1 rounded text-xs font-medium ${
        colors[status] || "bg-gray-100 text-gray-700"
      }`}
    >
      {status}
    </span>
  );
}
