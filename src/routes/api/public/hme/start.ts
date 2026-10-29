import { createFileRoute } from "@tanstack/react-router";
import { sha256 } from "@/lib/hme-ticket";

export const Route = createFileRoute("/api/public/hme/start")({
  server: { handlers: { GET: async ({ request }) => {
    if (!process.env["HME_ECOSYSTEM"] || !process.env["HME_SITE_CODE"]) return new Response("Honest Money sign-in is not configured.", { status: 503 });
    const state = crypto.randomUUID();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("hme_sso_states").delete().lt("expires_at", new Date().toISOString());
    const { error } = await supabaseAdmin.from("hme_sso_states").insert({ state_hash: await sha256(state), expires_at: new Date(Date.now() + 600000).toISOString() });
    if (error) return new Response("Sign-in is temporarily unavailable.", { status: 503 });
    const origin = new URL(request.url).origin;
    const login = new URL("https://honest.money/sso-login");
    login.searchParams.set("popup", "1");
    login.searchParams.set("return_to", `${origin}/api/public/hme/callback`);
    return new Response(null, { status: 302, headers: {
      Location: login.href,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "Set-Cookie": `hme_sso_state=${state}; HttpOnly; SameSite=Lax; Path=/api/public/hme; Max-Age=600${origin.startsWith("https:") ? "; Secure" : ""}`,
    } });
  } } },
});