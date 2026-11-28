import { NOSANA_API } from "@clamp/sdk";

// The Nosana markets list sends no CORS header for browser origins (the jobs list does), so the
// Revenue Lock reads it through this server route. Public data, no key, cached for an hour.
export const revalidate = 3600;

export async function GET() {
  const res = await fetch(`${NOSANA_API}/markets/`, { headers: { Accept: "application/json" }, next: { revalidate } });
  if (!res.ok) return Response.json({ error: "nosana_unreachable" }, { status: 502 });
  return Response.json(await res.json());
}
