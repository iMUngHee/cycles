// Draws the link preview pictures from the built pages:
//   CHROME=<path to a Chromium binary> node scripts/make-og.mjs
// Run it after a build when the cover title, the subtitle or the hero changes.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'node-html-parser';
import sharp from 'sharp';

const chrome = process.env.CHROME;
if (!chrome) {
  console.error('usage: CHROME=<path to a Chromium binary> node scripts/make-og.mjs');
  process.exit(2);
}
const site = new URL('../', import.meta.url);
const fonts = new URL('node_modules/@fontsource/', site);
const PAGES = {
  en: { file: 'index.html', css: ['crimson-pro/latin-400.css', 'crimson-pro/latin-700.css', 'patrick-hand/latin-400.css'], family: 'Crimson Pro', size: 82, leading: 1.02 },
  ko: { file: 'ko/index.html', css: ['noto-serif-kr/400.css', 'noto-serif-kr/700.css', 'nanum-pen-script/400.css'], family: 'Noto Serif KR', size: 64, leading: 1.25 },
};

const work = mkdtempSync(join(tmpdir(), 'cycles-og-'));
try {
  for (const [lang, { file, css, family, size, leading }] of Object.entries(PAGES)) {
    const cover = parse(readFileSync(new URL(`dist/${file}`, site), 'utf8')).querySelector('.cover');
    const html = `<!doctype html><html lang="${lang}"><meta charset="utf-8">
${css.map((path) => `<link rel="stylesheet" href="${new URL(path, fonts)}">`).join('\n')}
<link rel="stylesheet" href="${new URL('src/styles/global.css', site)}">
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; padding: 0 40px 0 64px; display: grid; grid-template-columns: 500px 1fr; align-items: center; gap: 24px;
         background: #fff; color: #1a1a1a; font-family: '${family}', serif; word-break: keep-all; overflow: hidden; }
  h1 { font-size: ${size}px; line-height: ${leading}; letter-spacing: -0.01em; }
  h1 em { display: block; font-style: normal; color: #1f3a73; }
  p { margin-top: 28px; font-size: 28px; line-height: 1.4; color: #4b505b; }
  .scene { width: 100%; }
</style>
<div><h1>${cover.querySelector('h1').innerHTML}</h1><p>${cover.querySelector('.subtitle').innerHTML}</p></div>
${cover.querySelector('.scene').outerHTML}</html>`;
    const source = join(work, `${lang}.html`);
    const shot = join(work, `${lang}.png`);
    writeFileSync(source, html);
    execFileSync(chrome, ['--headless', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,630', '--virtual-time-budget=3000', '--allow-file-access-from-files', `--screenshot=${shot}`, source], { stdio: 'ignore' });
    const target = fileURLToPath(new URL(`public/og-${lang}.png`, site));
    const info = await sharp(shot).resize(1200, 630).png({ palette: true, quality: 95, effort: 9 }).toFile(target);
    console.log(`og-${lang}.png ${info.width}x${info.height} ${Math.round(info.size / 1024)} KB`);
  }
} finally {
  rmSync(work, { recursive: true });
}
