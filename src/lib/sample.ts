// Sample auction used by Settings → "Load a sample auction" and `npm run db:seed`.
// No server-only imports, so the seed script can run it from plain Node.
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq, inArray, ne } from "drizzle-orm";
import { schema, type DB } from "@/db";
import type { Category, Role } from "@/db/schema";

const TEAMS = [
  { name: "Coastal Chargers", shortCode: "CCH", ownerName: "Anil Deshmukh", mentorName: "Vikram Rao", icon: "⚡" },
  { name: "Highland Hawks", shortCode: "HHK", ownerName: "Priya Menon", mentorName: "Rakesh Iyer", icon: "🦅" },
  { name: "Riverside Rhinos", shortCode: "RRH", ownerName: "Farhan Qureshi", mentorName: "Deepak Nair", icon: "🐘" },
  { name: "Desert Falcons", shortCode: "DFC", ownerName: "Neha Bhatia", mentorName: "Suresh Pillai", icon: "🔥" },
];

const PLAYERS: [string, Category, number][] = [
  ["Arjun Mehta", "Batter", 800], ["Rohit Sawant", "Batter", 600], ["Ishaan Kapoor", "Batter", 500],
  ["Yash Gaikwad", "Batter", 400], ["Kunal Rane", "Batter", 300], ["Dev Salunkhe", "Batter", 200],
  ["Varun Chavan", "Bowler", 700], ["Aditya Pawar", "Bowler", 500], ["Siddharth Jain", "Bowler", 400],
  ["Manish Thakur", "Bowler", 300], ["Omkar Shinde", "Bowler", 300], ["Kiran Patil", "Bowler", 200],
  ["Harsh Vora", "All-rounder", 900], ["Nikhil Joshi", "All-rounder", 700], ["Pranav Desai", "All-rounder", 500],
  ["Tejas More", "All-rounder", 400], ["Mihir Shah", "All-rounder", 300],
  ["Rahul Naik", "Wicket-Keeper", 700], ["Sahil Bhosale", "Wicket-Keeper", 500], ["Aman Gupta", "Wicket-Keeper", 300],
];

export interface SampleLogin { role: Role; name: string; username: string; password: string; team: string | null }

/**
 * Replaces this auction's teams and players with the sample auction and creates practice sign-ins.
 * Only touches rows of `orgId`; other auctions are never affected. Existing admin accounts are left alone.
 * Usernames are unique across the whole site, so practice usernames end in this auction's join code.
 */
export function loadSample(db: DB, orgId: string, keepUserId?: string): SampleLogin[] {
  const hash = (pw: string) => bcrypt.hashSync(pw, 10);
  return db.transaction((tx) => {
    const org = tx.select().from(schema.orgs).where(eq(schema.orgs.id, orgId)).get();
    if (!org) throw new Error("Unknown auction");
    const tag = org.joinCode.toLowerCase();
    tx.update(schema.liveAuction)
      .set({ playerId: null, running: false, endsAt: null, result: null, currentBid: 0, leadingTeamId: null, durationSeconds: 30, remainingMs: 30000 })
      .where(eq(schema.liveAuction.orgId, orgId)).run();
    tx.delete(schema.bids).where(eq(schema.bids.orgId, orgId)).run();
    tx.delete(schema.players).where(eq(schema.players.orgId, orgId)).run();
    tx.update(schema.users).set({ teamId: null }).where(eq(schema.users.orgId, orgId)).run();
    tx.delete(schema.teams).where(eq(schema.teams.orgId, orgId)).run();
    tx.delete(schema.activity).where(eq(schema.activity.orgId, orgId)).run();
    tx.update(schema.settings)
      .set({ title: "Weekend Premier League 2026", auctionHead: "Sameer Kulkarni", purse: 15000, timerSeconds: 30, increment: 100, restartOnBid: true, updatedAt: new Date() })
      .where(eq(schema.settings.orgId, orgId)).run();

    const teamIds = TEAMS.map((t) => {
      const id = crypto.randomUUID();
      tx.insert(schema.teams).values({ id, orgId, ...t }).run();
      return id;
    });
    for (const [name, category, basePrice] of PLAYERS) {
      tx.insert(schema.players).values({ id: crypto.randomUUID(), orgId, name, category, basePrice }).run();
    }

    const logins: SampleLogin[] = [
      { role: "auctioneer", name: "Kavya Iyer", username: `auctioneer.${tag}`, password: "auction123", team: null },
      ...TEAMS.map((t) => ({ role: "owner" as Role, name: t.ownerName, username: `owner.${t.shortCode.toLowerCase()}.${tag}`, password: "owner123", team: t.name })),
    ];
    const usernames = logins.map((l) => l.username);
    // Replace this auction's earlier practice accounts, but never the signed-in admin.
    tx.delete(schema.users)
      .where(and(eq(schema.users.orgId, orgId), inArray(schema.users.username, usernames), ...(keepUserId ? [ne(schema.users.id, keepUserId)] : [])))
      .run();
    const created: SampleLogin[] = [];
    logins.forEach((l) => {
      // Skip a name some other account (in any auction) already uses.
      if (tx.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.username, l.username)).get()) return;
      const teamId = l.team ? teamIds[TEAMS.findIndex((t) => t.name === l.team)] : null;
      tx.insert(schema.users).values({ id: crypto.randomUUID(), orgId, name: l.name, username: l.username, role: l.role, teamId, passwordHash: hash(l.password) }).run();
      created.push(l);
    });
    tx.insert(schema.activity).values({ orgId, message: "Sample auction loaded", userId: keepUserId ?? null }).run();
    return created;
  });
}
