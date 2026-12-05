# Toaster

A toaster on your desk. Each game is 5 orders: the ticket says how the customer wants the toast, light, golden or dark. Drop the bread, watch it brown, and pop it when the color matches. Every order comes with a random bread that browns at its own speed, and toast left too long smokes, then catches fire.

![Toaster on the BUSY Bar](media/demo.gif)

## How to use

- **Start**: Starts a game, drops the bread, then pops it
- **Wheel press**: Same as Start
- **Back**: Pops the toast while it heats, otherwise goes back to the menu or quits

Sound and Lights (the LED that blinks while the bread heats) can be turned off in the app's settings.

## Settings

Change them in the BUSY Bar's local web interface.

- **Sound**: Default: on.
- **Lights**: Default: on.

## Build and install

```sh
npm ci
npm run build         # dist/io.github.piitaya.toaster.tgz
npm run app:install   # on a BUSY Bar connected over USB
```

Or open the folder in BUSY Bar Emulator and press Refresh.

Made for [BUSY Bar](https://busy.app).
