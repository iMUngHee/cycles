/** The two characters: a green disc is a person, a blue disc is an agent. */
export type Who = 'person' | 'agent';

/** Where the eyes look, as a share of the radius, and how far the head tilts in degrees. */
export type Look = readonly [dx: number, dy: number, tilt?: number];

const LOOK_AHEAD: Look = [0, 0.02];

/** A disc with two upright eyes, as SVG. The gaze is the only expression it has. */
export function face(x: number, y: number, r: number, who: Who, [dx, dy, tilt = 0]: Look = LOOK_AHEAD) {
  const [width, height, spread] = [0.2 * r, 0.52 * r, 0.3 * r];
  const n = (value: number) => +value.toFixed(1);
  const eye = (side: -1 | 1) =>
    `<rect x="${n(x + dx * r + side * spread - width / 2)}" y="${n(y + dy * r - height / 2)}" width="${n(width)}" height="${n(height)}" rx="${n(width / 2)}"/>`;
  return `<g class="face ${who}"><circle cx="${x}" cy="${y}" r="${r}"/><g class="eyes" transform="rotate(${tilt} ${x} ${y})">${eye(-1)}${eye(1)}</g></g>`;
}
