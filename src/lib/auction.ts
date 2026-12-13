import "server-only";
import crypto from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db, schema, type DB } from "@/db";
import type { Category, LiveRow, SettingsRow } from "@/db/schema";
import { AppError } from "./http";
import type { SessionUser } from "./auth";

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0] | DB;

export const newId = () => crypto.randomUUID();
export const maxPrice = (s: Pick<SettingsRow, "purse">) => Math.floor(s.purse * 0.25);

// Every helper takes the auction (org) id: no query may read or write another auction's rows.
export const getSettings = (tx: Tx, org: string) => tx.select().from(schema.settings).where(eq(schema.settings.orgId, org)).get()!;
export const getLiveRow = (tx: Tx, org: string) => tx.select().from(schema.liveAuction).where(eq(schema.liveAuction.orgId, org)).get()!;
const setLive = (tx: Tx, org: string, v: Partial<LiveRow>) =>
  tx.update(schema.liveAuction).set({ ...v, updatedAt: new Date() }).where(eq(schema.liveAuction.orgId, org)).run();

export const findPlayer = (tx: Tx, org: string, id: string) =>
  tx.select().from(schema.players).where(and(eq(schema.players.id, id), eq(schema.players.orgId, org))).get();
export const findTeam = (tx: Tx, org: string, id: string) =>
  tx.select().from(schema.teams).where(and(eq(schema.teams.id, id), eq(schema.teams.orgId, org))).get();

export function logActivity(tx: Tx, org: string, message: string, userId?: string | null) {
  tx.insert(schema.activity).values({ orgId: org, message, userId: userId ?? null }).run();
}

export function spentBy(tx: Tx, teamId: string): number {
  const r = tx
    .select({ total: sql<number>`coalesce(sum(${schema.players.soldPrice}), 0)` })
    .from(schema.players)
    .where(and(eq(schema.players.teamId, teamId), eq(schema.players.status, "sold")))
    .get();
  return Number(r?.total ?? 0);
}
export const remainingFor = (tx: Tx, teamId: string, s: SettingsRow) => s.purse - spentBy(tx, teamId);

export const pts = (n: number) => Number(n || 0).toLocaleString("en-IN");

/**
 * Returns the live auction state, first closing the sale if its clock ran out.
 * Every reader calls this, so no background worker is needed.
 */
export function readLive(org: string): LiveRow {
  return db.transaction((tx) => {
    const live = getLiveRow(tx, org);
    if (live.running && live.endsAt && Date.now() >= live.endsAt) finalize(tx, org, null);
    return getLiveRow(tx, org);
  });
}

function finalize(tx: Tx, org: string, user: SessionUser | null) {
  const live = getLiveRow(tx, org);
  if (!live.playerId || live.result) return;
  const player = findPlayer(tx, org, live.playerId);
  if (!player) return;
  const now = new Date();
  if (live.leadingTeamId) {
    const team = findTeam(tx, org, live.leadingTeamId);
    tx.update(schema.players)
      .set({ status: "sold", teamId: live.leadingTeamId, soldPrice: live.currentBid, soldAt: now, updatedAt: now })
      .where(eq(schema.players.id, player.id))
      .run();
    setLive(tx, org, { running: false, remainingMs: 0, endsAt: null, result: "sold" });
    logActivity(tx, org, `${player.name} sold to ${team?.name ?? "a team"} for ${pts(live.currentBid)}`, user?.id);
  } else {
    tx.update(schema.players)
      .set({ status: "unsold", teamId: null, soldPrice: 0, soldAt: null, updatedAt: now })
      .where(eq(schema.players.id, player.id))
      .run();
    tx.delete(schema.bids).where(eq(schema.bids.playerId, player.id)).run();
    setLive(tx, org, { running: false, remainingMs: 0, endsAt: null, result: "unsold", currentBid: 0, leadingTeamId: null });
    logActivity(tx, org, `${player.name} went unsold`, user?.id);
  }
}

