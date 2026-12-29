import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { outil, chargement, oublierSchemas } from './outil.ts';
import { valider, plusProche } from './validation.ts';
import { resultatVersNœuds, nœudVersHtml } from '../../ui/rendu.ts';
import type { Diagnostic, Resultat } from '../../lib/types.ts';

const fixture = (nom: string) => readFileSync(resolve(import.meta.dirname, 'fixtures/fautifs', nom), 'utf8');
const ctx = { maintenant: new Date('2026-12-29T12:00:00Z'), donnees: {} };
const m138 = await chargement.importer('1.38');
const m137 = await chargement.importer('1.37');

function diagnostics(r: Resultat): { titre: string; resume?: string; liste: Diagnostic[] } {
  if (!r.ok) throw new Error(`échec : ${r.erreur.message}`);
  const s = r.sorties.find((x) => x.type === 'diagnostics');
  if (!s || s.type !== 'diagnostics') throw new Error('pas de diagnostics');
  return { titre: s.titre, resume: s.resume, liste: s.diagnostics };
}
const html = (r: Resultat) => resultatVersNœuds(r).map(nœudVersHtml).join('');

afterEach(() => {
  vi.restoreAllMocks();
  oublierSchemas();
});

describe('validateur-kubernetes : exemple de la page', () => {
  it('replica au lieu de replicas : champ inconnu, ligne 20, colonne 3, chemin et suggestion', async () => {
    const r = await outil.executer({ version: '1.38', manifest: outil.champs[1].exemple }, ctx);
    const d = diagnostics(r);
    const erreur = d.liste.find((x) => x.niveau === 'danger');
    expect(erreur).toMatchObject({
      titre: 'Deployment / my-app',
      statut: 'Erreur : Ligne 20, colonne 3',
      chemin: 'spec.replica',
      message: 'Champ inconnu. Remplace replica par replicas.',
    });
  });

  it('deux documents, un seul fautif : le bon est nommé correct ; la ressource personnalisée est non vérifiée', async () => {
    const d = diagnostics(await outil.executer({ version: '1.38', manifest: outil.champs[1].exemple }, ctx));
    expect(d.titre).toBe('3 documents');
    expect(d.resume).toBe('1 erreur, 1 non vérifiée');
    expect(d.liste.map((x) => [x.titre, x.statut])).toEqual([
      ['Service / my-app', 'Correct'],
      ['Deployment / my-app', 'Erreur : Ligne 20, colonne 3'],
      ['Widget / atelier', 'Non vérifiée'],
    ]);
    expect(d.liste[2].message).toContain('Ressource personnalisée');
  });
});

