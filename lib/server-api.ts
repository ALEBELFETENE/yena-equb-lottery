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
