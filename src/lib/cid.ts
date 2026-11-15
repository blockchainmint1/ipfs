import { CID } from "multiformats/cid";
import { base58btc } from "multiformats/bases/base58";
import { base32 } from "multiformats/bases/base32";
import { z } from "zod";

export const cidSchema = z.string().trim().max(200).refine((value) => {
  try { CID.parse(value, base32.decoder.or(base58btc.decoder)); return true; } catch { return false; }
}, "That doesn't look like a CID");