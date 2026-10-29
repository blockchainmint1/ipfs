export type PinSortColumn = "cid" | "type" | "size" | "status";
export type PinSort = { column: PinSortColumn; direction: "asc" | "desc" };
type SortablePin = { cid: string; type: string };
type Details = { mime?: string | null; size?: number | null };
type Health = { node_ok: boolean | null; pinata_ok: boolean | null };

export function sortPins<T extends SortablePin>(
  items: T[],
  sort: PinSort | null,
  details: Record<string, Details | undefined>,
  health: Record<string, Health | undefined>,
): T[] {
  if (!sort) return items;
  const value = (p: T): string | number | null => {
    switch (sort.column) {
      case "cid": return p.cid;
      case "type": return details[p.cid]?.mime ?? null;
      case "size": return details[p.cid]?.size ?? null;
      case "status": {
        const h = health[p.cid];
        return `${h?.node_ok === false || h?.pinata_ok === false ? "0" : h?.pinata_ok ? "2" : "1"}:${p.type}`;
      }
    }
  };
  return [...items].sort((a, b) => {
    const av = value(a), bv = value(b);
    if (av == null && bv == null) return a.cid.localeCompare(b.cid);
    if (av == null) return 1;
    if (bv == null) return -1;
    const comparison = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
    return comparison * (sort.direction === "asc" ? 1 : -1) || a.cid.localeCompare(b.cid);
  });
}