describe('validateur-kubernetes : mode strict', () => {
  it('champ requis manquant, avec le chemin complet', () => {
    const d = diagnostics(valider(fixture('02-requis-manquant.yaml'), m138));
    expect(d.liste[0]).toMatchObject({ chemin: 'spec.selector', statut: 'Erreur : Ligne 5, colonne 1' });
    expect(d.liste[0].message).toBe('Champ requis manquant. Ajoute spec.selector.');
  });

  it('mauvais type : port "80" refusé, avec le conseil de retirer les guillemets', () => {
    const d = diagnostics(valider(fixture('04-port-texte.yaml'), m138));
    expect(d.liste[0]).toMatchObject({ chemin: 'spec.ports[0].port', statut: 'Erreur : Ligne 9, colonne 11' });
    expect(d.liste[0].message).toBe('Mauvais type. Ce champ attend un entier. Retire les guillemets.');
  });

  it('valeur hors liste : imagePullPolicy', () => {
    const d = diagnostics(valider(fixture('05-valeur-hors-liste.yaml'), m138));
    expect(d.liste[0].chemin).toBe('spec.template.spec.containers[0].imagePullPolicy');
    expect(d.liste[0].message).toBe('Valeur hors liste. Valeurs possibles : Always, IfNotPresent, Never.');
  });

  it('env non quoté : true, 3 et yes (YAML 1.1, comme Kubernetes) sont refusés', () => {
    const d = diagnostics(valider(fixture('06-env-non-quote.yaml'), m138));
    expect(d.liste.map((x) => x.chemin)).toEqual([0, 1, 2].map((i) => `spec.template.spec.containers[0].env[${i}].value`));
    expect(d.liste[0].message).toBe('Mauvais type. Ce champ attend un texte. Mets la valeur entre guillemets.');
  });

  it('texte ou entier (maxSurge: 25%) et quantités (0.5, 500m) acceptés ; true et [256Mi] refusés', () => {
    const a = diagnostics(valider(fixture('11-int-or-string.yaml'), m138)).liste;
    expect(a.map((x) => [x.chemin, x.message])).toEqual([
      ['spec.strategy.rollingUpdate.maxUnavailable', 'Mauvais type. Ce champ attend un texte ou un entier.'],
    ]);
    const b = diagnostics(valider(fixture('12-quantites.yaml'), m138)).liste;
    expect(b.map((x) => [x.chemin, x.message])).toEqual([
      ['spec.template.spec.containers[0].resources.limits.memory', 'Mauvais type. Ce champ attend un texte ou un nombre.'],
    ]);
  });

  it('null explicite : accepté pour un champ facultatif, refusé pour un champ requis', () => {
    const d = diagnostics(valider(fixture('13-null-explicite.yaml'), m138)).liste;
    expect(d.map((x) => [x.chemin, x.message])).toEqual([['spec.selector', 'Mauvais type. Ce champ attend un objet. Ce champ ne peut pas être vide.']]);
  });

  it('suggestion proche, même sans la casse ; aucune suggestion trop lointaine', () => {
    const d = diagnostics(valider(fixture('23-inconnus-imbriques.yaml'), m138)).liste;
    const messages = d.map((x) => `${x.chemin} ${x.message}`);
    expect(messages).toContain('spec.template.spec.containers[0].imagePullPolice Champ inconnu. Remplace imagePullPolice par imagePullPolicy.');
    expect(messages).toContain('spec.template.spec.containers[0].resources.limit Champ inconnu. Remplace limit par limits.');
    expect(messages).toContain('spec.template.spec.containers[0].ports[0].containerport Champ inconnu. Remplace containerport par containerPort.');
    expect(plusProche('zzzzzz', ['replicas', 'selector'])).toBeNull();
  });

  it('clé dupliquée : erreur avec sa ligne', () => {
    const d = diagnostics(valider(fixture('22-cle-dupliquee.yaml'), m138)).liste;
    expect(d[0]).toMatchObject({ chemin: 'metadata.name', statut: 'Erreur : Ligne 5, colonne 3' });
  });

  it('document sans kind, sans apiVersion, ou qui n’est pas un objet : erreur', () => {
    expect(diagnostics(valider(fixture('07-sans-kind.yaml'), m138)).liste[0].message).toBe('Champ kind manquant. Chaque ressource en a besoin.');
    expect(diagnostics(valider(fixture('08-sans-apiversion.yaml'), m138)).liste[0].message).toBe('Champ apiVersion manquant. Chaque ressource en a besoin.');
    expect(diagnostics(valider(fixture('25-pas-un-objet.yaml'), m138)).resume).toBe('2 erreurs');
  });

  it('documents vides ignorés, JSON collé lu comme du YAML', () => {
    expect(diagnostics(valider(fixture('09-documents-vides.yaml'), m138)).titre).toBe('2 documents');
    const json = diagnostics(valider(fixture('10-json.json'), m138)).liste;
    expect(json[0]).toMatchObject({ chemin: 'spec.template.spec.containers[0].port', statut: 'Erreur : Ligne 4, colonne 63' });
  });

  it('status présent et x-kubernetes-preserve-unknown-fields : vérifiés sans faux refus', () => {
    expect(diagnostics(valider(fixture('14-status.yaml'), m138)).liste.map((x) => x.chemin)).toEqual(['status.readyReplicas']);
    expect(diagnostics(valider(fixture('15-preserve-unknown.yaml'), m138)).liste.map((x) => [x.titre, x.statut])).toEqual([
      ['ControllerRevision / rev', 'Correct'],
      ['ControllerRevision / rev-faux', 'Erreur : Ligne 14, colonne 11'],
    ]);
  });
});

describe('validateur-kubernetes : non vérifié n’est pas correct', () => {
  it('CRD et kind: Widget comptés à part', () => {
    const d = diagnostics(valider(fixture('18-crd.yaml'), m138));
    expect(d.resume).toBe('2 non vérifiées');
    expect(d.liste.map((x) => x.statut)).toEqual(['Non vérifiée', 'Non vérifiée']);
    expect(d.liste[0].message).toBe('Le validateur ne vérifie pas les définitions de CRD.');
  });

  it('apiVersion retirée : son propre message, avec la version à utiliser', () => {
    const d = diagnostics(valider(fixture('19-api-retiree.yaml'), m138));
    expect(d.resume).toBe('3 non vérifiées');
    expect(d.liste[0].message).toBe('apiVersion retirée : extensions/v1beta1 n’existe plus pour Deployment en Kubernetes 1.38. Utilise apps/v1.');
    expect(d.liste[1].message).toBe('Type inconnu de Kubernetes 1.38 : PodSecurityPolicy en policy/v1beta1 n’existe pas ou a été retiré.');
    expect(d.liste[2].message).toContain('Type inconnu');
  });
});

