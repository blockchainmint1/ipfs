import { z } from "zod";
import { boundedStream, BodyTooLargeError } from "./bounded-stream";
import { cidSchema } from "./cid";
import { kubo, kuboRaw } from "./kubo";
import { json, MAX_UPLOAD_BYTES, verifyAppKey } from "./public-api";

export async function handlePublicUpload(request: Request) {
  const auth = await verifyAppKey(request);
  if ("error" in auth) return auth.error;
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES) return json({ error: "Upload too large (max 95 MiB including multipart data)" }, 413);
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data\s*;.*boundary=/i.test(contentType) || !request.body) {
    return json({ error: 'Send multipart/form-data with one file in the "file" field' }, 400);
  }
  let tooLarge = false;
  const source = boundedStream(request.body, MAX_UPLOAD_BYTES);
  const body = source.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) { controller.enqueue(chunk); },
  }));
  // Observe stream-limit errors even when fetch wraps them in a generic TypeError.
  const reader = body.getReader();
  const observed = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const next = await reader.read();
        if (next.done) controller.close(); else controller.enqueue(next.value);
      } catch (error) { tooLarge = error instanceof BodyTooLargeError; controller.error(error); }
    },
    cancel(reason) { return reader.cancel(reason); },
  }, { highWaterMark: 0 });
  try {
    // No pin until the entire bounded request has been accepted and validated.
    const response = await kuboRaw("add", { pin: "false", "cid-version": "1", quieter: "true" }, 120000, observed, { "content-type": contentType });
    const text = await new Response(boundedStream(response.body ?? new ReadableStream({ start(c) { c.close(); } }), 65536)).text();
    const lines = text.trim().split("\n");
    if (lines.length !== 1) return json({ error: "Upload exactly one file per request" }, 400);
    const added = z.object({ Hash: cidSchema, Name: z.string().max(1024).optional(), Size: z.coerce.number().int().nonnegative() }).parse(JSON.parse(lines[0] ?? "{}"));
    await kubo("pin/add", { arg: added.Hash }, 15000);
    const logged = await auth.admin.from("api_uploads").insert({ api_key_id: auth.key.id, cid: added.Hash, file_name: added.Name || null, size_bytes: added.Size });
    if (logged.error) throw new Error("Upload accounting failed");
    const usage = await auth.admin.rpc("record_api_upload_usage", { _key_id: auth.key.id, _bytes: added.Size });
    if (usage.error) throw new Error("Upload accounting failed");
    return json({ cid: added.Hash, size: added.Size, name: added.Name ?? "file", pinned: true });
  } catch {
    return tooLarge
      ? json({ error: "Upload too large (max 95 MiB including multipart data)" }, 413)
      : json({ error: "Unable to complete the upload. Please retry or contact an administrator." }, 502);
  } finally { await reader.cancel().catch(() => undefined); }
}