export function nextBidAmount(live: LiveRow, s: SettingsRow, basePrice: number) {
  const max = maxPrice(s);
  let n = live.leadingTeamId ? live.currentBid + s.increment : Math.max(basePrice, s.increment);
  if (n > max && live.currentBid < max) n = max;
  return n;
}

export function bidProblem(tx: Tx, org: string, live: LiveRow, teamId: string, amount: number): string | null {
  const s = getSettings(tx, org);
  if (!live.playerId) return "Bring a player up first.";
  if (live.result) return "This player is already decided. Bring up the next player.";
  const player = findPlayer(tx, org, live.playerId);
  const team = findTeam(tx, org, teamId);
  if (!player) return "That player no longer exists.";
  if (!team) return "Choose a team.";
  if (!Number.isFinite(amount) || amount <= 0) return "Enter a bid in points.";
  if (!live.leadingTeamId && amount < player.basePrice) return `The opening bid can’t be below the base price of ${pts(player.basePrice)}.`;
  if (live.leadingTeamId && amount <= live.currentBid) return `Bid must be higher than the current ${pts(live.currentBid)}.`;
  if (live.leadingTeamId === teamId) return `${team.name} already holds the highest bid.`;
  if (amount > maxPrice(s)) return `Bids are capped at ${pts(maxPrice(s))} points (25% of the team purse).`;
  const left = remainingFor(tx, teamId, s);
  if (amount > left) return `${team.name} has only ${pts(left)} points left.`;
  return null;
}

