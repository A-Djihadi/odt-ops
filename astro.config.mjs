// @ts-check
import { defineConfig } from 'astro/config';
import { SITE_URL } from './src/config.ts';

// https://astro.build/config
export default defineConfig({
  site: SITE_URL,
  build: {
    // The CSP forbids inline styles; Astro must emit stylesheets, never inlined.
    inlineStylesheets: 'never',
  },
  trailingSlash: 'always',
});
