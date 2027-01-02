# design-contract.md

## Scope & Inheritance

The guide in `site/`: one page in two languages, `/cycles/` in English and `/cycles/ko/` in Korean. Medium: static web page, read on a desktop or a phone, printable. Toolkit: Astro, no client framework. No parent contract. `docs/` is the source of truth for every statement.

## Surface Type & Craft Profile

An illustrated guide that is read once from top to bottom and then used as a reference. It optimises for understanding, not for looks or length. The direction mixes two illustrated guides that were published on X: serif type with hand-drawn diagrams from one (<https://x.com/choopyplug1/status/2139122671937790153>), the row of steps, the pairs of bad and good, and the prompts to paste from the other (<https://x.com/yashmp2004/status/2139008822991552795>).

## Product Context

- For developers who let agents write code and have never heard of Cycles. Second, for those who adopted it and look up one step.
- A guide page in the manner of the two examples above, in English first with a Korean version.
- The characters stay a disc and two eyes: no animals, clothes or limbs. Add no running metaphor of your own. The cycles are the picture.
- Out of scope: search, a dark theme, a page for each document, a changelog.

## UX Model

Goal: after the cover and the first two chapters, a newcomer can say what people review, what the two review cycles are, and why the spec and the implementation change separately. Check: a reader who knows nothing about the project answers these three from captures of those parts alone.

The page has 12 chapters: what it is, the map, the contract, the five steps (propose, approve, build, verify, promote), exceptions, roles, proof, first day. Each has a label, a title, one lead, one picture that carries the idea, details, one rule to keep, and links into `docs/`.

| Object | Actions |
| --- | --- |
| Chapter | jump to it from the contents or the rail, link to it, print it |
| Step track | jump to any step, see the current one |
| Prompt | copy it, select it by hand when the clipboard is not available |
| Contract sample | read each line next to its note |
| Language | switch between the two pages |
| Document link | open the section in the repository |

Journeys: read from the cover to the map; open step 3 from the contents, go to step 4 through the track; copy the prompt of the first day; switch the language; open the section behind a chapter.

## Data & State Model

Static text from `src/content/`. The figures of the model check are read from the repository at build time and break the build when they are gone. States: copied for 2 seconds after a copy; the current chapter in the rail.

## Interaction Model

Everything is a link or a button and works with Tab and Enter. A skip link comes first. Without scripts the page reads the same, and the copy buttons stay hidden. Nothing is destructive.

## Visual System

White paper, black ink, one navy for links and structure. Values are the variables at the top of `src/styles/global.css`.

- Color has a meaning everywhere: green is a person, blue is an agent, white is tools, code and files, red is wrong, broken or sent back. Boxes use a light wash of the same color. Navy is a contract: outlined when the code keeps it now, solid when it is approved and not built yet. Passed is a tick and pending a dashed outline, not a color.
- Type: Crimson Pro for text, Patrick Hand in drawings and captions, JetBrains Mono for code. In Korean: Noto Serif KR, Nanum Pen Script, Nanum Gothic Coding. The handwriting fonts differ in drawn size, so `--hand-scale` evens them out.
- Diagrams with text are SVG with an uneven ink line and fixed seeds, so that a build does not change them. The characters and the pictures of objects follow `ART.md`.

## Component Rules

- Step track: numbered links, the current one marked with `aria-current="step"`, after <https://design-system.service.gov.uk/patterns/step-by-step-navigation/>. Check: every step chapter links to all five.
- Characters: a disc with two eyes, drawn by `face()`. They appear where a person or an agent acts, and look at what matters there. Where a diagram is tight, they look over the edge of their box. They blink only without `prefers-reduced-motion`.
- Bad and good pairs: side by side on a desktop, stacked on a phone. Bad is red with a cross, good is navy with a tick.
- Tables become labelled rows on a phone. Two-column tables drop the labels.
- Prompts are in a box with one copy button.

## Responsive & Accessibility

From 360 px to wide desktops, no sideways scrolling. Large diagrams have a separate narrow drawing. Text in a diagram is at least 11.5 px on a phone. Every diagram has a description; icons beside their own label are decoration. Light theme only.

## Performance & Formatting

No script is needed to read. Pictures load when they come near. The hero is part of the page. Numbers follow the language of the page.

## Microcopy

English terms come from `docs/protocol.md`. Korean terms come from the Korean original, the first commit. Say what happens, without praise or slogans.

## Do / Don't

- Do not put text into a generated picture.
- Do not use green, blue or red as decoration, and do not write “green” for “passing”.
- Do not call a contract a rule. Rules are the ones of Cycles.
- Do not state a rule that `docs/` does not have. Label prompts as suggestions.

## Implementation Bridge

See `README.md` for the commands and `ART.md` for the pictures. `npm test` checks links, pictures, figures and that both languages have the same structure.

## Decisions

- One page with 12 chapters, because the steps refer to each other and are read in one go.
- The characters are two discs with two eyes, because the protocol is about cycles. The design is our own.
- Green for the person and blue for the agent, and a tick in place of green for passed, so that a color keeps one meaning.
- The cover shows the contract passing from one review cycle to the other, because that is the protocol in one picture.
- Light theme only. A push to `main` publishes the site.
