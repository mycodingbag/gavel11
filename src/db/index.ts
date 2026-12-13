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
  // Each auction (org) gets its own settings and live-block rows when it is created (src/lib/org.ts).
  return db;
}

// Reuse one connection across hot reloads in development.
const g = globalThis as unknown as { __gavelxiDb?: DB };
const real = (): DB => g.__gavelxiDb ?? (g.__gavelxiDb = open());

/**
 * Opened lazily on first use, not on import. `next build` imports every route in parallel workers
 * to collect page data; opening (and migrating) on import made those workers race to create the same
 * tables ("table already exists") and needed a database at build time, when no volume is mounted.
 */
export const db: DB = new Proxy({} as DB, {
  get(_target, prop) {
    const d = real();
    const v = Reflect.get(d, prop, d);
    return typeof v === "function" ? v.bind(d) : v;
  },
});
export { schema };
