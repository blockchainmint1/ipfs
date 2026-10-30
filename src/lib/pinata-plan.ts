// Pure planning for the one-way Pinata -> node mirror. Never produces deletions.
export type PinataFile = { cid: string; name: string; size: number | null; mime: string | null; created_at: string | null };
export type MirrorRow = { cid: string; on_pinata: boolean; status: string };
export type MirrorUpsert = {
  cid: string;
  name?: string;
  size?: number | null;
  mime?: string | null;
  pinata_created_at?: string | null;
  on_pinata: boolean;
  last_seen_on_pinata?: string;
  on_node: boolean;
  status: "synced" | "pending" | "removed_from_pinata";
  updated_at: string;
};

export function planMirror(pinata: PinataFile[], nodeCids: Set<string>, existing: MirrorRow[], now: string) {
  const seen = new Set<string>();
  const upserts: MirrorUpsert[] = [];
  for (const f of pinata) {
    if (seen.has(f.cid)) continue;
    seen.add(f.cid);
    const onNode = nodeCids.has(f.cid);
    upserts.push({
      cid: f.cid, name: f.name, size: f.size, mime: f.mime, pinata_created_at: f.created_at,
      on_pinata: true, last_seen_on_pinata: now, on_node: onNode,
      status: onNode ? "synced" : "pending", updated_at: now,
    });
  }
  let newlyRemoved = 0;
  for (const row of existing) {
    if (seen.has(row.cid)) continue;
    // Gone from Pinata: keep our copy, flag it for manual review.
    if (row.status !== "removed_from_pinata") newlyRemoved++;
    upserts.push({ cid: row.cid, on_pinata: false, on_node: nodeCids.has(row.cid), status: "removed_from_pinata", updated_at: now });
  }
  return { upserts, newlyRemoved };
}
