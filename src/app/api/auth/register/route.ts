import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { checkThrottle, createSession, hashPassword, recordMiss } from "@/lib/auth";
import { AppError, body, handle, ok } from "@/lib/http";
import { createOrg, findOrgByJoinCode } from "@/lib/org";
import { registerSchema } from "@/lib/validators";

/**
 * Creates an account.
 * - kind "admin": a brand-new, separate auction with this person as its admin, signed in right away.
 * - kind "owner": a team-owner account in the auction with that join code. It stays switched off until
 *   that auction's admin turns it on and picks its team on the Users page. No session is created.
 */
export const POST = handle(async (req: Request) => {
  const input = await body(req, registerSchema);
  // Slow down scripted sign-ups and join-code guessing from one address (same limiter as sign-in).
  const key = `register|${req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"}`;
  checkThrottle(key);
  recordMiss(key);
  const passwordHash = await hashPassword(input.password);
  const id = crypto.randomUUID();

  db.transaction((tx) => {
    if (tx.select().from(schema.users).where(eq(schema.users.username, input.username)).get()) {
      throw new AppError("That username is already taken.", 409);
    }
    if (input.kind === "admin") {
      const org = createOrg(tx, input.auctionTitle);
      tx.insert(schema.users).values({ id, orgId: org.id, name: input.name, username: input.username, role: "admin", passwordHash }).run();
      tx.insert(schema.activity).values({ orgId: org.id, message: `${input.name} created the auction`, userId: id }).run();
    } else {
      const org = findOrgByJoinCode(tx, input.joinCode);
      if (!org) throw new AppError("No auction has that join code. Check it with your auction admin.", 404);
      tx.insert(schema.users).values({ id, orgId: org.id, name: input.name, username: input.username, role: "owner", teamId: null, active: false, passwordHash }).run();
      tx.insert(schema.activity).values({ orgId: org.id, message: `${input.name} signed up as a team owner and is waiting for approval`, userId: id }).run();
    }
  });

  if (input.kind === "admin") {
    await createSession(id);
    return ok({ redirectTo: "/dashboard" }, 201);
  }
  return ok({ pending: true }, 201);
});
