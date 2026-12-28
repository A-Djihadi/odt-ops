// Modèle Compose : services, depends_on (liste ou objet), réseaux, volumes
// nommés et montages, ports publiés. Les variables d'environnement sont
// retirées avant le graphe.
import type { Alerte } from '../../lib/types.ts';
import { chaine, estObj, liste } from './modele.ts';
import type { Analyse, GrapheInfra, LienInfra, NoeudInfra, Obj } from './modele.ts';
import { retirerEnvironnement } from './secrets.ts';

const GROUPE = 'compose';

// Découpe sur « : » hors de ${...} (même imbriqué) : « ${DATA:-./d}:/x »
// donne deux parties, pas trois. Sert aux ports et aux volumes.
export function decouper(t: string): string[] {
  const parties: string[] = [];
  let courant = '';
  let profondeur = 0;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '$' && t[i + 1] === '{') {
      profondeur++;
      courant += '${';
      i++;
      continue;
    }
    if (c === '}' && profondeur > 0) profondeur--;
    if (c === ':' && profondeur === 0) {
      parties.push(courant);
      courant = '';
      continue;
    }
    courant += c;
  }
  parties.push(courant);
  return parties;
}

// Vrai si le texte est une seule expression ${...}, du début à la fin.
function seuleVariable(t: string): boolean {
  if (!t.startsWith('${')) return false;
  let profondeur = 0;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '$' && t[i + 1] === '{') {
      profondeur++;
      i++;
    } else if (t[i] === '}' && --profondeur === 0) return i === t.length - 1;
  }
  return false;
}

// Clés d'un service lues mais pas dessinées : elles sont dites, pas tues.
const NON_DESSINEES = ['secrets', 'configs', 'links', 'volumes_from'];

// « 8080 sur l’hôte → 80 dans le conteneur ».
export function textePort(p: unknown): string | undefined {
  if (estObj(p)) {
    const cible = chaine(p.target);
    if (!cible) return undefined;
    const publie = chaine(p.published);
    const hote = chaine(p.host_ip);
    return publie ? `${hote ? `${hote}:` : ''}${publie} sur l’hôte → ${cible} dans le conteneur` : `${cible} dans le conteneur`;
  }
  const t = chaine(p);
  if (!t) return undefined;
  const parties = decouper(t);
  const cible = parties.at(-1)!;
  if (parties.length === 1) return `${cible} dans le conteneur, port de l’hôte au hasard`;
  return `${parties.slice(0, -1).join(':')} sur l’hôte → ${cible} dans le conteneur`;
}

interface Montage {
  source?: string;
  cible: string;
  dossier: boolean;
  variable?: boolean;
}

function montage(v: unknown): Montage | undefined {
  if (estObj(v)) {
    const cible = chaine(v.target) ?? '';
    if (v.type === 'tmpfs') return undefined;
    const source = chaine(v.source);
    return { source, cible, dossier: v.type === 'bind' };
  }
  const t = chaine(v);
  if (!t) return undefined;
  const parties = decouper(t);
  // Lecteur Windows : « C:\d:/z » ou « C:/d:/z:ro », pas un volume « C ».
  // « c:/x » seul reste un volume nommé c.
  const lecteur = /^[A-Za-z]$/.test(parties[0]) && parties.length > 2 && (parties[1].startsWith('\\') || (parties[1].startsWith('/') && parties[2].startsWith('/')));
  if (lecteur) parties.splice(0, 2, `${parties[0]}:${parties[1]}`);
  if (parties.length === 1) return { cible: parties[0], dossier: false };
  const source = parties[0];
  if (seuleVariable(source)) return { source, cible: parties[1], dossier: false, variable: true };
  return { source, cible: parties[1], dossier: lecteur || /^[./~$]/.test(source) || source.includes('/') };
}

