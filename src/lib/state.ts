import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { SessionUser } from "./auth";
import { bidsFor, getSettings, maxPrice, nextBidAmount, readLive } from "./auction";
import type { AppState, Player, Team } from "./types";

const iso = (d: Date | null) => (d ? d.toISOString() : null);

/** Everything the signed-in user's screens need, filtered by role. */
export function buildState(me: SessionUser): AppState {
  const org = me.orgId;
  const live = readLive(org);
  const s = getSettings(db, org);
  const playerRows = db.select().from(schema.players).where(eq(schema.players.orgId, org)).orderBy(schema.players.createdAt).all();
  const teamRows = db
    .select({
      id: schema.teams.id, name: schema.teams.name, shortCode: schema.teams.shortCode,
      ownerName: schema.teams.ownerName, mentorName: schema.teams.mentorName, icon: schema.teams.icon,
      hasLogo: sql<number>`${schema.teams.logo} is not null`, ownerAccess: schema.teams.ownerAccess,
      createdAt: schema.teams.createdAt, updatedAt: schema.teams.updatedAt,
    })
    .from(schema.teams)
    .where(eq(schema.teams.orgId, org))
    .orderBy(schema.teams.createdAt)
    .all();

  const spent = new Map<string, { total: number; count: number }>();
  for (const p of playerRows) {
    if (p.status !== "sold" || !p.teamId) continue;
    const e = spent.get(p.teamId) ?? { total: 0, count: 0 };
    e.total += p.soldPrice;
    e.count += 1;
    spent.set(p.teamId, e);
  }

  const teams: Team[] = teamRows.map((t) => {
    const e = spent.get(t.id) ?? { total: 0, count: 0 };
    return {
      id: t.id, name: t.name, shortCode: t.shortCode, ownerName: t.ownerName, mentorName: t.mentorName, icon: t.icon,
      logoUrl: t.hasLogo ? `/api/teams/${t.id}/logo?v=${t.updatedAt.getTime()}` : null,
      ownerAccess: t.ownerAccess, spent: e.total, remaining: s.purse - e.total, squadCount: e.count,
      createdAt: t.createdAt.toISOString(), updatedAt: t.updatedAt.toISOString(),
    };
  });

  const players: Player[] = playerRows.map((p) => ({
    id: p.id, name: p.name, category: p.category, leadership: p.leadership ?? null, basePrice: p.basePrice,
    status: p.status, teamId: p.teamId, soldPrice: p.soldPrice, soldAt: iso(p.soldAt),
    createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(),
  }));

  const onBlock = live.playerId ? playerRows.find((p) => p.id === live.playerId) : undefined;
  const activity =
    me.role === "owner"
      ? []
      : db.select().from(schema.activity).where(eq(schema.activity.orgId, org)).orderBy(desc(schema.activity.id)).limit(30).all()
          .map((a) => ({ id: a.id, message: a.message, createdAt: a.createdAt.toISOString() }));

  return {
    me: { id: me.id, name: me.name, username: me.username, role: me.role, teamId: me.teamId },
    settings: {
      title: s.title, auctionHead: s.auctionHead, purse: s.purse, timerSeconds: s.timerSeconds,
      increment: s.increment, restartOnBid: s.restartOnBid, maxBid: maxPrice(s), updatedAt: s.updatedAt.toISOString(),
      // Only admins see the code team owners use to sign up for this auction.
      joinCode: me.role === "admin" ? db.select({ c: schema.orgs.joinCode }).from(schema.orgs).where(eq(schema.orgs.id, org)).get()?.c ?? null : null,
    },
    teams,
    players,
    live: {
      playerId: live.playerId, durationSeconds: live.durationSeconds, running: live.running, endsAt: live.endsAt,
      remainingMs: live.remainingMs, currentBid: live.currentBid, leadingTeamId: live.leadingTeamId, result: live.result ?? null,
      nextBid: onBlock ? nextBidAmount(live, s, onBlock.basePrice) : 0,
      bids: live.playerId ? bidsFor(live.playerId).map((b) => ({ ...b, at: b.at.toISOString() })) : [],
    },
    activity,
    serverNow: Date.now(),
  };
}

export const teamExists = (org: string, id: string) =>
  !!db.select({ id: schema.teams.id }).from(schema.teams).where(and(eq(schema.teams.id, id), eq(schema.teams.orgId, org))).get();
