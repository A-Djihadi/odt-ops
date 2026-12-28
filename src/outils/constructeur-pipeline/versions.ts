// Versions, SHA et digests, source unique (ADR-0009). Importé comme JSON pour
// fonctionner à la fois dans les tests Node (vitest) et dans le bundle navigateur.
import versions from '../../../data/catalogue/versions.json';

export interface LangageProfil {
  tache: string;
  entreeVersion: string;
  suffixe: string;
  version: string;
  matrice: string[];
  cachePrefixe: string;
  verrou: string;
  cacheVariable: string;
  cacheDossier: string;
  install: string;
  lint: string;
  tests: string;
  build: string;
  dossier: string;
}

export interface VersionsCatalogue {
  releve: string;
  source: string;
  actions: Record<string, { version: string; sha: string }>;
  conteneurs: Record<string, string>;
  commandes: Record<string, string>;
  plugins: Record<string, string>;
  langages: Record<string, LangageProfil>;
}

export const VERSIONS = versions as VersionsCatalogue;