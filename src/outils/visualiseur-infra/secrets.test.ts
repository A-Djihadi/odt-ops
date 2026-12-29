import { describe, expect, it } from 'vitest';
import { outil } from './outil.ts';
import { nœudVersHtml, resultatVersNœuds } from '../../ui/rendu.ts';
import { lireYaml } from '../../lib/yaml.ts';
import { deplier, retirerEnvironnement, retirerSecrets } from './secrets.ts';
import type { Resultat, Sortie } from '../../lib/types.ts';

const ctx = { maintenant: new Date('2026-12-28T00:00:00Z'), donnees: {} };
const VALEURS = ['c2VjcmV0LWRhdGE=', 'mot-de-passe-clair', 'jeton-annotation', 'liste-secrete', 'sans-kind-secret', 'compose-pass', 'compose-liste'];

// Un pod qui utilise chaque Secret, pour qu'ils soient tous dessinés.
const pod = `apiVersion: v1
kind: Pod
metadata: {name: app}
spec:
  containers:
  - name: c
    image: x
    envFrom:
    - secretRef: {name: s-data}
    - secretRef: {name: s-liste}
    - secretRef: {name: s-sans-kind}`;

const manifeste = `${pod}
---
apiVersion: v1
kind: Secret
metadata:
  name: s-data
  annotations:
    kubectl.kubernetes.io/last-applied-configuration: '{"data":{"jeton":"jeton-annotation"}}'
data: {cle: c2VjcmV0LWRhdGE=}
stringData: {mdp: mot-de-passe-clair}
---
apiVersion: v1
kind: List
items:
- apiVersion: v1
  kind: Secret
  metadata: {name: s-liste}
  stringData: {v: liste-secrete}
---
apiVersion: v1
kind: SecretList
items:
- metadata: {name: s-sans-kind}
  data: {v: sans-kind-secret}`;

const compose = `services:
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: compose-pass
  api:
    image: api
    environment: [TOKEN=compose-liste]
    depends_on: [db]`;

async function sortie(texte: string): Promise<{ r: Resultat; s: Extract<Sortie, { type: 'infra' }> }> {
  const r = await outil.executer({ manifest: texte }, ctx);
  if (!r.ok) throw new Error(JSON.stringify(r.erreur));
  return { r, s: r.sorties[0] as Extract<Sortie, { type: 'infra' }> };
}

describe('valeurs des Secrets retirées avant le graphe', () => {
  for (const [nom, texte] of [
    ['Kubernetes : data, stringData, List, SecretList sans kind, annotation last-applied', manifeste],
    ['Compose : environment en objet et en liste', compose],
  ] as const) {
    it(`${nom} : absentes de la page, du SVG (source du PNG) et de Mermaid`, async () => {
      const { r, s } = await sortie(texte);
      const page = nœudVersHtml({ b: 'div', e: resultatVersNœuds(r) });
      const exports = [s.exports?.svg ?? '', s.exports?.mermaid ?? ''];
      for (const v of VALEURS) {
        expect(page).not.toContain(v);
        expect(JSON.stringify(s)).not.toContain(v);
        for (const e of exports) expect(e).not.toContain(v);
      }
    });
  }

  it('les ressources lues par le modèle ne portent plus aucune valeur (avant toute construction)', () => {
    const l = lireYaml(manifeste);
    const ressources = deplier(l.valeur as unknown[]).map(retirerSecrets);
    expect(ressources.map((r) => r.kind)).toEqual(['Pod', 'Secret', 'Secret', 'Secret']);
    const c = lireYaml(compose).valeur as { services: Record<string, unknown> };
    const lu = JSON.stringify([ressources, retirerEnvironnement(c.services)]);
    for (const v of VALEURS) expect(lu).not.toContain(v);
  });

  it('les Secrets restent dessinés par leur nom, SecretList comprise', async () => {
    const { s } = await sortie(manifeste);
    expect(s.groupes[0].sections[0].deps.map((d) => [d.type, d.nom, d.etat])).toEqual([
      ['Secret', 's-data', 'présent'],
      ['Secret', 's-liste', 'présent'],
      ['Secret', 's-sans-kind', 'présent'],
    ]);
  });
});
