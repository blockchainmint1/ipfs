export class BodyTooLargeError extends Error {
  constructor() { super("Body exceeds the permitted size"); this.name = "BodyTooLargeError"; }
}

/** Backpressure-preserving byte limit; never collects the entire response. */
export function boundedStream(source: ReadableStream<Uint8Array>, maxBytes: number) {
  const reader = source.getReader();
  let bytes = 0;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const next = await reader.read();
        if (next.done) { controller.close(); reader.releaseLock(); return; }
        bytes += next.value.byteLength;
        if (bytes > maxBytes) {
          controller.error(new BodyTooLargeError());
          await reader.cancel().catch(() => undefined);
          return;
        }
        controller.enqueue(next.value);
      } catch (error) { controller.error(error); }
    },
    async cancel(reason) { await reader.cancel(reason); },
  }, { highWaterMark: 0 });
}

export async function readBoundedBlob(response: Response, maxBytes: number) {
  const length = Number(response.headers.get("content-length"));
  if (length > maxBytes) {
    await response.body?.cancel();
    throw new BodyTooLargeError();
  }
  if (!response.body) throw new Error("Empty download response");
  return new Response(boundedStream(response.body, maxBytes)).blob();
}