import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const linkHmeAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ linkId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
    const { data: link, error } = await admin.from("hme_sso_links").delete().eq("id", data.linkId).eq("user_id", context.userId).gt("expires_at", new Date().toISOString()).select("miner_id,user_id").maybeSingle();
    if (error || !link) throw new Error("This account link expired. Sign in with Honest Money again.");
    const { error: conflict } = await admin.from("hme_identities").insert(link);
    if (conflict) throw new Error("This account is already linked. An admin must review the conflict.");
    return { linked: true };
  });