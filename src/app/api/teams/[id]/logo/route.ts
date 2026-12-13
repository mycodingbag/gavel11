import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { AppError, handle } from "@/lib/http";

/** Serves a team logo stored as a PNG data URL. Cached because the URL carries a version. */
export const GET = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const me = await requireUser();
  const { id } = await params;
  const row = db.select({ logo: schema.teams.logo }).from(schema.teams).where(and(eq(schema.teams.id, id), eq(schema.teams.orgId, me.orgId))).get();
  const m = row?.logo?.match(/^data:image\/png;base64,(.+)$/);
  if (!m) throw new AppError("This team has no logo.", 404);
  return new Response(Buffer.from(m[1], "base64"), {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=31536000, immutable" },
  });
});
