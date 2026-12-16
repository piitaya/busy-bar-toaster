import { describe, expect, it, vi } from "vitest";
import type { Element } from "../src/art";
import { CHECK_MS, createDisplay, type Device } from "../src/display";

const label = (id: string): Element => ({ id, type: "text", text: "1", font: "small", x: 0, y: 0 });
const refused = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });

async function afterCheck(answer: Error | null) {
  vi.useFakeTimers();
  const draws: string[][] = [];
  const clears: string[][] = [];
  const device: Device = {
    DisplayDraw: vi.fn(async (params: Parameters<Device["DisplayDraw"]>[0]) => {
      draws.push(params.elements.map((el) => el.id));
    }),
    DisplayClear: vi.fn(async (params: Parameters<Device["DisplayClear"]>[0]) => {
      clears.push(params.element_ids ?? []);
    }),
  };
  const display = createDisplay(device, "app", () => [label("a"), label("b")], vi.fn());
  display.update();
  await vi.advanceTimersByTimeAsync(0);
  if (answer) vi.mocked(device.DisplayClear).mockRejectedValueOnce(answer);
  await vi.advanceTimersByTimeAsync(CHECK_MS);
  display.stop();
  await vi.advanceTimersByTimeAsync(CHECK_MS * 3);
  vi.useRealTimers();
  return { draws, clears, checks: vi.mocked(device.DisplayClear).mock.calls.length };
}

describe("createDisplay, when another app took the screen", () => {
  it("draws everything again once the BUSY Bar says nothing of the app is shown", async () => {
    const { draws } = await afterCheck(refused(400));
    expect(draws).toEqual([
      ["a", "b"],
      ["a", "b"],
    ]);
  });

  it("asks without deleting anything, leaves the screen alone when it is intact, and stops asking", async () => {
    const { draws, clears, checks } = await afterCheck(null);
    expect(draws).toEqual([["a", "b"]]);
    expect(clears).toEqual([[]]);
    expect(checks).toBe(1);
  });

  it("leaves the screen alone when the check fails for another reason", async () => {
    const { draws } = await afterCheck(refused(409));
    expect(draws).toEqual([["a", "b"]]);
  });
});
