import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

export type DB = BetterSQLite3Database<typeof schema>;

function open(): DB {
  const file = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.DATABASE_PATH ?? "./data/gavelxi.db");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.resolve(/*turbopackIgnore: true*/ process.cwd(), "drizzle") });
  // Single-row tables always exist.
  db.insert(schema.settings).values({ id: 1 }).onConflictDoNothing().run();
  db.insert(schema.liveAuction).values({ id: 1 }).onConflictDoNothing().run();
  return db;
}

// Reuse one connection across hot reloads in development.
const g = globalThis as unknown as { __gavelxiDb?: DB };
export const db: DB = g.__gavelxiDb ?? (g.__gavelxiDb = open());
export { schema };
