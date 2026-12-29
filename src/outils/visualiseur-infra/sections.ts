// Du graphe au rendu de la page : une section par application. Chaque
// dépendance part des pods (ou du service Compose), une ligne par lien :
// moyen, type, nom et état. Les Services sans pod, les Ingress vers un Service
// absent et les ressources isolées ont aussi leur section.
import type { DependanceInfra, EtapeInfra, GroupeInfra, SectionInfra } from '../../lib/types.ts';
import { pluriel } from './kubernetes.ts';
import type { Analyse, GrapheInfra, LienInfra, NoeudInfra } from './modele.ts';

const SOURCES = new Set(['pods', 'conteneur']);
const ISOLABLES: Record<string, { feminin: boolean; raison: string }> = {
  configmap: { feminin: true, raison: 'Aucun pod ne la référence' },
  secret: { feminin: false, raison: 'Aucun pod ne le référence' },
  pvc: { feminin: false, raison: 'Aucun pod ne le monte' },
  volume: { feminin: false, raison: 'Aucun service ne le monte' },
  reseau: { feminin: false, raison: 'Aucun service ne s’y connecte' },
};

const uniques = <T>(t: T[]) => [...new Set(t)];

function etat(l: LienInfra, cible: NoeudInfra): { etat: string; casse: boolean } {
  const feminin = cible.type === 'ConfigMap';
  if (cible.genre === 'absent') {
    let texte = feminin ? 'absente' : 'absent';
    if (l.facultatif) texte += feminin ? ', facultative' : ', facultatif';
    return { etat: texte, casse: l.etat === 'casse' };
  }
  if (cible.type === 'Volume ou dossier') return { etat: 'selon la variable', casse: false };
  if (cible.genre === 'dossier') return { etat: 'sur l’hôte', casse: false };
  return { etat: feminin ? 'présente' : 'présent', casse: l.etat === 'casse' };
}

// Texte d'une flèche entre une rangée de nœuds et la suivante. Avec
// plusieurs Services, chaque port dit à quel Service il appartient.
function texteFleche(liens: LienInfra[], nomDe: (l: LienInfra) => string, plusieurs: boolean): string {
  const textes = uniques(liens.map((l) => l.port ?? l.libelle ?? '').filter(Boolean));
  if (!plusieurs) return textes.join(', ');
  const sources = uniques(liens.map(nomDe));
  if (textes.length === 1 && sources.length > 1) {
    return `${sources.length === 2 ? 'Les deux visent' : `Les ${sources.length} visent`} ${textes[0]}`;
  }
  return uniques(liens.map((l) => `${nomDe(l)} : ${l.port ?? l.libelle ?? ''}`)).join(' ; ');
}

