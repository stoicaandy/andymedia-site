import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import type { BusinessDatabase } from "./database";

export const sessionCookie = "andymedia-pro";

export function businessConfig() {
  const rawUrl = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!rawUrl || !key) return null;
  try {
    const url = new URL(rawUrl);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if ((url.protocol !== "https:" && !(loopback && url.protocol === "http:")) || url.username || url.password) return null;
    if (!key.startsWith("sb_publishable_")) {
      const payload = JSON.parse(Buffer.from(key.split(".")[1] ?? "", "base64url").toString("utf8"));
      if (payload.role !== "anon") return null;
    }
    return { url: url.href, key, secure: process.env.NODE_ENV === "production" && !loopback };
  } catch {
    return null;
  }
}

export function makeBusinessClient(config: NonNullable<ReturnType<typeof businessConfig>>, cookies: CookieMethodsServer) {
  return createServerClient<BusinessDatabase>(config.url, config.key, {
    cookies,
    cookieOptions: { name: sessionCookie, path: "/gestiune", sameSite: "lax", httpOnly: true, secure: config.secure },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}
