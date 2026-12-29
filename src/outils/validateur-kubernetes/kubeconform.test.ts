// Juge extérieur (ticket 14) : même verdict que `kubeconform -strict` pour
// chaque document du corpus, dans les trois versions. La sortie de
// kubeconform est enregistrée par scripts/kubeconform.sh (Docker, même
// commit de schémas que data/kubernetes/). Chaque écart est listé et expliqué.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyser } from './validation.ts';
import type { ModuleSchemas } from './validation.ts';
import { chargement } from './outil.ts';

const racine = resolve(import.meta.dirname, '../../..');
const MODULES: Record<string, ModuleSchemas> = {
  '1.36': await chargement.importer('1.36'),
  '1.37': await chargement.importer('1.37'),
  '1.38': await chargement.importer('1.38'),
};

interface Ressource {
  filename: string;
  kind: string;
  name: string;
  status: string;
}
const juge = JSON.parse(readFileSync(resolve(import.meta.dirname, 'fixtures/kubeconform.json'), 'utf8')) as Record<
  string,
  { resources: Ressource[] }
>;

const ETAT: Record<string, string> = {
  statusValid: 'correct',
  statusInvalid: 'erreur',
  statusError: 'erreur',
  statusSkipped: 'non-verifie',
};

// Écarts voulus : le validateur est plus strict que kubeconform, jamais moins.
// Clé : fichier|kind|nom. Valeur : verdict du validateur et raison.
const ECARTS: Record<string, { etat: string; raison: string }> = {
  '05-valeur-hors-liste.yaml|Deployment|web': {
    etat: 'erreur',
    raison:
      "imagePullPolicy: Sometimes. L'OpenAPI v2 ne liste pas les valeurs permises, kubeconform accepte ; le serveur d'API refuse. Le validateur ajoute cette liste (scripts/schemas-kubernetes.mjs, LISTES).",
  },
};

const fichiers = [...new Set(Object.values(juge).flatMap((v) => v.resources.map((r) => r.filename)))].sort();

describe('kubeconform -strict, document par document', () => {
  it('le corpus compte au moins 20 manifests fautifs et les trois références', () => {
    expect(fichiers.filter((f) => f.includes('/fautifs/')).length).toBeGreaterThanOrEqual(20);
    expect(fichiers).toContain('src/outils/visualiseur-infra/fixtures/microservices-demo.yaml');
    expect(fichiers).toContain('docs/references/application.k8s.yaml');
    expect(fichiers).toContain('src/outils/visualiseur-infra/exemple.yaml');
  });

  for (const version of Object.keys(MODULES)) {
    it(`même verdict que kubeconform en ${version}, écarts expliqués`, () => {
      let compares = 0;
      const ecartsVus: string[] = [];
      for (const fichier of fichiers) {
        const attendus = juge[version].resources
          .filter((r) => r.filename === fichier && r.status in ETAT)
          .map((r) => `${r.kind}|${r.name}|${ETAT[r.status]}`)
          .sort();
        const analyse = analyser(readFileSync(resolve(racine, fichier), 'utf8'), MODULES[version]);
        if (!analyse.ok) throw new Error(`${fichier} : non analysé`);
        const nomCourt = fichier.split('/').pop();
        const obtenus = analyse.verdicts
          .map((v) => {
            const ecart = ECARTS[`${nomCourt}|${v.kind}|${v.nom}`];
            if (ecart && v.etat === ecart.etat) {
              ecartsVus.push(`${version} ${nomCourt} ${v.kind}/${v.nom}`);
              // Verdict de kubeconform pour ce document, pour comparer le reste.
              const kc = juge[version].resources.find((r) => r.filename === fichier && r.kind === v.kind && r.name === v.nom);
              return `${v.kind}|${v.nom}|${kc ? ETAT[kc.status] : v.etat}`;
            }
            return `${v.kind}|${v.nom}|${v.etat}`;
          })
          .sort();
        expect(obtenus, fichier).toEqual(attendus);
        compares += attendus.length;
      }
      expect(ecartsVus).toEqual([`${version} 05-valeur-hors-liste.yaml Deployment/web`]);
      expect(compares).toBeGreaterThan(60);
    });
  }
});
