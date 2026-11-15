import { z } from "zod";
import { cidSchema } from "./cid";
import { json, verifyAppKey } from "./public-api";
import { kubo } from "./kubo";
import { boundedStream, BodyTooLargeError } from "./bounded-stream";

/** Idempotent acknowledgement of an existing recursive pin, never a network search. */
export async function handlePublicPin(request: Request) {
  const auth = await verifyAppKey(request);
  if ("error" in auth) return auth.error;
  let cid: string;
  try {
    if (!request.body) return json({ error: "Send a JSON pin request" }, 400);
    const text = await new Response(boundedStream(request.body, 1024)).text();
    cid = z.object({ cid: cidSchema }).strict().parse(JSON.parse(text)).cid;
  } catch (error) {
    return error instanceof BodyTooLargeError
      ? json({ error: "Pin request too large" }, 413)
      : json({ error: 'Send JSON with a valid CID in the "cid" field' }, 400);
  }
  try {
    let pinned = false;
    try {
      const result = await kubo<{ Keys?: Record<string, { Type: string }> }>("pin/ls", { arg: cid, type: "recursive" }, 5000);
      pinned = Object.values(result.Keys ?? {}).some((pin) => pin.Type === "recursive");
    } catch { /* Unavailable or unknown content must never enter pin/add. */ }
    if (!pinned) return json({ error: "CID is not already recursively pinned on this node. Upload the file instead; network pinning is disabled." }, 409);
    const logged = await auth.admin.from("api_uploads").insert({ api_key_id: auth.key.id, cid, kind: "pin" });
    if (logged.error) throw new Error("Could not record pin acknowledgement");
    await auth.admin.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", auth.key.id);
    return json({ cid, pinned: true });
  } catch {
    return json({ error: "Unable to confirm the pin. Please retry or contact an administrator." }, 502);
  }
}