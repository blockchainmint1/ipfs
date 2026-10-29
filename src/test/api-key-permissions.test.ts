import { describe, expect, it, vi, beforeEach } from "vitest";
import { keyAllows, parseAccessMode } from "@/lib/api-key-permissions";

const db = vi.hoisted(() => ({ row: null as null | Record<string, unknown> }));
vi.mock("@/lib/kubo", () => ({ sha256Hex: async () => "hashed-test-key" }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: db.row }) }) }) }) },
}));
import { verifyAppKey } from "@/lib/public-api";

describe("App key permissions", () => {
  beforeEach(() => { db.row = { id: "test", revoked_at: null, access_mode: "download", upload_count: 0, bytes_uploaded: 0 }; });
  it("defaults new keys to download-only", () => { expect(parseAccessMode(undefined)).toBe("download"); });
  it("rejects unknown modes", () => { expect(() => parseAccessMode("admin")).toThrow(); });
  it("allows download-only keys to read", () => { expect(keyAllows("download", "download")).toBe(true); });
  it("refuses uploads with download-only keys", async () => {
    const result = await verifyAppKey(new Request("https://example.test/upload", { headers: { Authorization: "Bearer hme_ipfs_test" } }));
    expect(result.error?.status).toBe(403);
  });
  it("refuses pins with download-only keys", () => { expect(keyAllows("download", "pin")).toBe(false); });
  it("keeps private upload keys able to upload, pin and download", async () => {
    db.row = { ...db.row, access_mode: "upload" };
    const result = await verifyAppKey(new Request("https://example.test/upload", { headers: { Authorization: "Bearer hme_ipfs_test" } }));
    expect(result.key?.id).toBe("test");
    expect(keyAllows("upload", "pin")).toBe(true);
    expect(keyAllows("upload", "download")).toBe(true);
  });
  it("neither key mode can unpin", () => { for (const mode of ["download", "upload"]) expect(keyAllows(mode, "unpin")).toBe(false); });
  it("neither key mode can delete", () => { for (const mode of ["download", "upload"]) expect(keyAllows(mode, "delete")).toBe(false); });
  it("refuses revoked keys", async () => {
    db.row = { ...db.row, revoked_at: "2026-10-29T21:39:00Z" };
    const result = await verifyAppKey(new Request("https://example.test/upload", { headers: { Authorization: "Bearer hme_ipfs_test" } }));
    expect(result.error?.status).toBe(401);
  });
  it("fails closed for unknown permissions", () => { expect(keyAllows(null, "download")).toBe(false); expect(keyAllows("admin", "upload")).toBe(false); });
});