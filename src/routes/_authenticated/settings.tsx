import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getSettingsStatus } from "@/lib/ipfs.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — HME IPFS" },
      { name: "description", content: "Node API endpoint and credential status." },
      { property: "og:title", content: "Settings — HME IPFS" },
      { property: "og:description", content: "Node API endpoint and credential status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Settings,
});

function Row({ name, label, set, value }: { name: string; label: string; set: boolean; value?: string | null | undefined }) {
  return (
    <div className="flex items-center justify-between border-t border-border px-5 py-4 first:border-t-0">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="font-mono text-xs text-muted-foreground">{name}</p>
      </div>
      <div className="text-right">
        <p className={`font-mono text-xs ${set ? "text-success" : "text-warning"}`}>{set ? "● Saved" : "○ Not set"}</p>
        {value && <p className="mt-0.5 font-mono text-xs text-muted-foreground">{value}</p>}
      </div>
    </div>
  );
}

function Settings() {
  const fn = useServerFn(getSettingsStatus);
  const q = useQuery({ queryKey: ["settings"], queryFn: () => fn() });
  const d = q.data;

  return (
    <div className="max-w-2xl">
      <p className="label-mono">Stored as encrypted secrets</p>
      <h1 className="mt-1 text-2xl font-semibold">Settings</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        These values live in the app's secret store and are never sent to the browser. To change one, ask in the Lovable chat ("update the IPFS API URL") and a secure form will open.
      </p>

      <div className="panel mt-6">
        <Row name="IPFS_API_URL" label="Node API endpoint" set={!!d?.url} value={d?.url} />
        <Row name="IPFS_API_USERNAME" label="Read username" set={!!d?.hasUser} />
        <Row name="IPFS_API_PASSWORD" label="Read password" set={!!d?.hasPassword} />
        <Row name="IPFS_API_TOKEN" label="Bearer token (optional, used instead of username/password)" set={!!d?.hasToken} />
        <Row name="PINATA_GATEWAY_URL" label="Pinata gateway (optional)" set value={d?.pinataGateway} />
      </div>

      <div className="panel mt-4 flex items-center justify-between p-5">
        <div>
          <p className="label-mono">Connection test</p>
          <p className={`mt-1 text-sm ${d?.test.ok ? "text-success" : "text-destructive"}`}>
            {q.isLoading ? "Testing…" : d?.test.message}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => q.refetch()} disabled={q.isFetching}>Test again</Button>
      </div>
    </div>
  );
}
