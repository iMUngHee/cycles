# The drawings

Two kinds of drawing share one look.

- **Drawn in code** in `src/diagrams/`: the two characters, every scene they appear in, and every diagram with text. Their sizes, looks and colors stay exact, and the text exists in two languages.
- **Pictures** in `src/assets/art/`: the objects. They were generated with the image tool of the Codex CLI and then cleaned with a script.

`public/og-*.png` is taken from the built cover. The favicon is the two characters, drawn by hand in SVG.

## The characters

Two discs with two eyes each, and nothing else. Green is a person, blue is an agent.

- One flat color, no outline, no mouth, brows, limbs, clothes or cheeks.
- The eyes are two upright pills. `face()` in `src/diagrams/face.ts` sets their proportions.
- The only expression is where the eyes look and how far the head tilts. They look at what matters in the drawing. An agent and a person differ in color, not in shape.
- They blink now and then, unless the reader asked for less motion.

## Color

A color has a meaning. Green is a person, blue is an agent, white is tools, code and files, red is wrong, broken or sent back. Navy is a contract: outlined when the code keeps it now, solid when it is approved and not built yet. Passed is a tick, not a color. Never use one of the colors as decoration. The values are at the top of `src/styles/global.css`.

## The pictures

Put these rules in every prompt, and attach a finished picture as the reference.

- Hand-drawn workbook illustration: black felt-tip line `#1a1a1a`, the same weight everywhere, rounded ends. Flat fills. No gradient, shading, texture or shadow.
- White, except for the handle of a tool that belongs to one of the two: green `#43c06d` or blue `#4b8df8`. Ticks are black.
- The contract is a small white card with three scribbled lines and a tick box.
- Objects have no face. No hands, letters, numbers or logos. Transparent background, nothing touching the edges, no frame and no scenery.

| File | Scene |
| --- | --- |
| `tool.png` | Square. A bench-top machine on four small feet with a round dial and a tick on it, the contract halfway into a slot on top |
| `shelf.png` | Square. An open box of contract cards with a ticked card dropping in |
| `step-*.png` | One sheet of five chunky icons in a row with wide gaps, readable at 48 pixels: a paper with a green pencil, a stamp with a green handle on a contract, a claw hammer with a blue handle, a dial with a tick, a card box |

Save the originals under these names, with the sheet of icons as `steps.png`, in one directory outside the repository.

```sh
node scripts/prepare-art.mjs <directory>
npm run build
CHROME=<path to a Chromium binary> node scripts/make-og.mjs
```

`prepare-art.mjs` maps the fills onto the palette above, removes stray marks, trims each picture and cuts the sheet apart. Look at the results at the size they are shown.
