import { device } from "@shared/device";
import { loadValues } from "@shared/settings";
import manifest from "./appmeta/manifest.json";
import { createDisplay } from "./display";
import { seededRandom } from "./random";
import { readScores, type ScoreStore } from "./scores";
import { createToaster, type Sound } from "./toaster";

const APP = manifest.id;
const SCORES_KEY = "scores";

const report = (err: unknown) => console.error(`${APP}: ${String((err as Error)?.message ?? err)}`);

const scores: ScoreStore = {
  load: () => readScores(localStorage.getItem(SCORES_KEY)),
  save: (value) => localStorage.setItem(SCORES_KEY, JSON.stringify(value)),
};

let soundOn = true;
let lightsOn = true;

const play = (sound: Sound) => {
  if (soundOn) void device.AudioPlay({ application_name: APP, path: `sounds/${sound}.snd` }).catch(report);
};

function main(): void {
  const game = createToaster({
    now: () => Date.now(),
    random: seededRandom(Date.now()),
    play,
    redraw: () => display.update(),
    blink: (color) => {
      if (lightsOn) display.blink(color);
    },
    scores,
  });
  const display = createDisplay(device, APP, game.render, report);
  const unbind = listen("input", (event) => {
    if (game.input(event) !== "quit") return;
    game.stop();
    display.stop();
    setTimeout(unbind, 0);
  });
  display.update();
  void loadValues().then((values) => {
    soundOn = values?.sound !== false;
    lightsOn = values?.lights !== false;
  });
}

main();
