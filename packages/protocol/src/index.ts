import type { SchemaType } from "@colyseus/schema";
import { schema, t } from "@colyseus/schema";
import { z } from "zod";
import type { goodsFromFarm } from "./farm.ts";
import { Plot } from "./farm.ts";
import type { RELICS } from "./hollow.ts";
import type { extras } from "./market.ts";
import type { discoveries } from "./moonfall.ts";
import { COLUMNS, ROWS, TILE, WORLD_WIDTH } from "./movement.ts";
import type { INGREDIENTS } from "./progression.ts";
import { GEAR, trainIntent } from "./progression.ts";

export * from "./companion.ts";
export * from "./cottage.ts";
export * from "./crossing.ts";
export * from "./farm.ts";
export * from "./hill.ts";
export * from "./hollow.ts";
export * from "./homes.ts";
export * from "./market.ts";
export * from "./moonfall.ts";
export * from "./movement.ts";
export * from "./produce.ts";
export * from "./progression.ts";
export * from "./quests.ts";
export const ROOM = "meadow_v26";

export const FLOOR = 24 * TILE;
export const DAY_MS = 40 * 60 * 1000;
export const ATTACK = "attack";
export const MELEE_REACH = TILE * 2;
export const MOONSTEP_REACH = MELEE_REACH + TILE * 2;
export const CONTACT_MS = 140;
export const MOONSTEP_MS = 200;
export const HEAL = "heal";
export const SLIME_HP = 3;
export const SLIME_XP = 10;
export const Slime = schema(
  {
    x: t.number(),
    y: t.number(),
    hp: t.uint8(),
    warning: t.boolean(),
    drop: t.boolean(),
    elite: t.boolean(),
  },
  "Slime"
);
export const PET = "pet";
export const Habitat = schema(
  { x: t.uint16(), y: t.uint16(), span: t.uint8(), rabbit: t.boolean() },
  "Habitat"
);
export const JUMP = "jump";
export const MOVE = "move";
const direction = z.union([z.literal(-1), z.literal(0), z.literal(1)]);
export const movement = z.union([
  direction,
  z.strictObject({
    axis: direction,
    seq: z.int().min(1).max(65_535),
    jump: z.boolean(),
  }),
]);
export type Direction = z.infer<typeof direction>;

export const DRESS = "dress";
export const DRESSED = "dressed";
export const FRAMES = 17;
const dye = z.int().min(0).max(4);
const style = z.int().min(0).max(2);
export const appearance = z.strictObject({
  name: z
    .string()
    .trim()
    .normalize()
    .regex(/^[\p{L}][\p{L}0-9_-]{1,11}$/u),
  skin: z.int().min(0).max(3),
  hair: style,
  hairColor: dye,
  outfit: style,
  fabric: dye,
  scarf: dye,
});
export type Appearance = z.infer<typeof appearance>;
const password = z
  .string()
  .min(12)
  .max(128)
  .refine((value) => value.trim().length > 0);
export const recoveryCode = z
  .string()
  .regex(/^[A-F0-9]{8}(?:-[A-F0-9]{8}){3}$/u);
