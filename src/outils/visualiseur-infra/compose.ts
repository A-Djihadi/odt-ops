// Modèle Compose : services, depends_on (liste ou objet), réseaux, volumes
// nommés et montages, ports publiés. Les variables d'environnement sont
// retirées avant le graphe.
import type { Alerte } from '../../lib/types.ts';
import { chaine, estObj, liste } from './modele.ts';
import type { Analyse, GrapheInfra, LienInfra, NoeudInfra, Obj } from './modele.ts';
import { retirerEnvironnement } from './secrets.ts';

const GROUPE = 'compose';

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
  const parties = t.split(':');
  const cible = parties.at(-1)!;
  if (parties.length === 1) return `${cible} dans le conteneur, port de l’hôte au hasard`;
  return `${parties.slice(0, -1).join(':')} sur l’hôte → ${cible} dans le conteneur`;
}

interface Montage {
  source?: string;
  cible: string;
  dossier: boolean;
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
  const parties = t.split(':');
  if (parties.length === 1) return { cible: parties[0], dossier: false };
  const source = parties[0];
  return { source, cible: parties[1], dossier: /^[./~$]/.test(source) || source.includes('/') };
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
    if (sesReseaux.length === 0) reseauxUtilises.add('default');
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
