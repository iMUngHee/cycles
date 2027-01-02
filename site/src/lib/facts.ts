import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const fromRepo = (path: string) => readFileSync(resolve(process.cwd(), '..', path), 'utf8');

/** Zero counts as missing: each figure is about something that exists. */
function required(found: string | number | undefined, what: string) {
  if (!Number(found)) throw new Error(`The guide quotes ${what}, but the repository no longer states it`);
  return Number(found);
}

/** Figures the guide quotes, read from the repository so that they cannot go stale. */
export function modelFacts() {
  const doc = fromRepo('docs/verification.md');
  const cases = fromRepo('spec/test/model/cases.tsv');
  return {
    states: required(doc.match(/have (\d+) states \(`Spec`\)/)?.[1], 'the number of states'),
    rules: required(cases.split('\n').filter((line) => line.split('\t')[1] === 'broken').length, 'the number of rules removed'),
    found: required(doc.match(/Of these, (\d+) came from defects/)?.[1], 'the number of defects found'),
  };
}
