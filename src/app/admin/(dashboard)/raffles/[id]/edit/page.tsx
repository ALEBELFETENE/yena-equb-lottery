"use client";

import { FormEvent, use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { adminApi, type Raffle } from "@/lib/admin-api-client";

function toLocalDateTime(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

export default function EditRafflePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [raffle, setRaffle] = useState<Raffle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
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

  useEffect(() => {
    adminApi.getRaffle(id)
      .then(setRaffle)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load ዕጣ"));
  }, [id]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!raffle) return;
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const salesEndAt = new Date(String(form.get("salesEndAt")));
    const drawAtValue = String(form.get("drawAt") || "");
    const itemDetails = raffle.itemDetails ?? {};
    try {
      await adminApi.updateRaffle(id, {
        title: String(form.get("title")).trim(),
        description: String(form.get("description") || ""),
        itemDetails: {
          ...itemDetails,
          specs: String(form.get("specs") || "").trim(),
          location: String(form.get("location") || "").trim(),
        },
        salesEndAt: salesEndAt.toISOString(),
        drawAt: drawAtValue ? new Date(drawAtValue).toISOString() : null,
      });
      if (photo) await adminApi.uploadRafflePhoto(id, photo);
      router.push(`/admin/raffles/${id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update ዕጣ");
    } finally {
      setBusy(false);
    }
  }

  if (error && !raffle) return <p role="alert" className="text-red-600">{error}</p>;
  if (!raffle) return <p className="text-gray-500">ዕጣ በመጫን ላይ...</p>;
  if (!["draft", "active"].includes(raffle.status)) {
    return <p className="text-red-600">ይህ ዕጣ ከእንግዲህ ማረም አይቻልም።</p>;
  }

  const specs = typeof raffle.itemDetails.specs === "string" ? raffle.itemDetails.specs : "";
  const location = typeof raffle.itemDetails.location === "string" ? raffle.itemDetails.location : "";
  const photos = Array.isArray(raffle.itemDetails.photos) ? raffle.itemDetails.photos : [];
  const currentPhoto = photos.find((value): value is string => typeof value === "string");

  return (
    <div className="max-w-2xl">
      <Link href={`/admin/raffles/${id}`} className="text-sm text-blue-600 hover:underline">← የዕጣ ዝርዝር</Link>
      <h2 className="text-2xl font-bold mt-3 mb-2">ዕጣ አርም</h2>
      <p className="text-sm text-gray-600 mb-6">
        Ticket price and ticket capacity are locked and cannot be changed.
      </p>
      {error && <p role="alert" className="bg-red-50 text-red-700 p-3 rounded mb-4">{error}</p>}
      <form onSubmit={submit} className="bg-white rounded-lg shadow p-6 space-y-4">
        <Field label="Title" name="title" defaultValue={raffle.title} required />
        <label className="block text-sm font-medium">
          Description
          <textarea
            name="description"
            defaultValue={raffle.description ?? ""}
            rows={3}
            className="mt-1 block w-full border rounded px-3 py-2"
          />
        </label>
        <Field label="Specifications" name="specs" defaultValue={specs} />
        <Field label="Location" name="location" defaultValue={location} />
        <label className="block text-sm font-medium">
          Replace prize image (optional)
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setPhoto(event.target.files?.[0] ?? null)}
            className="mt-1 block w-full rounded border px-3 py-2"
          />
          <span className="mt-1 block text-xs font-normal text-slate-500">JPEG, PNG, or WebP, up to 4 MB.</span>
        </label>
        {(photoPreview || currentPhoto) && (
          <img src={photoPreview || currentPhoto} alt="Prize image preview" className="h-48 w-full rounded-lg border object-cover" />
        )}
        <Field
          label="Sales end"
          name="salesEndAt"
          type="datetime-local"
          defaultValue={toLocalDateTime(raffle.salesEndAt)}
          required
        />
        <Field
          label="Draw date (optional)"
          name="drawAt"
          type="datetime-local"
          defaultValue={toLocalDateTime(raffle.drawAt)}
        />
        <button
          type="submit"
          disabled={busy}
          className="bg-slate-900 text-white px-4 py-2 rounded disabled:opacity-50"
        >
          {busy ? "Saving..." : "Save changes"}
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
  defaultValue?: string;
  required?: boolean;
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
