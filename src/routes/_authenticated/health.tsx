import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { checkPins, listAllPinCids } from "@/lib/ipfs.functions";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export const Route = createFileRoute("/_authenticated/health")({
  head: () => ({
    meta: [
      { title: "Health — HME IPFS" },
      { name: "description", content: "Check every pin against the node and the Pinata gateway." },
      { property: "og:title", content: "Health — HME IPFS" },
      { property: "og:description", content: "Check every pin against the node and the Pinata gateway." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Health,
});

type Row = { cid: string; node_ok: boolean | null; pinata_ok: boolean | null; node_detail: string | null; pinata_detail: string | null; checked_at: string };

async function loadAllResults(): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("pin_health").select("*").order("checked_at", { ascending: false }).range(from, from + 999);
    if (error) throw error;
    out.push(...(data as Row[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

const BATCH = 10;
const PARALLEL = 3;

function Health() {
  const qc = useQueryClient();
  const results = useQuery({ queryKey: ["pin-health"], queryFn: loadAllResults });
  const listCids = useServerFn(listAllPinCids);
  const check = useServerFn(checkPins);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const stop = useRef(false);
  const [filter, setFilter] = useState<"flagged" | "all">("flagged");

  async function run(onlyFlagged: boolean) {
    stop.current = false;
    try {
      let cids = await listCids();
      if (onlyFlagged) {
        const bad = new Set((results.data ?? []).filter((r) => !r.node_ok || !r.pinata_ok).map((r) => r.cid));
        cids = cids.filter((c) => bad.has(c));
      }
      const batches: string[][] = [];
      for (let i = 0; i < cids.length; i += BATCH) batches.push(cids.slice(i, i + BATCH));
      let done = 0;
      setProgress({ done, total: cids.length });
      let next = 0;
      const worker = async () => {
        while (next < batches.length && !stop.current) {
          const b = batches[next++];
          if (!b) break;
          try {
            await check({ data: { cids: b } });
          } catch (e) {
            toast.error((e as Error).message);
          }
          done += b.length;
          setProgress({ done, total: cids.length });
        }
      };
      await Promise.all(Array.from({ length: PARALLEL }, worker));
      toast.success(stop.current ? "Check stopped" : "Check finished");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setProgress(null);
      qc.invalidateQueries({ queryKey: ["pin-health"] });
      qc.invalidateQueries({ queryKey: ["health-for"] });
    }
  }

  const rows = results.data ?? [];
  const missingNode = rows.filter((r) => r.node_ok === false).length;
  const missingPinata = rows.filter((r) => r.pinata_ok === false).length;
  const healthy = rows.filter((r) => r.node_ok && r.pinata_ok).length;
  const shown = filter === "flagged" ? rows.filter((r) => !r.node_ok || !r.pinata_ok) : rows;
  const last = rows[0]?.checked_at;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-mono">{last ? `Last check ${new Date(last).toLocaleString()}` : "Never checked"}</p>
          <h1 className="mt-1 text-2xl font-semibold">Health monitor</h1>
        </div>
        <div className="flex gap-2">
          {progress ? (
            <Button variant="outline" onClick={() => (stop.current = true)}>Stop</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => run(true)} disabled={!rows.length}>Re-check flagged</Button>
              <Button onClick={() => run(false)}>Check all pins</Button>
            </>
          )}
        </div>
      </div>

      {progress && (
        <div className="panel mt-6 p-5">
          <p className="text-sm">Checked {progress.done.toLocaleString()} of {progress.total.toLocaleString()}…</p>
          <Progress className="mt-3" value={(progress.done / Math.max(1, progress.total)) * 100} />
          <p className="mt-2 text-xs text-muted-foreground">Keep this tab open. Large checks (3,000+ pins) take several minutes.</p>
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="panel p-5"><p className="label-mono">Healthy</p><p className="mt-2 font-mono text-3xl text-success">{healthy.toLocaleString()}</p></div>
        <div className="panel p-5"><p className="label-mono">Missing on node</p><p className={`mt-2 font-mono text-3xl ${missingNode ? "text-destructive" : ""}`}>{missingNode.toLocaleString()}</p></div>
        <div className="panel p-5"><p className="label-mono">Missing on Pinata</p><p className={`mt-2 font-mono text-3xl ${missingPinata ? "text-destructive" : ""}`}>{missingPinata.toLocaleString()}</p></div>
      </div>

      <div className="mt-6 flex gap-2">
        <Button size="sm" variant={filter === "flagged" ? "secondary" : "ghost"} onClick={() => setFilter("flagged")}>Flagged only</Button>
        <Button size="sm" variant={filter === "all" ? "secondary" : "ghost"} onClick={() => setFilter("all")}>All checked</Button>
      </div>

      <div className="panel mt-3 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="label-mono px-4 py-3">CID</th>
              <th className="label-mono px-4 py-3">This node</th>
              <th className="label-mono px-4 py-3">Pinata gateway</th>
              <th className="label-mono px-4 py-3">Checked</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">
                {rows.length ? "Nothing flagged — every checked pin is present in both places." : "No checks yet. Click “Check all pins”."}
              </td></tr>
            )}
            {shown.slice(0, 500).map((r) => (
              <tr key={r.cid} className="border-t border-border">
                <td className="px-4 py-2 font-mono text-xs">{r.cid}</td>
                <td className={`px-4 py-2 text-xs ${r.node_ok ? "text-success" : "text-destructive"}`}>{r.node_ok ? "✓ " : "✕ "}{r.node_detail}</td>
                <td className={`px-4 py-2 text-xs ${r.pinata_ok ? "text-success" : "text-destructive"}`}>{r.pinata_ok ? "✓ " : "✕ "}{r.pinata_detail}</td>
                <td className="px-4 py-2 text-xs text-muted-foreground">{new Date(r.checked_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length > 500 && <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">Showing first 500 of {shown.length.toLocaleString()}.</p>}
      </div>
    </div>
  );
}
