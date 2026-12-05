import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BOOM_MS, FLY_MS } from "../src/art";
import { BREADS, doneness, ROUNDS, toastColors } from "../src/game";
import { emptyScores, type Scores } from "../src/scores";
import { BOOM_FLASH_MS, createToaster, LANDS_MS, RESULT_MS, type Sound } from "../src/toaster";

const GOLDEN_MS = 8000;

const press = (key: "ok" | "start" | "back") => ({ key, action: "short" }) as const;
const turn = (delta: 1 | -1) =>
  ({ key: "encoder", action: delta > 0 ? "clockwise" : "counterclockwise", delta }) as const;

const WHITE_GOLDEN = [0.5, 0];

function setup(rolls: number[] = []) {
  const sounds: Sound[] = [];
  const blinks: string[] = [];
  let saved: Scores = emptyScores();
  const game = createToaster({
    now: () => Date.now(),
    random: () => rolls.shift() ?? 0.5,
    play: (s) => sounds.push(s),
    redraw: () => {},
    blink: (c) => blinks.push(c),
    scores: { load: () => saved, save: (s) => (saved = s) },
  });
  const find = (id: string) => game.render().find((e) => e.id === id);
  const textOf = (id: string) => {
    const el = find(id);
    return el && "text" in el ? el.text : undefined;
  };
  const sectionOf = (id: string) => {
    const el = find(id);
    return el && "section" in el ? el.section : undefined;
  };
  return { game, sounds, blinks, find, textOf, sectionOf, scores: () => saved };
}

describe("toaster", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("plays five golden orders and keeps the best total", () => {
    const { game, sounds, textOf, sectionOf, scores } = setup(Array(ROUNDS).fill(WHITE_GOLDEN).flat());
    game.input(press("start"));
    for (let round = 0; round < ROUNDS; round++) {
      expect(textOf("line1")).toBe("Golden");
      expect(textOf("b_count")).toBe(`${round + 1}/${ROUNDS}`);
      game.input(press("start"));
      expect(sectionOf("scene")).toBe("heat");
      vi.advanceTimersByTime(GOLDEN_MS);
      game.input(press("start"));
      expect(sectionOf("scene")).toBe("fly_golden");
      vi.advanceTimersByTime(FLY_MS);
      expect(textOf("line1")).toBe("Yum!");
      expect(textOf("big_text")).toBe("100");
      vi.advanceTimersByTime(RESULT_MS);
    }
    expect(textOf("line1")).toBe("Best!");
    expect(textOf("big_text")).toBe("500");
    expect(sounds.slice(0, 5)).toEqual(["clunk", "spring", "plop", "plop", "ding"]);
    expect(sounds[sounds.length - 1]).toBe("best");
    expect(scores()).toEqual({ best: 500, toasts: 5, burnt: 0 });
  });

  it("times the landing sounds with the slices", () => {
    const { game, sounds } = setup([...WHITE_GOLDEN]);
    game.input(press("start"));
    game.input(press("start"));
    vi.advanceTimersByTime(GOLDEN_MS);
    game.input(press("start"));
    vi.advanceTimersByTime(LANDS_MS[0]! - 1);
    expect(sounds).toEqual(["clunk", "spring"]);
    vi.advanceTimersByTime(1);
    expect(sounds).toEqual(["clunk", "spring", "plop"]);
  });

  it("puts each slice on the plate in the color it was toasted to", () => {
    const { game, find } = setup([0.5, 0.99]);
    game.input(press("start"));
    game.input(press("start"));
    vi.advanceTimersByTime(GOLDEN_MS);
    game.input(press("start"));
    const sourdough = BREADS[BREADS.length - 1]!;
    const { crust } = toastColors(sourdough, doneness(sourdough, GOLDEN_MS, 1));
    expect(find("plated0")).toBeUndefined();
    vi.advanceTimersByTime(LANDS_MS[0]! + 100);
    expect(find("plated1")).toBeUndefined();
    expect(JSON.stringify(find("plated0"))).toContain(`# c #${crust}`);
    vi.advanceTimersByTime(FLY_MS);
    expect(find("plated1")).toBeDefined();
  });

  it("smokes, burns, sounds the alarm and blows up by itself", () => {
    const { game, sounds, blinks, sectionOf, textOf } = setup([...WHITE_GOLDEN]);
    game.input(press("start"));
    game.input(press("ok"));
    vi.advanceTimersByTime(10_250);
    expect(sectionOf("fx")).toBe("smoke");
    vi.advanceTimersByTime(750);
    expect(sectionOf("fx")).toBe("fire");
    vi.advanceTimersByTime(1000);
    expect(sectionOf("scene")).toBe("boom");
    expect(sounds).not.toContain("boom");
    vi.advanceTimersByTime(BOOM_FLASH_MS);
    expect(sounds).toContain("boom");
    vi.advanceTimersByTime(BOOM_MS);
    expect(textOf("line1")).toBe("Burnt");
    expect(textOf("big_text")).toBe("0");
    expect(sounds.slice(0, 2)).toEqual(["clunk", "alarm"]);
    expect(blinks).toContain("#FF2A10FF");
    expect(blinks.filter((c) => c === "#FF7A1AFF").length).toBeGreaterThan(5);
  });

  it("deals a random bread with each order", () => {
    const { game, textOf } = setup([0, 0.5, 0.99, 0.99]);
    game.input(turn(1));
    expect(textOf("line1")).toBe("Toaster");
    game.input(press("start"));
    expect(textOf("b_row0")).toBe("Light brioche");
    expect(textOf("b_row1")).toBe("Dark sourdough");
  });

  it("leaves only from the title, after stopping its timers", () => {
    const { game } = setup();
    game.input(press("start"));
    game.input(press("start"));
    expect(game.input(press("back"))).toBeUndefined();
    expect(game.input(press("back"))).toBeUndefined();
    vi.advanceTimersByTime(FLY_MS);
    expect(game.input(press("back"))).toBeUndefined();
    expect(game.input(press("back"))).toBe("quit");
    expect(vi.getTimerCount()).toBe(0);
  });
});