export const access = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("session") }),
  z.strictObject({ action: z.literal("guest"), look: appearance }),
  z.strictObject({ action: z.literal("register"), look: appearance, password }),
  z.strictObject({
    action: z.literal("login"),
    name: appearance.shape.name,
    password,
  }),
  z.strictObject({ action: z.literal("upgrade"), password }),
  z.strictObject({ action: z.literal("logout") }),
  z.strictObject({ action: z.literal("issueCode"), password }),
  z.strictObject({ action: z.literal("revokeCode"), password }),
  z.strictObject({
    action: z.literal("recover"),
    name: appearance.shape.name,
    password,
    code: recoveryCode,
  }),
]);
export type Access = z.infer<typeof access>;
export const identity = z.strictObject({
  name: appearance.shape.name,
  registered: z.boolean(),
});
export type Identity = z.infer<typeof identity>;
export const Player = schema(
  {
    x: t.number(),
    y: t.number(),
    grounded: t.boolean(),
    name: t.string(),
    skin: t.uint8(),
    hair: t.uint8(),
    hairColor: t.uint8(),
    outfit: t.uint8(),
    fabric: t.uint8(),
    scarf: t.uint8(),
    frame: t.uint8(),
    left: t.boolean(),
    foxX: t.number(),
    foxY: t.number(),
    foxRest: t.boolean(),
    happy: t.boolean(),
    hp: t.uint8(),
    xp: t.uint32(),
    laureate: t.boolean(),
    edge: t.uint8(),
    lining: t.uint8(),
    meal: t.string(),
    fedUntil: t.uint32(),
    swing: t.int8(),
    healWait: t.uint8(),
    weapon: t.string(),
    armor: t.string(),
    strength: t.uint8(),
    vitality: t.uint8(),
    attackId: t.uint16(),
    dashFrom: t.number(),
    impactX: t.number(),
    impactY: t.number(),
    moveId: t.uint16(),
    vy: t.float32(),
  },
  "Player"
);
export const LAMP = "lamp";
export const SAVING = "saveWarning";
export const REPLACED = 4101;
export const GATHER = "gather";
export const INVENTORY = "inventory";
export const MATERIALS = ["wood", "fiber", "stone", "crystal"] as const;
export type Material = (typeof MATERIALS)[number];
export const WORK = "work";
export const WORKED = "worked";
export const BUILDINGS = ["banner", "fire", "lantern"] as const;
export const PRODUCTS = ["basket", "axe", ...BUILDINGS, ...GEAR] as const;
export type Product = (typeof PRODUCTS)[number];
export type Inventory = Partial<
  Record<
    | (typeof INGREDIENTS)[number]
    | Product
    | (typeof RELICS)[number]
    | (typeof discoveries)[number]
    | (typeof extras)[number]
    | (typeof goodsFromFarm)[number],
    number
  >
>;
export const recipes: Record<
  Product,
  Partial<Record<(typeof INGREDIENTS)[number], number>>
> = {
  oak: { wood: 1 },
  lunar: { core: 1, crystal: 1 },
  woven: { fiber: 1 },
  scale: { core: 1, stone: 1 },
  basket: { fiber: 2 },
  axe: { wood: 1, stone: 1 },
  banner: { fiber: 1 },
  fire: { wood: 1, stone: 1 },
  lantern: { wood: 1, crystal: 1 },
};
const buildingIntent = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("craft"), item: z.enum(PRODUCTS) }),
  z.strictObject({ action: z.literal("place"), item: z.enum(BUILDINGS) }),
  z.strictObject({ action: z.literal("pack") }),
]);
export const workIntent = z.union([buildingIntent, trainIntent]);
export type Work = z.infer<typeof workIntent>;
export function standingTile(player: { x: number; y: number }) {
  return Math.floor(player.y / TILE) * COLUMNS + Math.floor(player.x / TILE);
}

export const gatheringIntent = z.strictObject({
  node: z
    .int()
    .min(0)
    .max(COLUMNS * ROWS - 1),
  drop: z.uuid().nullable(),
});

export function materialAt(prop: string, column: number): Material | undefined {
  switch (prop) {
    case "T":
    case "P":
      return "wood";
    case "B":
    case "F":
    case "M":
      return column % 7 === 1 ? "stone" : "fiber";
    case "G":
      return "crystal";
    default:
      return undefined;
  }
}

export function inGatheringRange(
  player: { x: number; y: number; grounded: boolean },
  x: number,
  y: number
) {
  return (
    player.grounded && Math.abs(player.x - x) <= TILE * 1.5 && player.y === y
  );
}

// Map keys are tile indices. A nonempty token identifies one specific drop.
export const World = schema(
  {
    players: t.map(Player),
    lights: t.uint8(),
    revision: t.number(),
    harvested: t.map("string"),
    buildings: t.map("string"),
    tick: t.uint16(),
    habitats: t.map(Habitat),
    slimes: t.map(Slime),
    stage: t.uint8(),
    foeHp: t.uint8(),
    tell: t.string(),
    aim: t.number(),
    pulse: t.uint16(),
    gardens: t.map(Plot),
    area: t.string(),
    skyline: t.string(),
    epoch: t.uint32(),
    simulationMs: t.number(),
    crossing: t.uint8(),
    hillPhase: t.string(),
    hillWave: t.string(),
    hillHp: t.uint8(),
    hillMax: t.uint8(),
    hillLit: t.boolean(),
    hillVictory: t.uint32(),
  },
  "World"
);
export type WorldState = SchemaType<typeof World>;

