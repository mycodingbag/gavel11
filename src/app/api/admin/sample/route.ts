import { db } from "@/db";
import { requireUser } from "@/lib/auth";
import { handle, ok } from "@/lib/http";
import { loadSample } from "@/lib/sample";

export const POST = handle(async () => {
  const me = await requireUser("admin");
  return ok({ logins: loadSample(db, me.orgId, me.id) });
});
