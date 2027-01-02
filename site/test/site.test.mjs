// Checks the built site in dist/ against the repository it describes.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import GithubSlugger from 'github-slugger';
import { parse } from 'node-html-parser';

const site = fileURLToPath(new URL('..', import.meta.url));
const repo = join(site, '..');
const dist = join(site, 'dist');
const pages = Object.fromEntries(
  [['en', 'index.html'], ['ko', 'ko/index.html']].map(([lang, file]) => [lang, parse(readFileSync(join(dist, file), 'utf8'))]),
);
const DOCS = 'https://github.com/iMUngHee/cycles/blob/main/';

function headingSlugs(markdown) {
  const slugger = new GithubSlugger();
  const prose = markdown.replace(/^```[\s\S]*?^```/gm, '');
  return new Set([...prose.matchAll(/^#{1,6} (.+)$/gm)].map(([, heading]) => slugger.slug(heading.replaceAll('`', ''))));
}

for (const [lang, page] of Object.entries(pages)) {
  test(`${lang}: every link into the documents finds its file and heading`, () => {
    const links = page.querySelectorAll('a').map((a) => a.getAttribute('href')).filter((href) => href.startsWith(DOCS));
    assert.ok(links.length > 30);
    for (const link of links) {
      const [path, anchor] = link.slice(DOCS.length).split('#');
      assert.ok(existsSync(join(repo, path)), `${path} does not exist`);
      if (anchor) assert.ok(headingSlugs(readFileSync(join(repo, path), 'utf8')).has(anchor), `${path} has no heading #${anchor}`);
    }
  });

  test(`${lang}: every link within the site has a target`, () => {
    const ids = new Set(page.querySelectorAll('[id]').map((el) => el.id));
    for (const a of page.querySelectorAll('a')) {
      const href = a.getAttribute('href');
      if (href.startsWith('#')) assert.ok(ids.has(href.slice(1)), `nothing has the id ${href}`);
      if (!href.startsWith('/')) continue;
      assert.match(href, /^\/cycles\//, 'the site is served under /cycles/');
      assert.ok(existsSync(join(dist, href.replace(/^\/cycles\//, ''), 'index.html')), `${href} is not built`);
    }
  });

  test(`${lang}: every image, icon and preview picture is in the build`, () => {
    const local = [
      ...page.querySelectorAll('img').flatMap((img) => [img.getAttribute('src'), ...(img.getAttribute('srcset') ?? '').split(',').map((s) => s.trim().split(' ')[0])]),
      ...page.querySelectorAll('image').map((image) => image.getAttribute('href')),
      page.querySelector('link[rel=icon]').getAttribute('href'),
      new URL(page.querySelector('meta[property="og:image"]').getAttribute('content')).pathname,
    ].filter(Boolean);
    assert.ok(local.length > 20);
    for (const url of local) {
      assert.match(url, /^\/cycles\//);
      assert.ok(statSync(join(dist, url.replace(/^\/cycles\//, ''))).size > 0, url);
    }
  });

  test(`${lang}: pictures have a description unless they are decoration`, () => {
    for (const svg of page.querySelectorAll('svg')) {
      assert.ok(svg.getAttribute('aria-label') || svg.getAttribute('aria-hidden') === 'true');
    }
    for (const img of page.querySelectorAll('img')) assert.notEqual(img.getAttribute('alt'), undefined);
  });
}

test('both languages have the same chapters, rows and list items', () => {
  const shape = (page) =>
    page.querySelectorAll('.chapter').map((chapter) => ({
      id: chapter.id,
      ...Object.fromEntries(['h3', 'tr', 'li', 'dt', 'figure', 'pre', '.docs a'].map((s) => [s, chapter.querySelectorAll(s).length])),
    }));
  assert.equal(pages.en.querySelectorAll('.chapter').length, 12);
  assert.deepEqual(shape(pages.ko), shape(pages.en));
});

test('the quoted model figures are the ones in the repository', () => {
  const figures = pages.en.querySelectorAll('.stats b').map((b) => b.text);
  const broken = readFileSync(join(repo, 'spec/test/model/cases.tsv'), 'utf8').split('\n').filter((line) => line.split('\t')[1] === 'broken');
  const verification = readFileSync(join(repo, 'docs/verification.md'), 'utf8');
  assert.ok(broken.length > 0);
  assert.equal(figures[1], String(broken.length));
  assert.ok(verification.includes(`have ${figures[0].replace(',', '')} states (\`Spec\`)`));
  assert.ok(verification.includes(`Of these, ${figures[2]} came from defects`));
});

test('the link to the Korean original is the one in the README', () => {
  const [, original] = readFileSync(join(repo, 'README.md'), 'utf8').match(/Korean original is \[[^\]]+\]\(([^)]+)\)/);
  assert.ok(pages.ko.querySelector(`.end a[href="${original}"]`), `the Korean page does not link to ${original}`);
});

test('the sample contract is the one in the README', () => {
  const sample = pages.en.querySelector('#promise .code-notes dl').querySelectorAll('dt').map((dt) => dt.text.trim());
  const readme = readFileSync(join(repo, 'README.md'), 'utf8');
  for (const line of sample) assert.ok(readme.includes(line), `the README does not contain: ${line}`);
});
