import { describe, expect, it } from 'vitest';
import { outil, TAILLE_TEXTE, TAILLE_YAML } from './outil.ts';
import type { Alerte, Contexte, Resultat, Sortie } from '../../lib/types.ts';

// Ticket 9 : comparateur de textes et de fichiers. Chaque critère du ticket a
// son test ici ; le dépôt de fichier et l'absence de requête réseau sont
// prouvés dans tests/comparateur.spec.ts.

const ctx: Contexte = { maintenant: new Date('2026-12-22T18:00:00+01:00'), donnees: {} };

type Diff = Extract<Sortie, { type: 'differences' }>;

async function comparer(avant: string, apres: string): Promise<{ r: Resultat; diff?: Diff; alertes: Alerte[] }> {
  const r = await outil.executer({ avant, apres }, ctx);
  if (!r.ok) return { r, alertes: [] };
  const diff = r.sorties.find((s): s is Diff => s.type === 'differences');
  return { r, diff, alertes: r.alertes };
}

const titres = (alertes: Alerte[]) => alertes.map((a) => a.titre);

const deploiement = (replicas: string) =>
  `apiVersion: apps/v1\nkind: Deployment\nmetadata: {name: my-app}\nspec:\n  replicas: ${replicas}\n`;

describe('comparateur-textes : par ligne et par mot', () => {
  it('différences par ligne : signe, numéro et texte de chaque ligne', async () => {
    const { diff } = await comparer('un\ndeux\ntrois\n', 'un\nDEUX\ntrois\n');
    expect(diff?.lignes).toEqual([
      { signe: '−', numero: 2, texte: 'deux' },
      { signe: '+', numero: 2, texte: 'DEUX' },
    ]);
  });

  it('différences par mot : seul le mot changé est marqué', async () => {
    const { diff } = await comparer('le chat dort\n', 'le chien dort\n');
    expect(diff?.mots).toHaveLength(1);
    const morceaux = diff!.mots[0].morceaux;
    expect(morceaux.filter((m) => m.marque === 'retrait').map((m) => m.texte)).toEqual(['chat']);
    expect(morceaux.filter((m) => m.marque === 'ajout').map((m) => m.texte)).toEqual(['chien']);
    expect(morceaux.map((m) => (m.marque === 'ajout' ? '' : m.texte)).join('')).toBe('le chat dort');
  });

  it('du texte libre ouvre la vue par ligne, sans vue par chemin', async () => {
    const { diff } = await comparer('Bonjour le monde.\n', 'Bonsoir le monde.\n');
    expect(diff?.vue).toBe('ligne');
    expect(diff?.chemins).toBeUndefined();
  });

  it('CRLF signalé, sans fausse différence sur chaque ligne', async () => {
    const { diff, alertes } = await comparer('a\r\nb\r\n', 'a\nb\n');
    const crlf = alertes.find((a) => a.titre === 'Fins de ligne différentes');
    expect(crlf?.message).toBe('Avant : CRLF. Après : LF.');
    expect(diff?.lignes).toEqual([]);
  });

  it('textes identiques annoncés comme tels', async () => {
    const { r, diff, alertes } = await comparer('a: 1\n', 'a: 1\n');
    expect(r.ok).toBe(true);
    expect(diff).toBeUndefined();
    expect(alertes).toEqual([{ niveau: 'succes', titre: 'Textes identiques', message: 'Chaque ligne est la même.' }]);
  });

  it('un côté vide : rien à comparer, sans erreur', async () => {
    const { diff, alertes } = await comparer('a\n', '');
    expect(diff).toBeUndefined();
    expect(alertes[0].message).toBe('Ajoute un texte dans Après pour comparer.');
  });

  it('retour final absent, espace en fin de ligne, BOM et accents décomposés signalés', async () => {
    expect(titres((await comparer('a\nb\n', 'a\nb')).alertes)).toContain('Retour final');
    const espaces = await comparer('a\nb\n', 'a \nb\n');
    expect(titres(espaces.alertes)).toContain('Espaces en fin de ligne');
    expect(espaces.diff?.lignes[1].texte).toBe('a·');
    expect(titres((await comparer('\uFEFFa\n', 'a\n')).alertes)).toContain('Marque BOM');
    const accents = await comparer('café\n', 'cafe\u0301\n');
    expect(titres(accents.alertes)).toContain('Accents encodés différemment');
  });

  it('ligne de 50 000 caractères : un résultat, sans arrêt', async () => {
    const longue = 'mot '.repeat(12_500);
    const debut = performance.now();
    const { diff } = await comparer(`${longue}\n`, `${longue}fin\n`);
    expect(performance.now() - debut).toBeLessThan(2000);
    expect(diff?.mots[0].morceaux.filter((m) => m.marque === 'ajout').map((m) => m.texte)).toEqual(['fin']);
  });
});

