import type { Alerte, Contexte, Entree, GroupeChemin, Outil, Resultat } from '../../lib/types.ts';
import { comparerTextes, MAX_AFFICHAGE } from './texte.ts';
import { comparerStructures, lire, semblerJson } from './structure.ts';
import type { Lecture } from './structure.ts';

// Limites par champ, jamais sur les deux champs réunis.
// Mesure (scripts/mesurer-comparateur.mjs, deux textes très différents) :
// Chromium affiche le résultat en 2,3 s à 300 Ko par côté, en 5,0 s à 400 Ko
// et en 27 s à 1 Mo, surtout pour mettre en page le champ de texte ; WebKit
// reste sous 1 s jusqu’à 1 Mo. La limite annoncée est celle qui tient partout.
export const TAILLE_TEXTE = 300_000; // 300 Ko par texte ou fichier
export const TAILLE_YAML = 100_000; // 100 Ko par côté pour la vue par chemin, comme le validateur

const COTES = { avant: 'Avant', apres: 'Après' } as const;
type Cote = keyof typeof COTES;

// Alertes du lecteur YAML utiles à une comparaison ; les autres parlent de la
// conversion en JSON (valeur infinie, tag perdu) et n'ont pas leur place ici.
const ALERTES_LECTURE: Record<string, string> = {
  'Clé dupliquée': 'clé dupliquée',
  'Attention : YAML 1.1': 'YAML 1.1',
  'Fusion ignorée': 'fusion ignorée',
};

const octets = (t: string) => new TextEncoder().encode(t).length;
const enKo = (n: number) => `${Math.ceil(n / 1000).toLocaleString('fr-FR')} Ko`;

function tailleTexte(n: number): string {
  const mo = n / 1_000_000;
  return mo >= 1 ? `${mo.toFixed(1).replace('.', ',')} Mo` : enKo(n);
}

