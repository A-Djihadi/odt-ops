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
  vite: {
    build: {
      // La CSP interdit tout script en ligne : ne jamais insérer de JS dans le
      // HTML (Astro insère par défaut les petits scripts en ligne).
      assetsInlineLimit: 0,
    },
    // Worker en module ES : les validateurs Kubernetes restent des fichiers
    // séparés, chargés à la demande pour la seule version choisie.
    worker: { format: 'es' },
  },
});
