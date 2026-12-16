import { env } from "../config/env";
import { HttpError } from "../utils/httpError";

function configured() {
  return Boolean(env.SUPABASE_URL && env.SUPABASE_SECRET_KEY);
}

function objectPath(path: string) {
  const segments = path.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === "..")) {
    throw new HttpError(400, "Invalid storage path");
  }
  return segments.map(encodeURIComponent).join("/");
}

function storageUrl(bucket: string, path: string) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
    throw new HttpError(503, "File storage is not configured");
  }
  return `${env.SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath(path)}`;
}

function headers(extra?: Record<string, string>) {
  if (!env.SUPABASE_SECRET_KEY) throw new HttpError(503, "File storage is not configured");
  return {
    apikey: env.SUPABASE_SECRET_KEY,
    Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`,
    ...extra,
  };
}

async function checkResponse(response: Response, action: string) {
  if (response.ok) return;
  const detail = await response.text().catch(() => "");
  console.error(`Supabase Storage ${action} failed (${response.status})`, detail.slice(0, 300));
  if (response.status === 404) throw new HttpError(404, "Stored file not found");
  throw new HttpError(502, "File storage request failed");
}

export const storageService = {
  isConfigured: configured,

  async upload(bucket: string, path: string, file: Buffer, contentType: string) {
    await checkResponse(await fetch(storageUrl(bucket, path), {
      method: "POST",
      headers: headers({
        "Content-Type": contentType,
        "Cache-Control": "3600",
        "x-upsert": "false",
      }),
      body: new Uint8Array(file),
    }), "upload");
  },

  async download(bucket: string, path: string) {
    const response = await fetch(storageUrl(bucket, path), { headers: headers() });
    await checkResponse(response, "download");
    return Buffer.from(await response.arrayBuffer());
  },

  async remove(bucket: string, path: string) {
    if (!configured()) return;
    const url = `${env.SUPABASE_URL?.replace(/\/+$/, "")}/storage/v1/object/${encodeURIComponent(bucket)}`;
    await checkResponse(await fetch(url, {
      method: "DELETE",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ prefixes: [path] }),
    }), "delete");
  },

  publicUrl(bucket: string, path: string) {
    if (!env.SUPABASE_URL) throw new HttpError(503, "File storage is not configured");
    return `${env.SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/public/${encodeURIComponent(bucket)}/${objectPath(path)}`;
  },
};
