import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { createApiKey } from "@/lib/apikeys.functions";
import { bytes, shortCid } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/keys")({
  head: () => ({
    meta: [
      { title: "App keys — HME IPFS" },
      { name: "description", content: "Issue and revoke API keys for apps that upload to the node." },
      { property: "og:title", content: "App keys — HME IPFS" },
      { property: "og:description", content: "Issue and revoke API keys for apps that upload to the node." },
    ],
  }),
  component: Keys,
});

function Keys() {
  const qc = useQueryClient();
  const create = useServerFn(createApiKey);
  const [name, setName] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const keys = useQuery({
    queryKey: ["api-keys"],
    queryFn: async () => (await supabase.from("api_keys").select("*").order("created_at", { ascending: false })).data ?? [],
  });
  const uploads = useQuery({
    queryKey: ["api-uploads"],
    queryFn: async () => (await supabase.from("api_uploads").select("*").order("created_at", { ascending: false }).limit(50)).data ?? [],
  });
  const keyName = (id: string | null) => keys.data?.find((k) => k.id === id)?.name ?? "—";

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { key } = await create({ data: { name } });
      setNewKey(key);
      setName("");
      qc.invalidateQueries({ queryKey: ["api-keys"] });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    if (!confirm("Revoke this key? The app using it will stop working immediately.")) return;
    const { error } = await supabase.from("api_keys").update({ revoked_at: new Date().toISOString() }).eq("id", id);
    if (error) toast.error(error.message);
    else toast.success("Key revoked");
    qc.invalidateQueries({ queryKey: ["api-keys"] });
  }

  const base = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div>
      <p className="label-mono">Authorized apps</p>
      <h1 className="mt-1 text-2xl font-semibold">App keys</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Give each app its own key so it can upload and pin files to the node. You can revoke any key at any time.
      </p>

      <form onSubmit={onCreate} className="mt-6 flex max-w-lg gap-2">
        <Input placeholder="App name, e.g. texitcoin.org media" value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" disabled={busy || !name.trim()}>Create key</Button>
      </form>

      {newKey && (
        <div className="panel mt-4 border-warning/60 p-5 shadow-glow">
          <p className="text-sm font-medium text-warning">Copy this key now — it won't be shown again.</p>
          <div className="mt-3 flex items-center gap-2">
            <code className="flex-1 break-all rounded bg-muted px-3 py-2 font-mono text-xs">{newKey}</code>
            <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(newKey); toast.success("Copied"); }}>
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <Button size="sm" variant="ghost" className="mt-3" onClick={() => setNewKey(null)}>I've saved it</Button>
        </div>
      )}

      <div className="panel mt-6 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="label-mono px-4 py-3">App</th>
              <th className="label-mono px-4 py-3">Key</th>
              <th className="label-mono px-4 py-3 text-right">Uploads</th>
              <th className="label-mono px-4 py-3">Last used</th>
              <th className="label-mono px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {keys.data?.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No keys yet.</td></tr>
            )}
            {keys.data?.map((k) => (
              <tr key={k.id} className={`border-t border-border ${k.revoked_at ? "opacity-50" : ""}`}>
                <td className="px-4 py-2">{k.name}</td>
                <td className="px-4 py-2 font-mono text-xs">{k.key_prefix}…</td>
                <td className="px-4 py-2 text-right font-mono text-xs">{k.upload_count} · {bytes(Number(k.bytes_uploaded))}</td>
                <td className="px-4 py-2 text-xs text-muted-foreground">{k.last_used_at ? new Date(k.last_used_at).toLocaleString() : "Never"}</td>
                <td className="px-4 py-2 text-right">
                  {k.revoked_at ? <span className="text-xs text-destructive">Revoked</span> : (
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => revoke(k.id)}>Revoke</Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10 text-lg font-semibold">Recent uploads</h2>
      <div className="panel mt-3 overflow-hidden">
        <table className="w-full text-sm">
          <tbody>
            {uploads.data?.length === 0 && <tr><td className="px-4 py-6 text-center text-muted-foreground">Nothing uploaded through app keys yet.</td></tr>}
            {uploads.data?.map((u) => (
              <tr key={u.id} className="border-t border-border first:border-t-0">
                <td className="px-4 py-2 font-mono text-xs" title={u.cid}>{shortCid(u.cid)}</td>
                <td className="px-4 py-2 text-xs">{u.file_name ?? (u.kind === "pin" ? "(pinned by CID)" : "—")}</td>
                <td className="px-4 py-2 text-xs text-muted-foreground">{keyName(u.api_key_id)}</td>
                <td className="px-4 py-2 text-right font-mono text-xs">{bytes(u.size_bytes)}</td>
                <td className="px-4 py-2 text-xs text-muted-foreground">{new Date(u.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10 text-lg font-semibold">For app developers</h2>
      <div className="panel mt-3 space-y-3 p-5 text-sm">
        <p className="text-muted-foreground">Upload and pin a file (max 95 MB):</p>
        <pre className="overflow-x-auto rounded bg-muted p-3 font-mono text-xs">{`curl -X POST ${base}/api/public/v1/upload \\
  -H "Authorization: Bearer hme_ipfs_YOURKEY" \\
  -F "file=@photo.jpg"
# → {"cid":"bafy...","size":12345,"name":"photo.jpg","pinned":true}`}</pre>
        <p className="text-muted-foreground">Pin something already on IPFS:</p>
        <pre className="overflow-x-auto rounded bg-muted p-3 font-mono text-xs">{`curl -X POST ${base}/api/public/v1/pin \\
  -H "Authorization: Bearer hme_ipfs_YOURKEY" \\
  -H "Content-Type: application/json" \\
  -d '{"cid":"bafy..."}'`}</pre>
        <p className="text-xs text-muted-foreground">Keep keys on your server — never put them in a public website's code.</p>
      </div>
    </div>
  );
}
