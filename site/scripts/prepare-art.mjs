// Turns the generated originals into the files the site uses:
//   node scripts/prepare-art.mjs <directory with the originals>
// It maps the marker fills onto the site palette, removes the faint halo that
// image generation leaves around the ink, trims, and cuts the step sheet apart.
import { mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const source = process.argv[2];
if (!source) {
  console.error('usage: node scripts/prepare-art.mjs <directory with the originals>');
  process.exit(2);
}
const target = fileURLToPath(new URL('../src/assets/art/', import.meta.url));
const INK = [26, 26, 26];
const FILLS = {
  person: [67, 192, 109],
  agent: [75, 141, 248],
};
const STEPS = ['step-1-propose', 'step-2-approve', 'step-3-build', 'step-4-verify', 'step-5-promote'];

function fillOf(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const saturation = max === 0 ? 0 : d / max;
  if (saturation < 0.09 || max < 50) return undefined;
  const hue = (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  if (hue >= 90 && hue < 180) return 'person';
  if (hue >= 190 && hue < 260) return 'agent';
  return undefined;
}

/** Recolours in place. A pixel between ink and fill keeps its place between them. */
function normalise(data) {
  const brightness = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  const samples = {};
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 250) continue;
    const fill = fillOf(data[i], data[i + 1], data[i + 2]);
    if (fill) (samples[fill] ??= new Uint32Array(256))[Math.round(brightness(data[i], data[i + 1], data[i + 2]))]++;
  }
  const full = {};
  for (const [fill, histogram] of Object.entries(samples)) full[fill] = histogram.indexOf(Math.max(...histogram));

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    data[i + 3] = alpha < 40 ? 0 : alpha > 225 ? 255 : Math.round(((alpha - 40) / 185) * 255);
    if (data[i + 3] === 0) continue;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const fill = fillOf(r, g, b);
    if (fill) {
      const mix = Math.min(1, Math.max(0, (brightness(r, g, b) - 26) / (full[fill] - 26)));
      for (let c = 0; c < 3; c++) data[i + c] = Math.round(INK[c] + (FILLS[fill][c] - INK[c]) * mix);
    } else if (Math.min(r, g, b) > 236) {
      data[i] = data[i + 1] = data[i + 2] = 255;
    }
  }
}

/** Drops marks that are too small to belong to the drawing, so that they do not widen the trim. */
function dropSpecks(data, width, height, smallest) {
  const seen = new Uint8Array(width * height);
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || data[start * 4 + 3] === 0) continue;
    const region = [start];
    seen[start] = 1;
    for (let i = 0; i < region.length; i++) {
      const p = region[i];
      const x = p % width;
      for (const q of [x > 0 && p - 1, x < width - 1 && p + 1, p - width, p + width]) {
        if (q === false || q < 0 || q >= seen.length || seen[q] || data[q * 4 + 3] === 0) continue;
        seen[q] = 1;
        region.push(q);
      }
    }
    if (region.length < smallest) for (const p of region) data[p * 4 + 3] = 0;
  }
}

async function load(path, smallest) {
  const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  normalise(data);
  dropSpecks(data, info.width, info.height, smallest);
  return { data, width: info.width, height: info.height };
}

function bounds({ data, width, height }, fromX = 0, toX = width) {
  let [left, top, right, bottom] = [toX, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = fromX; x < toX; x++) {
      if (data[(y * width + x) * 4 + 3] === 0) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

const save = (art, box, name) =>
  sharp(art.data, { raw: { width: art.width, height: art.height, channels: 4 } })
    .extract(box)
    .png({ palette: true, quality: 95, effort: 9 })
    .toFile(join(target, `${name}.png`))
    .then((info) => console.log(`${name}.png ${info.width}x${info.height} ${Math.round(info.size / 1024)} KB`));

/** Finds the objects on the sheet by the empty columns between them. */
function columns({ data, width, height }) {
  const used = Array.from({ length: width }, (_, x) => {
    for (let y = 0; y < height; y++) if (data[(y * width + x) * 4 + 3] > 0) return true;
    return false;
  });
  const runs = [];
  for (let x = 0; x < width; x++) {
    if (!used[x]) continue;
    const last = runs.at(-1);
    if (last && x - last[1] <= 12) last[1] = x + 1;
    else runs.push([x, x + 1]);
  }
  return runs;
}

await mkdir(target, { recursive: true });
const originals = (await readdir(source)).filter((file) => file.endsWith('.png'));
if (originals.length === 0) throw new Error(`no PNG files in ${source}`);
await Promise.all(
  originals.map(async (file) => {
    // An icon on the sheet is one piece, so anything loose next to it is a stray mark.
    const art = await load(join(source, file), file === 'steps.png' ? 2000 : 120);
    if (file !== 'steps.png') return save(art, bounds(art), file.replace(/\.png$/, ''));
    const runs = columns(art);
    if (runs.length !== STEPS.length) throw new Error(`steps.png: expected ${STEPS.length} objects, found ${runs.length}`);
    await Promise.all(runs.map(([from, to], i) => save(art, bounds(art, from, to), STEPS[i])));
  }),
);
