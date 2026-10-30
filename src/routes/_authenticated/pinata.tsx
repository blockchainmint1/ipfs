import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getPinataMirror, runPinataSyncNow } from "@/lib/pinata.functions";
import { bytes, shortCid } from "@/lib/format";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/pinata")({
  head: () => ({
    meta: [
      { title: "Pinata mirror — HME IPFS" },
      { name: "description", content: "Keep a copy of every Pinata file on the HME IPFS node." },
      { property: "og:title", content: "Pinata mirror — HME IPFS" },
      { property: "og:description", content: "Keep a copy of every Pinata file on the HME IPFS node." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PinataPage,
});

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="panel p-4">
      <p className="label-mono">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone ?? ""}`}>{value.toLocaleString()}</p>
    </div>
  );
}

function PinataPage() {
  const qc = useQueryClient();
  const getFn = useServerFn(getPinataMirror);
  const runFn = useServerFn(runPinataSyncNow);
  const q = useQuery({ queryKey: ["pinata-mirror"], queryFn: () => getFn(), refetchInterval: 30000 });
  const run = useMutation({
    mutationFn: () => runFn(),
    onSuccess: (r) => {
      toast.success(`Sync done — copied ${r.newly_copied}, ${r.failed} still waiting`);
      qc.invalidateQueries({ queryKey: ["pinata-mirror"] });
    },
    onError: (e) => toast.error((e as Error).message),
  });
  const d = q.data;
  const last = d?.runs[0];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-mono">One-way · Pinata → this node · never deletes</p>
          <h1 className="mt-1 text-2xl font-semibold">Pinata mirror</h1>
        </div>
        <Button onClick={() => run.mutate()} disabled={run.isPending}>{run.isPending ? "Syncing…" : "Run sync now"}</Button>
      </div>
      {q.error && <p className="mt-6 text-destructive">{(q.error as Error).message}</p>}
      {d && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <Stat label="Copied to node" value={d.synced} tone="text-success" />
            <Stat label="Waiting to copy" value={d.pending} tone="text-warning" />
            <Stat label="Removed from Pinata (kept)" value={d.removed} tone={d.removed ? "text-destructive" : ""} />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {last
              ? `Last sync ${new Date(last.started_at).toLocaleString()} (${last.trigger}) — Pinata ${last.pinata_count ?? "?"} files, node ${last.node_count ?? "?"} pins, copied ${last.newly_copied}${last.error ? ` · Error: ${last.error}` : ""}`
              : "No sync has run yet."}{" "}
            Runs automatically every 10 minutes, copying a small batch each time (smallest files first).
          </p>

          <h2 className="mt-8 text-lg font-semibold">Flagged for review — gone from Pinata, still on our node</h2>
          <List rows={d.flagged.map((r) => ({ cid: r.cid, name: r.name, size: r.size, note: r.on_node ? "Our copy kept" : "Not on node either" }))} empty="Nothing flagged." />

          <h2 className="mt-8 text-lg font-semibold">Retrying</h2>
          <List rows={d.stuck.map((r) => ({ cid: r.cid, name: r.name, size: r.size, note: `${r.attempts} tries · ${r.last_error ?? ""}` }))} empty="No files are stuck." />
        </>
      )}
    </div>
  );
}

function List({ rows, empty }: { rows: { cid: string; name: string; size: number | null; note: string }[]; empty: string }) {
  if (!rows.length) return <p className="mt-2 text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="panel mt-3 overflow-x-auto">
      <table className="w-full text-sm">
        <tbody>
          {rows.map((r) => (
            <tr key={r.cid} className="border-t border-border first:border-t-0">
              <td className="px-4 py-2 font-mono text-xs" title={r.cid}>{shortCid(r.cid)}</td>
              <td className="px-4 py-2 text-xs">{r.name}</td>
              <td className="px-4 py-2 text-right font-mono text-xs">{bytes(r.size)}</td>
              <td className="px-4 py-2 text-xs text-muted-foreground">{r.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
