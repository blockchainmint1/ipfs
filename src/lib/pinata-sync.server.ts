import { kubo, listAllPins } from "./kubo";
import { planMirror, type MirrorRow, type PinataFile } from "./pinata-plan";

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];

async function listPinataFiles(): Promise<PinataFile[]> {
  const jwt = process.env["PINATA_JWT"];
  if (!jwt) throw new Error("Pinata key (PINATA_JWT) isn't set.");
  const out: PinataFile[] = [];
  let token = "";
  for (let page = 0; page < 200; page++) {
    const qs = new URLSearchParams({ limit: "1000" });
    if (token) qs.set("pageToken", token);
    const res = await fetch(`https://api.pinata.cloud/v3/files/public?${qs}`, {
      headers: { Authorization: `Bearer ${jwt}` },
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error(`Pinata said ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const body = (await res.json()) as {
      data: { files: { cid: string; name: string | null; size: number | null; mime_type: string | null; created_at: string | null }[]; next_page_token?: string | null };
    };
    for (const f of body.data.files ?? []) {
      if (f.cid) out.push({ cid: f.cid, name: f.name ?? "", size: f.size ?? null, mime: f.mime_type ?? null, created_at: f.created_at ?? null });
    }
    token = body.data.next_page_token ?? "";
    if (!token || (body.data.files ?? []).length === 0) break;
  }
  return out;
}

async function loadExisting(admin: Admin): Promise<MirrorRow[]> {
  const rows: MirrorRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("pinata_mirror").select("cid,on_pinata,status").range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

const COPY_BATCH = 25;
const COPY_TIMEOUT_MS = 25000;
const WEB_COPY_MAX = 50 * 1024 * 1024;

function pinataGatewayBase(): string {
  const raw = (process.env["PINATA_GW"] || process.env["PINATA_GATEWAY_URL"] || "").trim().replace(/\/+$/, "").replace(/\/ipfs$/, "");
  if (!raw) throw new Error("Pinata gateway address (PINATA_GW) isn't set.");
  return /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
}

// Copy one file onto the node. First ask the node to find it on the network;
// if that's slow, download it from our Pinata gateway, re-add it, and pin only
// if the node computes the exact same CID (so we never pin the wrong thing).
async function copyToNode(cid: string, size: number | null) {
  // Never ask the node to hunt the network here: a pending network pin holds
  // kubo's pin lock and freezes the pin list for the whole control room.
  if (size != null && size > WEB_COPY_MAX) throw new Error("Too large to copy over the web (over 50 MB) — needs a server-side copy");
  const tokenParam = process.env["PINATA_KEY"] ? `?pinataGatewayToken=${encodeURIComponent(process.env["PINATA_KEY"])}` : "";
  const res = await fetch(`${pinataGatewayBase()}/ipfs/${cid}${tokenParam}`, { signal: AbortSignal.timeout(COPY_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Pinata gateway answered ${res.status}`);
  if ((res.headers.get("content-type") ?? "").includes("text/html") && size == null) {
    // Probably a folder listing — needs a network copy.
  }
  const blob = await res.blob();
  if (blob.size > WEB_COPY_MAX) throw new Error("Too large to copy over the web (over 50 MB) — needs a server-side copy");
  const body = new FormData();
  body.append("file", blob, "file");
  const params: Record<string, string> = cid.startsWith("Qm")
    ? { pin: "false", "cid-version": "0", quieter: "true" }
    : { pin: "false", "cid-version": "1", "raw-leaves": "true", quieter: "true" };
  const added = await kuboRaw("add", params, COPY_TIMEOUT_MS, body);
  const { Hash } = JSON.parse((await added.text()).trim().split("\n").pop() ?? "{}") as { Hash?: string };
  if (Hash !== cid) throw new Error("Pinata's copy is a folder or uses a different layout — needs a server-side copy");
  // Content is now local, so this pin is instant.
  await kubo("pin/add", { arg: cid }, COPY_TIMEOUT_MS);
}

// One sync pass: refresh the comparison, then copy a small batch of missing files.
// Never unpins or deletes anything on the node or on Pinata.
export async function runPinataSync(admin: Admin, trigger: "schedule" | "manual") {
  const { data: run } = await admin.from("pinata_sync_runs").insert({ trigger }).select("id").single();
  const finish = (patch: Record<string, unknown>) =>
    run ? admin.from("pinata_sync_runs").update({ finished_at: new Date().toISOString(), ...patch }).eq("id", run.id) : null;
  try {
    const [pinata, nodePins, existing] = await Promise.all([listPinataFiles(), listAllPins(), loadExisting(admin)]);
    const nodeCids = new Set(nodePins.map((p) => p.cid));
    const now = new Date().toISOString();
    const { upserts, newlyRemoved } = planMirror(pinata, nodeCids, existing, now);
    for (let i = 0; i < upserts.length; i += 500) {
      const { error } = await admin.from("pinata_mirror").upsert(upserts.slice(i, i + 500));
      if (error) throw new Error(error.message);
    }

    const { data: todo } = await admin
      .from("pinata_mirror")
      .select("cid,attempts")
      .eq("status", "pending")
      .order("attempts", { ascending: true })
      .order("size", { ascending: true, nullsFirst: false })
      .limit(COPY_BATCH);
    let copied = 0;
    let failed = 0;
    const work = [...(todo ?? [])];
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        for (let item = work.shift(); item; item = work.shift()) {
          const at = new Date().toISOString();
          try {
            await kubo("pin/add", { arg: item.cid }, COPY_TIMEOUT_MS);
            copied++;
            await admin.from("pinata_mirror").update({ status: "synced", on_node: true, last_error: null, last_attempt_at: at, attempts: item.attempts + 1, updated_at: at }).eq("cid", item.cid);
          } catch (e) {
            failed++;
            const msg = (e as Error).name === "TimeoutError" ? "Still copying (large file or slow to find) — will retry" : (e as Error).message;
            await admin.from("pinata_mirror").update({ last_error: msg.slice(0, 300), last_attempt_at: at, attempts: item.attempts + 1, updated_at: at }).eq("cid", item.cid);
          }
        }
      }),
    );
    const result = { pinata_count: pinata.length, node_count: nodePins.length, newly_copied: copied, failed, flagged_removed: newlyRemoved };
    await finish(result);
    return result;
  } catch (e) {
    await finish({ error: (e as Error).message.slice(0, 500) });
    throw e;
  }
}