describe('comparateur-textes : limites', () => {
  it('compte la taille par champ, pas sur les deux réunis', async () => {
    const moitie = 'x'.repeat(Math.floor(TAILLE_TEXTE * 0.6));
    const ok = await comparer(moitie, `${moitie}y`);
    expect(ok.r.ok).toBe(true);
    const trop = await comparer('a', 'x'.repeat(TAILLE_TEXTE + 1));
    expect(trop.r.ok).toBe(false);
    if (!trop.r.ok) {
      expect(trop.r.erreur.champ).toBe('apres');
      expect(trop.r.erreur.titre).toBe('Texte trop lourd');
    }
  });

  it('vue par chemin bornée à l’affichage : la suite est comptée, pas montrée', async () => {
    const cotes = (v: string) => Array.from({ length: 1500 }, (_, i) => `k${i}: ${v}`).join('\n');
    const { diff } = await comparer(cotes('a'), cotes('b'));
    const montres = diff!.chemins!.reduce((n, g) => n + g.changements.length, 0);
    expect(montres).toBe(1000);
    expect(diff?.cheminsMasques).toBe(500);
    expect(diff?.chemins?.[0].titre).toBe('1500 modifications');
    expect(diff?.masquees).toBe(2000);
  });

  it('YAML au-delà de la limite par côté : vue par ligne seulement, et c’est dit', async () => {
    let gros = '';
    for (let i = 0; gros.length <= TAILLE_YAML; i++) gros += `cle${i}: valeur\n`;
    const { diff, alertes } = await comparer(gros, `${gros}fin: oui\n`);
    expect(diff?.chemins).toBeUndefined();
    expect(titres(alertes)).toContain('Vue par chemin indisponible');
  });
});

