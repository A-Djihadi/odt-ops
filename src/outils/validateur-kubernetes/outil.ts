import { valider } from './validation.ts';
import type { ModuleSchemas } from './validation.ts';
import type { Contexte, Entree, Outil, Resultat } from '../../lib/types.ts';

const TAILLE_MAX = 1_000_000; // 1 Mo : 300 documents tiennent sous 5 s dans le navigateur
export const VERSIONS = ['1.38', '1.37', '1.36'];

// Un module par version, compilé au build (scripts/schemas-kubernetes.mjs).
// Vite en fait un fichier séparé, téléchargé seulement à la première
// validation dans cette version.
const chargeurs = import.meta.glob<ModuleSchemas>('./generes/*.js');
const enMemoire = new Map<string, ModuleSchemas>();

// Remplaçable par les tests : chargement lent, échec réseau.
export const chargement = {
  importer: (version: string): Promise<ModuleSchemas> => {
    const charger = chargeurs[`./generes/${version}.js`];
    if (!charger) return Promise.reject(new Error(`version inconnue : ${version}`));
    return charger();
  },
};

async function schemas(version: string, ctx: Contexte): Promise<ModuleSchemas> {
  const connu = enMemoire.get(version);
  if (connu) return connu;
  ctx.signaler?.(`Chargement du schéma Kubernetes ${version}…`);
  const mod = await chargement.importer(version);
  enMemoire.set(version, mod);
  return mod;
}

export function oublierSchemas(): void {
  enMemoire.clear();
}

const EXEMPLE = `apiVersion: v1
kind: Service
metadata:
  name: my-app
spec:
  selector:
    app.kubernetes.io/name: my-app
  ports:
  - name: http
    port: 80
    targetPort: http
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: my-app
  labels:
    app.kubernetes.io/name: my-app
spec:
  replica: 2
  selector:
    matchLabels:
      app.kubernetes.io/name: my-app
  template:
    metadata:
      labels:
        app.kubernetes.io/name: my-app
    spec:
      containers:
      - name: my-app
        image: ghcr.io/my-org/my-app:1.0.0
        ports:
        - name: http
          containerPort: 8080
---
apiVersion: example.com/v1
kind: Widget
metadata:
  name: atelier
`;

export const outil: Outil = {
  slug: 'validateur-kubernetes',
  titre: 'Valider un manifest Kubernetes',
  titreSeo: 'Validateur de manifest Kubernetes (1.36 à 1.38)',
  resume:
    'Vérifie ton manifest Kubernetes avec le schéma de ta version : champs inconnus, manquants ou du mauvais type, avec la ligne et le chemin. Rien ne quitte ton navigateur.',
  chapeau: 'Vérifie chaque ressource avec le schéma de ta version de Kubernetes.',
  famille: 'devops',
  publics: ['P1', 'P2'],
  lecture: true,
  exempleAccueil: 'replica → replicas',
  champs: [
    { type: 'choix', nom: 'version', libelle: 'Version de Kubernetes', options: VERSIONS, exemple: '1.38' },
    {
      type: 'texte',
      nom: 'manifest',
      libelle: 'Documents YAML',
      exemple: EXEMPLE,
      multiligne: true,
      avertissement: "Rien n'est envoyé ni enregistré. Les valeurs d'un Secret ne sont jamais reprises dans le rapport.",
    },
  ],
  lies: ['validateur-yaml', 'visualiseur-infra'],
  async executer(entree: Entree, ctx: Contexte): Promise<Resultat> {
    const texte = entree['manifest'] ?? '';
    if (new TextEncoder().encode(texte).length > TAILLE_MAX) {
      return { ok: false, erreur: { titre: 'Fichier trop lourd', message: 'Ton manifest dépasse 1 Mo. Sépare-le en plusieurs fichiers.' } };
    }
    const version = VERSIONS.includes(entree['version'] ?? '') ? entree['version'] : VERSIONS[0];
    let mod: ModuleSchemas;
    try {
      mod = await schemas(version, ctx);
    } catch {
      // Jamais « correct » sans schéma : l'échec est une erreur, avec un
      // bouton pour réessayer.
      return {
        ok: false,
        erreur: { titre: 'Schéma indisponible', message: 'Vérifie ta connexion puis réessaie.', reessayer: true },
      };
    }
    return valider(texte, mod);
  },
};