describe('validateur-kubernetes : versions', () => {
  it('un champ de 1.38 seulement : refusé en 1.37, accepté en 1.38', async () => {
    const texte = fixture('24-champ-1-38.yaml');
    const r137 = diagnostics(await outil.executer({ version: '1.37', manifest: texte }, ctx));
    const r138 = diagnostics(await outil.executer({ version: '1.38', manifest: texte }, ctx));
    expect(r137.liste[0].message).toBe('Champ inconnu. Retire-le ou vérifie son orthographe.');
    expect(r137.liste[0].chemin).toBe('spec.template.spec.containers[0].hostCgroupNamespace');
    expect(r138.liste.map((x) => x.statut)).toEqual(['Correct']);
    expect(valider(texte, m137)).not.toEqual(valider(texte, m138));
  });

  it('version inconnue : la plus récente', async () => {
    const r = diagnostics(await outil.executer({ version: '9.99', manifest: fixture('24-champ-1-38.yaml') }, ctx));
    expect(r.liste[0].statut).toBe('Correct');
  });
});

describe('validateur-kubernetes : chargement du schéma', () => {
  it('signale le chargement la première fois seulement', async () => {
    const signaler = vi.fn();
    await outil.executer({ version: '1.36', manifest: 'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: a\n' }, { ...ctx, signaler });
    await outil.executer({ version: '1.36', manifest: 'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: b\n' }, { ...ctx, signaler });
    expect(signaler).toHaveBeenCalledTimes(1);
    expect(signaler).toHaveBeenCalledWith('Chargement du schéma Kubernetes 1.36…');
  });

  it('échec du chargement : erreur avec Réessayer, jamais « correct »', async () => {
    vi.spyOn(chargement, 'importer').mockRejectedValue(new TypeError('Failed to fetch dynamically imported module'));
    const r = await outil.executer({ version: '1.38', manifest: fixture('24-champ-1-38.yaml') }, ctx);
    expect(r).toEqual({ ok: false, erreur: { titre: 'Schéma indisponible', message: 'Vérifie ta connexion puis réessaie.', reessayer: true } });
    expect(html(r)).not.toContain('Correct');
  });
});

describe('validateur-kubernetes : sécurité', () => {
  const VALEURS = ['S3cr3t', '5432', '12345678', 'UzNjcjN0', 'Annotation', 'yes'];

  it('aucune valeur de Secret dans le rapport, ni dans Secret, SecretList, List et last-applied-configuration', () => {
    const r = valider(fixture('21-secret.yaml'), m138);
    const d = diagnostics(r);
    expect(d.liste.map((x) => [x.titre, x.chemin])).toEqual([
      ['Secret / base', 'data.nombre'],
      ['Secret / base', 'stringData.port'],
      ['SecretList / sans nom', 'items[0].stringData.actif'],
      ['Secret / dans-list', 'items[0].stringDatas'],
    ]);
    const sortie = JSON.stringify(r) + html(r);
    for (const v of VALEURS) expect(sortie).not.toContain(v);
    expect(html(r)).toContain('Extrait masqué : l’erreur est dans un Secret.');
  });

  it('nom avec <img onerror> : échappé dans le HTML', () => {
    const r = valider(fixture('17-xss.yaml'), m138);
    expect(html(r)).not.toContain('<img');
    expect(html(r)).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('clé __proto__ : champ inconnu, sans polluer les objets', () => {
    const d = diagnostics(valider(fixture('16-proto.yaml'), m138)).liste;
    expect(d.map((x) => x.chemin)).toEqual(['metadata.__proto__']);
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
  });

  it('300 documents : sous la seconde en Node, 301 refusés', () => {
    const doc = 'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: a\ndata:\n  b: c\n';
    const t0 = performance.now();
    const d = diagnostics(valider(Array(300).fill(doc).join('---\n'), m138));
    expect(performance.now() - t0).toBeLessThan(1000);
    expect(d.titre).toBe('300 documents');
    const trop = valider(Array(301).fill(doc).join('---\n'), m138);
    expect(trop.ok).toBe(false);
  });
});
