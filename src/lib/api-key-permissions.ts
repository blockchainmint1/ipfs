export type ApiKeyAccessMode = "download" | "upload";

export function parseAccessMode(value: unknown): ApiKeyAccessMode {
  if (value === undefined) return "download";
  if (value === "download" || value === "upload") return value;
  throw new Error("Choose download-only or upload + download access.");
}

export function keyAllows(mode: unknown, action: "download" | "upload" | "pin" | "unpin" | "delete") {
  if (action === "download") return mode === "download" || mode === "upload";
  if (action === "upload" || action === "pin") return mode === "upload";
  return false;
}