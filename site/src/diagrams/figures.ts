import type { Guide } from '../content/en';
import { Sketch } from './sketch';

/** URLs of the pictures that the figures place next to boxes. */
interface Props {
  tool: string;
  shelf: string;
}

type Chapters = Guide['chapters'];

const PANEL_WIDTH = 360;

function panel(height: number, tone: 'fail' | 'good' | 'quiet', title: string) {
  const sketch = new Sketch(PANEL_WIDTH, height)
    .box(5, 5, PANEL_WIDTH - 10, height - 10, { tone, radius: 12 })
    .text(22, 36, title, { tone, anchor: 'start', size: 20, bold: true });
  if (tone === 'good') sketch.tick(PANEL_WIDTH - 32, 30, 17);
  if (tone === 'fail') sketch.cross(PANEL_WIDTH - 32, 30, 15);
  return sketch;
}

export function reviewingLines(t: Chapters['idea']['compare']['bad']) {
  return panel(252, 'fail', t.title)
    .face(57, 107, 39, 'agent', [0.22, 0.02, 4])
    .text(57, 168, t.agent)
    .arrow([[103, 108], [124, 108]])
    .box(144, 62, 96, 68)
    .box(137, 69, 96, 68)
    .box(130, 76, 96, 68, { title: t.pile, titleSize: 15.5 })
    .arrow([[243, 108], [262, 108]])
    .face(308, 107, 39, 'person', [-0.24, 0.02, -8])
    .text(308, 168, t.person)
    .text(180, 204, t.note, { tone: 'fail', size: 17.5 });
}

export function reviewingBehavior(t: Chapters['idea']['compare']['good'], props: Props) {
  return panel(252, 'good', t.title)
    .face(48, 108, 33, 'person', [0.24, 0.02, 4])
    .text(47, 168, t.person)
    .arrow([[84, 108], [100, 108]])
    .box(104, 82, 62, 52, { title: t.card, titleSize: 15.5 })
    .arrow([[168, 108], [184, 108]])
    .face(221, 108, 32, 'agent', [-0.24, 0.02, -4])
    .text(221, 168, t.agent)
    .arrow([[257, 108], [273, 108]])
    .image(props.tool, 275, 72, 74, 74)
    .text(312, 168, t.tool)
    .text(180, 204, t.note, { tone: 'good', size: 17.5 });
}

export function mapWide(t: Chapters['map']['figure'], props: Props) {
  return new Sketch(800, 316)
    .box(6, 6, 326, 246, { tone: 'quiet', dash: true, radius: 14 })
    .text(22, 34, t.spec, { anchor: 'start', size: 19, bold: true, tone: 'navy' })
    .box(346, 6, 448, 246, { tone: 'quiet', dash: true, radius: 14 })
    .text(362, 34, t.impl, { anchor: 'start', size: 19, bold: true, tone: 'navy' })
    .text(87, 78, t.request)
    .arrow([[87, 86], [87, 118]])
    .box(20, 122, 134, 66, { tone: 'person', title: t.propose[0], sub: t.propose[1] })
    .arrow([[156, 155], [182, 155]])
    .face(253, 93, 28, 'person', [-0.16, 0.16, -4])
    .box(186, 122, 134, 66, { tone: 'person', title: t.approve[0], sub: t.approve[1] })
    .arrow([[322, 155], [358, 155]])
    .face(425, 93, 28, 'agent', [0.1, 0.22, 4])
    .box(362, 122, 126, 66, { tone: 'agent', title: t.build[0], sub: t.build[1] })
    .arrow([[490, 155], [508, 155]])
    .image(props.tool, 539, 48, 72, 72)
    .box(512, 122, 126, 66, { title: t.verify[0], sub: t.verify[1] })
    .arrow([[640, 155], [658, 155]])
    .image(props.shelf, 689, 48, 72, 72)
    .box(662, 122, 122, 66, { tone: 'person', title: t.promote[0], sub: t.promote[1] })
    .arrow([[253, 192], [253, 234], [114, 234], [114, 192]], { tone: 'fail', dash: true })
    .text(184, 225, t.backSpec, { tone: 'fail' })
    .arrow([[575, 192], [575, 234], [452, 234], [452, 192]], { tone: 'fail', dash: true })
    .text(514, 225, t.backTest, { tone: 'fail' })
    .arrow([[398, 192], [398, 296], [60, 296], [60, 192]], { tone: 'fail', dash: true })
    .text(229, 287, t.backPolicy.join(' '), { tone: 'fail' });
}

