// Guides publiés (ticket 15). Un guide existe quand son fichier est dans
// `src/guides/` ; un lien vers un guide absent n'est jamais affiché. La règle
// de relecture (date obligatoire) arrive avec le registre des guides.
const fichiers = import.meta.glob('../guides/**/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export function guidePublie(chemin: string, sources: Record<string, string> = fichiers): boolean {
  return Object.keys(sources).some((f) => f.replace(/^\.\.\/guides\//, '').replace(/(\.fr)?\.md$/, '') === chemin);
}

export function urlGuide(chemin: string): string {
  return `/guides/${chemin}/`;
}
