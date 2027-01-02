import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://imunghee.github.io',
  base: '/cycles',
  trailingSlash: 'always',
  compressHTML: true,
  build: { assets: 'assets' },
});
