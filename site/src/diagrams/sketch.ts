import rough from 'roughjs';
import type { Options } from 'roughjs/bin/core';
import { face, type Look, type Who } from './face';

export type Tone = 'plain' | 'person' | 'agent' | 'navy' | 'target' | 'good' | 'fail' | 'quiet';
type Point = readonly [number, number];

interface BoxOptions {
  tone?: Tone;
  title?: string | string[];
  sub?: string | string[];
  dash?: boolean;
  radius?: number;
  titleSize?: number;
  subSize?: number;
}

interface LineOptions {
  tone?: Tone;
  dash?: boolean;
  head?: boolean;
  width?: number;
}

interface TextOptions {
  size?: number;
  anchor?: 'start' | 'middle' | 'end';
  tone?: Tone;
  bold?: boolean;
}

const generator = rough.generator();
const LINE_HEIGHT = 1.16;

const escapeXml = (value: string) =>
  value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const lines = (value?: string | string[]) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

function roundedRect(x: number, y: number, w: number, h: number, r: number) {
  return `M${x + r} ${y} L${x + w - r} ${y} Q${x + w} ${y} ${x + w} ${y + r} L${x + w} ${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} L${x + r} ${y + h} Q${x} ${y + h} ${x} ${y + h - r} L${x} ${y + r} Q${x} ${y} ${x + r} ${y} Z`;
}

/**
 * Builds one hand-drawn figure as an SVG string at build time. Strokes get a
 * fixed seed per element, so a rebuild without changes gives the same drawing.
 */
export class Sketch {
  private readonly parts: string[] = [];
  private seed: number;

  constructor(
    readonly width: number,
    readonly height: number,
    seed = 7,
  ) {
    this.seed = seed;
  }

  get body() {
    return this.parts.join('');
  }

  box(x: number, y: number, w: number, h: number, options: BoxOptions = {}) {
    const { tone = 'plain', radius = 9, dash = false, titleSize = 19, subSize = 15.5 } = options;
    const path = roundedRect(x, y, w, h, radius);
    this.parts.push(`<path class="sk-fill sk-${tone}" d="${path}"/>`);
    this.stroke(path, `sk-line sk-${tone}${dash ? ' sk-dash' : ''}`, {
      roughness: 0.9,
      disableMultiStroke: dash,
    });

    const title = lines(options.title);
    const sub = lines(options.sub);
    const titleStep = titleSize * LINE_HEIGHT;
    const subStep = subSize * LINE_HEIGHT;
    const gap = title.length && sub.length ? 2.5 : 0;
    const blockHeight = title.length * titleStep + gap + sub.length * subStep;
    let baseline = y + (h - blockHeight) / 2;
    for (const line of title) {
      this.text(x + w / 2, baseline + titleStep * 0.79, line, { size: titleSize, tone, bold: true });
      baseline += titleStep;
    }
    baseline += gap;
    for (const line of sub) {
      this.text(x + w / 2, baseline + subStep * 0.77, line, { size: subSize, tone });
      baseline += subStep;
    }
    return this;
  }

  line(points: readonly Point[], options: LineOptions = {}) {
    const { tone = 'plain', dash = false, head = false, width = 1.9 } = options;
    const cls = `sk-line sk-${tone}${dash ? ' sk-dash' : ''}`;
    for (let i = 1; i < points.length; i++) {
      const [from, to] = [points[i - 1]!, points[i]!];
      this.stroke(`M${from[0]} ${from[1]} L${to[0]} ${to[1]}`, cls, {
        roughness: 0.7,
        bowing: 0.6,
        disableMultiStroke: true,
        strokeWidth: width,
      });
    }
    if (head) this.arrowHead(points[points.length - 2]!, points[points.length - 1]!, tone, width);
    return this;
  }

  arrow(points: readonly Point[], options: Omit<LineOptions, 'head'> = {}) {
    return this.line(points, { ...options, head: true });
  }

  text(x: number, y: number, value: string | string[], options: TextOptions = {}) {
    const { size = 16.5, anchor = 'middle', tone = 'plain', bold = false } = options;
    lines(value).forEach((line, i) => {
      this.parts.push(
        `<text class="sk-text sk-${tone}${bold ? ' sk-bold' : ''}" x="${x}" y="${(y + i * size * LINE_HEIGHT).toFixed(1)}" style="--size:${size}" text-anchor="${anchor}">${escapeXml(line)}</text>`,
      );
    });
    return this;
  }

