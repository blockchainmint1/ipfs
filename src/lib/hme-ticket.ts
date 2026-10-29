import { z } from "zod";

const ticketSchema = z.object({
  iss: z.literal("honest.money"),
  site: z.string().min(1),
  minerId: z.string().uuid(),
  email: z.string().email(),
  exp: z.number().int(),
  nonce: z.string().min(1).max(200),
});

export async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verifyHmeTicket(token: string, key: string, site: string, now = Date.now()) {
  if (token.length > 8192) throw new Error("Invalid sign-in ticket.");
  const parts = token.split(".");
  const [body, signature] = parts;
  if (parts.length !== 2 || !body || !signature || !/^[0-9a-f]{64}$/i.test(signature) || !/^[A-Za-z0-9_-]+$/.test(body)) {
    throw new Error("Invalid sign-in ticket.");
  }
  const signingKey = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const bytes = Uint8Array.from(signature.match(/../g) ?? [], (hex) => parseInt(hex, 16));
  if (!await crypto.subtle.verify("HMAC", signingKey, bytes, new TextEncoder().encode(body))) throw new Error("Invalid sign-in signature.");
  const encoded = body.replace(/-/g, "+").replace(/_/g, "/");
  const decoded = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const ticket = ticketSchema.parse(JSON.parse(new TextDecoder().decode(decoded)));
  if (ticket.site !== site) throw new Error("This ticket belongs to another site.");
  if (ticket.exp * 1000 <= now || ticket.exp * 1000 > now + 120000) throw new Error("Sign-in ticket expired or has an invalid expiry.");
  return ticket;
}