export function mapNarrow(t: Chapters['map']['figure'], props: Props) {
  return new Sketch(360, 640)
    .box(6, 6, 348, 252, { tone: 'quiet', dash: true, radius: 14 })
    .text(154, 34, t.spec, { anchor: 'start', size: 18, bold: true, tone: 'navy' })
    .text(140, 60, t.request)
    .arrow([[140, 68], [140, 86]])
    .box(58, 90, 164, 62, { tone: 'person', title: t.propose[0], sub: t.propose[1] })
    .arrow([[140, 154], [140, 180]])
    .face(88, 184, 21, 'person', [0.14, -0.4])
    .box(58, 184, 164, 62, { tone: 'person', title: t.approve[0], sub: t.approve[1] })
    .arrow([[224, 215], [256, 215], [256, 121], [226, 121]], { tone: 'fail', dash: true })
    .text(264, 172, t.backSpec, { tone: 'fail', anchor: 'start', size: 15 })
    .box(6, 300, 348, 334, { tone: 'quiet', dash: true, radius: 14 })
    .arrow([[140, 248], [140, 344]])
    .text(36, 276, t.backPolicy, { tone: 'fail', anchor: 'start', size: 15 })
    .text(154, 328, t.impl, { anchor: 'start', size: 18, bold: true, tone: 'navy' })
    .face(88, 348, 21, 'agent', [0.14, -0.4])
    .box(58, 348, 164, 62, { tone: 'agent', title: t.build[0], sub: t.build[1] })
    .arrow([[140, 412], [140, 440]])
    .box(58, 444, 164, 62, { title: t.verify[0], sub: t.verify[1] })
    .arrow([[140, 508], [140, 536]])
    .box(58, 540, 164, 62, { tone: 'person', title: t.promote[0], sub: t.promote[1] })
    .arrow([[224, 475], [256, 475], [256, 379], [226, 379]], { tone: 'fail', dash: true })
    .text(264, 431, t.backTest, { tone: 'fail', anchor: 'start', size: 15 })
    .arrow([[56, 379], [28, 379], [28, 121], [54, 121]], { tone: 'fail', dash: true })
    .image(props.shelf, 244, 532, 76, 76);
}

export function decisionWide(t: Chapters['propose']['figure']) {
  return new Sketch(760, 196)
    .box(8, 70, 120, 56, { tone: 'quiet', title: t.change })
    .arrow([[130, 98], [194, 98]])
    .box(198, 42, 184, 112, { title: t.question })
    .line([[384, 98], [444, 98]])
    .arrow([[444, 98], [444, 46], [522, 46]])
    .arrow([[444, 98], [444, 150], [522, 150]])
    .text(482, 37, t.yes, { bold: true })
    .text(482, 171, t.no, { bold: true })
    .box(526, 10, 224, 72, { tone: 'person', title: t.rfc[0], sub: t.rfc[1] })
    .box(526, 114, 224, 72, { tone: 'agent', title: t.build[0], sub: t.build[1] });
}

export function decisionNarrow(t: Chapters['propose']['figure']) {
  return new Sketch(360, 316)
    .box(110, 6, 140, 46, { tone: 'quiet', title: t.change })
    .arrow([[180, 54], [180, 78]])
    .box(72, 82, 216, 96, { title: t.question })
    .line([[180, 180], [180, 206]])
    .arrow([[180, 206], [90, 206], [90, 238]])
    .arrow([[180, 206], [270, 206], [270, 238]])
    .text(78, 226, t.yes, { bold: true, anchor: 'end' })
    .text(282, 226, t.no, { bold: true, anchor: 'start' })
    .box(8, 242, 166, 66, { tone: 'person', title: t.rfc[0], sub: t.rfc[1] })
    .box(186, 242, 166, 66, { tone: 'agent', title: t.build[0], sub: t.build[1] });
}

export function specChange(t: Chapters['approve']['figure'], side: 'before' | 'after') {
  const sketch = panel(244, 'quiet', t[side].title)
    .box(18, 52, 156, 142, { tone: 'plain' })
    .text(30, 76, t.fFile, { anchor: 'start', tone: 'navy', bold: true })
    .box(30, 88, 132, 54, { tone: 'navy', title: t.h1[0], sub: t.h1[1], titleSize: 18, subSize: 15 })
    .box(186, 52, 156, 142, { tone: 'plain' })
    .text(198, 76, t.pending, { anchor: 'start', tone: 'navy', bold: true });
  if (side === 'before') {
    sketch.text(264, 122, t.empty, { tone: 'quiet' });
  } else {
    sketch
      .box(36, 154, 120, 28, { dash: true, title: t.mark, titleSize: 15.5, radius: 6 })
      .box(198, 88, 132, 54, { tone: 'target', title: t.h2[0], sub: t.h2[1], titleSize: 18, subSize: 15 });
  }
  return sketch.text(180, 222, t.tests, { bold: true, size: 18 });
}

export function oneRequest(t: Chapters['approve']['compare']['bad']) {
  const sketch = panel(228, 'fail', t.title).box(18, 56, 206, 80, { tone: 'plain', dash: true });
  t.items.forEach((item, i) => sketch.box(28 + i * 64, 72, 58, 48, { title: item, titleSize: 17 }));
  return sketch
    .arrow([[226, 96], [244, 96]])
    .box(248, 68, 96, 56, { title: t.result, titleSize: 16.5 })
    .text(180, 176, t.note, { tone: 'fail', size: 18 });
}

export function twoRequests(t: Chapters['approve']['compare']['good']) {
  return panel(228, 'good', t.title)
    .box(20, 58, 142, 52, { tone: 'person', title: t.first })
    .text(91, 130, t.firstNote)
    .arrow([[164, 84], [194, 84]])
    .box(198, 58, 142, 52, { tone: 'agent', title: t.second })
    .text(269, 130, t.secondNote)
    .text(180, 176, t.note, { tone: 'good', size: 18 });
}

