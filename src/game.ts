export type Bread = { id: string; name: string; speed: number; crumb: string; crust: string };

export const BREADS: Bread[] = [
  { id: "toast", name: "Toast", speed: 1, crumb: "F2E6C8", crust: "D9A860" },
  { id: "wheat", name: "Whole wheat", speed: 1.25, crumb: "D8BC8A", crust: "9C6630" },
  { id: "brioche", name: "Brioche", speed: 1.5, crumb: "FFD77A", crust: "E89A30" },
  { id: "rye", name: "Rye", speed: 0.85, crumb: "B08458", crust: "7A5030" },
  { id: "sourdough", name: "Sourdough", speed: 0.75, crumb: "EFE2C4", crust: "B87838" },
];

export type Order = { id: "light" | "golden" | "dark"; word: string; target: number };

export const GOLDEN = 0.78;

export const ORDERS: Order[] = [
  { id: "light", word: "Light", target: 0.5 },
  { id: "golden", word: "Golden", target: GOLDEN },
  { id: "dark", word: "Dark", target: 1 },
];

export const ROUNDS = 5;
export const AUTO_POP = 1.3;
export const SMOKE_FROM = 1.05;
export const FIRE_FROM = 1.15;
const YUM = 0.025;

const GOLDEN_AT_S = 8;
const SPEED_UP_S = 20;
const RATE = GOLDEN / (GOLDEN_AT_S + (GOLDEN_AT_S * GOLDEN_AT_S) / SPEED_UP_S);

const TOASTED = "B4601A";
const BURNT = "3A2214";
const CHARCOAL = "2A2020";
const CHARCOAL_CRUST = "4A4040";

export function doneness(bread: Bread, elapsedMs: number, luck: number): number {
  const t = elapsedMs / 1000;
  return RATE * (t + (t * t) / SPEED_UP_S) * bread.speed * luck;
}

export type Verdict = { word: string; hex: string; points: number };

export function judge(d: number, target: number): Verdict {
  if (d >= AUTO_POP) return { word: "Burnt", hex: "FF3030", points: 0 };
  const off = Math.abs(d - target);
  const points = Math.max(0, Math.min(100, Math.round(100 - (off - YUM) * 250)));
  if (points === 100) return { word: "Yum!", hex: "FFC83D", points };
  if (points >= 80) return { word: "Nice", hex: "9CE06A", points };
  return d < target ? { word: "Under", hex: "F2E6C8", points } : { word: "Over", hex: "FF7A3C", points };
}

const channels = (hex: string): number[] => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function mix(from: string, to: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const a = channels(from);
  const b = channels(to);
  return a
    .map((v, i) => Math.round(v + ((b[i] ?? 0) - v) * k))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

function ramp(raw: string, d: number, charcoal: string): string {
  const golden = mix(raw, TOASTED, 0.8);
  if (d <= GOLDEN) return mix(raw, golden, d / GOLDEN);
  if (d <= FIRE_FROM) return mix(golden, BURNT, (d - GOLDEN) / (FIRE_FROM - GOLDEN));
  return mix(BURNT, charcoal, (d - FIRE_FROM) / (AUTO_POP - FIRE_FROM));
}

export function toastColors(bread: Bread, d: number): { crumb: string; crust: string } {
  return { crumb: ramp(bread.crumb, d, CHARCOAL), crust: ramp(bread.crust, d, CHARCOAL_CRUST) };
}

export type Kind = "pale" | "golden" | "dark" | "charcoal";

export function kindOf(d: number): Kind {
  if (d >= AUTO_POP) return "charcoal";
  if (d >= 0.9) return "dark";
  return d >= 0.65 ? "golden" : "pale";
}

export type Round = { order: Order; bread: Bread };

export function pickRounds(random: () => number): Round[] {
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)] ?? list[0]!;
  return Array.from({ length: ROUNDS }, () => ({ order: pick(ORDERS), bread: pick(BREADS) }));
}
