import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getOverview } from "@/lib/ipfs.functions";
import { bytes } from "@/lib/format";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/overview")({
  head: () => ({
    meta: [
      { title: "Overview — HME IPFS" },
      { name: "description", content: "Node reachability, pins and storage at a glance." },
      { property: "og:title", content: "Overview — HME IPFS" },
      { property: "og:description", content: "Node reachability, pins and storage at a glance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Overview,
});

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "ok" | "bad" }) {
  return (
    <div className="panel p-5">
      <p className="label-mono">{label}</p>
      <p className={`mt-2 font-mono text-3xl font-semibold ${tone === "ok" ? "text-success" : tone === "bad" ? "text-destructive" : ""}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Overview() {
  const fn = useServerFn(getOverview);
  const q = useQuery({ queryKey: ["overview"], queryFn: () => fn(), refetchInterval: 60000 });
  const d = q.data;

  return (
    <div>
      <div className="flex items-end justify-between">
        <div>
          <p className="label-mono">node.ipfs.honest.money</p>
          <h1 className="mt-1 text-2xl font-semibold">Overview</h1>
        </div>
        <Button variant="outline" size="sm" onClick={() => q.refetch()} disabled={q.isFetching}>
          {q.isFetching ? "Checking…" : "Refresh"}
        </Button>
      </div>

      {q.isLoading && <p className="mt-8 text-muted-foreground">Contacting the node…</p>}
      {q.error && <p className="mt-8 text-destructive">{(q.error as Error).message}</p>}

      {d && !d.reachable && (
        <div className="panel mt-8 border-destructive/50 p-6">
          <p className="font-mono text-lg text-destructive">● Node unreachable</p>
          <p className="mt-2 text-sm text-muted-foreground">{d.error}</p>
          <Link to="/settings" className="mt-4 inline-block text-sm text-primary hover:underline">Check Settings →</Link>
        </div>
      )}

      {d && d.reachable && (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Reachability" value="Online" tone="ok" hint={`${d.latencyMs} ms · kubo ${d.version}`} />
            <Stat label="Total pins" value={d.pinCount == null ? "—" : d.pinCount.toLocaleString()} hint="Recursive pins" />
            <Stat label="Repo size" value={bytes(d.repoSize)} hint={`${d.numObjects.toLocaleString()} blocks`} />
            <Stat
              label="Free space"
              value={bytes(Math.max(0, d.storageMax - d.repoSize))}
              hint={`Room left under the node's ${bytes(d.storageMax)} storage limit`}
            />
          </div>
          <div className="panel mt-4 p-5">
            <p className="label-mono">Usage</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary" style={{ width: `${Math.min(100, (d.repoSize / Math.max(1, d.storageMax)) * 100)}%` }} />
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Peer ID <span className="font-mono">{d.peerId}</span> · {d.agent}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Note: the IPFS API reports the node's configured storage limit, not the machine's physical disk. If the limit is set higher than the real disk, actual free space will be lower.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