/** Applies one auction-room action. Validation and writes run in a single transaction. */
export function runAction(user: SessionUser, a: import("./validators").AuctionAction) {
  const isRunner = user.role === "admin" || user.role === "auctioneer";
  if (!isRunner && a.action !== "bid") throw new AppError("Only the auctioneer or admin can run the auction.", 403);
  const org = user.orgId;

  db.transaction((tx) => {
    let live = getLiveRow(tx, org);
    if (live.running && live.endsAt && Date.now() >= live.endsAt) {
      finalize(tx, org, null);
      live = getLiveRow(tx, org);
      if (a.action === "bid") throw new AppError("Time ran out before that bid arrived.", 409);
    }
    const s = getSettings(tx, org);

    switch (a.action) {
      case "block":
      case "random": {
        let playerId: string | undefined;
        if (a.action === "block") playerId = a.playerId;
        else {
          const pool = tx
            .select({ id: schema.players.id })
            .from(schema.players)
            .where(
              a.category === "All"
                ? and(eq(schema.players.orgId, org), eq(schema.players.status, "available"))
                : and(eq(schema.players.orgId, org), eq(schema.players.status, "available"), eq(schema.players.category, a.category as Category)),
            )
            .all();
          if (!pool.length) throw new AppError("No available players in this category.");
          playerId = pool[crypto.randomInt(pool.length)].id;
        }
        const p = findPlayer(tx, org, playerId!);
        if (!p) throw new AppError("That player no longer exists.", 404);
        if (p.status === "sold") throw new AppError(`${p.name} is already sold.`);
        if (live.playerId && !live.result && live.leadingTeamId && live.playerId !== p.id) {
          // Discard open bids on the player being replaced.
          tx.delete(schema.bids).where(eq(schema.bids.playerId, live.playerId)).run();
        }
        tx.delete(schema.bids).where(eq(schema.bids.playerId, p.id)).run();
        const dur = live.result || !live.playerId ? s.timerSeconds : live.durationSeconds;
        setLive(tx, org, {
          playerId: p.id, durationSeconds: dur, running: false, endsAt: null, remainingMs: dur * 1000,
          currentBid: 0, leadingTeamId: null, result: null,
        });
        logActivity(tx, org, `${p.name} is on the block`, user.id);
        return;
      }
      case "bid": {
        if (user.role === "owner" && user.teamId !== a.teamId) throw new AppError("You can only bid for your own team.", 403);
        const problem = bidProblem(tx, org, live, a.teamId, a.amount);
        if (problem) throw new AppError(problem, 409);
        tx.insert(schema.bids).values({ id: newId(), orgId: org, playerId: live.playerId!, teamId: a.teamId, amount: a.amount, placedBy: user.id }).run();
        const restart = s.restartOnBid || !live.running;
        const remaining = live.running && live.endsAt ? live.endsAt - Date.now() : live.remainingMs;
        setLive(tx, org, {
          currentBid: a.amount,
          leadingTeamId: a.teamId,
          running: true,
          endsAt: Date.now() + (restart ? live.durationSeconds * 1000 : remaining),
        });
        return;
      }
      case "start":
        if (!live.playerId || live.result) throw new AppError("Bring a player up first.");
        if (!live.running) setLive(tx, org, { running: true, endsAt: Date.now() + live.remainingMs });
        return;
      case "pause":
        if (live.running) setLive(tx, org, { running: false, endsAt: null, remainingMs: Math.max(0, (live.endsAt ?? 0) - Date.now()) });
        return;
      case "reset":
        setLive(tx, org, { remainingMs: live.durationSeconds * 1000, endsAt: live.running ? Date.now() + live.durationSeconds * 1000 : null });
        return;
      case "timer":
        if (live.result) throw new AppError("Bring up the next player before changing the bid time.");
        setLive(tx, org, {
          durationSeconds: a.seconds,
          remainingMs: a.seconds * 1000,
          endsAt: live.running ? Date.now() + a.seconds * 1000 : null,
        });
        logActivity(tx, org, `Bid time set to ${a.seconds} seconds`, user.id);
        return;
      case "sell":
        if (!live.leadingTeamId) throw new AppError("No bids yet. Mark the player unsold instead.");
        finalize(tx, org, user);
        return;
      case "unsold":
        if (!live.playerId || live.result) throw new AppError("There’s no open player to mark unsold.");
        tx.delete(schema.bids).where(eq(schema.bids.playerId, live.playerId)).run();
        setLive(tx, org, { leadingTeamId: null, currentBid: 0 });
        finalize(tx, org, user);
        return;
      case "clear":
        setLive(tx, org, { playerId: null, running: false, endsAt: null, result: null, currentBid: 0, leadingTeamId: null, remainingMs: s.timerSeconds * 1000, durationSeconds: s.timerSeconds });
        return;
    }
  });
}

/** Clears the block if it holds any of these players (used by delete/reset). */
export function clearBlockIf(tx: Tx, org: string, playerIds: string[] | "all") {
  const live = getLiveRow(tx, org);
  if (!live.playerId) return;
  if (playerIds === "all" || playerIds.includes(live.playerId)) {
    const s = getSettings(tx, org);
    setLive(tx, org, { playerId: null, running: false, endsAt: null, result: null, currentBid: 0, leadingTeamId: null, remainingMs: s.timerSeconds * 1000, durationSeconds: s.timerSeconds });
  }
}

export function returnPlayersToPool(tx: Tx, org: string, ids: string[]) {
  if (!ids.length) return;
  tx.update(schema.players)
    .set({ status: "available", teamId: null, soldPrice: 0, soldAt: null, updatedAt: new Date() })
    .where(and(eq(schema.players.orgId, org), inArray(schema.players.id, ids)))
    .run();
  tx.delete(schema.bids).where(and(eq(schema.bids.orgId, org), inArray(schema.bids.playerId, ids))).run();
}

export function bidsFor(playerId: string) {
  return db
    .select({ teamId: schema.bids.teamId, amount: schema.bids.amount, at: schema.bids.createdAt })
    .from(schema.bids)
    .where(eq(schema.bids.playerId, playerId))
    .orderBy(asc(schema.bids.createdAt), asc(schema.bids.amount))
    .all();
}
