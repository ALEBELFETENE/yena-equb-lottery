"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { adminApi, type Raffle } from "@/lib/admin-api-client";

const PRIZE_TYPES = ["all", "car", "house", "birr"] as const;
type PrizeTypeFilter = typeof PRIZE_TYPES[number];
const RAFFLE_STATUSES = ["all", "draft", "active", "closed", "drawn", "cancelled"] as const;

function isDateInRange(value: string | null | undefined, from: string, to: string) {
  if (!from && !to) return true;
  if (!value) return false;
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return false;
  const start = from ? new Date(`${from}T00:00:00`).getTime() : Number.NEGATIVE_INFINITY;
  const end = to ? new Date(`${to}T23:59:59.999`).getTime() : Number.POSITIVE_INFINITY;
  return timestamp >= start && timestamp <= end;
}

export default function RafflesPage() {
  const [raffles, setRaffles] = useState<Raffle[] | null>(null);
  const [typeFilter, setTypeFilter] = useState<PrizeTypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<typeof RAFFLE_STATUSES[number]>("all");
  const [search, setSearch] = useState("");
  const [drawDateFrom, setDrawDateFrom] = useState("");
  const [drawDateTo, setDrawDateTo] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      setRaffles(await adminApi.listRaffles());
    } catch (e: any) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function activate(id: string) {
    try {
      await adminApi.activateRaffle(id);
      load();
    } catch (e: any) {
      alert(e.message);
    }
  }

  async function cancel(id: string) {
    if (!confirm("ይህን ዕጣ ይሰርዙ?")) return;
    try {
      await adminApi.cancelRaffle(id);
      load();
    } catch (e: any) {
      alert(e.message);
    }
  }

  if (error) return <div className="text-red-600">{error}</div>;
  if (!raffles) return <div className="text-gray-500">Loading...</div>;
  const matchingRaffles = raffles.filter((raffle) => {
    const query = search.trim().toLocaleLowerCase();
    const drawDate = raffle.drawAt;
    const searchableText = `${raffle.title} ${raffle.id} ${raffle.description ?? ""}`.toLocaleLowerCase();
    return (typeFilter === "all" || raffle.itemType === typeFilter) &&
      (statusFilter === "all" || raffle.status === statusFilter) &&
      (!query || searchableText.includes(query)) &&
      isDateInRange(drawDate, drawDateFrom, drawDateTo);
  });
  const filteredRaffles = matchingRaffles.filter((raffle) => {
    const archived = ["drawn", "cancelled"].includes(raffle.status);
    return showArchived || statusFilter !== "all" || !archived;
  });
  const clearFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setStatusFilter("all");
    setDrawDateFrom("");
    setDrawDateTo("");
    setShowArchived(false);
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">ዕጣዎች</h2>
        <Link
          href="/admin/raffles/new"
          className="bg-slate-900 text-white px-4 py-2 rounded-lg text-sm"
        >
          + አዲስ ዕጣ
        </Link>
      </div>

      <div className="mb-4 flex flex-wrap gap-2" aria-label="Filter raffles by prize type">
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
            {type === "all" ? "All types" : type === "birr" ? "Birr" : type === "car" ? "Car" : "House"}
          </button>
        ))}
      </div>
      <div className="mb-4 grid gap-3 rounded-lg border bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-sm font-medium text-slate-700 lg:col-span-2">
          Search raffles
          <input value={search} onChange={(event) => setSearch(event.target.value)} type="search" placeholder="Title, description, or ID" className="mt-1 block w-full rounded-lg border px-3 py-2 font-normal" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Status
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof RAFFLE_STATUSES[number])} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 font-normal">
            {RAFFLE_STATUSES.map((status) => <option key={status} value={status}>{status === "all" ? "All statuses" : status}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Draw date from
          <input type="date" value={drawDateFrom} max={drawDateTo || undefined} onChange={(event) => setDrawDateFrom(event.target.value)} className="mt-1 block w-full rounded-lg border px-3 py-2 font-normal" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Draw date to
          <input type="date" value={drawDateTo} min={drawDateFrom || undefined} onChange={(event) => setDrawDateTo(event.target.value)} className="mt-1 block w-full rounded-lg border px-3 py-2 font-normal" />
        </label>
        <button type="button" onClick={clearFilters} className="justify-self-start text-sm font-semibold text-blue-700 hover:underline">Clear filters</button>
      </div>
      <label className="mb-4 flex items-center gap-2 text-sm font-medium text-slate-700">
        <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />
        Show archived raffles
      </label>

      {filteredRaffles.length === 0 ? (
        <div className="bg-white rounded-lg p-8 text-center text-gray-500">
          {raffles.length === 0
            ? "እስካሁን ዕጣ የለም። የመጀመሪያውን ዕጣ ይፍጠሩ።"
            : !showArchived && matchingRaffles.length > 0
              ? "No current raffles in this filter. Turn on archived raffles to see past entries."
            : "No raffles match these filters."}
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-100 text-left">
              <tr>
                <th className="p-3">Title</th>
                <th className="p-3">Type</th>
                <th className="p-3">Price</th>
                <th className="p-3">Tickets</th>
                <th className="p-3">Status</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredRaffles.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="p-3 font-medium">{r.title}</td>
                  <td className="p-3">{r.itemType === "birr" ? "Birr" : r.itemType}</td>
                  <td className="p-3">
                    {Number(r.ticketPrice).toLocaleString()} ETB
                  </td>
                  <td className="p-3">{r.totalTickets}</td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-1 rounded text-xs font-medium ${
                        r.status === "active"
                          ? "bg-green-100 text-green-800"
                          : r.status === "draft"
                          ? "bg-gray-100 text-gray-700"
                          : r.status === "drawn"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="p-3 space-x-2">
                    <Link
                      href={`/admin/raffles/${r.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      View
                    </Link>
                    {r.status === "draft" && (
                      <button
                        onClick={() => activate(r.id)}
                        className="text-green-600 hover:underline"
                      >
                        Activate
                      </button>
                    )}
                    {["draft", "active"].includes(r.status) && (
                      <button
                        onClick={() => cancel(r.id)}
                        className="text-red-600 hover:underline"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
