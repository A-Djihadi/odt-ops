// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import mermaid from 'mermaid';
import { disposer, versMermaid, versSvg, MAX_NŒUDS } from '../../lib/graphe/index.ts';
import { analyser, outil } from './outil.ts';
import { nœudVersHtml, resultatVersNœuds } from '../../ui/rendu.ts';
import type { Graphe, Sortie } from '../../lib/types.ts';
import type { Analyse } from './modele.ts';

const ctx = { maintenant: new Date('2026-12-28T00:00:00Z'), donnees: {} };
const PIEGES = ['"', ']', '-->', '<img src=x onerror=alert(1)>'];

function analyse(texte: string): Analyse {
  const a = analyser(texte);
  if ('ok' in a) throw new Error(JSON.stringify(a));
  return a;
}

describe('brique graphe : exports', () => {
  const g: Graphe = {
    sens: 'LR',
    noeuds: [
      { id: 'pods', titre: 'Pods de api', genre: 'pods', groupe: 'ns:default' },
      { id: 'secret', titre: 'Secret api-env', genre: 'secret', groupe: 'ns:default' },
    ],
    liens: [
      { de: 'pods', vers: 'secret', libelle: 'env' },
      { de: 'pods', vers: 'secret', libelle: 'volumes' },
      { de: 'pods', vers: 'manquante', libelle: 'envFrom', etat: 'casse' },
    ],
    groupes: [{ id: 'ns:default', titre: 'Namespace : default' }],
  };
  const d = disposer(g);
  const svg = versSvg(d);

  it('flèches, libellés et groupes dans le SVG', () => {
    expect(svg).toContain('<marker id="fleche"');
    expect((svg.match(/marker-end="url\(#fleche/g) ?? []).length).toBe(3);
    for (const t of ['env', 'volumes', 'cassé : envFrom', 'Namespace : default']) expect(svg).toContain(`>${t}</text>`);
    expect(svg).toContain('class="groupe"');
  });

  it('lien cassé visible sans la couleur : pointillé et mot « cassé »', () => {
    expect(svg).toMatch(/stroke-dasharray="6 4"[^>]*class="lien casse"/);
    expect(svg).toContain('cassé : envFrom');
  });

  it('cible manquante : nœud « absent », en pointillé ; non compté dans la limite', () => {
    expect(d.noeuds.find((n) => n.id === 'manquante')).toMatchObject({ genre: 'absent', detail: 'absent' });
    expect(svg).toMatch(/class="noeud absent"[^>]*><rect[^>]*stroke-dasharray="5 4"/);
    const plein: Graphe = {
      sens: 'LR',
      noeuds: Array.from({ length: MAX_NŒUDS }, (_, i) => ({ id: `n${i}`, titre: `N${i}`, genre: 'noeud' })),
      liens: [{ de: 'n0', vers: 'absente', etat: 'casse' }],
      groupes: [],
    };
    expect(() => disposer(plein)).not.toThrow();
  });

  it('deux liens entre les mêmes nœuds restent distincts', () => {
    const [env, vol] = d.liens;
    expect(env.etiquette).toBeDefined();
    expect(vol.etiquette).toBeDefined();
    expect(env.etiquette!.y === vol.etiquette!.y && env.etiquette!.x === vol.etiquette!.x).toBe(false);
    const md = versMermaid(g);
    expect(md).toContain('n0 -->|"env"| n1');
    expect(md).toContain('n0 -->|"volumes"| n1');
    expect(md).toContain('n0 -.->|"cassé : envFrom"| n2');
    expect(md).toContain('class n2 absent');
  });
});

describe('noms piégés : du texte partout', () => {
  const nom = (i: number) => `x${PIEGES[i]}y`;
  // Kubernetes refuserait ces noms ; le visualiseur doit quand même les afficher en texte.
  const texte = `apiVersion: v1
kind: Pod
metadata: {name: '${nom(3)}', labels: {app: a}}
spec:
  containers:
  - name: c
    image: x
    envFrom:
    - configMapRef: {name: '${nom(0).replace(/'/g, "''")}'}
    - configMapRef: {name: '${nom(1)}'}
    - secretRef: {name: '${nom(2)}'}
---
apiVersion: v1
kind: Service
metadata: {name: '${nom(2)}'}
spec:
  selector: {app: a}
  ports: [{port: 80}]`;

  it('page, SVG et Mermaid échappés ; Mermaid accepté par le vrai analyseur', async () => {
    const r = await outil.executer({ manifest: texte }, ctx);
    if (!r.ok) throw new Error(JSON.stringify(r.erreur));
    const s = r.sorties[0] as Extract<Sortie, { type: 'infra' }>;
    const page = nœudVersHtml({ b: 'div', e: resultatVersNœuds(r) });
    expect(page).not.toContain('<img');
    expect(page).toContain('&lt;img src=x onerror=alert(1)&gt;');
    const svg = s.exports!.svg;
    expect(svg).not.toContain('<img');
    expect(svg).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(svg).toContain('x&quot;y');
    const md = s.exports!.mermaid;
    expect(md).not.toContain('<img');
    expect(md).toContain('#lt;img src=x onerror=alert(1)#gt;');
    // Aucun nom brut comme identifiant : chaque lien va d'un nX à un nY.
    const liensMd = md.split('\n').filter((l) => l.includes('->'));
    expect(liensMd.length).toBe(4);
    for (const ligne of liensMd) {
      const mots = ligne.trim().split(' ');
      expect([mots[0], mots.at(-1)].every((m) => /^n\d+$/.test(m ?? ''))).toBe(true);
    }
    mermaid.initialize({ securityLevel: 'strict', startOnLoad: false });
    await expect(mermaid.parse(md)).resolves.toBeTruthy();
  });

  it('Mermaid de microservices-demo et de l’exemple acceptés par l’analyseur', async () => {
    mermaid.initialize({ securityLevel: 'strict', startOnLoad: false });
    for (const t of [readFileSync('src/outils/visualiseur-infra/fixtures/microservices-demo.yaml', 'utf8'), outil.champs[0].exemple]) {
      await expect(mermaid.parse(versMermaid(analyse(t).graphe))).resolves.toBeTruthy();
    }
  });
});
