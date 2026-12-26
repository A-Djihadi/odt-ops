// Constructeur de pipeline : regroupe le catalogue, les cibles, l'exemple et
// les fonctions pures (appliquer, graphe, generer) du contrat Constructeur<M>
// (ADR-0008, ADR-0009).
import type { Resultat, Graphe } from '../../lib/types.ts';
import type { Pipeline, Action, Appliquer } from './modele.ts';
import { CATALOGUE } from './catalogue.ts';
import type { Bloc } from './catalogue.ts';
import { EXEMPLE } from './exemple.ts';
import { appliquer, graphe } from './appliquer.ts';
import { generer as genererGithub } from './cibles/github.ts';
import { generer as genererGitlab } from './cibles/gitlab.ts';
import { generer as genererAzure } from './cibles/azure.ts';
import { generer as genererJenkins, genererSharedLibrary } from './cibles/jenkins.ts';

export interface Constructeur {
  cibles: { id: string; titre: string; fichier: string }[];
  catalogue: Bloc[];
  exemple: Pipeline;
  appliquer(m: Pipeline, a: Action): Appliquer;
  graphe(m: Pipeline): Graphe;
  generer(m: Pipeline, cible: string): Resultat;
}

const CIBLES = [
  { id: 'github', titre: 'GitHub Actions', fichier: '.github/workflows/ci.yml' },
  { id: 'gitlab', titre: 'GitLab CI', fichier: '.gitlab-ci.yml' },
  { id: 'azure', titre: 'Azure Pipelines', fichier: 'azure-pipelines.yml' },
  { id: 'jenkins', titre: 'Jenkins', fichier: 'Jenkinsfile' },
  { id: 'jenkins-shared-library', titre: 'Jenkins shared library', fichier: 'vars/my-shared-library.groovy' },
];

export function generer(m: Pipeline, cible: string): Resultat {
  if (cible === 'github') return genererGithub(m);
  if (cible === 'gitlab') return genererGitlab(m);
  if (cible === 'azure') return genererAzure(m);
  if (cible === 'jenkins') return genererJenkins(m);
  if (cible === 'jenkins-shared-library') return genererSharedLibrary(m, 'my-shared-library', 'main');
  return { ok: false, erreur: { message: `Cible inconnue : ${cible}.` } };
}

export const constructeur: Constructeur = {
  cibles: CIBLES,
  catalogue: CATALOGUE,
  exemple: EXEMPLE,
  appliquer,
  graphe,
  generer,
};
