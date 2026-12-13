// Auctions ("orgs"): each admin sign-up creates one. Teams, players, users, bids, activity,
// settings and the live block all belong to exactly one auction and are never shared.
// No server-only imports, so the seed script can use this from plain Node.
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { schema, type DB } from "@/db";

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0] | DB;

// No 0/O, 1/I/L so the code is easy to read out loud.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export const normalizeJoinCode = (code: string) => code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

function newJoinCode(tx: Tx): string {
  for (;;) {
    const code = Array.from({ length: 6 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("");
    if (!tx.select({ id: schema.orgs.id }).from(schema.orgs).where(eq(schema.orgs.joinCode, code)).get()) return code;
  }
}

/** Creates an empty auction with its own settings and live-block rows. */
export function createOrg(tx: Tx, title?: string): { id: string; joinCode: string } {
  const id = crypto.randomUUID();
  const joinCode = newJoinCode(tx);
  tx.insert(schema.orgs).values({ id, joinCode }).run();
  tx.insert(schema.settings).values({ orgId: id, ...(title ? { title } : {}) }).run();
  tx.insert(schema.liveAuction).values({ orgId: id }).run();
  return { id, joinCode };
}

export const findOrgByJoinCode = (tx: Tx, code: string) =>
  tx.select().from(schema.orgs).where(eq(schema.orgs.joinCode, normalizeJoinCode(code))).get();
