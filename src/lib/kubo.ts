// Talks to the IPFS (kubo) node over its HTTP API only. Server-side use only:
// every function reads secrets from process.env at call time.

export type NodeConfig = {
  url: string | null;
  hasUser: boolean;
  hasPassword: boolean;
  hasToken: boolean;
  pinataGateway: string;
};

export function readConfig(): NodeConfig {
  const url = (process.env["IPFS_API_URL"] || "").trim().replace(/\/+$/, "").replace(/\/api\/v0$/, "");
  return {
    url: url || null,
    hasUser: !!process.env["IPFS_API_USERNAME"],
    hasPassword: !!process.env["IPFS_API_PASSWORD"],
    hasToken: !!process.env["IPFS_API_TOKEN"],
    pinataGateway: (() => {
      const raw = (process.env["PINATA_GATEWAY_URL"] || process.env["PINATA_GW"] || "https://gateway.pinata.cloud").trim().replace(/\/+$/, "").replace(/\/ipfs$/, "");
      return /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
    })(),
  };
}

function authHeader(): Record<string, string> {
  const token = process.env["IPFS_API_TOKEN"];
  if (token) return { Authorization: `Bearer ${token}` };
  const u = process.env["IPFS_API_USERNAME"];
  const p = process.env["IPFS_API_PASSWORD"];
  if (u || p) return { Authorization: `Basic ${btoa(`${u ?? ""}:${p ?? ""}`)}` };
  return {};
}

export async function kuboRaw(
  path: string,
  params: Record<string, string | string[]> = {},
  timeoutMs = 10000,
  body?: BodyInit,
  extraHeaders: Record<string, string> = {},
): Promise<Response> {
  const { url } = readConfig();
  if (!url) throw new Error("The node's API address hasn't been set yet (see Settings).");
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    for (const item of Array.isArray(v) ? v : [v]) qs.append(k, item);
  }
  const res = await fetch(`${url}/api/v0/${path}?${qs.toString()}`, {
    method: "POST",
    headers: { ...authHeader(), ...extraHeaders },
    ...(body ? { body, ...(body instanceof ReadableStream ? { duplex: "half" } : {}) } : {}),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let msg = text;
    try {
      msg = JSON.parse(text).Message ?? text;
    } catch {
      /* not json */
    }
    if (res.status === 401 || res.status === 403) throw new Error("The node rejected our login (check credentials in Settings).");
    throw new Error(`Node said ${res.status}: ${msg.slice(0, 200)}`);
  }
  return res;
}

export async function kubo<T>(path: string, params: Record<string, string | string[]> = {}, timeoutMs = 10000): Promise<T> {
  const res = await kuboRaw(path, params, timeoutMs);
  return (await res.json()) as T;
}

export type PinEntry = { cid: string; type: string; name: string };

export async function listAllPins(): Promise<PinEntry[]> {
  const data = await kubo<{ Keys: Record<string, { Type: string; Name?: string }> }>(
    "pin/ls",
    { type: "recursive", names: "true" },
    120000,
  );
  return Object.entries(data.Keys ?? {})
    .map(([cid, v]) => ({ cid, type: v.Type, name: v.Name ?? "" }))
    .sort((a, b) => a.cid.localeCompare(b.cid));
}

export async function readBytes(cid: string, length: number, timeoutMs = 10000): Promise<Uint8Array> {
  const res = await kuboRaw("cat", { arg: cid, length: String(length) }, timeoutMs);
  return new Uint8Array(await res.arrayBuffer());
}

export function sniffMime(b: Uint8Array): string {
  const s = (i: number, n: number) => String.fromCharCode(...b.slice(i, i + n));
  if (b[0] === 0x89 && s(1, 3) === "PNG") return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (s(0, 3) === "GIF") return "image/gif";
  if (s(0, 4) === "RIFF" && s(8, 4) === "WEBP") return "image/webp";
  if (s(0, 4) === "%PDF") return "application/pdf";
  if (s(4, 4) === "ftyp") return s(8, 4).startsWith("heic") ? "image/heic" : "video/mp4";
  if (s(0, 4) === "PK\u0003\u0004") return "application/zip";
  if (s(0, 3) === "ID3" || (b[0] === 0xff && ((b[1] ?? 0) & 0xe0) === 0xe0)) return "audio/mpeg";
  if (b[0] === 0x1a && b[1] === 0x45) return "video/webm";
  const head = new TextDecoder().decode(b.slice(0, 256)).trimStart();
  if (head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"))) return "image/svg+xml";
  if (head.startsWith("<!DOCTYPE html") || head.startsWith("<html")) return "text/html";
  if (head.startsWith("{") || head.startsWith("[")) return "application/json";
  const printable = b.slice(0, 256).every((c) => c === 9 || c === 10 || c === 13 || (c >= 32 && c < 127) || c >= 128);
  return printable && b.length > 0 ? "text/plain" : "application/octet-stream";
}

export function toBase64(b: Uint8Array): string {
  let out = "";
  for (let i = 0; i < b.length; i += 0x8000) out += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(out);
}

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
