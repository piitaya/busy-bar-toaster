import { describe, expect, it } from "vitest";
import {
  AUTO_POP,
  BREADS,
  doneness,
  GOLDEN,
  judge,
  kindOf,
  mix,
  ORDERS,
  pickRounds,
  ROUNDS,
  toastColors,
} from "../src/game";
import { seededRandom } from "../src/random";
import { readScores } from "../src/scores";

const white = BREADS[0]!;

describe("game", () => {
  it("reaches golden after 8 seconds for plain bread", () => {
    expect(doneness(white, 8000, 1)).toBeCloseTo(GOLDEN);
  });

  it("gives full points on the order and fewer the further off", () => {
    expect(judge(0.78, 0.78)).toEqual({ word: "Yum!", hex: "FFC83D", points: 100 });
    expect(judge(0.8, 0.78).points).toBe(100);
    expect(judge(0.81, 0.78)).toMatchObject({ word: "Nice", points: 99 });
    expect(judge(0.825, 0.78).points).toBe(95);
    expect(judge(0.85, 0.78)).toMatchObject({ word: "Nice", points: 89 });
    expect(judge(0.3, 0.78)).toMatchObject({ word: "Under", points: 0 });
    expect(judge(0.95, 0.78).word).toBe("Over");
    expect(judge(0.375, 0.5).points).toBe(judge(0.625, 0.5).points);
    expect(judge(AUTO_POP, 1)).toMatchObject({ word: "Burnt", points: 0 });
  });

  it("sorts toasts by how dark they came out", () => {
    expect([0.3, 0.7, 0.95, AUTO_POP].map(kindOf)).toEqual(["pale", "golden", "dark", "charcoal"]);
  });

  it("deals one order and one bread per round", () => {
    const rounds = pickRounds(() => 0.99);
    expect(rounds).toHaveLength(ROUNDS);
    expect(rounds.every((r) => r.order === ORDERS[2] && r.bread === BREADS[4])).toBe(true);
  });

  it("darkens the bread as it toasts", () => {
    const brightness = (hex: string) => [0, 2, 4].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0);
    const steps = [0, 0.4, GOLDEN, 1, AUTO_POP].map((d) => brightness(toastColors(white, d).crumb));
    expect([...steps].sort((a, b) => b - a)).toEqual(steps);
  });

  it("mixes colors", () => {
    expect(mix("000000", "FFFFFF", 0.5)).toBe("808080");
    expect(mix("102030", "FFFFFF", 0)).toBe("102030");
  });
});

describe("readScores", () => {
  it("starts empty and ignores broken data", () => {
    expect(readScores(null)).toEqual({ best: 0, toasts: 0, burnt: 0 });
    expect(readScores("{oops")).toEqual({ best: 0, toasts: 0, burnt: 0 });
    expect(readScores('{"best":420,"toasts":3}')).toEqual({ best: 420, toasts: 3, burnt: 0 });
    expect(readScores('{"best":{"rye":80}}').best).toBe(0);
  });
});

describe("seededRandom", () => {
  it("deals different games for different start times", () => {
    const draw = (seed: number) => Array.from({ length: 5 }, seededRandom(seed));
    expect(draw(1733400000000)).not.toEqual(draw(1733400000001));
    expect(draw(42)).toEqual(draw(42));
    expect(draw(7).every((n) => n >= 0 && n < 1)).toBe(true);
  });
});