  /** Fits the picture into the box and stands it on the lower edge. */
  image(href: string, x: number, y: number, w: number, h: number) {
    this.parts.push(`<image href="${escapeXml(href)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax"/>`);
    return this;
  }

  /** Draws a group turned around a point, with the angle in degrees. */
  turn(angle: number, x: number, y: number, draw: (sketch: this) => void) {
    this.parts.push(`<g transform="rotate(${angle} ${x} ${y})">`);
    draw(this);
    this.parts.push('</g>');
    return this;
  }

  tick(x: number, y: number, size = 12) {
    return this.line([[x - size / 2, y], [x - size / 8, y + size / 2.4], [x + size / 1.6, y - size / 2]], {
      tone: 'good',
      width: 2.6,
    });
  }

  cross(x: number, y: number, size = 11) {
    const r = size / 2;
    return this.line([[x - r, y - r], [x + r, y + r]], { tone: 'fail', width: 2.6 }).line(
      [[x + r, y - r], [x - r, y + r]],
      { tone: 'fail', width: 2.6 },
    );
  }

  face(x: number, y: number, r: number, who: Who, look?: Look) {
    this.parts.push(face(x, y, r, who, look));
    return this;
  }

  /** An arrow that runs clockwise around a centre, with the angles in degrees. */
  arc(x: number, y: number, r: number, from: number, to: number, options: Omit<LineOptions, 'head' | 'dash'> = {}) {
    const { tone = 'plain', width = 1.9 } = options;
    const at = (degrees: number): Point => {
      const angle = (degrees * Math.PI) / 180;
      return [+(x + r * Math.cos(angle)).toFixed(1), +(y + r * Math.sin(angle)).toFixed(1)];
    };
    const [start, end] = [at(from), at(to)];
    this.stroke(`M${start[0]} ${start[1]} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${end[0]} ${end[1]}`, `sk-line sk-${tone}`, {
      roughness: 0.6,
      disableMultiStroke: true,
      strokeWidth: width,
    });
    this.arrowHead(at(to - 6), end, tone, width, 16);
    return this;
  }

  /** A contract: three lines of scribble and a box to tick. */
  card(x: number, y: number, w: number, h: number) {
    this.box(x, y, w, h, { radius: Math.min(9, h / 6) });
    const wave = w * 0.12;
    for (const row of [0.3, 0.5, 0.7]) {
      this.stroke(`M${x + w * 0.14} ${y + h * row} q${wave / 2} ${-h * 0.07} ${wave} 0 t${wave} 0 t${wave} 0`, 'sk-line sk-plain', {
        roughness: 0.3,
        disableMultiStroke: true,
      });
    }
    return this.box(x + w * 0.63, y + h * 0.36, w * 0.22, w * 0.22, { radius: 2 });
  }

  /** A sticking plaster, turned around its middle. */
  patch(x: number, y: number, w: number, h: number, angle: number) {
    this.parts.push(
      `<g class="patch" transform="rotate(${angle} ${x} ${y})"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}"/><rect class="pad" x="${x - h / 2}" y="${y - h / 2}" width="${h}" height="${h}"/></g>`,
    );
    return this;
  }

  private arrowHead(from: Point, to: Point, tone: Tone, width: number, size = 10) {
    const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
    for (const side of [-1, 1]) {
      const a = angle + Math.PI + side * 0.48;
      const end: Point = [to[0] + Math.cos(a) * size, to[1] + Math.sin(a) * size];
      this.stroke(`M${to[0]} ${to[1]} L${end[0].toFixed(1)} ${end[1].toFixed(1)}`, `sk-line sk-${tone}`, {
        roughness: 0.5,
        disableMultiStroke: true,
        strokeWidth: width,
      });
    }
  }

  private stroke(path: string, cls: string, options: Options) {
    const drawable = generator.path(path, {
      strokeWidth: 1.7,
      bowing: 0.8,
      seed: this.seed++,
      preserveVertices: true,
      fixedDecimalPlaceDigits: 1,
      ...options,
    });
    for (const p of generator.toPaths(drawable)) {
      this.parts.push(`<path class="${cls}" d="${p.d}" stroke-width="${p.strokeWidth}"/>`);
    }
  }
}
