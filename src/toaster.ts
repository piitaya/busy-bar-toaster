import {
  bigSlice,
  goalSlice,
  BOOM_MS,
  BREAD_DOWN,
  BREAD_UP,
  flight,
  FLY_MS,
  fx,
  MUTED,
  panel,
  plated,
  rgba,
  scene,
  slices,
  text,
  WHITE,
  WIDTH,
  type Element,
} from "./art";
import { backGame, backTitle, HELP } from "./back";
import {
  AUTO_POP,
  BREADS,
  doneness,
  FIRE_FROM,
  judge,
  kindOf,
  ORDERS,
  pickRounds,
  ROUNDS,
  SMOKE_FROM,
  toastColors,
  type Bread,
  type Kind,
  type Round,
  type Verdict,
} from "./game";
import type { Scores, ScoreStore } from "./scores";

export type Sound = "clunk" | "ding" | "alarm" | "best" | "boom" | "spring" | "plop";

type Deps = {
  now(): number;
  random(): number;
  play(sound: Sound): void;
  redraw(): void;
  blink(color: string): void;
  scores: ScoreStore;
};

type Toaster = {
  render(): Element[];
  input(event: BusyInputEvent): "quit" | undefined;
  stop(): void;
};

const TICK_MS = 100;
const BLINK_TICKS = 10;
export const RESULT_MS = 2200;
export const LANDS_MS = [1360, 1560];
export const BOOM_FLASH_MS = 1040;
const ASH_LANDS_MS = 2160;
const SQUASH_MS = 80;
const LUCK = 0.3;
const SCORE_X = 28;
const SIDE_X = 61;

type Phase =
  | { kind: "title" }
  | { kind: "order"; round: number }
  | { kind: "toasting"; round: number; start: number; luck: number; tick: number; alarmed: boolean }
  | { kind: "flying"; round: number; d: number; outcome: Kind; verdict: Verdict; landed: number }
  | { kind: "result"; round: number; d: number; outcome: Kind; verdict: Verdict }
  | { kind: "final"; total: number; record: boolean };

