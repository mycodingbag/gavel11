// Loads the sample auction and practice sign-ins into a "Sample auction" with admin `admin` / `admin123`.
// If that admin already exists, its auction is reloaded; other auctions are never touched.
//   npm run db:seed
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "../src/db";
import { createOrg } from "../src/lib/org";
import { loadSample } from "../src/lib/sample";

let admin = db.select().from(schema.users).where(eq(schema.users.username, "admin")).get();
const extra: { role: string; username: string; password: string; team: string | null }[] = [];
if (!admin) {
  const id = crypto.randomUUID();
  db.transaction((tx) => {
    const org = createOrg(tx, "Sample auction");
    tx.insert(schema.users).values({ id, orgId: org.id, name: "Auction Admin", username: "admin", role: "admin", passwordHash: bcrypt.hashSync("admin123", 10) }).run();
  });
  admin = db.select().from(schema.users).where(eq(schema.users.id, id)).get()!;
  extra.push({ role: "admin", username: "admin", password: "admin123", team: null });
} else if (admin.role !== "admin") {
  throw new Error("The username `admin` belongs to a non-admin account; seed aborted.");
}
const logins = [...extra, ...loadSample(db, admin.orgId, admin.id)];
const code = db.select().from(schema.orgs).where(eq(schema.orgs.id, admin.orgId)).get()!.joinCode;
console.log(`Sample auction loaded (owner join code ${code}). Sign-ins:`);
console.table(logins.map((l) => ({ role: l.role, username: l.username, password: l.password, team: l.team ?? "" })));
