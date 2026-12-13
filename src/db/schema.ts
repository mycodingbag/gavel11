import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

const now = sql`(unixepoch() * 1000)`;
const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now),
};

export const ROLES = ["admin", "auctioneer", "owner"] as const;
export const CATEGORIES = ["Batter", "Bowler", "All-rounder", "Wicket-Keeper"] as const;
export const LEADERSHIP = ["Captain", "Vice-Captain"] as const;
export const PLAYER_STATUS = ["available", "sold", "unsold"] as const;

/** One row per auction. Every other table belongs to exactly one auction; nothing is shared. */
export const orgs = sqliteTable("orgs", {
  id: text("id").primaryKey(),
  /** Short code team owners enter when they sign up to join this auction. */
  joinCode: text("join_code").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now),
});

/** One row per auction franchise. */
export const teams = sqliteTable(
  "teams",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    shortCode: text("short_code").notNull().default(""),
    ownerName: text("owner_name").notNull().default(""),
    mentorName: text("mentor_name").notNull().default(""),
    icon: text("icon").notNull().default("🏏"),
    /** Small PNG data URL (resized in the browser to 160px). */
    logo: text("logo"),
    /** When true, the team owner can open their squad between rounds. */
    ownerAccess: integer("owner_access", { mode: "boolean" }).notNull().default(false),
    ...timestamps,
  },
  (t) => [uniqueIndex("teams_org_name_unique").on(t.orgId, sql`lower(${t.name})`)],
);

/** Sign-in accounts. Team owners are linked to one team. */
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  username: text("username").notNull().unique(),
  role: text("role", { enum: ROLES }).notNull(),
  teamId: text("team_id").references(() => teams.id, { onDelete: "set null" }),
  passwordHash: text("password_hash").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  lastLoginAt: integer("last_login_at", { mode: "timestamp_ms" }),
  ...timestamps,
}, (t) => [index("users_org_idx").on(t.orgId)]);

/** Server-side sessions. The id is the SHA-256 of the cookie token. */
export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** Auction settings, one row per auction. */
export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  orgId: text("org_id").notNull().unique().references(() => orgs.id, { onDelete: "cascade" }),
  title: text("title").notNull().default("Premier League Auction"),
  auctionHead: text("auction_head").notNull().default(""),
  purse: integer("purse").notNull().default(15000),
  timerSeconds: integer("timer_seconds").notNull().default(30),
  increment: integer("increment").notNull().default(100),
  restartOnBid: integer("restart_on_bid", { mode: "boolean" }).notNull().default(true),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now),
});

/** Players in the auction pool. */
export const players = sqliteTable(
  "players",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category", { enum: CATEGORIES }).notNull(),
    leadership: text("leadership", { enum: LEADERSHIP }),
    basePrice: integer("base_price").notNull().default(0),
    status: text("status", { enum: PLAYER_STATUS }).notNull().default("available"),
    teamId: text("team_id").references(() => teams.id, { onDelete: "set null" }),
    soldPrice: integer("sold_price").notNull().default(0),
    soldAt: integer("sold_at", { mode: "timestamp_ms" }),
    ...timestamps,
  },
  (t) => [index("players_org_idx").on(t.orgId), index("players_status_idx").on(t.status), index("players_team_idx").on(t.teamId)],
);

/** Every bid placed. Kept after a sale as its bidding history. */
export const bids = sqliteTable(
  "bids",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    playerId: text("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
    teamId: text("team_id").references(() => teams.id, { onDelete: "set null" }),
    amount: integer("amount").notNull(),
    placedBy: text("placed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now),
  },
  (t) => [index("bids_player_idx").on(t.playerId)],
);

/** Live state of the auction block, one row per auction. */
export const liveAuction = sqliteTable("live_auction", {
  id: integer("id").primaryKey(),
  orgId: text("org_id").notNull().unique().references(() => orgs.id, { onDelete: "cascade" }),
  playerId: text("player_id").references(() => players.id, { onDelete: "set null" }),
  durationSeconds: integer("duration_seconds").notNull().default(30),
  running: integer("running", { mode: "boolean" }).notNull().default(false),
  /** Epoch ms when the clock hits zero (only meaningful while running). */
  endsAt: integer("ends_at"),
  remainingMs: integer("remaining_ms").notNull().default(30000),
  currentBid: integer("current_bid").notNull().default(0),
  leadingTeamId: text("leading_team_id").references(() => teams.id, { onDelete: "set null" }),
  result: text("result", { enum: ["sold", "unsold"] }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now),
});

/** Audit trail shown on the dashboard. */
export const activity = sqliteTable("activity", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: text("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
  message: text("message").notNull(),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now),
}, (t) => [index("activity_org_idx").on(t.orgId)]);

export type UserRow = typeof users.$inferSelect;
export type TeamRow = typeof teams.$inferSelect;
export type PlayerRow = typeof players.$inferSelect;
export type SettingsRow = typeof settings.$inferSelect;
export type LiveRow = typeof liveAuction.$inferSelect;
export type Role = (typeof ROLES)[number];
export type Category = (typeof CATEGORIES)[number];
export type Leadership = (typeof LEADERSHIP)[number];