export function createToaster({ now, random, play, redraw, blink, scores: store }: Deps): Toaster {
  let phase: Phase = { kind: "title" };
  let scores: Scores = store.load();
  let rounds: Round[] = [];
  let points: number[] = [];
  let burnt = 0;
  let interval: ReturnType<typeof setInterval> | null = null;
  const timeouts = new Set<ReturnType<typeof setTimeout>>();

  const roundOf = (round: number): Round => rounds[round] ?? { order: ORDERS[1]!, bread: BREADS[0]! };
  const breadOf = (round: number): Bread => roundOf(round).bread;
  const total = (): number => points.reduce((sum, p) => sum + p, 0);

  function later(ms: number, run: () => void): void {
    const handle = setTimeout(() => {
      timeouts.delete(handle);
      run();
    }, ms);
    timeouts.add(handle);
  }

  function clearTimers(): void {
    if (interval !== null) clearInterval(interval);
    interval = null;
    timeouts.forEach((handle) => clearTimeout(handle));
    timeouts.clear();
  }

  function go(next: Phase): void {
    clearTimers();
    phase = next;
    redraw();
  }

  const current = (): number =>
    phase.kind === "toasting" ? doneness(breadOf(phase.round), now() - phase.start, phase.luck) : 0;

  function start(): void {
    rounds = pickRounds(random);
    points = [];
    burnt = 0;
    go({ kind: "order", round: 0 });
  }

  function drop(round: number): void {
    clearTimers();
    phase = { kind: "toasting", round, start: now(), luck: 1 - LUCK / 2 + random() * LUCK, tick: 0, alarmed: false };
    play("clunk");
    interval = setInterval(tick, TICK_MS);
    blink(rgba("FF7A1A"));
  }

  function tick(): void {
    if (phase.kind !== "toasting") return;
    const d = current();
    phase.tick++;
    if (d >= FIRE_FROM && !phase.alarmed) {
      phase.alarmed = true;
      play("alarm");
    }
    if (d >= AUTO_POP) pop();
    else if (phase.tick % BLINK_TICKS === 0) blink(rgba(d >= FIRE_FROM ? "FF2A10" : "FF7A1A"));
    else redraw();
  }

  function pop(): void {
    if (phase.kind !== "toasting") return;
    const d = Math.min(current(), AUTO_POP);
    const outcome = kindOf(d);
    const { round } = phase;
    const verdict = judge(d, roundOf(round).order.target);
    clearTimers();
    phase = { kind: "flying", round, d, outcome, verdict, landed: 0 };
    if (outcome === "charcoal") {
      later(BOOM_FLASH_MS, () => play("boom"));
      later(ASH_LANDS_MS, () => play("plop"));
    } else {
      play("spring");
      LANDS_MS.forEach((ms, i) => {
        later(ms, () => play("plop"));
        later(ms + SQUASH_MS, () => {
          if (phase.kind !== "flying") return;
          phase.landed = i + 1;
          redraw();
        });
      });
    }
    later(outcome === "charcoal" ? BOOM_FLASH_MS : LANDS_MS[1]!, () => {
      if (verdict.points >= 90) play("ding");
      blink(rgba(verdict.hex));
    });
    later(outcome === "charcoal" ? BOOM_MS : FLY_MS, land);
    redraw();
  }

  function land(): void {
    if (phase.kind !== "flying") return;
    const { round, d, outcome, verdict } = phase;
    points = [...points, verdict.points];
    if (d >= FIRE_FROM) burnt++;
    go({ kind: "result", round, d, outcome, verdict });
    later(RESULT_MS, next);
  }

  function next(): void {
    if (phase.kind !== "result") return;
    if (phase.round + 1 < ROUNDS) return go({ kind: "order", round: phase.round + 1 });
    finish();
  }

  function finish(): void {
    const sum = total();
    const record = sum > scores.best;
    scores = {
      best: record ? sum : scores.best,
      toasts: scores.toasts + points.length,
      burnt: scores.burnt + burnt,
    };
    store.save(scores);
    go({ kind: "final", total: sum, record });
    if (record) {
      play("best");
      blink(rgba("7CFF6A"));
    }
  }

  function input(event: BusyInputEvent): "quit" | undefined {
    if (event.key === "encoder" || event.action !== "short") return;
    if (event.key === "back") {
      if (phase.kind === "title") return "quit";
      if (phase.kind === "toasting") pop();
      else if (phase.kind !== "flying") go({ kind: "title" });
      return;
    }
    switch (phase.kind) {
      case "title":
      case "final":
        start();
        break;
      case "order":
        drop(phase.round);
        break;
      case "toasting":
        pop();
        break;
      case "result":
        next();
        break;
    }
  }

  function ticket(round: number, d: number, down: number, heat: boolean): Element[] {
    const { bread, order } = roundOf(round);
    const colors = toastColors(bread, d);
    const target = toastColors(bread, order.target);
    return [
      scene(heat ? "heat" : "idle"),
      ...slices(down, colors.crumb, colors.crust),
      bigSlice(colors.crumb, colors.crust),
      panel("line1", order.word, WHITE, -1),
      goalSlice(target.crumb, target.crust),
    ];
  }

  function onPlate(round: number, d: number, count: number): Element[] {
    const colors = toastColors(breadOf(round), d);
    return plated(count, colors.crumb, colors.crust);
  }

  const score = (value: number, color: string): Element =>
    text({ id: "big_text", text: String(value), font: "large", color, x: SCORE_X, y: 2 });

  function front(): Element[] {
    switch (phase.kind) {
      case "title": {
        const raw = toastColors(BREADS[0]!, 0);
        return [
          scene("idle"),
          ...slices(BREAD_UP, raw.crumb, raw.crust),
          bigSlice(raw.crumb, raw.crust),
          text({ id: "line1", text: "Toaster", font: "small", color: WHITE, align: "top_right", x: WIDTH, y: -1 }),
          text({
            id: "line2",
            text: scores.best ? `Best ${scores.best}` : "Best -",
            font: "small",
            color: MUTED,
            align: "top_right",
            x: WIDTH,
            y: 6,
          }),
        ];
      }
      case "order":
        return ticket(phase.round, 0, BREAD_UP, false);
      case "toasting": {
        const d = current();
        return [
          ...ticket(phase.round, d, BREAD_DOWN, true),
          ...(d >= FIRE_FROM ? [fx("fire")] : d >= SMOKE_FROM ? [fx("smoke")] : []),
        ];
      }
      case "flying":
        return [flight(phase.outcome), ...onPlate(phase.round, phase.d, phase.landed)];
      case "result": {
        const { verdict } = phase;
        return [
          scene(`done_${phase.outcome}`),
          ...(phase.outcome === "charcoal" ? [] : onPlate(phase.round, phase.d, 2)),
          panel("line1", verdict.word, rgba(verdict.hex), -1, SIDE_X),
          score(verdict.points, rgba(verdict.hex)),
        ];
      }
      case "final":
        return [
          scene("idle"),
          panel("line1", phase.record ? "Best!" : "Total", phase.record ? rgba("FFE680") : MUTED, -1, SIDE_X),
          panel("line2", `/${ROUNDS * 100}`, MUTED, 6, SIDE_X),
          score(phase.total, phase.record ? rgba("FFE680") : WHITE),
        ];
    }
  }

  function back(): Element[] {
    switch (phase.kind) {
      case "title":
        return backTitle(scores, HELP.title);
      case "final":
        return backGame(rounds, points, ROUNDS, HELP.final);
      case "order":
        return backGame(rounds, points, phase.round, HELP.order);
      case "toasting":
        return backGame(rounds, points, phase.round, HELP.toasting);
      case "flying":
      case "result":
        return backGame(rounds, points, phase.round, HELP.result);
    }
  }

  function render(): Element[] {
    return [...front(), ...back()];
  }

  return { render, input, stop: clearTimers };
}
