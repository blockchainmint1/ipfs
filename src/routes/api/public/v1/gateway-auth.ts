// Called by Caddy's forward_auth on the storage box before every gateway request.
// 200 = let the file through, 401 = block. Accepts the app key as
// "Authorization: Bearer hme_ipfs_...", "X-Api-Key: hme_ipfs_...", or "?key=hme_ipfs_..." on the file URL.
import { createFileRoute } from "@tanstack/react-router";
import { sha256Hex } from "@/lib/kubo";
import { keyAllows } from "@/lib/api-key-permissions";

const cache = new Map<string, { ok: boolean; until: number }>();

function extractKey(request: Request) {
  const bearer = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (bearer.startsWith("hme_ipfs_")) return bearer;
  const x = (request.headers.get("x-api-key") ?? "").trim();
  if (x.startsWith("hme_ipfs_")) return x;
  const uri = request.headers.get("x-forwarded-uri") ?? "";
  try {
    const q = new URL(uri, "https://x").searchParams.get("key") ?? "";
    if (q.startsWith("hme_ipfs_")) return q;
  } catch {
    /* ignore */
  }
  return null;
}

async function check(request: Request) {
  const key = extractKey(request);
  if (!key || key.length > 80) return new Response("API key required", { status: 401 });
  const hash = await sha256Hex(key);
  const hit = cache.get(hash);
  if (hit && hit.until > Date.now()) return new Response(null, { status: hit.ok ? 200 : 401 });
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("api_keys").select("id, revoked_at, access_mode").eq("key_hash", hash).maybeSingle();
  const ok = !!data && !data.revoked_at && keyAllows(data.access_mode, "download");
  if (cache.size >= 1000) cache.clear();
  cache.set(hash, { ok, until: Date.now() + 60_000 });
  if (ok && data) await supabaseAdmin.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  return new Response(ok ? null : "Invalid or revoked API key", { status: ok ? 200 : 401 });
}

export const Route = createFileRoute("/api/public/v1/gateway-auth")({
  server: { handlers: { GET: ({ request }) => check(request), HEAD: ({ request }) => check(request) } },
});