export function bridgeWide(t: Chapters['build']['figure']) {
  const sketch = new Sketch(760, 286)
    .box(8, 124, 150, 150, { tone: 'navy', title: t.left[0], sub: t.left[1], titleSize: 23, subSize: 17 })
    .box(602, 124, 150, 150, { tone: 'target', title: t.right[0], sub: t.right[1], titleSize: 23, subSize: 17 })
    .face(290, 92, 32, 'agent', [0.24, 0.02, 6])
    .box(219, 26, 142, 32, { title: t.tickets[2], titleSize: 17, radius: 4 });
  for (const i of [0, 1, 2]) {
    sketch.box(163 + i * 146, 126, 142, 32, i < 2 ? { title: t.tickets[i], titleSize: 17, radius: 4 } : { radius: 4, dash: true });
  }
  return sketch
    .arrow([[330, 190], [168, 190]])
    .arrow([[430, 190], [592, 190]])
    .text(380, 196, t.gap, { size: 20, bold: true })
    .line([[168, 224], [592, 224]], { tone: 'good', width: 3 })
    .text(380, 250, t.tests, { tone: 'good', size: 18 });
}

export function bridgeNarrow(t: Chapters['build']['figure']) {
  const sketch = new Sketch(360, 286)
    .box(4, 112, 76, 132, { tone: 'navy', title: t.left[0]?.split(' '), sub: t.left[1], titleSize: 18, subSize: 14.5 })
    .box(280, 112, 76, 132, { tone: 'target', title: t.right[0]?.split(' '), sub: t.right[1], titleSize: 18, subSize: 14.5 })
    .face(150, 84, 28, 'agent', [0.24, 0.02, 6])
    .box(118, 25, 63, 30, { title: t.tickets[2], titleSize: 15, radius: 4 });
  for (const i of [0, 1, 2]) {
    sketch.box(83 + i * 65, 114, 63, 30, i < 2 ? { title: t.tickets[i], titleSize: 15, radius: 4 } : { radius: 4, dash: true });
  }
  return sketch
    .arrow([[146, 180], [88, 180]])
    .arrow([[214, 180], [272, 180]])
    .text(180, 186, t.gap, { size: 18, bold: true })
    .line([[88, 222], [272, 222]], { tone: 'good', width: 3 })
    .text(180, 270, t.tests, { tone: 'good', size: 18 });
}

export function verifyWide(t: Chapters['verify']['figure'], props: Props) {
  return new Sketch(760, 246)
    .box(8, 14, 150, 64, { title: t.target[0], sub: t.target[1] })
    .face(83, 128, 30, 'agent', [0.16, -0.36, 4])
    .box(8, 132, 150, 64, { tone: 'agent', title: t.change[0], sub: t.change[1] })
    .arrow([[160, 46], [194, 46], [194, 92], [232, 92]])
    .arrow([[160, 164], [194, 164], [194, 120], [232, 120]])
    .box(236, 66, 128, 80, { title: t.candidate, titleSize: 21 })
    .arrow([[366, 106], [420, 106]])
    .image(props.tool, 424, 44, 120, 120)
    .text(484, 182, t.tool)
    .arrow([[546, 106], [606, 106]])
    .text(576, 95, t.pass)
    .face(681, 43, 24, 'person', [-0.2, 0.14, -4])
    .box(610, 70, 142, 72, { tone: 'person', title: t.review[0], sub: t.review[1] })
    .arrow([[484, 192], [484, 228], [83, 228], [83, 200]], { tone: 'fail', dash: true })
    .text(288, 219, t.fail.join(' '), { tone: 'fail' });
}

export function verifyNarrow(t: Chapters['verify']['figure'], props: Props) {
  return new Sketch(360, 460)
    .box(8, 36, 164, 60, { title: t.target[0], sub: t.target[1] })
    .face(270, 38, 28, 'agent', [-0.14, -0.38, -4])
    .box(188, 36, 164, 60, { tone: 'agent', title: t.change[0], sub: t.change[1] })
    .arrow([[90, 98], [90, 118], [150, 118], [150, 138]])
    .arrow([[258, 98], [258, 118], [210, 118], [210, 138]])
    .box(112, 142, 136, 62, { title: t.candidate, titleSize: 19 })
    .arrow([[180, 206], [180, 240]])
    .image(props.tool, 120, 242, 116, 116)
    .text(112, 306, t.tool, { anchor: 'end' })
    .arrow([[180, 360], [180, 388]])
    .text(192, 380, t.pass, { anchor: 'start' })
    .face(118, 394, 26, 'person', [0.14, -0.38, 4])
    .box(88, 392, 184, 62, { tone: 'person', title: t.review[0], sub: t.review[1] })
    .arrow([[238, 302], [332, 302], [332, 100]], { tone: 'fail', dash: true })
    .text(324, 232, t.fail, { tone: 'fail', anchor: 'end' });
}
