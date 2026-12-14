import { z } from "zod";

export const HOME_ROOM = "homestead_v9";
export const HOME = "home";
export const HOME_REPLY = "homeReply";
export const TRANSFER = "transfer";
export const EVICTED = 4103;
export const TRAVELLED = 4102;
export const HOME_X = 520;
export const HOME_Y = 384;
export const HOME_WIDTH = 1024;
export const WALK_X = 3432;
export const motifs = ["pumpkin", "cherry", "spire"] as const;
const motif = z.enum(motifs);
const visibility = z.enum(["public", "private"]);
const id = z.uuid();
export type Motif = z.infer<typeof motif>;
export type Visibility = z.infer<typeof visibility>;
const directoryQuery = z.strictObject({
  action: z.literal("list"),
  mode: z.enum(["browse", "walk", "favorites", "random"]),
  name: z.string().trim().normalize().min(2).max(24).optional(),
  after: id.optional(),
});
export type DirectoryQuery = z.infer<typeof directoryQuery>;
export const homeIntent = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), visibility }),
  z.strictObject({ action: z.literal("enter") }),
  z.strictObject({ action: z.literal("return") }),
  z.strictObject({ action: z.literal("hill") }),
  z.strictObject({ action: z.literal("visit"), id }),
  z.strictObject({ action: z.literal("favorite"), id, pin: z.boolean() }),
  z.strictObject({ action: z.literal("settings"), visibility, motif }),
  directoryQuery,
]);
export type HomeIntent = z.infer<typeof homeIntent>;
const summary = z.strictObject({
  id,
  name: z.string().max(40),
  motif,
  pinned: z.boolean(),
});
export type HomeSummary = z.infer<typeof summary>;
const info = z.strictObject({
  owner: z.boolean(),
  visibility: visibility.nullable(),
  motif,
});
export type HomeInfo = z.infer<typeof info>;
export const homeReply = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("info"), info }),
  z.strictObject({
    action: z.literal("list"),
    query: directoryQuery,
    homes: z.array(summary).max(12),
  }),
  z.strictObject({ action: z.literal("error"), message: z.string().max(180) }),
  z.strictObject({ action: z.literal("hidden"), id }),
  z.strictObject({ action: z.literal("favorite"), id, pin: z.boolean() }),
  z.strictObject({ action: z.literal("ended") }),
  z.strictObject({ action: z.literal("door") }),
]);
export type HomeReply = z.infer<typeof homeReply>;
// Current deployment uses the same origin for both room types.
const reference = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/u);
export const transferSeat = z.object({
  name: reference,
  roomId: reference,
  sessionId: reference,
  processId: reference.optional(),
});
