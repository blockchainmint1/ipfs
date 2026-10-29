// @vitest-environment node
import { describe, expect, it } from "vitest";
import { verifyHmeTicket } from "@/lib/hme-ticket";

const now = 1793292120000;
const key = "test-only-hme-signing-key";
const claims = { iss: "honest.money", site: "ipfs", minerId: "12345678-1234-4234-8234-123456789012", email: "member@example.com", nonce: "unique-nonce", exp: now / 1000 + 120 };
async function sign(data: Record<string, unknown>) {
  const body = Buffer.from(JSON.stringify(data)).toString("base64url");
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(body));
  return `${body}.${Buffer.from(sig).toString("hex")}`;
}
describe("Honest Money ticket verification", () => {
  it("accepts the registered ipfs site and permanent member UUID", async () => {
    expect((await verifyHmeTicket(await sign(claims), key, "ipfs", now)).minerId).toBe(claims.minerId);
  });
  it("rejects a different site", async () => {
    await expect(verifyHmeTicket(await sign({ ...claims, site: "other" }), key, "ipfs", now)).rejects.toThrow();
  });
  it("rejects an incorrect signature", async () => {
    await expect(verifyHmeTicket(await sign(claims), "wrong-key", "ipfs", now)).rejects.toThrow();
  });
  it("rejects expired tickets", async () => {
    await expect(verifyHmeTicket(await sign({ ...claims, exp: now / 1000 }), key, "ipfs", now)).rejects.toThrow();
  });
  it("limits tickets to the documented 120-second lifetime", async () => {
    await expect(verifyHmeTicket(await sign({ ...claims, exp: now / 1000 + 121 }), key, "ipfs", now)).rejects.toThrow();
  });
  it("rejects another issuer", async () => {
    await expect(verifyHmeTicket(await sign({ ...claims, iss: "other" }), key, "ipfs", now)).rejects.toThrow();
  });
});