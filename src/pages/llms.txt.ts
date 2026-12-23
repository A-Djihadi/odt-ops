import { SITE_URL } from '../config.ts';
import { outils, urlOutil } from '../outils/index.ts';
import { parserFiche } from '../lib/fiche.ts';

const fiches = import.meta.glob('../outils/*/fiche.fr.md', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

export function GET() {
  const lignes = [
    '# ODT Ops',
    '',
    '> Boîte à outils DevOps, IA et automatisation, gratuite et en français. Tout se passe dans le navigateur : rien n\u2019est envoyé.',
    '',
  ];
  for (const o of outils) {
    const fiche = parserFiche(fiches[`../outils/${o.slug}/fiche.fr.md`] ?? '');
    const definition = fiche.definition.replace(/\s+/g, ' ').trim();
    lignes.push(`- [${o.titre}](${SITE_URL}${urlOutil(o.slug)}): ${definition}`);
  }
  return new Response(`${lignes.join('\n')}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