// Une ligne « clé: valeur » ou une accolade en tête : le texte a l'air
// structuré, et la vue par chemin manquante doit être expliquée.
const semblerStructure = (t: string) => semblerJson(t) || /^[\w"'./-]+\s*:(\s|$)/m.test(t.slice(0, 4000));

function erreurLecture(cote: Cote, l: Lecture): Alerte {
  const e = l.erreur;
  const titre = e?.ligne ? `Ligne ${e.ligne}, colonne ${e.colonne ?? 1}` : (e?.titre ?? `${l.format} illisible`);
  return {
    niveau: 'danger',
    champ: cote,
    titre,
    message: `${l.format} illisible : ${e?.message ?? 'vérifie la syntaxe.'} La vue par chemin attend deux textes lisibles.`,
  };
}

export const outil: Outil = {
  slug: 'comparateur-textes',
  titre: 'Comparer deux fichiers',
  titreSeo: 'Comparateur de textes et de fichiers (diff YAML, JSON)',
  resume:
    'Compare deux textes ou deux fichiers ligne par ligne, mot par mot, ou par chemin pour le YAML et le JSON. Tout reste dans ton navigateur.',
  chapeau: 'Colle deux textes ou dépose un fichier de chaque côté. Limite : 300 Ko par fichier.',
  famille: 'devops',
  publics: ['P1', 'P2'],
  lecture: true,
  exempleAccueil: 'replicas: 2 → 3',
  champs: [
    {
      type: 'texte',
      nom: 'avant',
      libelle: 'Avant',
      exemple: 'apiVersion: apps/v1\nkind: Deployment\nmetadata: {name: my-app}\nspec:\n  replicas: 2',
      multiligne: true,
      depot: { tailleMax: TAILLE_TEXTE },
    },
    {
      type: 'texte',
      nom: 'apres',
      libelle: 'Après',
      exemple: 'apiVersion: apps/v1\nkind: Deployment\nmetadata: {name: my-app}\nspec:\n  replicas: 3',
      multiligne: true,
      depot: { tailleMax: TAILLE_TEXTE },
      avertissement: "Rien n'est envoyé ni enregistré. Par prudence, colle un exemple plutôt qu'un vrai secret de production.",
    },
  ],
  lies: ['validateur-yaml'],
  async executer(entree: Entree, _ctx: Contexte): Promise<Resultat> {
    const textes: Record<Cote, string> = { avant: entree['avant'] ?? '', apres: entree['apres'] ?? '' };

    for (const cote of ['avant', 'apres'] as const) {
      const n = octets(textes[cote]);
      if (n > TAILLE_TEXTE) {
        return {
          ok: false,
          erreur: {
            champ: cote,
            titre: 'Texte trop lourd',
            message: `${COTES[cote]} fait ${tailleTexte(n)}. Limite : 300 Ko par texte.`,
          },
        };
      }
    }

    const vides = (['avant', 'apres'] as const).filter((c) => textes[c] === '');
    if (vides.length === 2) {
      return { ok: true, sorties: [], alertes: [{ niveau: 'info', titre: 'Rien à comparer', message: 'Ajoute deux textes pour voir les différences.' }] };
    }
    if (vides.length === 1) {
      return {
        ok: true,
        sorties: [],
        alertes: [{ niveau: 'info', titre: 'Rien à comparer', message: `Ajoute un texte dans ${COTES[vides[0]]} pour comparer.` }],
      };
    }
    if (textes.avant === textes.apres) {
      return { ok: true, sorties: [], alertes: [{ niveau: 'succes', titre: 'Textes identiques', message: 'Chaque ligne est la même.' }] };
    }

    const texte = comparerTextes(textes.avant, textes.apres);
    const alertes: Alerte[] = [];
    let chemins: GroupeChemin[] | undefined;
    let cheminsMasques = 0;

    const petits = octets(textes.avant) <= TAILLE_YAML && octets(textes.apres) <= TAILLE_YAML;
    if (petits) {
      const lectures: Record<Cote, Lecture> = { avant: lire(textes.avant), apres: lire(textes.apres) };
      const { avant: la, apres: lb } = lectures;
      if (la.ok && lb.ok && (la.structure || lb.structure)) {
        const s = comparerStructures(la, lb);
        chemins = s.groupes;
        // Même limite d'affichage que les vues par ligne et par mot.
        let reste = MAX_AFFICHAGE;
        for (const g of chemins) {
          if (g.changements.length > reste) {
            cheminsMasques += g.changements.length - reste;
            g.changements = g.changements.slice(0, reste);
          }
          reste -= g.changements.length;
        }
        chemins = chemins.filter((g) => g.etat || g.changements.length > 0);
        for (const cote of ['avant', 'apres'] as const) {
          for (const a of lectures[cote].alertes) {
            const titre = a.titre ? ALERTES_LECTURE[a.titre] : undefined;
            if (titre) alertes.push({ ...a, titre: `${COTES[cote]} : ${titre}` });
          }
        }
        alertes.push(...s.alertes);
        if (s.groupes.length === 0) {
          alertes.unshift({
            niveau: 'succes',
            titre: 'Aucune différence de sens',
            message:
              la.format !== lb.format
                ? `Même sens, formats différents : Avant en ${la.format}, Après en ${lb.format}.`
                : 'Seuls l’ordre des clés ou la mise en forme changent.',
          });
        }
      } else {
        // Illisible d'un côté : l'erreur va sous le bon champ, si l'autre
        // côté (ou ce texte lui-même) a l'air structuré.
        for (const [cote, autre] of [['avant', 'apres'], ['apres', 'avant']] as const) {
          const l = lectures[cote];
          if (!l.ok && (lectures[autre].structure || semblerJson(textes[cote]))) alertes.push(erreurLecture(cote, l));
        }
      }
    } else if (semblerStructure(textes.avant) || semblerStructure(textes.apres)) {
      alertes.push({
        niveau: 'info',
        titre: 'Vue par chemin indisponible',
        message: 'Au-delà de 100 Ko par côté, la vue par chemin n’est pas calculée. Les vues par ligne et par mot restent là.',
      });
    }

    alertes.push(...texte.alertes);
    return {
      ok: true,
      alertes,
      sorties: [
        {
          type: 'differences',
          titre: 'Différences',
          vue: chemins ? 'chemin' : 'ligne',
          ...(chemins ? { chemins } : {}),
          lignes: texte.lignes,
          mots: texte.mots,
          ...(texte.masquees > 0 ? { masquees: texte.masquees } : {}),
          ...(cheminsMasques > 0 ? { cheminsMasques } : {}),
        },
      ],
    };
  },
};
