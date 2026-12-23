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
    '> ODT Ops propose des outils DevOps gratuits en français. Le navigateur traite les saisies sans les envoyer au serveur.',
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
