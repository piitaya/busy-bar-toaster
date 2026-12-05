import type { TextElement } from "@busy-app/busy-lib";
import { DIM, MUTED, rect, WHITE, type Element } from "./art";
import type { Round } from "./game";
import type { Scores } from "./scores";

const WIDTH = 148;
const ROW_Y = 12;
const ROW_H = 9;
const RULE_Y = 61;
const HELP_Y = 63;

export type Help = readonly [string, string];

export const HELP = {
  title: ["Start: play", "Toast 5 orders to the right color"],
  order: ["Start: drop the bread", "Match the color on the ticket"],
  toasting: ["Start: pop it!", "Match the color on the ticket"],
  result: ["Start: next order", "Back: menu"],
  final: ["Start: play again", "Back: menu"],
} satisfies Record<string, Help>;

function line(
  id: string,
  content: string,
  color: string,
  x: number,
  y: number,
  align: "top_left" | "top_right" = "top_left",
): TextElement {
  return { id, type: "text", display: "back", text: content, font: "small", color, align, x, y, z_index: 1 };
}

function frame(title: string, corner: string, selected: number, help: Help): Element[] {
  const elements: Element[] = [
    line("b_title", title, MUTED, 2, 1),
    line("b_count", corner, MUTED, WIDTH - 2, 1, "top_right"),
    rect({ id: "b_rule", display: "back", x: 0, y: RULE_Y, width: WIDTH, height: 1, fill_colors: [DIM], z_index: 1 }),
    line("b_help0", help[0], MUTED, 2, HELP_Y),
    line("b_help1", help[1], MUTED, 2, HELP_Y + ROW_H),
  ];
  if (selected >= 0)
    elements.push(
      rect({
        id: "b_sel",
        display: "back",
        x: 0,
        y: ROW_Y + selected * ROW_H + 1,
        width: 2,
        height: 7,
        fill_colors: [WHITE],
        z_index: 1,
      }),
    );
  return elements;
}

export function backTitle(scores: Scores, help: Help): Element[] {
  const elements = frame("Toaster", " ", -1, help);
  const rows: [string, string][] = [
    ["Best", scores.best ? `${scores.best}/500` : "-"],
    ["Toasts", String(scores.toasts)],
    ["Burnt", String(scores.burnt)],
  ];
  rows.forEach(([label, value], i) => {
    elements.push(
      line(`b_row${i}`, label, WHITE, 6, ROW_Y + i * ROW_H),
      line(`b_value${i}`, value, MUTED, WIDTH - 2, ROW_Y + i * ROW_H, "top_right"),
    );
  });
  return elements;
}

export function backGame(rounds: Round[], points: number[], round: number, help: Help): Element[] {
  const total = points.reduce((sum, p) => sum + p, 0);
  const done = round >= rounds.length;
  const elements = frame(`Total ${total}`, done ? "Done" : `${round + 1}/${rounds.length}`, done ? -1 : round, help);
  rounds.forEach(({ order, bread }, i) => {
    const color = i === round ? WHITE : i < points.length ? MUTED : DIM;
    const score = points[i];
    elements.push(
      line(`b_row${i}`, `${order.word} ${bread.name.toLowerCase()}`, color, 6, ROW_Y + i * ROW_H),
      line(`b_value${i}`, score === undefined ? "-" : String(score), color, WIDTH - 2, ROW_Y + i * ROW_H, "top_right"),
    );
  });
  return elements;
}
