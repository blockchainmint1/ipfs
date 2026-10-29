import { createServerFn } from "@tanstack/react-start";
import { requireAdmin } from "./admin-middleware";
import { sha256Hex } from "./kubo";
import { parseAccessMode, type ApiKeyAccessMode } from "./api-key-permissions";

export const createApiKey = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: { name: string; accessMode?: ApiKeyAccessMode }) => {
    const name = String(d.name ?? "").trim().slice(0, 80);
    if (!name) throw new Error("Give the key a name (e.g. the app it's for).");
    return { name, accessMode: parseAccessMode(d.accessMode) };
  })
  .handler(async ({ data, context }) => {
    const rand = crypto.getRandomValues(new Uint8Array(24));
    const secret = [...rand].map((b) => b.toString(16).padStart(2, "0")).join("");
    const key = `hme_ipfs_${secret}`;
    const { error } = await context.supabase.from("api_keys").insert({
      name: data.name,
      key_prefix: key.slice(0, 16),
      key_hash: await sha256Hex(key),
      created_by: context.userId,
      access_mode: data.accessMode,
    });
    if (error) throw new Error(error.message);
    return { key }; // shown once, never stored in plain text
  });

export const makeKeyDownloadOnly = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: { id: string }) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(d.id)) throw new Error("Invalid key.");
    return { id: d.id };
  })
  .handler(async ({ data, context }) => {
    const { data: changed, error } = await context.supabase.from("api_keys")
      .update({ access_mode: "download" }).eq("id", data.id).is("revoked_at", null).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!changed) throw new Error("Key not found or already revoked.");
    return { ok: true };
  });
