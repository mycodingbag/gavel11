// Shapes shared by the API and the browser. Keep this file free of server imports.

export type Role = "admin" | "auctioneer" | "owner";
export type Category = "Batter" | "Bowler" | "All-rounder" | "Wicket-Keeper";
export type Leadership = "Captain" | "Vice-Captain";
export type PlayerStatus = "available" | "sold" | "unsold";

export const CATEGORIES: Category[] = ["Batter", "Bowler", "All-rounder", "Wicket-Keeper"];
export const LEADERSHIP: Leadership[] = ["Captain", "Vice-Captain"];
export const ROLE_NAME: Record<Role, string> = { admin: "Admin", auctioneer: "Auctioneer", owner: "Team owner" };
export const PURSE_PRESETS = [15000, 30000, 50000, 60000];
export const TEAM_ICONS = ["🏏", "🦁", "🐯", "🦅", "⚡", "🔥", "🌊", "🐘", "🦈", "🐍", "⭐", "🛡️", "👑", "🚀", "🌪️", "🐺"];

export interface Me { id: string; name: string; username: string; role: Role; teamId: string | null }

export interface Settings {
  title: string; auctionHead: string; purse: number; timerSeconds: number;
  increment: number; restartOnBid: boolean; maxBid: number; updatedAt: string;
  /** Code team owners enter to sign up for this auction. Admins only; null for other roles. */
  joinCode: string | null;
}

export interface Team {
  id: string; name: string; shortCode: string; ownerName: string; mentorName: string; icon: string;
  /** URL of the logo image, or null when the team has none. */
  logoUrl: string | null;
  ownerAccess: boolean; spent: number; remaining: number; squadCount: number;
  createdAt: string; updatedAt: string;
}

export interface Player {
  id: string; name: string; category: Category; leadership: Leadership | null; basePrice: number;
  status: PlayerStatus; teamId: string | null; soldPrice: number; soldAt: string | null;
  createdAt: string; updatedAt: string;
}

export interface Bid { teamId: string | null; amount: number; at: string }

export interface Live {
  playerId: string | null; durationSeconds: number; running: boolean; endsAt: number | null;
  remainingMs: number; currentBid: number; leadingTeamId: string | null; result: "sold" | "unsold" | null;
  nextBid: number; bids: Bid[];
}

export interface Activity { id: number; message: string; createdAt: string }

export interface AppState {
  me: Me; settings: Settings; teams: Team[]; players: Player[]; live: Live;
  activity: Activity[]; serverNow: number;
}

export interface UserSummary {
  id: string; name: string; username: string; role: Role; teamId: string | null;
  active: boolean; lastLoginAt: string | null; createdAt: string; updatedAt: string;
}

export interface SaleDetails { player: Player; bids: Bid[] }
