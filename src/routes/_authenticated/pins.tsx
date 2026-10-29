import { createFileRoute } from "@tanstack/react-router";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { FileIcon, FolderIcon, ImageIcon, Copy, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { toast } from "sonner";
import { getPinDetails, listPins } from "@/lib/ipfs.functions";
import { supabase } from "@/integrations/supabase/client";
import { bytes, shortCid } from "@/lib/format";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { sortPins, type PinSort, type PinSortColumn } from "@/lib/pin-sort";

export const Route = createFileRoute("/_authenticated/pins")({
  head: () => ({
    meta: [
      { title: "Pins — HME IPFS" },
      { name: "description", content: "Browse and search every pin on the node." },
      { property: "og:title", content: "Pins — HME IPFS" },
      { property: "og:description", content: "Browse and search every pin on the node." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pins,
});

const PAGE_SIZE = 25;

function Pins() {
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<PinSort | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const list = useServerFn(listPins);
  const pins = useQuery({
    queryKey: ["pins", page, q],
    queryFn: () => list({ data: { page, pageSize: PAGE_SIZE, q } }),
    placeholderData: keepPreviousData,
  });
  const cids = pins.data?.items.map((p) => p.cid) ?? [];
  const detailFn = useServerFn(getPinDetails);
  const details = useQueries({ queries: cids.map((cid) => ({
    queryKey: ["pin", cid], queryFn: () => detailFn({ data: { cid } }), staleTime: Infinity, retry: false,
  })) });
  const detailMap = Object.fromEntries(cids.map((cid, i) => [cid, details[i]?.data]));
  const health = useQuery({
    queryKey: ["health-for", cids],
    enabled: cids.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("pin_health").select("cid,node_ok,pinata_ok,checked_at").in("cid", cids);
      return Object.fromEntries((data ?? []).map((r) => [r.cid, r]));
    },
  });
  const pages = pins.data ? Math.max(1, Math.ceil(pins.data.total / PAGE_SIZE)) : 1;
  const sortedItems = sortPins(pins.data?.items ?? [], sort, detailMap, health.data ?? {});
  const columnHeader = (column: PinSortColumn, label: string) => {
    const active = sort?.column === column;
    const Icon = active ? sort.direction === "asc" ? ArrowUp : ArrowDown : ArrowUpDown;
    return <th className={`px-4 py-3 ${column === "size" ? "text-right" : "text-left"}`} aria-sort={active ? sort.direction === "asc" ? "ascending" : "descending" : "none"}>
      <Button variant="ghost" size="sm" className="label-mono h-8 px-1" title={`Sort by ${label}`} onClick={() => setSort({ column, direction: active && sort.direction === "asc" ? "desc" : "asc" })}>
        {label}<Icon className={active ? "text-primary" : "text-muted-foreground"} />
      </Button>
    </th>;
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-mono">{pins.data ? `${pins.data.grandTotal.toLocaleString()} pins on node` : "Loading"}</p>
          <h1 className="mt-1 text-2xl font-semibold">Pin browser</h1>
        </div>
        <Input className="max-w-xs" placeholder="Search by CID or name…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {pins.error && <p className="mt-6 text-destructive">{(pins.error as Error).message}</p>}

      <div className="panel mt-6 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="label-mono w-16 px-4 py-3">Preview</th>
              {columnHeader("cid", "CID")}
              {columnHeader("type", "Type")}
              {columnHeader("size", "Size")}
              {columnHeader("status", "Status")}
            </tr>
          </thead>
          <tbody>
            {pins.isLoading && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">Reading the pin list from the node…</td></tr>
            )}
            {pins.data?.items.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">No pins match.</td></tr>
            )}
            {sortedItems.map((p) => (
              <PinRow key={p.cid} cid={p.cid} name={p.name} pinType={p.type} health={health.data?.[p.cid]} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {pins.data ? `${pins.data.total.toLocaleString()} result${pins.data.total === 1 ? "" : "s"}` : ""} · Page {page} of {pages}
        </span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(1)}>First</Button>
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</Button>
          <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
          <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(pages)}>Last</Button>
        </div>
      </div>
    </div>
  );
}

function PinRow({
  cid,
  name,
  pinType,
  health,
}: {
  cid: string;
  name: string;
  pinType: string;
  health?: { node_ok: boolean | null; pinata_ok: boolean | null; checked_at: string } | undefined;
}) {
  const fn = useServerFn(getPinDetails);
  const d = useQuery({ queryKey: ["pin", cid], queryFn: () => fn({ data: { cid } }), staleTime: Infinity, retry: false });
  const det = d.data;

  return (
    <tr className="border-t border-border hover:bg-muted/30">
      <td className="px-4 py-2">
        <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded bg-muted">
          {det?.thumb ? (
            <img src={det.thumb} alt="" className="h-full w-full object-cover" />
          ) : det?.kind === "folder" ? (
            <FolderIcon className="h-5 w-5 text-warning" />
          ) : det?.mime?.startsWith("image/") ? (
            <ImageIcon className="h-5 w-5 text-muted-foreground" />
          ) : (
            <FileIcon className={`h-5 w-5 text-muted-foreground ${d.isLoading ? "animate-pulse" : ""}`} />
          )}
        </div>
      </td>
      <td className="px-4 py-2">
        <button
          className="flex items-center gap-1.5 font-mono text-xs hover:text-primary"
          title={cid}
          onClick={() => {
            navigator.clipboard.writeText(cid);
            toast.success("CID copied");
          }}
        >
          {shortCid(cid)} <Copy className="h-3 w-3 opacity-50" />
        </button>
        {name && <p className="mt-0.5 text-xs text-muted-foreground">{name}</p>}
      </td>
      <td className="px-4 py-2 font-mono text-xs text-muted-foreground">{d.isLoading ? "…" : det?.mime ?? "unknown"}</td>
      <td className="px-4 py-2 text-right font-mono text-xs">{d.isLoading ? "…" : bytes(det?.size)}</td>
      <td className="px-4 py-2">
        <div className="flex flex-wrap gap-1">
          <Badge variant="outline" className="border-success/50 text-success">Pinned · {pinType}</Badge>
          {health && health.pinata_ok === false && <Badge variant="outline" className="border-destructive/60 text-destructive">Missing on Pinata</Badge>}
          {health && health.node_ok === false && <Badge variant="outline" className="border-destructive/60 text-destructive">Node check failed</Badge>}
          {health?.pinata_ok && <Badge variant="outline" className="text-muted-foreground">Pinata ✓</Badge>}
        </div>
      </td>
    </tr>
  );
}
