# instruments

A 3D model of my music setup, drawn like an old copy of Bryce 3D. Put gear on the table, run cables between the jacks, and see whether it works before buying or plugging in anything.

It checks:

- **Cables:** whether each plug fits, which adapters are needed, and whether the sound arrives in stereo, in mono or on one side only
- **Power:** voltage, polarity and current for each item, shared grounds, and how long batteries last
- **Tempo:** which device sets the MIDI clock and which ones follow it
- **Shopping:** what is missing, how long each cable should be, and where to get it

## Run it

Open `index.html` in a browser. There is nothing to install and no build step.

## Files

| File | What it holds |
| --- | --- |
| `js/catalog.js` | Every instrument, cable, adapter, battery and power supply, with sources for the numbers |
| `js/engine.js` | The rules: what fits, power, tempo, signal path, battery planner, shopping list |
| `js/scenes.js` | The ready-made scenes and the table grid |
| `js/models.js` | The 3D shape of each item |
| `js/scene.js` | The 3D world, camera, cable routing and mouse handling |
| `js/app.js` | The panels, saving, undo and sharing |
| `vendor/three.r188.min.js` | three.js, bundled so the page works offline |
| `tests/engine_test.js` | Tests for the rules |

## Add gear

For a quick test, use **Build your own** on the page. It is saved in that browser and travels with links and exported files.

To add something for good, copy an entry in `R.GEAR` in `js/catalog.js` and change the numbers. An item without its own 3D shape gets a plain box with the right jacks.

Each spec has a label saying where it came from: `manual`, `shop`, `photo` or `est`. Use `est` for anything you are guessing, so the page can say so.

## Test

With [Deno](https://deno.com) installed:

```
deno test --allow-read tests/
```

## Host it

The site is plain files, so any static host works. On DigitalOcean App Platform:

1. Create an app from this repo and choose **Static Site** as the type.
2. Leave the build command empty and set the source directory to `/`.
3. Under **Networking > Domains**, add `instruments.isaacmonheit.com`.

Every push to `main` then updates the site.
