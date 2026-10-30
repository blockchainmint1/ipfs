import { describe, expect, it } from "vitest";
import { planMirror } from "@/lib/pinata-plan";

const f = (cid: string) => ({ cid, name: cid, size: 1, mime: null, created_at: null });

describe("planMirror", () => {
  it("marks Pinata files missing from the node as pending and present ones as synced", () => {
    const { upserts } = planMirror([f("a"), f("b")], new Set(["a"]), [], "t");
    expect(upserts.find((u) => u.cid === "a")?.status).toBe("synced");
    expect(upserts.find((u) => u.cid === "b")?.status).toBe("pending");
  });
  it("flags files removed from Pinata for review instead of deleting them", () => {
    const { upserts, newlyRemoved } = planMirror([], new Set(["a"]), [{ cid: "a", on_pinata: true, status: "synced" }], "t");
    expect(upserts).toEqual([{ cid: "a", on_pinata: false, on_node: true, status: "removed_from_pinata", updated_at: "t" }]);
    expect(newlyRemoved).toBe(1);
  });
  it("never plans files that are only on the node (one-way)", () => {
    const { upserts } = planMirror([f("a")], new Set(["a", "z"]), [], "t");
    expect(upserts.map((u) => u.cid)).toEqual(["a"]);
  });
});
