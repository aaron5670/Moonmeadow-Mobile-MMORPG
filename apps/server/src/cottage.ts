import type { FarmIntent, Household, Inventory } from "@rpg/protocol";
import {
  additions,
  chest,
  household,
  livestock,
  ROOM_Y,
  roomCenter,
  roomDecor,
  roomNumber,
  TILE,
  unlocked,
} from "@rpg/protocol";
import { z } from "zod";

export function indoorGround(column: number, row: number) {
  const center = roomCenter(roomNumber(column * TILE));
  return row >= ROOM_Y / TILE || Math.abs(column * TILE + 8 - center) > 112
    ? "1"
    : "0";
}

const savedRoom = roomDecor.extend({ chest });
function emptyRoom(): z.infer<typeof savedRoom> {
  return { wall: 0, floor: 0, slots: ["", "", "", ""], chest: {} };
}
export const cottage = household.omit({ chests: true }).extend({
  rooms: z.array(savedRoom).min(1).max(3),
});
type Cottage = z.infer<typeof cottage>;
export function starter(): Cottage {
  return {
    rooms: [{ ...emptyRoom(), slots: ["bookcase", "fern", "", ""] }],
    hen: null,
    sheep: null,
  };
}
export function displayCottage({ rooms, hen, sheep }: Cottage) {
  return {
    layout: JSON.stringify(
      rooms.map(({ wall, floor, slots }) => ({ wall, floor, slots }))
    ),
    hen: hen !== null,
    sheep: sheep !== null,
  };
}
export function contents({ rooms, hen, sheep }: Cottage): Household {
  return { chests: rooms.map((room) => room.chest), hen, sheep };
}
function spend(bag: Inventory, item: keyof Inventory, count = 1) {
  const left = (bag[item] ?? 0) - count;
  if (left < 0) {
    return false;
  }
  if (left) {
    bag[item] = left;
  } else {
    delete bag[item];
  }
  return true;
}
type Change = Extract<FarmIntent, { revision: number }>;
function care(
  home: Cottage,
  bag: Inventory,
  { animal, task }: Extract<Change, { action: "care" }>,
  now: number
) {
  const { food, seconds, product } = livestock[animal];
  const ready = home[animal];
  if (task === "adopt") {
    if (ready !== null) {
      return "Already adopted.";
    }
    home[animal] = 0;
    return "";
  }
  if (ready === null) {
    return "Adopt first.";
  }
  if (task === "feed") {
    if (ready) {
      return "Already fed.";
    }
    if (!spend(bag, food)) {
      return `Bring 1 ${food}.`;
    }
    home[animal] = now + seconds;
    return "";
  }
  if (!ready) {
    return `Feed your ${animal} first.`;
  }
  if (ready > now) {
    return "Not ready yet.";
  }
  home[animal] = 0;
  bag[product] = (bag[product] ?? 0) + 1;
  return "";
}

export function customize(
  home: Cottage,
  bag: Inventory,
  intent: Change,
  now: number
) {
  if (intent.action === "care") {
    return care(home, bag, intent, now);
  }
  const room = home.rooms[intent.room - 1];
  if (!room) {
    return "Build this room first.";
  }
  switch (intent.action) {
    case "arrange":
      if (!unlocked(intent.item, bag)) {
        return "Unlock this piece in Whispering Forest.";
      }
      room.slots[intent.slot] = intent.item;
      return "";
    case "finish":
      room[intent.surface] = intent.style;
      return "";
    case "expand": {
      const addition = additions[home.rooms.length - 1];
      if (!addition) {
        return "All rooms are built.";
      }
      if (!spend(bag, addition.cost, 2)) {
        return `Bring 2 ${addition.cost}s.`;
      }
      const roomIndex = home.rooms.length;
      home.rooms.push({ ...emptyRoom(), wall: roomIndex, floor: roomIndex });
      return "";
    }
    case "store": {
      return transfer(room, bag, intent);
    }
    default:
      return "Unknown cottage action.";
  }
}

function transfer(
  room: Cottage["rooms"][number],
  bag: Inventory,
  intent: Extract<Change, { action: "store" }>
) {
  const { item, deposit } = intent;
  const source = deposit ? bag : room.chest;
  const target = deposit ? room.chest : bag;
  const count = target[item] ?? 0;
  if (deposit && count >= 99) {
    return "That stack is full.";
  }
  if (!spend(source, item)) {
    return deposit ? "Your bag has none left." : "The chest has none left.";
  }
  target[item] = count + 1;
  return "";
}
