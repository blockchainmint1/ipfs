import { createFileRoute } from "@tanstack/react-router";
import { sha256, verifyHmeTicket } from "@/lib/hme-ticket";

export const Route = createFileRoute("/api/public/hme/callback")({
  server: { handlers: { GET: async ({ request }) => {
    const url = new URL(request.url);
    const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "Set-Cookie": "hme_sso_state=; HttpOnly; SameSite=Lax; Path=/api/public/hme; Max-Age=0" };
    const go = (path: string) => new Response(null, { status: 302, headers: { ...headers, Location: new URL(path, url.origin).href } });
    try {
      const key = process.env["HME_ECOSYSTEM"];
      const site = process.env["HME_SITE_CODE"];
      const state = request.headers.get("cookie")?.split(";").map((s) => s.trim()).find((s) => s.startsWith("hme_sso_state="))?.slice(14);
      if (!key || !site || !state) return go("/auth?error=state");
      const ticket = await verifyHmeTicket(url.searchParams.get("token") ?? "", key, site);
      const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
      const now = new Date().toISOString();
      const { data: consumed, error: stateError } = await admin.from("hme_sso_states").delete().eq("state_hash", await sha256(state)).gt("expires_at", now).select("state_hash").maybeSingle();
      if (stateError || !consumed) return go("/auth?error=state");
      await admin.from("hme_sso_nonces").delete().lt("expires_at", now);
      const { error: replay } = await admin.from("hme_sso_nonces").insert({ nonce: ticket.nonce, expires_at: new Date(ticket.exp * 1000).toISOString() });
      if (replay) return go("/auth?error=ticket");
      const { data: identity, error: lookupError } = await admin.from("hme_identities").select("user_id").eq("miner_id", ticket.minerId).maybeSingle();
      if (lookupError) throw new Error("Identity unavailable");
      let userId = identity?.user_id;
      if (!userId) {
        // Email is only a matching aid. Existing accounts require a separate ownership proof.
        let page = 1;
        let existing: { id: string } | undefined;
        while (true) {
          const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
          if (error) throw error;
          existing = data.users.find((user) => user.email?.toLowerCase() === ticket.email.toLowerCase());
          if (existing || data.users.length < 1000) break;
          page++;
        }
        if (existing) {
          const { data: link, error } = await admin.from("hme_sso_links").insert({ miner_id: ticket.minerId, user_id: existing.id, email: ticket.email, expires_at: new Date(Date.now() + 600000).toISOString() }).select("id").single();
          if (error || !link) throw new Error("Link unavailable");
          return go(`/sso#link=${link.id}&email=${encodeURIComponent(ticket.email)}`);
        }
        // Stable UUID-derived auth address prevents email changes from creating another account.
        const { data: created, error } = await admin.auth.admin.createUser({ email: `${ticket.minerId}@members.hme.invalid`, email_confirm: true, user_metadata: { hme_contact_email: ticket.email } });
        if (error || !created.user) throw new Error("Account unavailable");
        userId = created.user.id;
        const { error: mapError } = await admin.from("hme_identities").insert({ miner_id: ticket.minerId, user_id: userId });
        if (mapError) throw new Error("Account conflict");
      }
      const { data: account, error: accountError } = await admin.auth.admin.getUserById(userId);
      if (accountError || !account.user?.email) throw new Error("Account unavailable");
      await admin.auth.admin.updateUserById(userId, { user_metadata: { hme_contact_email: ticket.email } });
      const { data: login, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: account.user.email });
      if (error || !login.properties?.hashed_token) throw new Error("Session unavailable");
      return go(`/sso#token_hash=${encodeURIComponent(login.properties.hashed_token)}`);
    } catch {
      // Do not log tickets, member emails, or session credentials.
      return go("/auth?error=ticket");
    }
  } } },
});