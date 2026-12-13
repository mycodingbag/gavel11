import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { logActivity, newId } from "@/lib/auction";
import { AppError, body, handle, ok } from "@/lib/http";
import { teamSchema } from "@/lib/validators";

export const POST = handle(async (req: Request) => {
  const me = await requireUser("admin");
  const input = await body(req, teamSchema);
  const id = newId();
  db.transaction((tx) => {
    const clash = tx.select({ id: schema.teams.id }).from(schema.teams).where(and(eq(schema.teams.orgId, me.orgId), sql`lower(${schema.teams.name}) = lower(${input.name})`)).get();
    if (clash) throw new AppError("Another team already has this name.", 409);
    tx.insert(schema.teams).values({ id, orgId: me.orgId, ...input }).run();
    logActivity(tx, me.orgId, `${input.name} joined the auction`, me.id);
  });
  return ok({ id }, 201);
});
