import Link from "next/link";
import { serverFetch } from "@/lib/server-api";
import type { Raffle } from "@/lib/api-client";

export default async function RaffleDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const raffle = await serverFetch<Raffle>(`/api/raffles/${id}`);

  const remaining = raffle.remaining ?? raffle.totalTickets - (raffle.ticketsSold ?? 0);
  const soldPct = Math.round(((raffle.ticketsSold ?? 0) / raffle.totalTickets) * 100);
  const photos = Array.isArray(raffle.itemDetails?.photos) ? raffle.itemDetails.photos : [];
  const prizePhoto = photos.find((photo): photo is string => typeof photo === "string");
  const registrationOpen = raffle.status === "active" && new Date(raffle.salesEndAt).getTime() > Date.now();

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-10">
        <Link href="/" className="text-sm text-blue-600 hover:underline">
          ← Back
        </Link>

        <div className="mt-6 bg-white rounded-xl shadow overflow-hidden">
          <div className="relative flex h-64 items-center justify-center overflow-hidden bg-gray-200 text-7xl">
            {prizePhoto ? (
              <img src={prizePhoto} alt={`${raffle.title} prize`} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              raffle.itemType === "car" ? "🚗" : raffle.itemType === "birr" ? "💵" : "🏠"
            )}
          </div>

          <div className="p-6">
            <h1 className="text-3xl font-bold mb-2">{raffle.title}</h1>
            <p className="text-gray-600 mb-6">{raffle.description}</p>

            <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
              <div>
                <div className="text-gray-500">Ticket Price</div>
                <div className="font-bold text-blue-600">
                  {Number(raffle.ticketPrice).toLocaleString()} ETB
                </div>
              </div>
              <div>
                <div className="text-gray-500">Remaining</div>
                <div className="font-bold">{remaining} / {raffle.totalTickets}</div>
              </div>
              <div>
                <div className="text-gray-500">Sales End</div>
                <div className="font-bold">
                  {new Date(raffle.salesEndAt).toLocaleDateString()}
                </div>
              </div>
              <div>
                <div className="text-gray-500">Draw</div>
                <div className="font-bold">
                  {raffle.drawAt
                    ? new Date(raffle.drawAt).toLocaleDateString()
                    : "TBD"}
                </div>
              </div>
            </div>

            <div className="mb-6">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>{soldPct}% sold</span>
                <span>{remaining} left</span>
              </div>
              <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600"
                  style={{ width: `${soldPct}%` }}
                />
              </div>
            </div>

            {registrationOpen ? (
              <Link
                href={`/buy/${raffle.id}`}
                className="block w-full text-center bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg"
              >
                Buy Ticket
              </Link>
            ) : (
              <p className="rounded-lg bg-amber-50 px-4 py-3 text-center text-sm font-semibold text-amber-800">
                {raffle.status === "closed"
                  ? "ምዝገባው ተዘግቷል። የድልድል ውጤት በመጠባበቅ ላይ ነው።"
                  : "ምዝገባው ተዘግቷል። አስተዳዳሪው ድልድሉን እስኪያጠናቅቅ ዕጣው በገጹ ላይ ይቆያል።"}
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
