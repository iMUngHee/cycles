import { slug } from 'github-slugger';

const REPO = 'https://github.com/iMUngHee/cycles';
/** The first commit holds the specification as it was first written, in Korean. */
const KOREAN_ORIGINAL = '8cc32fb';

export const repoUrl = REPO;
export const koreanOriginalUrl = `${REPO}/tree/${KOREAN_ORIGINAL}`;

/** Links to a document in the repository, or to one of its headings. */
export function docUrl(name: string, heading?: string) {
  const file = `${REPO}/blob/main/docs/${name}.md`;
  return heading ? `${file}#${slug(heading)}` : file;
}
