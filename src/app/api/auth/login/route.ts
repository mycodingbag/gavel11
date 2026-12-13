import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { checkThrottle, clearMisses, createSession, homeFor, recordMiss, verifyPassword } from "@/lib/auth";
import { AppError, body, handle, ok } from "@/lib/http";
import { loginSchema } from "@/lib/validators";
import { ROLE_NAME } from "@/lib/types";

export const POST = handle(async (req: Request) => {
  const { username, password, role } = await body(req, loginSchema);
  const key = `${username}|${req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"}`;
  checkThrottle(key);
  const user = db.select().from(schema.users).where(eq(schema.users.username, username)).get();
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    recordMiss(key);
    throw new AppError("That username and password don’t match.", 401);
  }
  if (!user.active && !user.lastLoginAt && user.role === "owner" && !user.teamId) {
    throw new AppError("Your account is waiting for the auction admin to approve it and assign your team.", 403);
  }
  if (!user.active) throw new AppError("This account is switched off. Ask your auction admin to turn it back on.", 403);
  if (user.role !== role) {
    throw new AppError(`This is a ${ROLE_NAME[user.role].toLowerCase()} account. Choose ${ROLE_NAME[user.role]} above, then sign in.`, 403);
  }
  clearMisses(key);
  await createSession(user.id);
  db.insert(schema.activity).values({ orgId: user.orgId, message: `${user.name} signed in as ${ROLE_NAME[user.role]}`, userId: user.id }).run();
  return ok({ redirectTo: homeFor(user.role) });
});
