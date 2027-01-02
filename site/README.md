# The guide

The source of <https://imunghee.github.io/cycles/> and its Korean version at <https://imunghee.github.io/cycles/ko/>. It explains the protocol in `docs/` with drawings. When the two disagree, `docs/` is right and the guide has a mistake.

```sh
cd site
npm ci
npm run dev      # write with a live preview
npm run check    # types
npm run build    # dist/
npm test         # links, pictures and figures of the build against the repository
```

Every push to `main` that touches the site, the documents, the spec or the README runs `.github/workflows/guide.yml`, which builds, tests and commits the result to the `gh-pages` branch. Do not edit that branch by hand. A fork needs an empty `gh-pages` branch, and GitHub Pages set to publish from its root.

## Where things are

| Path                     | Content                                                                                   |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| `src/content/en.ts`      | All English text. Its type is the contract for the Korean file                            |
| `src/content/ko.ts`      | All Korean text                                                                           |
| `src/components/`        | `Guide.astro` puts the chapters together, the others are its parts                        |
| `src/diagrams/`          | The characters, the scenes and the diagrams. `sketch.ts` draws by hand, `figures.ts` and `scenes.ts` hold one function per drawing |
| `src/assets/art/`        | The pictures of objects, made as described in [`ART.md`](ART.md)                          |
| `src/styles/global.css`  | Colors, type and spacing as variables, then the parts of the page                         |
| `design-contract.md`     | What was decided about the look and the reading order, and why                            |

Diagrams are SVG, because their text exists in two languages.
