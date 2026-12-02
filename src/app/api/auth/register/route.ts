import crypto from "node:crypto";
import { count } from "drizzle-orm";
import { db, schema } from "@/db";
import { createSession, hashPassword } from "@/lib/auth";
import { AppError, body, handle, ok } from "@/lib/http";
import { registerSchema } from "@/lib/validators";

/** Creates the first admin. Closed once any account exists. */
export const POST = handle(async (req: Request) => {
  const input = await body(req, registerSchema);
  const passwordHash = await hashPassword(input.password);
  const id = crypto.randomUUID();
  db.transaction((tx) => {
    const n = tx.select({ n: count() }).from(schema.users).get()!.n;
    if (n > 0) throw new AppError("An admin already exists. Sign in instead.", 409);
    tx.insert(schema.users).values({ id, name: input.name, username: input.username, role: "admin", passwordHash }).run();
    tx.insert(schema.activity).values({ message: `${input.name} created the admin account`, userId: id }).run();
  });
  await createSession(id);
  return ok({ redirectTo: "/dashboard" }, 201);
});
