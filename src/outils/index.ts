import type { Outil } from '../lib/types.ts';

// Découverte automatique : un dossier par outil, contenant `outil.ts`
// qui exporte `outil` (ADR-0002). Aucune liste à tenir à la main.
const modules = import.meta.glob<{ outil: Outil }>('./*/outil.ts', { eager: true });

export const outils: Outil[] = Object.values(modules)
  .map((m) => m.outil)
  .sort((a, b) => a.titre.localeCompare(b.titre, 'fr'));

export function outilParSlug(slug: string): Outil | undefined {
  return outils.find((o) => o.slug === slug);
}

export const FAMILLES = {
  devops: 'DevOps',
  ia: 'IA',
  automatisation: 'Automatisation',
} as const;

export type NomFamille = keyof typeof FAMILLES;

export function outilsParFamille(famille: NomFamille): Outil[] {
  return outils.filter((o) => o.famille === famille);
}

export function urlOutil(slug: string): string {
  return `/outils/${slug}/`;
}
