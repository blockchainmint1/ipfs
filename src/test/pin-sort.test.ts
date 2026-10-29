import { describe, expect, it } from "vitest";
import { sortPins } from "@/lib/pin-sort";

const pins = [{ cid: "b", type: "recursive" }, { cid: "a", type: "direct" }, { cid: "c", type: "recursive" }];
const details = { a: { size: 1024, mime: "video/mp4" }, b: { size: 380, mime: "application/json" } };
describe("Pin column sorting", () => {
  it("toggles CID ordering", () => {
    expect(sortPins(pins, { column: "cid", direction: "asc" }, {}, {}).map(p => p.cid)).toEqual(["a", "b", "c"]);
    expect(sortPins(pins, { column: "cid", direction: "desc" }, {}, {}).map(p => p.cid)).toEqual(["c", "b", "a"]);
  });
  it("sorts bytes numerically and keeps unknown sizes last in either direction", () => {
    expect(sortPins(pins, { column: "size", direction: "asc" }, details, {}).map(p => p.cid)).toEqual(["b", "a", "c"]);
    expect(sortPins(pins, { column: "size", direction: "desc" }, details, {}).map(p => p.cid)).toEqual(["a", "b", "c"]);
  });
  it("sorts file types", () => {
    expect(sortPins(pins, { column: "type", direction: "asc" }, details, {}).map(p => p.cid)).toEqual(["b", "a", "c"]);
  });
  it("sorts flagged status before unchecked and healthy pins", () => {
    const health = { a: { node_ok: true, pinata_ok: false }, c: { node_ok: true, pinata_ok: true } };
    expect(sortPins(pins, { column: "status", direction: "asc" }, {}, health).map(p => p.cid)).toEqual(["a", "b", "c"]);
  });
});