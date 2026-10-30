import { createServerFn } from "@tanstack/react-start";
import { requireAdmin } from "./admin-middleware";

export const runPinataSyncNow = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { runPinataSync } = await import("./pinata-sync.server");
    return runPinataSync(supabaseAdmin, "manual");
  });

export const getPinataMirror = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .handler(async ({ context }) => {
    const sb = context.supabase;
    const count = async (status: string) =>
      (await sb.from("pinata_mirror").select("cid", { count: "exact", head: true }).eq("status", status)).count ?? 0;
    const [synced, pending, removed, runs, flagged, stuck] = await Promise.all([
      count("synced"),
      count("pending"),
      count("removed_from_pinata"),
      sb.from("pinata_sync_runs").select("*").order("started_at", { ascending: false }).limit(5),
      sb.from("pinata_mirror").select("cid,name,size,on_node,updated_at").eq("status", "removed_from_pinata").order("updated_at", { ascending: false }).limit(50),
      sb.from("pinata_mirror").select("cid,name,size,attempts,last_error").eq("status", "pending").gt("attempts", 0).order("attempts", { ascending: false }).limit(20),
    ]);
    return { synced, pending, removed, runs: runs.data ?? [], flagged: flagged.data ?? [], stuck: stuck.data ?? [] };
  });
