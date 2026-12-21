"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { adminApi } from "@/lib/admin-api-client";

export default function NewRafflePage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [itemType, setItemType] = useState<"car" | "house" | "birr">("car");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!photo) {
      setPhotoPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const salesEndAt = new Date(String(form.get("salesEndAt")));
    const drawAtValue = String(form.get("drawAt") || "");
    try {
      if (!photo) throw new Error("Upload a prize image to continue.");
      const raffle = await adminApi.createRaffle({
        title: String(form.get("title")).trim(),
        description: String(form.get("description") || "").trim() || undefined,
        itemType,
        itemDetails: {
          specs: String(form.get("specs") || "").trim(),
          location: String(form.get("location") || "").trim(),
          photos: [],
        },
        ticketPrice: Number(form.get("ticketPrice")),
        totalTickets: Number(form.get("totalTickets")),
        salesEndAt: salesEndAt.toISOString(),
        ...(drawAtValue && { drawAt: new Date(drawAtValue).toISOString() }),
      });
      let uploadFailed = false;
      try {
        await adminApi.uploadRafflePhoto(raffle.id, photo);
      } catch (photoError) {
        uploadFailed = true;
        alert(`The raffle was created, but its photo could not be uploaded: ${photoError instanceof Error ? photoError.message : "Upload failed"}. You can add it from Edit raffle.`);
      }
      router.push(uploadFailed ? `/admin/raffles/${raffle.id}/edit` : `/admin/raffles/${raffle.id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create ዕጣ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl">
      <Link href="/admin/raffles" className="text-sm text-blue-600 hover:underline">← ዕጣዎች</Link>
      <h2 className="text-2xl font-bold mt-3 mb-6">አዲስ ዕጣ ፍጠር</h2>
      {error && <p role="alert" className="bg-red-50 text-red-700 p-3 rounded mb-4">{error}</p>}
      <form onSubmit={submit} className="bg-white rounded-lg shadow p-6 space-y-4">
        <Field label="Title" name="title" required />
        <Field label="Description" name="description" />
        <label className="block text-sm font-medium">
          Prize type
          <select
            name="itemType"
            key={itemType}
            value={itemType}
            onChange={(event) => {
              setItemType(event.target.value as "car" | "house" | "birr");
              setPhoto(null);
            }}
            className="mt-1 block w-full border rounded px-3 py-2"
          >
            <option value="car">Car</option>
            <option value="house">House</option>
            <option value="birr">Birr (Cash)</option>
          </select>
        </label>
        <label className="block text-sm font-medium">
          Upload {itemType === "car" ? "car" : itemType === "house" ? "house" : "Birr prize"} image
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
            onChange={(event) => setPhoto(event.target.files?.[0] ?? null)}
            className="mt-1 block w-full rounded border px-3 py-2"
          />
          <span className="mt-1 block text-xs font-normal text-slate-500">JPEG, PNG, or WebP, up to 4 MB.</span>
        </label>
        {photoPreview && (
          <img src={photoPreview} alt="Prize image preview" className="h-48 w-full rounded-lg border object-cover" />
        )}
        <Field label="Specifications" name="specs" />
        <Field label="Location" name="location" />
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Ticket price (ETB)" name="ticketPrice" type="number" min="0.01" step="0.01" required />
          <Field label="Ticket quantity" name="totalTickets" type="number" min="1" step="1" required />
          <Field label="Sales end" name="salesEndAt" type="datetime-local" required />
          <Field label="Draw date (optional)" name="drawAt" type="datetime-local" />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="bg-slate-900 text-white px-4 py-2 rounded disabled:opacity-50"
        >
          {busy ? "Creating..." : "Create draft"}
        </button>
      </form>
    </div>
  );
}

function Field({
  label,
  name,
  type = "text",
  ...attributes
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  min?: string;
  step?: string;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        name={name}
        type={type}
        {...attributes}
        className="mt-1 block w-full border rounded px-3 py-2"
      />
    </label>
  );
}
