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

const COPY_BATCH = 12;
const COPY_TIMEOUT_MS = 25000;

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
