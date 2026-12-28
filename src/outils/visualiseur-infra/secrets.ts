// Valeurs secrètes retirées AVANT la construction du graphe : rien de ce qui
// suit (page, lecture texte, SVG, PNG, Mermaid) ne peut donc les afficher.
import { estObj, liste } from './modele.ts';
import type { Obj } from './modele.ts';

export const ANNOTATION_APPLIQUEE = 'kubectl.kubernetes.io/last-applied-configuration';

// `kind: List` et les listes typées (`SecretList`, `ConfigMapList`) sont
// dépliées. Un élément sans `kind` prend celui de sa liste : `SecretList`
// donne des Secrets, même si l'élément ne le dit pas.
export function deplier(docs: unknown[]): Obj[] {
  const sortie: Obj[] = [];
  const visiter = (doc: unknown, kindParDefaut?: string, apiParDefaut?: unknown) => {
    if (!estObj(doc)) return;
    let r = doc;
    if (r.kind === undefined && kindParDefaut) r = { ...r, kind: kindParDefaut, apiVersion: r.apiVersion ?? apiParDefaut };
    const kind = typeof r.kind === 'string' ? r.kind : '';
    if (/List$/.test(kind) && Array.isArray(r.items)) {
      const type = kind === 'List' ? undefined : kind.slice(0, -'List'.length);
      for (const item of liste(r.items)) visiter(item, type, r.apiVersion);
      return;
    }
    sortie.push(r);
  };
  for (const doc of docs) visiter(doc);
  return sortie;
}

// Copie de la ressource sans valeur secrète : `data` et `stringData` d'un
// Secret, et l'annotation `last-applied-configuration` de toute ressource
// (elle recopie l'objet entier, valeurs comprises).
export function retirerSecrets(r: Obj): Obj {
  const copie: Obj = { ...r };
  if (copie.kind === 'Secret') {
    delete copie.data;
    delete copie.stringData;
  }
  if (estObj(copie.metadata) && estObj(copie.metadata.annotations)) {
    const annotations = { ...copie.metadata.annotations };
    delete annotations[ANNOTATION_APPLIQUEE];
    copie.metadata = { ...copie.metadata, annotations };
  }
  return copie;
}

// Compose : les variables d'environnement (souvent des mots de passe) sont
// retirées de chaque service avant le graphe.
export function retirerEnvironnement(services: Obj): Obj {
  const copie: Obj = {};
  for (const [nom, s] of Object.entries(services)) {
    if (!estObj(s)) {
      copie[nom] = s;
      continue;
    }
    const { environment: _e, ...reste } = s;
    copie[nom] = reste;
  }
  return copie;
}
