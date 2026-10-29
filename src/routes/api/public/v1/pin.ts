import { createFileRoute } from "@tanstack/react-router";
import { kubo } from "@/lib/kubo";
import { corsPreflight, json, verifyAppKey } from "@/lib/public-api";

// POST JSON {"cid":"..."} + "Authorization: Bearer hme_ipfs_..." — pins an existing CID.
export const Route = createFileRoute("/api/public/v1/pin")({
  server: {
    handlers: {
      OPTIONS: async () => corsPreflight(),
      POST: async ({ request }) => {
        const auth = await verifyAppKey(request);
        if ("error" in auth) return auth.error;
        let cid = "";
        try {
          cid = String(((await request.json()) as { cid?: string }).cid ?? "").trim();
        } catch {
          return json({ error: 'Send JSON like {"cid":"bafy..."}' }, 400);
        }
        if (!/^[A-Za-z0-9]{46,100}$/.test(cid)) return json({ error: "That doesn't look like a CID" }, 400);
        try {
          await kubo("pin/add", { arg: cid }, 120000);
          await auth.admin.from("api_uploads").insert({ api_key_id: auth.key.id, cid, kind: "pin" });
          await auth.admin.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", auth.key.id);
          return json({ cid, pinned: true });
        } catch (e) {
          return json({ error: `Node error: ${(e as Error).message}` }, 502);
        }
      },
    },
  },
});
