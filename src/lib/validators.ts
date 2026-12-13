import { z } from "zod";
import { CATEGORIES, LEADERSHIP, ROLES } from "@/db/schema";

const name = (label: string) =>
  z.string().trim().min(1, `Enter the ${label}.`).max(80, `The ${label} is too long.`);
const points = (label: string) =>
  z.coerce.number().int(`${label} must be a whole number.`).min(0, `${label} can’t be negative.`);

export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,30}$/, "Use 3 to 30 lowercase letters, numbers, dots, dashes or underscores for the username.");
export const password = z.string().min(6, "Use a password with at least 6 characters.").max(200);

export const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, "Enter your username and password."),
  password: z.string().min(1, "Enter your username and password."),
  role: z.enum(ROLES),
});

/** admin: creates a brand-new, separate auction. owner: joins an existing auction by its join code. */
export const registerSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("admin"), name: name("your name"), username, password, auctionTitle: name("auction name") }),
  z.object({ kind: z.literal("owner"), name: name("your name"), username, password, joinCode: z.string().trim().min(1, "Enter the auction’s join code.").max(20) }),
]);

export const changePasswordSchema = z.object({ current: z.string().min(1, "Enter your current password."), next: password });

export const settingsSchema = z.object({
  title: z.string().trim().max(120).transform((v) => v || "Cricket auction"),
  auctionHead: z.string().trim().max(80),
  purse: z.coerce.number().int().min(1000, "Set a purse of at least 1,000 points.").max(10_000_000),
  timerSeconds: z.coerce.number().int().min(5, "Bid time must be between 5 and 600 seconds.").max(600, "Bid time must be between 5 and 600 seconds."),
  increment: z.coerce.number().int().min(1, "Bid increment must be at least 1 point."),
  restartOnBid: z.boolean(),
});

const logo = z
  .string()
  .regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/, "The logo must be a PNG image.")
  .max(400_000, "That logo is too large.")
  .nullable();

export const teamSchema = z.object({
  name: name("team name"),
  shortCode: z.string().trim().toUpperCase().max(4).default(""),
  ownerName: z.string().trim().max(80).default(""),
  mentorName: z.string().trim().max(80).default(""),
  icon: z.string().trim().min(1).max(16).default("🏏"),
  logo: logo.default(null),
});
export const teamPatchSchema = teamSchema.partial().extend({ ownerAccess: z.boolean().optional() });

export const playerSchema = z.object({
  name: name("player’s name"),
  category: z.enum(CATEGORIES),
  leadership: z.enum(LEADERSHIP).nullable().default(null),
  basePrice: points("Base price"),
  /** Optional direct signing. */
  teamId: z.string().nullable().default(null),
  soldPrice: points("Signed price").default(0),
});
export const playerPatchSchema = playerSchema.partial();
export const bulkPlayersSchema = z.object({
  basePrice: points("Base price"),
  players: z.array(z.object({ name: name("player’s name"), category: z.enum(CATEGORIES) })).min(1, "Enter at least one name.").max(500),
});

export const userSchema = z.object({
  name: name("person’s name"),
  username,
  role: z.enum(ROLES),
  teamId: z.string().nullable().default(null),
  password,
});
export const userPatchSchema = userSchema
  .omit({ password: true })
  .partial()
  .extend({ password: password.optional().or(z.literal("").transform(() => undefined)), active: z.boolean().optional() });

export const auctionActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("block"), playerId: z.string() }),
  z.object({ action: z.literal("random"), category: z.enum(["All", ...CATEGORIES]).default("All") }),
  z.object({ action: z.literal("bid"), teamId: z.string(), amount: z.coerce.number().int() }),
  z.object({ action: z.literal("start") }),
  z.object({ action: z.literal("pause") }),
  z.object({ action: z.literal("reset") }),
  z.object({ action: z.literal("timer"), seconds: z.coerce.number().int().min(5, "Set a bid time between 5 and 600 seconds.").max(600, "Set a bid time between 5 and 600 seconds.") }),
  z.object({ action: z.literal("sell") }),
  z.object({ action: z.literal("unsold") }),
  z.object({ action: z.literal("clear") }),
]);
export type AuctionAction = z.infer<typeof auctionActionSchema>;
