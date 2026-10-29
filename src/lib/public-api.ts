// Shared helpers for the public app-key endpoints under /api/public/v1.
import { sha256Hex } from "./kubo";

export const MAX_UPLOAD_BYTES = 95 * 1024 * 1024;

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
  });
}

export const corsPreflight = () =>
  new Response(null, {
    status: 204,
    headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "authorization, content-type",
    },
  });

/** Verifies the caller's app key. Returns the key row id, or a 401 Response. */
export async function verifyAppKey(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const key = header.replace(/^Bearer\s+/i, "").trim();
  if (!key.startsWith("hme_ipfs_")) return { error: json({ error: "Missing or malformed API key" }, 401) };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("api_keys")
    .select("id, revoked_at, upload_count, bytes_uploaded")
    .eq("key_hash", await sha256Hex(key))
    .maybeSingle();
  if (!data || data.revoked_at) return { error: json({ error: "Invalid or revoked API key" }, 401) };
  return { key: data, admin: supabaseAdmin };
}