describe('comparateur-textes : YAML et JSON', () => {
  it('mêmes clés dans un autre ordre : aucune différence de sens', async () => {
    const { diff, alertes } = await comparer('a: 1\nb: 2\n', 'b: 2\na: 1\n');
    expect(titres(alertes)).toContain('Aucune différence de sens');
    expect(diff?.chemins).toEqual([]);
    expect(diff?.lignes.length).toBeGreaterThan(0);
  });

  it('spec.replicas de 2 à 3 : une ligne, avec le chemin et les deux valeurs', async () => {
    const { diff } = await comparer(deploiement('2'), deploiement('3'));
    expect(diff?.vue).toBe('chemin');
    expect(diff?.chemins).toEqual([
      { titre: '1 modification', detail: 'Deployment / my-app', changements: [{ chemin: 'spec.replicas', avant: '2', apres: '3' }] },
    ]);
  });

  it('documents Kubernetes rapprochés par apiVersion, kind, namespace et name, pas par position', async () => {
    const svc = (port: number) => `apiVersion: v1\nkind: Service\nmetadata: {name: my-app}\nspec: {ports: [{port: ${port}}]}\n`;
    const avant = `${deploiement('2')}---\n${svc(80)}`;
    const apres = `${svc(80)}---\n${deploiement('2')}`;
    const memeSens = await comparer(avant, apres);
    expect(memeSens.diff?.chemins).toEqual([]);
    expect(titres(memeSens.alertes)).toContain('Aucune différence de sens');

    const ajoute = await comparer(deploiement('2'), `${deploiement('2')}---\n${svc(80)}`);
    expect(ajoute.diff?.chemins).toEqual([
      { titre: 'Document ajouté', detail: 'Service / my-app', etat: 'ajoute', changements: [] },
    ]);
  });

  it('doublon de ressource Kubernetes : signalé', async () => {
    const svc = 'apiVersion: v1\nkind: Service\nmetadata: {name: my-app, namespace: default}\n';
    const { alertes } = await comparer(`${svc}---\n${svc}`, svc);
    const doublon = alertes.find((a) => a.titre === 'Doublon');
    expect(doublon?.niveau).toBe('danger');
    expect(doublon?.message).toBe('Avant : deux Service v1 portent le nom my-app dans default. Renomme l’un des deux.');
  });

  it('une liste réordonnée est une différence, et le résultat l’explique', async () => {
    const { diff, alertes } = await comparer('ports: [80, 443]\n', 'ports: [443, 80]\n');
    expect(diff?.chemins?.[0].changements).toEqual([
      { chemin: 'ports[0]', avant: '80', apres: '443' },
      { chemin: 'ports[1]', avant: '443', apres: '80' },
    ]);
    expect(alertes.find((a) => a.titre === 'Liste réordonnée')?.message).toContain('ports');
  });

  it('1 et "1" sont différents ; 1 et 1.0 aussi', async () => {
    const texte = await comparer('a: 1\n', 'a: "1"\n');
    expect(texte.diff?.chemins?.[0].changements).toEqual([{ chemin: 'a', avant: '1', apres: '"1"' }]);
    const flottant = await comparer('a: 1\n', 'a: 1.0\n');
    expect(flottant.diff?.chemins?.[0].changements).toEqual([{ chemin: 'a', avant: '1', apres: '1.0' }]);
  });

  it('fichier YAML contre JSON équivalent : aucune différence de sens, formats différents', async () => {
    const json = JSON.stringify({ apiVersion: 'apps/v1', kind: 'Deployment', metadata: { name: 'my-app' }, spec: { replicas: 2 } }, null, '\t');
    const { diff, alertes } = await comparer(deploiement('2'), json);
    expect(diff?.chemins).toEqual([]);
    const memeSens = alertes.find((a) => a.titre === 'Aucune différence de sens');
    expect(memeSens?.message).toBe('Même sens, formats différents : Avant en YAML, Après en JSON.');
  });

  it('null contre clé absente, clé avec un point ou une barre, grand entier', async () => {
    const nul = await comparer('a: null\nb: 1\n', 'b: 1\n');
    expect(nul.diff?.chemins?.[0].changements).toEqual([{ chemin: 'a', avant: 'null' }]);
    const cles = await comparer('metadata:\n  labels:\n    app.kubernetes.io/name: a\n', 'metadata:\n  labels:\n    app.kubernetes.io/name: b\n');
    expect(cles.diff?.chemins?.[0].changements[0].chemin).toBe('metadata.labels["app.kubernetes.io/name"]');
    const grand = await comparer('n: 12345678901234567890\n', 'n: 12345678901234567891\n');
    expect(grand.diff?.chemins?.[0].changements).toEqual([
      { chemin: 'n', avant: '12345678901234567890', apres: '12345678901234567891' },
    ]);
  });

  it('YAML illisible d’un seul côté : erreur sur ce champ, vue par ligne gardée', async () => {
    const { diff, alertes } = await comparer(deploiement('2'), 'app:\n  name: web\n port: 80\n');
    const erreur = alertes.find((a) => a.champ === 'apres');
    expect(erreur?.niveau).toBe('danger');
    expect(erreur?.titre).toBe('Ligne 3, colonne 2');
    expect(erreur?.message).toContain('YAML illisible');
    expect(diff?.vue).toBe('ligne');
    expect(diff?.chemins).toBeUndefined();
  });

  it('alias résolus et clé dupliquée signalée', async () => {
    const alias = await comparer('base: &b {cpu: 1}\nweb: *b\n', 'base: {cpu: 1}\nweb: {cpu: 1}\n');
    expect(alias.diff?.chemins).toEqual([]);
    const doublon = await comparer('a: 1\na: 2\n', 'a: 2\n');
    expect(titres(doublon.alertes)).toContain('Avant : clé dupliquée');
  });

  it('Secret : valeurs de data masquées dans la vue par chemin', async () => {
    const secret = (v: string) => `apiVersion: v1\nkind: Secret\nmetadata: {name: api-env}\ndata:\n  password: ${v}\n`;
    const { diff } = await comparer(secret('YWJj'), secret('ZGVm'));
    expect(diff?.chemins?.[0].changements).toEqual([
      { chemin: 'data.password', avant: 'valeur masquée', apres: 'valeur masquée', masque: true },
    ]);
    expect(JSON.stringify(diff?.chemins)).not.toContain('YWJj');
  });

  const secretEnLigne = (v: string) => `{apiVersion: v1, kind: Secret, metadata: {name: s}, data: {pw: ${v}}, stringData: {k: clair${v}}}`;

  it('Secret dans une List (kubectl get -o yaml) : valeurs masquées', async () => {
    const liste = (v: string) => `apiVersion: v1\nkind: List\nitems:\n- ${secretEnLigne(v)}\n`;
    const { diff } = await comparer(liste('AAAA'), liste('BBBB'));
    const json = JSON.stringify(diff?.chemins);
    expect(json).not.toMatch(/AAAA|BBBB/);
    expect(json).toContain('items[0].data.pw');
  });

  it('Secret : annotation last-applied-configuration masquée', async () => {
    const s = (v: string) =>
      JSON.stringify({
        apiVersion: 'v1',
        kind: 'Secret',
        metadata: { name: 's', annotations: { 'kubectl.kubernetes.io/last-applied-configuration': JSON.stringify({ data: { pw: v } }) } },
        data: { pw: v },
      });
    const { diff } = await comparer(s('SECRETA'), s('SECRETB'));
    expect(JSON.stringify(diff?.chemins)).not.toMatch(/SECRET[AB]/);
    expect(diff?.chemins?.[0].changements.every((c) => c.masque)).toBe(true);
  });

  it('Secret contre ConfigMap sans nom : un seul côté Secret suffit à masquer', async () => {
    const { diff } = await comparer('kind: Secret\ndata: {pw: AAA}\n', 'kind: ConfigMap\ndata: {pw: AAB}\n');
    expect(JSON.stringify(diff?.chemins)).not.toMatch(/AAA|AAB/);
  });
});
