// Applies pending migrations (the app also does this on start).
import { db, schema } from "../src/db";

// Touch the connection: an unused import would be dropped by the TS compiler and nothing would run.
db.select({ id: schema.orgs.id }).from(schema.orgs).limit(1).all();
console.log("Database is up to date.");
