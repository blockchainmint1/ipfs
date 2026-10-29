import { createServerFn } from "@tanstack/react-start";
import { requireAdmin } from "./admin-middleware";
import { sha256Hex } from "./kubo";

export const createApiKey = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: { name: string }) => {
    const name = String(d.name ?? "").trim().slice(0, 80);
    if (!name) throw new Error("Give the key a name (e.g. the app it's for).");
    return { name };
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
    });
    if (error) throw new Error(error.message);
    return { key }; // shown once, never stored in plain text
  });
