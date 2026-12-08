import type { NextRequest } from "next/server";

/** Öffentliche Basis-URL. Hinter Caddy ist req.url intern (0.0.0.0:3000) – daher Host-Header bzw. APP_URL. */
export function baseUrl(req: NextRequest) {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : req.nextUrl.origin;
}
