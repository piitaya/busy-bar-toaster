import type { BusyBar } from "@busy-app/busy-lib";
import type { Element } from "./art";

export const CHECK_MS = 2000;
const NOTHING_SHOWN = 400;

export type Device = {
  DisplayDraw(params: Parameters<BusyBar["DisplayDraw"]>[0]): Promise<unknown>;
  DisplayClear(params: NonNullable<Parameters<BusyBar["DisplayClear"]>[0]>): Promise<unknown>;
};
type Shown = { type: Element["type"]; json: string };
type Display = { update(): void; blink(color: string): void; stop(): void };

export function createDisplay(
  device: Device,
  app: string,
  render: () => Element[],
  report: (err: unknown) => void,
): Display {
  let shown = new Map<string, Shown>();
  let drawing = false;
  let dirty = false;
  let stopped = false;
  let led: string | undefined;
  let check: ReturnType<typeof setInterval> | null = null;

  async function restoreIfTaken(): Promise<void> {
    try {
      await device.DisplayClear({ application_name: app, element_ids: [] });
    } catch (err) {
      if ((err as { status?: number } | null)?.status === NOTHING_SHOWN) {
        shown = new Map();
        dirty = true;
      }
    }
    await flush();
  }

  function run(work: () => Promise<void>): void {
    drawing = true;
    work()
      .catch(report)
      .finally(() => {
        drawing = false;
      });
  }

  async function flush(): Promise<void> {
    while (dirty && !stopped) {
      dirty = false;
      const elements = render();
      const next = new Map(elements.map((el): [string, Shown] => [el.id, { type: el.type, json: JSON.stringify(el) }]));
      const removed: [string, Shown][] = [];
      shown.forEach((was, id) => {
        if (next.get(id)?.type !== was.type) removed.push([id, was]);
      });
      const changed = elements.filter((el) => shown.get(el.id)?.json !== next.get(el.id)?.json);
      shown = next;
      if (removed.length) {
        try {
          await device.DisplayClear({ application_name: app, element_ids: removed.map(([id]) => id) });
        } catch (err) {
          report(err);
          for (const [id, was] of removed) if (!shown.has(id)) shown.set(id, { type: was.type, json: "" });
        }
      }
      const blink = led;
      led = undefined;
      const still = elements.find((el) => el.type !== "animation");
      if (!changed.length && blink && still) changed.push(still);
      if (!changed.length) continue;
      try {
        await device.DisplayDraw({
          application_name: app,
          priority: 50,
          elements: changed,
          ...(blink ? { led_notification_color: blink } : {}),
        });
      } catch (err) {
        report(err);
        for (const el of changed) shown.delete(el.id);
      }
    }
  }

  function update(): void {
    if (stopped) return;
    dirty = true;
    check ??= setInterval(() => {
      if (!drawing) run(restoreIfTaken);
    }, CHECK_MS);
    if (!drawing) run(flush);
  }

  return {
    update,
    blink(color: string) {
      led = color;
      update();
    },
    stop() {
      stopped = true;
      if (check !== null) clearInterval(check);
    },
  };
}
