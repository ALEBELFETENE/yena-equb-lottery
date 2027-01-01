const API_URL = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : process.env.VERCEL === "1"
    ? "http://localhost:3000"
    : process.env.API_URL || "http://localhost:4000";

export async function serverFetch<T>(path: string): Promise<T> {
  const response = await fetch(new URL(path, API_URL), { cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data as T;
}

/** Fetch a list endpoint without allowing an unexpected response shape to crash a Server Component. */
export async function serverFetchList<T>(path: string): Promise<T[]> {
  const data = await serverFetch<unknown>(path);
  if (Array.isArray(data)) return data as T[];

  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    for (const key of ["data", "items", "raffles", "winners"]) {
      if (Array.isArray(record[key])) return record[key] as T[];
    }
  }

  const responseShape = data === null
    ? "null"
    : typeof data === "object"
      ? `object with keys: ${Object.keys(data).join(", ") || "none"}`
      : typeof data;
  throw new Error(`Expected a list response from ${path}; received ${responseShape}`);
}
