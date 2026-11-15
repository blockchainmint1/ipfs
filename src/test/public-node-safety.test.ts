// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { boundedStream, readBoundedBlob } from "@/lib/bounded-stream";
import { cidSchema } from "@/lib/cid";

const mocks = vi.hoisted(() => ({ kubo: vi.fn(), raw: vi.fn(), verify: vi.fn(), insert: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/kubo", () => ({ kubo: mocks.kubo, kuboRaw: mocks.raw }));
vi.mock("@/lib/public-api", async (original) => ({ ...(await original<typeof import("@/lib/public-api")>()), verifyAppKey: mocks.verify }));
import { handlePublicPin } from "@/lib/public-pin";
import { handlePublicUpload } from "@/lib/public-upload";

const cid = "bafkreibhgmvapuazwr5ivw3gk43exyvesqyrgeqaexohoiyrlhvl5bfdn4";
const pinRequest = () => new Request("https://example.test/pin", { method: "POST", body: JSON.stringify({ cid }) });
beforeEach(() => {
  vi.resetAllMocks();
  mocks.insert.mockResolvedValue({ error: null });
  mocks.rpc.mockResolvedValue({ error: null });
  mocks.verify.mockResolvedValue({ key: { id: "key" }, admin: {
    from: () => ({ insert: mocks.insert, update: () => ({ eq: async () => ({ error: null }) }) }), rpc: mocks.rpc,
  } });
});

describe("Public pin safety", () => {
  it("rejects oversized unknown-length JSON before contacting the node", async () => {
    const response = await handlePublicPin(new Request("https://example.test/pin", { method: "POST", body: "x".repeat(1025) }));
    expect(response.status).toBe(413);
    expect(mocks.kubo).not.toHaveBeenCalled();
  });
  it("refuses unknown CIDs without calling pin/add", async () => {
    mocks.kubo.mockRejectedValue(new Error("not pinned"));
    expect((await handlePublicPin(pinRequest())).status).toBe(409);
    expect(mocks.kubo.mock.calls).toEqual([["pin/ls", { arg: cid, type: "recursive" }, 5000]]);
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("acknowledges existing recursive pins without repinning", async () => {
    mocks.kubo.mockResolvedValue({ Keys: { [cid]: { Type: "recursive" } } });
    const response = await handlePublicPin(pinRequest());
    expect(await response.json()).toEqual({ cid, pinned: true });
    expect(mocks.kubo).toHaveBeenCalledTimes(1);
  });
  it("download-only denial never reaches the node", async () => {
    mocks.verify.mockResolvedValue({ error: new Response(null, { status: 403 }) });
    expect((await handlePublicPin(pinRequest())).status).toBe(403);
    expect(mocks.kubo).not.toHaveBeenCalled();
  });
});

describe("Bounded bodies", () => {
  it("rejects unknown-length content as soon as the byte limit is crossed", async () => {
    const source = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new Uint8Array(4)); c.enqueue(new Uint8Array(4)); c.close(); } });
    await expect(new Response(boundedStream(source, 7)).arrayBuffer()).rejects.toThrow("permitted size");
  });
  it("rejects oversized Pinata downloads before buffering", async () => {
    await expect(readBoundedBlob(new Response("large", { headers: { "content-length": "52428801" } }), 50 * 1024 * 1024)).rejects.toThrow("permitted size");
  });
  it("accepts content exactly at the limit", async () => {
    const blob = await readBoundedBlob(new Response("1234567"), 7);
    expect(blob.size).toBe(7);
  });
  it("rejects path or query manipulation in CID inputs", () => {
    expect(cidSchema.safeParse(cid).success).toBe(true);
    expect(cidSchema.safeParse(`${cid}?key=oops`).success).toBe(false);
    expect(cidSchema.safeParse(`../${cid}`).success).toBe(false);
  });
});

describe("Streaming uploads", () => {
  it("rejects a chunked upload above 95 MiB without pinning", async () => {
    let chunks = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (chunks++ < 96) controller.enqueue(new Uint8Array(1024 * 1024));
        else controller.close();
      },
    });
    mocks.raw.mockImplementation(async (_path, _params, _timeout, stream) => {
      const reader = stream.getReader();
      while (!(await reader.read()).done) { /* consume without buffering */ }
      throw new Error("Should not complete");
    });
    const request = new Request("https://example.test/upload", {
      method: "POST", body, headers: { "content-type": "multipart/form-data; boundary=test" }, duplex: "half",
    } as RequestInit);
    expect((await handlePublicUpload(request)).status).toBe(413);
    expect(mocks.kubo).not.toHaveBeenCalled();
  });
  it("streams before pinning and increments usage atomically", async () => {
    const form = new FormData(); form.append("file", new Blob(["hello"]), "hello.txt");
    mocks.raw.mockImplementation(async (_path, params, _timeout, body) => {
      expect(params.pin).toBe("false");
      expect(body).toBeInstanceOf(ReadableStream);
      expect(await new Response(body).text()).toContain("hello");
      return new Response(JSON.stringify({ Hash: cid, Size: "5", Name: "hello.txt" }));
    });
    mocks.kubo.mockResolvedValue({});
    const response = await handlePublicUpload(new Request("https://example.test/upload", { method: "POST", body: form }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ cid, size: 5, name: "hello.txt", pinned: true });
    expect(mocks.kubo).toHaveBeenCalledWith("pin/add", { arg: cid }, 15000);
    expect(mocks.rpc).toHaveBeenCalledWith("record_api_upload_usage", { _key_id: "key", _bytes: 5 });
  });
  it("rejects declared bodies above 95 MiB before contacting kubo", async () => {
    const response = await handlePublicUpload(new Request("https://example.test/upload", { method: "POST", body: "x", headers: { "content-length": String(95 * 1024 * 1024 + 1) } }));
    expect(response.status).toBe(413); expect(mocks.raw).not.toHaveBeenCalled();
  });
  it("does not pin a failed add or expose private error details", async () => {
    const form = new FormData(); form.append("file", new Blob(["hello"]), "hello.txt");
    mocks.raw.mockRejectedValue(new Error("private node address and password"));
    const response = await handlePublicUpload(new Request("https://example.test/upload", { method: "POST", body: form }));
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("private node");
    expect(mocks.kubo).not.toHaveBeenCalled();
  });
});