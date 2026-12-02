import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { AppError, body, handle, ok } from "@/lib/http";
import { changePasswordSchema } from "@/lib/validators";

export const POST = handle(async (req: Request) => {
  const me = await requireUser();
  const { current, next } = await body(req, changePasswordSchema);
  const row = db.select().from(schema.users).where(eq(schema.users.id, me.id)).get()!;
  if (!(await verifyPassword(current, row.passwordHash))) throw new AppError("Your current password isn’t right.");
  db.update(schema.users).set({ passwordHash: await hashPassword(next), updatedAt: new Date() }).where(eq(schema.users.id, me.id)).run();
  return ok({ ok: true });
});