export function sections(a: Analyse): GroupeInfra[] {
  const g = a.graphe;
  const parId = new Map(g.noeuds.map((n) => [n.id, n]));
  const entrants = (id: string) => g.liens.filter((l) => l.vers === id);
  const sortants = (id: string) => g.liens.filter((l) => l.de === id);
  const genre = (id: string) => parId.get(id)?.genre;
  const places = new Set<string>();
  const plusieursGroupes = g.groupes.length + a.nonDessinees.filter((n) => !g.groupes.some((gr) => `dans ${gr.id.slice(3)}` === n.groupe)).length > 1;

  const rangeeIngress = (liensIngress: LienInfra[]): EtapeInfra => ({
    noeuds: uniques(liensIngress.map((l) => l.de)).map((id) => ({
      titre: 'Ingress',
      detail: uniques(liensIngress.filter((l) => l.de === id).map((l) => l.route ?? '')).join(', '),
    })),
  });

  const groupes: GroupeInfra[] = g.groupes.map((groupe) => {
    const noeuds = g.noeuds.filter((n) => n.groupe === groupe.id);
    const liste: SectionInfra[] = [];

    // Une section par ensemble de pods (ou service Compose).
    for (const p of noeuds.filter((n) => SOURCES.has(n.genre))) {
      places.add(p.id);
      const etapes: EtapeInfra[] = [];
      const versPods = entrants(p.id).filter((l) => genre(l.de) === 'service');
      const services = uniques(versPods.map((l) => l.de));
      const versServices = g.liens.filter((l) => services.includes(l.vers) && genre(l.de) === 'ingress');
      const nom = (id: string) => parId.get(id)?.nom ?? id;
      if (versServices.length) {
        versServices.forEach((l) => places.add(l.de));
        etapes.push(rangeeIngress(versServices));
        etapes.push({
          // Avec plusieurs Services, chaque port dit quel Service il vise.
          lien:
            services.length > 1
              ? uniques(versServices.map((l) => `${l.port} vers ${nom(l.vers)}`)).join(' ; ')
              : texteFleche(versServices, () => '', false),
          casse: versServices.some((l) => l.etat === 'casse'),
        });
      }
      if (services.length) {
        services.forEach((s) => places.add(s));
        etapes.push({ noeuds: services.map((s) => ({ titre: 'Service', detail: parId.get(s)?.detail })) });
        etapes.push({ lien: texteFleche(versPods, (l) => nom(l.de), services.length > 1), casse: versPods.some((l) => l.etat === 'casse') });
      }
      const detail = p.genre === 'pods' && services.length === 0 ? 'Aucun Service ne les sélectionne' : p.detail;
      etapes.push({ noeuds: [{ titre: p.genre === 'pods' ? p.titre : p.nom, detail }] });
      if (p.alerte) etapes.push({ lien: `Lien cassé : ${p.alerte.toLowerCase()}`, casse: true });
      const deps: DependanceInfra[] = sortants(p.id).map((l) => {
        const cible = parId.get(l.vers)!;
        return { moyen: l.moyen ?? l.libelle ?? '', type: cible.type, nom: cible.nom, ...etat(l, cible) };
      });
      liste.push({ titre: p.nom, etapes, deps });
    }

    // Services hors des chaînes : sans pod, sans sélecteur ou ExternalName.
    for (const s of noeuds.filter((n) => n.genre === 'service' && !places.has(n.id))) {
      places.add(s.id);
      const etapes: EtapeInfra[] = [];
      const versS = entrants(s.id).filter((l) => genre(l.de) === 'ingress');
      if (versS.length) {
        versS.forEach((l) => places.add(l.de));
        etapes.push(rangeeIngress(versS));
        etapes.push({ lien: texteFleche(versS, () => s.nom, false), casse: versS.some((l) => l.etat === 'casse') });
      }
      etapes.push({ noeuds: [{ titre: 'Service', detail: s.detail }] });
      if (s.alerte) etapes.push({ lien: 'Lien cassé : aucun pod', casse: true });
      liste.push({ titre: s.nom, etapes, deps: [] });
    }

    // Ingress vers un Service absent.
    for (const absent of noeuds.filter((n) => n.genre === 'absent' && n.type === 'Service')) {
      const versA = entrants(absent.id).filter((l) => genre(l.de) === 'ingress');
      if (!versA.length) continue;
      versA.forEach((l) => places.add(l.de));
      liste.push({
        titre: absent.nom,
        etapes: [
          rangeeIngress(versA),
          { lien: `Lien cassé : Service ${absent.nom} absent`, casse: true },
          { noeuds: [{ titre: 'Service', detail: `${absent.nom} : absent`, absent: true }] },
        ],
        deps: [],
      });
    }

    // Ingress sans règle exploitable.
    for (const i of noeuds.filter((n) => n.genre === 'ingress' && !places.has(n.id))) {
      places.add(i.id);
      liste.push({ titre: i.nom, etapes: [{ noeuds: [{ titre: 'Ingress', detail: i.detail }] }], deps: [] });
    }

    // Ressources isolées : aucun lien ne les vise.
    for (const n of noeuds.filter((x) => ISOLABLES[x.genre] && entrants(x.id).length === 0)) {
      const i = ISOLABLES[n.genre];
      liste.push({
        titre: n.nom,
        etapes: [{ noeuds: [{ titre: `${n.type} ${i.feminin ? 'isolée' : 'isolé'}`, detail: i.raison }] }],
        deps: [],
      });
    }

    return { titre: plusieursGroupes ? groupe.titre : undefined, sections: liste, notes: [] };
  });

  // Ressources lues, non dessinées : comptées et dites, dans leur namespace.
  for (const nd of a.nonDessinees) {
    const total = nd.types.reduce((s, t) => s + t.nombre, 0);
    const note = {
      titre: `${pluriel(total, 'ressource')} ${total > 1 ? 'lues, non dessinées' : 'lue, non dessinée'}`,
      message: `${nd.types.map((t) => pluriel(t.nombre, t.type)).join(', ')} ${nd.groupe}.`,
    };
    const cible = groupes.find((gr, i) => `dans ${g.groupes[i].id.slice(3)}` === nd.groupe);
    if (cible) cible.notes.push(note);
    else groupes.push({ titre: plusieursGroupes ? `Namespace : ${nd.groupe.replace(/^dans /, '')}` : undefined, sections: [], notes: [note] });
  }
  return groupes;
}

// « Lire les dépendances » : une ligne par lien du graphe, puis les nœuds
// sans lien. Le texte vient du graphe, comme le schéma exporté.
export function lecture(g: GrapheInfra): string[] {
  const parId = new Map(g.noeuds.map((n) => [n.id, n]));
  const lignes = g.liens.map((l) => {
    const de = parId.get(l.de)!;
    const vers = parId.get(l.vers)!;
    const cible = vers.genre === 'absent' ? `${vers.titre} (absent)` : vers.titre;
    const fin = l.etat === 'casse' ? ', lien cassé' : l.facultatif ? ', facultatif' : '';
    return `${de.titre} → ${cible}${l.libelle ? ` : ${l.libelle}` : ''}${fin}.`;
  });
  for (const n of g.noeuds) {
    if (!g.liens.some((l) => l.de === n.id || l.vers === n.id)) {
      lignes.push(`${n.titre}${n.detail ? ` (${n.detail})` : ''} : aucun lien${n.alerte ? `, ${n.alerte}` : ''}.`);
    }
  }
  return lignes;
}
