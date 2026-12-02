// Loads the sample auction and practice sign-ins, and creates an admin if none exists.
//   npm run db:seed
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "../src/db";
import { loadSample } from "../src/lib/sample";

const logins = loadSample(db);
const admin = db.select().from(schema.users).where(eq(schema.users.role, "admin")).get();
if (!admin) {
  db.insert(schema.users).values({ id: crypto.randomUUID(), name: "Auction Admin", username: "admin", role: "admin", passwordHash: bcrypt.hashSync("admin123", 10) }).run();
  logins.unshift({ role: "admin", name: "Auction Admin", username: "admin", password: "admin123", team: null });
}
console.log("Sample auction loaded. Sign-ins:");
console.table(logins.map((l) => ({ role: l.role, username: l.username, password: l.password, team: l.team ?? "" })));
