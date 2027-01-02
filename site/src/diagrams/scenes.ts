import type { Guide } from '../content/en';
import { Sketch } from './sketch';

/** The opening picture: a contract passes from one review cycle to the other. */
export function twoCycles(t: Guide['chapters']['map']['figure']) {
  const ring = (sketch: Sketch, x: number) =>
    sketch.arc(x, 156, 148, -158, -22, { width: 2.6 }).arc(x, 156, 148, 22, 158, { width: 2.6 });
  const sketch = new Sketch(792, 370).face(166, 156, 112, 'person', [0.24, 0.02, 4]).face(626, 156, 112, 'agent', [-0.24, 0.02, -4]);
  ring(ring(sketch, 166), 626);
  return sketch
    .arrow([[288, 156], [338, 156]], { width: 2.6 })
    .card(346, 115, 100, 82)
    .arrow([[454, 156], [504, 156]], { width: 2.6 })
    .text(166, 352, t.spec, { size: 30 })
    .text(626, 352, t.impl, { size: 30 });
}

export function agreement() {
  return new Sketch(360, 214)
    .face(92, 82, 76, 'person', [0.16, 0.08, 4])
    .face(268, 82, 76, 'agent', [-0.16, 0.08, -4])
    .card(118, 116, 124, 90);
}

export function patched() {
  return new Sketch(360, 210)
    .face(56, 126, 48, 'person', [0.22, -0.1, 4])
    .face(304, 126, 48, 'agent', [-0.22, -0.1, -4])
    .card(116, 14, 128, 92)
    .patch(228, 26, 74, 26, 38)
    .line([[180, 108], [180, 134]])
    .box(136, 136, 88, 56, { radius: 5 })
    .line([[150, 155], [210, 155]], { tone: 'fail' })
    .line([[150, 173], [188, 173]], { tone: 'fail' });
}

export function pulledRule() {
  return new Sketch(400, 236)
    .turn(13, 168, 156, (sketch) =>
      sketch
        .face(146, 86, 32, 'person', [0.22, 0.2, 8])
        .face(216, 86, 32, 'agent', [0.22, 0.2, 8])
        .box(112, 120, 134, 34, { radius: 4 }),
    )
    .box(50, 158, 118, 34, { radius: 4 })
    .box(50, 196, 118, 34, { radius: 4 })
    .box(174, 196, 118, 34, { radius: 4 })
    .arrow([[264, 176], [347, 176], [347, 190]], { tone: 'fail' })
    .box(300, 196, 94, 34, { radius: 4, tone: 'fail' });
}

export function firstContract() {
  return new Sketch(360, 200)
    .face(98, 88, 76, 'person', [0.22, 0.24, 8])
    .face(262, 88, 76, 'agent', [-0.22, 0.24, -8])
    .card(154, 154, 52, 40);
}
