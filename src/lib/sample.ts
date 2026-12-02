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
 * Replaces teams and players with the sample auction and creates practice sign-ins.
 * Existing admin accounts are left alone.
 */
export function loadSample(db: DB, keepUserId?: string): SampleLogin[] {
  const hash = (pw: string) => bcrypt.hashSync(pw, 10);
  return db.transaction((tx) => {
    tx.update(schema.liveAuction)
      .set({ playerId: null, running: false, endsAt: null, result: null, currentBid: 0, leadingTeamId: null, durationSeconds: 30, remainingMs: 30000 })
      .where(eq(schema.liveAuction.id, 1)).run();
    tx.delete(schema.bids).run();
    tx.delete(schema.players).run();
    tx.update(schema.users).set({ teamId: null }).run();
    tx.delete(schema.teams).run();
    tx.delete(schema.activity).run();
    tx.update(schema.settings)
      .set({ title: "Weekend Premier League 2026", auctionHead: "Sameer Kulkarni", purse: 15000, timerSeconds: 30, increment: 100, restartOnBid: true, updatedAt: new Date() })
      .where(eq(schema.settings.id, 1)).run();

    const teamIds = TEAMS.map((t) => {
      const id = crypto.randomUUID();
      tx.insert(schema.teams).values({ id, ...t }).run();
      return id;
    });
    for (const [name, category, basePrice] of PLAYERS) {
      tx.insert(schema.players).values({ id: crypto.randomUUID(), name, category, basePrice }).run();
    }

    const logins: SampleLogin[] = [
      { role: "auctioneer", name: "Kavya Iyer", username: "auctioneer", password: "auction123", team: null },
      ...TEAMS.map((t) => ({ role: "owner" as Role, name: t.ownerName, username: `owner.${t.shortCode.toLowerCase()}`, password: "owner123", team: t.name })),
    ];
    const usernames = logins.map((l) => l.username);
    // Replace earlier practice accounts, but never the signed-in admin.
    tx.delete(schema.users)
      .where(keepUserId ? and(inArray(schema.users.username, usernames), ne(schema.users.id, keepUserId)) : inArray(schema.users.username, usernames))
      .run();
    const keep = keepUserId ? tx.select().from(schema.users).where(eq(schema.users.id, keepUserId)).get() : undefined;
    const created: SampleLogin[] = [];
    logins.forEach((l) => {
      if (keep && keep.username === l.username) return;
      const teamId = l.team ? teamIds[TEAMS.findIndex((t) => t.name === l.team)] : null;
      tx.insert(schema.users).values({ id: crypto.randomUUID(), name: l.name, username: l.username, role: l.role, teamId, passwordHash: hash(l.password) }).run();
      created.push(l);
    });
    tx.insert(schema.activity).values({ message: "Sample auction loaded", userId: keepUserId ?? null }).run();
    return created;
  });
}
