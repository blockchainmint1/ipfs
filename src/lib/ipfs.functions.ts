import { createServerFn } from "@tanstack/react-start";
import { requireAdmin } from "./admin-middleware";
import { kubo, listAllPins, readBytes, readConfig, sniffMime, toBase64 } from "./kubo";
import { cidSchema } from "./cid";

export const getOverview = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .handler(async () => {
    const cfg = readConfig();
    const started = Date.now();
    try {
      const [version, id, repo] = await Promise.all([
        kubo<{ Version: string }>("version"),
        kubo<{ ID: string; AgentVersion: string; Addresses: string[] | null }>("id"),
        kubo<{ RepoSize: number; StorageMax: number; NumObjects: number }>("repo/stat", {}, 30000),
      ]);
      const latencyMs = Date.now() - started;
      let pinCount: number | null = null;
      try {
        pinCount = (await listAllPins()).length;
      } catch {
        pinCount = null;
      }
      return {
        reachable: true as const,
        endpoint: cfg.url,
        latencyMs,
        version: version.Version,
        peerId: id.ID,
        agent: id.AgentVersion,
        pinCount,
        repoSize: repo.RepoSize,
        storageMax: repo.StorageMax,
        numObjects: repo.NumObjects,
      };
    } catch (e) {
      return { reachable: false as const, endpoint: cfg.url, error: (e as Error).message };
    }
  });

export const listPins = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: { page: number; pageSize: number; q?: string }) => ({
    page: Math.max(1, Math.floor(d.page)),
    pageSize: Math.min(100, Math.max(5, Math.floor(d.pageSize))),
    q: (d.q ?? "").trim().toLowerCase(),
  }))
  .handler(async ({ data }) => {
    const all = await listAllPins();
    const filtered = data.q ? all.filter((p) => p.cid.toLowerCase().includes(data.q) || p.name.toLowerCase().includes(data.q)) : all;
    const start = (data.page - 1) * data.pageSize;
    return { total: filtered.length, grandTotal: all.length, items: filtered.slice(start, start + data.pageSize) };
  });

export const listAllPinCids = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .handler(async () => (await listAllPins()).map((p) => p.cid));

const THUMB_MAX = 400_000;

export const getPinDetails = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: { cid: string }) => ({ cid: cidSchema.parse(d.cid) }))
  .handler(async ({ data }) => {
    try {
      const stat = await kubo<{ Type: string; CumulativeSize: number; Size: number }>(
        "files/stat",
        { arg: `/ipfs/${data.cid}` },
        10000,
      );
      if (stat.Type === "directory") return { kind: "folder", mime: "folder", size: stat.CumulativeSize, thumb: null };
      const head = await readBytes(data.cid, 512);
      const mime = sniffMime(head);
      let thumb: string | null = null;
      if (mime.startsWith("image/") && mime !== "image/heic" && stat.Size <= THUMB_MAX) {
        const full = await readBytes(data.cid, THUMB_MAX, 15000);
        thumb = `data:${mime};base64,${toBase64(full)}`;
      }
      return { kind: "file", mime, size: stat.Size || stat.CumulativeSize, thumb };
    } catch (e) {
      return { kind: "unknown", mime: "unknown", size: null, thumb: null, error: (e as Error).message };
    }
  });

export const checkPins = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: { cids: string[] }) => ({ cids: d.cids.slice(0, 10).map((c) => cidSchema.parse(c)) }))
  .handler(async ({ data, context }) => {
    const { pinataGateway } = readConfig();
    const results = await Promise.all(
      data.cids.map(async (cid) => {
        let node_ok = false;
        let node_detail = "";
        try {
          const r = await kubo<{ Keys: Record<string, unknown> }>("pin/ls", { arg: cid, type: "recursive" }, 10000);
          node_ok = !!r.Keys?.[cid] || Object.keys(r.Keys ?? {}).length > 0;
          node_detail = node_ok ? "Pinned on node" : "Not pinned";
        } catch (e) {
          node_detail = (e as Error).message.slice(0, 200);
        }
        let pinata_ok = false;
        let pinata_detail = "";
        try {
          const res = await fetch(`${pinataGateway}/ipfs/${cid}`, { method: "HEAD", signal: AbortSignal.timeout(12000) });
          pinata_ok = res.status < 400;
          pinata_detail = `Gateway answered ${res.status}`;
        } catch (e) {
          pinata_detail = (e as Error).name === "TimeoutError" ? "Gateway timed out" : (e as Error).message.slice(0, 200);
        }
        return { cid, node_ok, pinata_ok, node_detail, pinata_detail, checked_at: new Date().toISOString() };
      }),
    );
    const { error } = await context.supabase.from("pin_health").upsert(results);
    if (error) throw new Error(error.message);
    return results;
  });

export const getSettingsStatus = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .handler(async () => {
    const cfg = readConfig();
    let test: { ok: boolean; message: string };
    if (!cfg.url) test = { ok: false, message: "No API address saved yet." };
    else {
      try {
        const v = await kubo<{ Version: string }>("version");
        test = { ok: true, message: `Connected — kubo ${v.Version}` };
      } catch (e) {
        test = { ok: false, message: (e as Error).message };
      }
    }
    return { ...cfg, test };
  });