export function analyserCompose(doc: Obj): Analyse {
  const services = retirerEnvironnement(estObj(doc.services) ? doc.services : {});
  const reseaux = estObj(doc.networks) ? Object.keys(doc.networks) : [];
  const volumes = estObj(doc.volumes) ? Object.keys(doc.volumes) : [];
  const avis: Alerte[] = [];
  const noeuds: NoeudInfra[] = [];
  const liens: LienInfra[] = [];
  const parId = new Map<string, NoeudInfra>();
  const ajouter = (n: NoeudInfra) => {
    if (!parId.has(n.id)) {
      parId.set(n.id, n);
      noeuds.push(n);
    }
    return parId.get(n.id)!;
  };
  const absent = (prefixe: string, type: string, nom: string) =>
    ajouter({ id: `absent/${prefixe}/${nom}`, titre: `${type} ${nom}`, detail: 'absent', genre: 'absent', groupe: GROUPE, nom, type });
  const reseauxUtilises = new Set<string>();
  const cles = new Map<string, string[]>();

  for (const [nom, s] of Object.entries(services)) {
    const svc = estObj(s) ? s : {};
    const ports = liste(svc.ports).map(texte => textePort(texte)).filter((t): t is string => Boolean(t));
    ajouter({
      id: `svc/${nom}`,
      titre: nom,
      detail: ports.length ? ports.join(' ; ') : (chaine(svc.image) ?? 'aucun port publié'),
      genre: 'conteneur',
      groupe: GROUPE,
      nom,
      type: 'Service',
    });
  }
  for (const v of volumes) ajouter({ id: `vol/${v}`, titre: `Volume ${v}`, genre: 'volume', groupe: GROUPE, nom: v, type: 'Volume' });
  for (const r of reseaux) ajouter({ id: `net/${r}`, titre: `Réseau ${r}`, genre: 'reseau', groupe: GROUPE, nom: r, type: 'Réseau' });

  for (const [nom, s] of Object.entries(services)) {
    const svc = estObj(s) ? s : {};
    const de = `svc/${nom}`;

    // depends_on : liste de noms, ou objet nom → { condition, required }.
    const deps: { cible: string; condition?: string; facultatif: boolean }[] = Array.isArray(svc.depends_on)
      ? svc.depends_on.map((d) => ({ cible: chaine(d) ?? '', facultatif: false }))
      : estObj(svc.depends_on)
        ? Object.entries(svc.depends_on).map(([cible, o]) => ({
            cible,
            condition: estObj(o) ? chaine(o.condition) : undefined,
            facultatif: estObj(o) && o.required === false,
          }))
        : [];
    for (const d of deps) {
      if (!d.cible) continue;
      const moyen = d.condition && d.condition !== 'service_started' ? `depends_on : ${d.condition}` : 'depends_on';
      if (Object.hasOwn(services, d.cible)) {
        liens.push({ de, vers: `svc/${d.cible}`, libelle: moyen, moyen, etat: 'ok' });
        continue;
      }
      const n = absent('svc', 'Service', d.cible);
      liens.push({ de, vers: n.id, libelle: moyen, moyen, etat: d.facultatif ? 'ok' : 'casse', facultatif: d.facultatif });
      if (!d.facultatif) {
        avis.push({
          niveau: 'danger',
          titre: `Lien cassé : ${nom} → ${d.cible}`,
          message: `Le service ${nom} dépend de ${d.cible}, absent de services. Ajoute ${d.cible} ou corrige depends_on.`,
        });
      }
    }

    // Réseaux : sans clé networks, le service est sur le réseau `default`.
    const sesReseaux = Array.isArray(svc.networks)
      ? svc.networks.map((r) => chaine(r) ?? '')
      : estObj(svc.networks)
        ? Object.keys(svc.networks)
        : [];
    for (const cle of NON_DESSINEES) {
      if (svc[cle] !== undefined) cles.set(cle, [...(cles.get(cle) ?? []), nom]);
    }
    // network_mode (host, service:x…) remplace le réseau default.
    const mode = chaine(svc.network_mode);
    if (mode) reseauxUtilises.add(`network_mode ${mode}`);
    else if (sesReseaux.length === 0) reseauxUtilises.add('default');
    for (const r of sesReseaux) {
      if (!r) continue;
      reseauxUtilises.add(r);
      if (reseaux.includes(r) || r === 'default') {
        ajouter({ id: `net/${r}`, titre: `Réseau ${r}`, genre: 'reseau', groupe: GROUPE, nom: r, type: 'Réseau' });
        liens.push({ de, vers: `net/${r}`, libelle: 'networks', moyen: 'networks', etat: 'ok' });
        continue;
      }
      const n = absent('net', 'Réseau', r);
      liens.push({ de, vers: n.id, libelle: 'networks', moyen: 'networks', etat: 'casse' });
      avis.push({
        niveau: 'danger',
        titre: `Lien cassé : ${nom} → ${r}`,
        message: `Le service ${nom} utilise le réseau ${r}, non déclaré dans networks. Déclare-le ou corrige son nom.`,
      });
    }

    // Volumes nommés (déclarés en bas du fichier) et montages de dossiers.
    for (const v of liste(svc.volumes)) {
      const m = montage(v);
      if (!m || !m.source) continue;
      const moyen = `volumes : ${m.cible}`;
      if (m.variable) {
        // ${VOL} : volume nommé ou dossier, selon la valeur de la variable.
        const n = ajouter({ id: `var/${m.source}`, titre: `Volume ou dossier ${m.source}`, genre: 'dossier', groupe: GROUPE, nom: m.source, type: 'Volume ou dossier' });
        liens.push({ de, vers: n.id, libelle: moyen, moyen, etat: 'ok' });
        continue;
      }
      if (m.dossier) {
        const n = ajouter({ id: `dir/${m.source}`, titre: `Dossier ${m.source}`, genre: 'dossier', groupe: GROUPE, nom: m.source, type: 'Dossier' });
        liens.push({ de, vers: n.id, libelle: moyen, moyen, etat: 'ok' });
        continue;
      }
      if (volumes.includes(m.source)) {
        liens.push({ de, vers: `vol/${m.source}`, libelle: moyen, moyen, etat: 'ok' });
        continue;
      }
      const n = absent('vol', 'Volume', m.source);
      liens.push({ de, vers: n.id, libelle: moyen, moyen, etat: 'casse' });
      avis.push({
        niveau: 'danger',
        titre: `Lien cassé : ${nom} → ${m.source}`,
        message: `Le service ${nom} monte le volume ${m.source}, non déclaré dans volumes. Déclare-le ou corrige son nom.`,
      });
    }
  }

  if (cles.size) {
    const plusieurs = cles.size > 1 || [...cles.values()][0].length > 1;
    avis.push({
      niveau: 'info',
      titre: 'Clés lues, non dessinées',
      message: `${[...cles].map(([c, s]) => `${c} (${s.join(', ')})`).join(', ')} : ${plusieurs ? 'présents dans le fichier, absents du schéma' : 'présent dans le fichier, absent du schéma'}.`,
    });
  }

  const graphe: GrapheInfra = { sens: 'LR', noeuds, liens, groupes: [{ id: GROUPE, titre: 'Compose' }] };
  const utilises = [...reseauxUtilises];
  return {
    format: 'Compose',
    graphe,
    lues: Object.keys(services).length + volumes.length + reseaux.length,
    nonDessinees: [],
    avis,
    detail: utilises.length <= 1 ? `Réseau : ${utilises[0] ?? 'default'}` : `Réseaux : ${utilises.join(', ')}`,
  };
}
