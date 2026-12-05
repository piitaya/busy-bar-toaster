import type { AnimationElement, RectangleElement, TextElement, XpmBitmapElement } from "@busy-app/busy-lib";
import type { Kind } from "./game";

export type Element = TextElement | RectangleElement | XpmBitmapElement | AnimationElement;

export const WIDTH = 72;
const PANEL_X = 58;
const SLICE_X = 29;

export const WHITE = "#FFFFFFFF";
export const MUTED = "#FFFFFF80";
export const DIM = "#FFFFFF40";

export const rgba = (hex: string, alpha = "FF"): string => `#${hex}${alpha}`;

const SLOTS = [5, 14];
const SLICE_W = 6;
export const BREAD_UP = 0;
export const BREAD_DOWN = 3;
const BREAD_BOTTOM = 6;

export const FLY_MS = 2280;
export const BOOM_MS = 2800;

const Z_BREAD = 1;
const Z_SCENE = 3;
const Z_FX = 5;

type RectProps = Omit<RectangleElement, "type" | "fill" | "border_width"> & { fill?: RectangleElement["fill"] };

export const rect = (props: RectProps): RectangleElement => ({
  type: "rectangle",
  fill: "solid",
  border_width: 0,
  ...props,
});

export const text = (props: Omit<TextElement, "type">): TextElement => ({
  type: "text",
  align: "top_left",
  z_index: Z_SCENE,
  ...props,
});

const anim = (id: string, file: string, section: string, loop: boolean, z_index: number): AnimationElement => ({
  id,
  type: "animation",
  path: `animations/${file}.anim`,
  section,
  loop,
  x: 0,
  y: 0,
  z_index,
});

export const scene = (section: string): Element => anim("scene", "scene", section, true, Z_SCENE);

export const flight = (kind: Kind): Element =>
  anim("scene", "fly", kind === "charcoal" ? "boom" : `fly_${kind}`, false, Z_SCENE);

export const fx = (section: "smoke" | "fire"): Element => anim("fx", "fx", section, true, Z_FX);

export function slices(top: number, crumb: string, crust: string): Element[] {
  const height = BREAD_BOTTOM - top;
  return SLOTS.flatMap((x, i) => [
    rect({
      id: `cap${i}`,
      x: x + 1,
      y: top,
      width: SLICE_W - 2,
      height: 1,
      fill_colors: [rgba(crust)],
      z_index: Z_BREAD,
    }),
    rect({
      id: `crust${i}`,
      x,
      y: top + 1,
      width: SLICE_W,
      height: height - 1,
      fill_colors: [rgba(crust)],
      z_index: Z_BREAD,
    }),
    rect({
      id: `crumb${i}`,
      x: x + 1,
      y: top + 1,
      width: SLICE_W - 2,
      height: height - 1,
      fill_colors: [rgba(crumb)],
      z_index: Z_BREAD + 1,
    }),
  ]);
}

const BIG_SLICE = [
  "..#########..",
  ".###########.",
  "##+++++++++##",
  "#+++++++++++#",
  "#+++++++++++#",
  ".#+++++++++#.",
  ".#+++++++++#.",
  ".#+++++++++#.",
  ".#+++++++++#.",
  ".#+++++++++#.",
  ".#+++++++++#.",
  ".#+++++++++#.",
  ".#+++++++++#.",
  ".###########.",
];

const GOAL_SLICE = [".#######.", "#+++++++#", "#+++++++#", ".#+++++#.", ".#+++++#.", ".#+++++#.", ".#######."];

function xpm(id: string, rows: string[], crumb: string, crust: string, x: number, y: number): Element {
  const data = [
    "! XPM2",
    `${rows[0]?.length ?? 0} ${rows.length} 3 1`,
    ". c none",
    `# c #${crust}`,
    `+ c #${crumb}`,
    ...rows,
  ];
  return { id, type: "xpmbitmap", data: data.join("\n"), x, y, z_index: Z_SCENE };
}

export const bigSlice = (crumb: string, crust: string): Element => xpm("big", BIG_SLICE, crumb, crust, SLICE_X, 1);

const SMALL_SLICE = [".####.", "#++++#", "#++++#", "#++++#", "#++++#", "######"];
const PLATED_X = [59, 65];
const PLATED_Y = 7;

export const plated = (count: number, crumb: string, crust: string): Element[] =>
  PLATED_X.slice(0, count).map((x, i) => ({
    ...xpm(`plated${i}`, SMALL_SLICE, crumb, crust, x, PLATED_Y),
    z_index: Z_FX,
  }));

export const goalSlice = (crumb: string, crust: string): Element =>
  xpm("goal", GOAL_SLICE, crumb, crust, PANEL_X - 4, 8);

export const panel = (id: string, content: string, color: string, y: number, x = PANEL_X): TextElement =>
  text({ id, text: content, font: "small", color, align: "top_mid", x, y });