export const CHUNK = 32;
export const SPAN = CHUNK * TILE;
export const STREAM = "terrain";
export const READY = "ready";
export interface Chunk {
  props: string;
  tiles: string;
  x: number;
  y: number;
}
export interface WindowUpdate {
  added: Chunk[];
  keep: string[];
}

export function nearLamp(player: { x: number; y: number; grounded: boolean }) {
  if (!player.grounded || player.y !== FLOOR) {
    return 0;
  }
  const west = player.x < WORLD_WIDTH / 2;
  const lamp = (COLUMNS / 2 + (west ? -3 : 3) + 0.5) * TILE;
  if (Math.abs(player.x - lamp) > TILE * 2) {
    return 0;
  }
  return west ? 1 : 2;
}

export function lampOn(lights: number, bit: number) {
  return lights === 3 || lights === bit;
}
export * from "./signals.ts";

export const PEOPLE = "people";
export const peopleIntent = z.union([
  z.strictObject({ action: z.literal("list") }),
  z.strictObject({
    action: z.enum(["block", "unblock"]),
    name: appearance.shape.name,
  }),
]);
export type PeopleIntent = z.infer<typeof peopleIntent>;
export const peopleReply = z.strictObject({
  nearby: z.array(appearance.shape.name).max(32),
  blocked: z.array(appearance.shape.name).max(100),
  host: appearance.shape.name.optional(),
  message: z.string().max(120),
});
export type PeopleReply = z.infer<typeof peopleReply>;

export const FRIENDS = "friends";
export const FRIEND_LIMIT = 50;
export const friendIntent = z.union([
  z.strictObject({ action: z.literal("list") }),
  z.strictObject({
    action: z.enum(["request", "remove"]),
    name: appearance.shape.name,
  }),
  z.strictObject({ action: z.enum(["accept", "decline"]), token: z.uuid() }),
  z.strictObject({ action: z.literal("visibility"), visible: z.boolean() }),
]);
export type FriendIntent = z.infer<typeof friendIntent>;
export const friendReply = z.strictObject({
  friends: z
    .array(z.strictObject({ name: appearance.shape.name, online: z.boolean() }))
    .max(FRIEND_LIMIT),
  incoming: z
    .array(z.strictObject({ name: appearance.shape.name, token: z.uuid() }))
    .max(4),
  outgoing: z.array(appearance.shape.name).max(4),
  visible: z.boolean(),
  message: z.string().max(120),
});
export type FriendReply = z.infer<typeof friendReply>;

export const PARTY = "party";
export const PARTY_LIMIT = 4;
const partyDestination = z.enum(["walk", "hill"]);
export type PartyDestination = z.infer<typeof partyDestination>;
export const partyIntent = z.union([
  z.strictObject({
    action: z.literal("propose"),
    destination: partyDestination,
  }),
  z.strictObject({ action: z.enum(["confirm", "cancel"]), token: z.uuid() }),
  z.strictObject({
    action: z.enum(["invite", "meet"]),
    name: appearance.shape.name,
  }),
  z.strictObject({ action: z.enum(["accept", "decline"]), token: z.uuid() }),
  z.strictObject({ action: z.enum(["disband", "leave"]) }),
  z.strictObject({ action: z.literal("ready"), value: z.boolean() }),
]);
export type PartyIntent = z.infer<typeof partyIntent>;
export const partyReply = z.strictObject({
  trip: z
    .strictObject({
      destination: partyDestination,
      token: z.uuid(),
      confirmed: z.boolean(),
      count: z.int().min(0).max(PARTY_LIMIT),
    })
    .optional(),
  members: z
    .array(
      z.strictObject({
        name: appearance.shape.name,
        self: z.boolean(),
        ready: z.boolean(),
      })
    )
    .max(PARTY_LIMIT),
  offer: z
    .strictObject({ name: appearance.shape.name, token: z.uuid() })
    .optional(),
  message: z.string().max(120),
});
export type PartyReply = z.infer<typeof partyReply>;
export * from "./chat.ts";
export * from "./safety.ts";
