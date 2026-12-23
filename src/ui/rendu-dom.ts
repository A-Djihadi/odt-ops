// Sérialiseur DOM du rendu partagé : construit les nœuds avec createElement et
// textContent, sans jamais toucher à innerHTML (interdit par le lint).
import type { Nœud } from './rendu.ts';

export function nœudVersDom(n: Nœud | string): Node {
  if (typeof n === 'string') return document.createTextNode(n);
  const el = document.createElement(n.b);
  for (const [k, v] of Object.entries(n.a ?? {})) el.setAttribute(k, v);
  for (const enfant of n.e ?? []) el.appendChild(nœudVersDom(enfant));
  return el;
}

export function remplacer(conteneur: HTMLElement, nœuds: Nœud[]): void {
  conteneur.replaceChildren(...nœuds.map(nœudVersDom));
}
