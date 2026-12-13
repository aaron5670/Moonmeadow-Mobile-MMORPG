export const gateX = 4376;
export const HOLLOW = "hollow";
export const TREASURE = "treasure";
export const DEPTH = 126 * 16;
export const ENTRY = 3864;
export const ROOMS = [
  { name: "Gloomwing", sprite: "wing", x: 3968, hp: 3 },
  { name: "Shardback", sprite: "beetle", x: 4128, hp: 6 },
  { name: "Elder Bloom", sprite: "bloom", x: 4288, hp: 18 },
] as const;
export const CHESTS = [
  { x: 4008, stage: 1, item: "shell", xp: 10, name: "Gloom shell" },
  { x: 4328, stage: 3, item: "thorn", xp: 60, name: "Bloomthorn" },
] as const;
export type Chest = (typeof CHESTS)[number];
export const RELICS = ["shell", "thorn", "mantle"] as const;
export function inside(hero: { x: number; y: number }) {
  return hero.y > 119 * 16 && hero.x >= 3840 && hero.x < 4352;
}
export function atGate(hero: { x: number; y: number }) {
  return hero.y <= 480 && Math.abs(hero.x - gateX) <= 26;
}
export function chestAt(x: number, stage: number) {
  return CHESTS.find(
    (chest) => stage >= chest.stage && Math.abs(chest.x - x) <= 23
  );
}
export function radius(tell: string) {
  return tell === "roots" ? 20 : 48;
}
