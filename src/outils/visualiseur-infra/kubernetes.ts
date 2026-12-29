// Modèle Kubernetes : Ingress → Service → pods des contrôleurs, puis les
// ConfigMaps, Secrets et PVC que les pods utilisent. Les sélecteurs, les ports
// nommés et les références sont résolus dans le namespace de la ressource
// (`default` quand il est absent). Un lien vers une cible absente pointe vers
// un nœud « absent » et devient `casse`, sauf si la référence est facultative.
import type { Alerte } from '../../lib/types.ts';
import { chaine, de, estObj, liste } from './modele.ts';
import type { Analyse, Genre, GrapheInfra, LienInfra, NoeudInfra, Obj } from './modele.ts';

export const CONTROLEURS = ['Deployment', 'StatefulSet', 'DaemonSet', 'ReplicaSet', 'Job', 'CronJob', 'Pod'];
const DEPENDANCES: Record<string, { genre: Genre; type: string; article: string; feminin: boolean }> = {
  ConfigMap: { genre: 'configmap', type: 'ConfigMap', article: 'une ConfigMap', feminin: true },
  Secret: { genre: 'secret', type: 'Secret', article: 'un Secret', feminin: false },
  PersistentVolumeClaim: { genre: 'pvc', type: 'PVC', article: 'un PVC', feminin: false },
};
const DESSINES = new Set(['Ingress', 'Service', ...Object.keys(DEPENDANCES), ...CONTROLEURS]);
// Ressources sans namespace : jamais rangées dans `default`.
const GLOBALES = new Set([
  'Namespace',
  'Node',
  'PersistentVolume',
  'StorageClass',
  'IngressClass',
  'PriorityClass',
  'RuntimeClass',
  'ClusterRole',
  'ClusterRoleBinding',
  'CustomResourceDefinition',
  'APIService',
  'ValidatingWebhookConfiguration',
  'MutatingWebhookConfiguration',
]);
const CLUSTER = 'cluster';

interface Ressource {
  kind: string;
  nom: string;
  ns: string;
  corps: Obj;
}

type Labels = Record<string, string>;

function labels(v: unknown): Labels {
  const sortie: Labels = {};
  if (!estObj(v)) return sortie;
  for (const [k, val] of Object.entries(v)) {
    const t = chaine(val);
    if (t !== undefined) sortie[k] = t;
    else if (typeof val === 'boolean') sortie[k] = String(val);
  }
  return sortie;
}

const texteLabels = (l: Labels) =>
  Object.entries(l)
    .map(([k, v]) => `${k}=${v}`)
    .join(', ');

// Gabarit des pods d'un contrôleur : ses labels et sa spec.
function gabarit(r: Ressource): { labels: Labels; spec: Obj } {
  const spec = estObj(r.corps.spec) ? r.corps.spec : {};
  if (r.kind === 'Pod') {
    const meta = estObj(r.corps.metadata) ? r.corps.metadata : {};
    return { labels: labels(meta.labels), spec };
  }
  let modele: unknown = spec.template;
  if (r.kind === 'CronJob') {
    const job = estObj(spec.jobTemplate) && estObj(spec.jobTemplate.spec) ? spec.jobTemplate.spec : {};
    modele = job.template;
  }
  const m = estObj(modele) ? modele : {};
  const meta = estObj(m.metadata) ? m.metadata : {};
  return { labels: labels(meta.labels), spec: estObj(m.spec) ? m.spec : {} };
}

function selecteurControleur(r: Ressource): Obj | undefined {
  const spec = estObj(r.corps.spec) ? r.corps.spec : {};
  if (r.kind === 'Pod') return undefined;
  if (r.kind === 'CronJob') {
    const job = estObj(spec.jobTemplate) && estObj(spec.jobTemplate.spec) ? spec.jobTemplate.spec : {};
    return estObj(job.selector) ? job.selector : undefined;
  }
  return estObj(spec.selector) ? spec.selector : undefined;
}

// Sélecteur de contrôleur : tous les `matchLabels` et toutes les
// `matchExpressions` (In, NotIn, Exists, DoesNotExist) doivent tenir.
export function correspond(selecteur: Obj, l: Labels): boolean {
  for (const [k, v] of Object.entries(labels(selecteur.matchLabels))) if (l[k] !== v) return false;
  for (const e of liste(selecteur.matchExpressions)) {
    if (!estObj(e)) return false;
    const cle = chaine(e.key) ?? '';
    const valeurs = liste(e.values).map((v) => chaine(v) ?? String(v));
    const present = Object.hasOwn(l, cle);
    switch (e.operator) {
      case 'In':
        if (!present || !valeurs.includes(l[cle])) return false;
        break;
      case 'NotIn':
        if (present && valeurs.includes(l[cle])) return false;
        break;
      case 'Exists':
        if (!present) return false;
        break;
      case 'DoesNotExist':
        if (present) return false;
        break;
      default:
        return false;
    }
  }
  return true;
}

interface Reference {
  moyen: string;
  kind: string;
  nom: string;
  facultatif: boolean;
}

// Références d'une spec de pod : env, envFrom, volumes, projected et
// imagePullSecrets. Une même cible par le même moyen ne compte qu'une fois ;
// elle n'est facultative que si toutes ses mentions le sont.
function references(spec: Obj): Reference[] {
  const trouvees = new Map<string, Reference>();
  const ajouter = (moyen: string, kind: string, nom: unknown, facultatif: unknown) => {
    const n = chaine(nom);
    if (!n) return;
    const cle = `${moyen}\u0000${kind}\u0000${n}`;
    const f = facultatif === true;
    const deja = trouvees.get(cle);
    if (deja) deja.facultatif &&= f;
    else trouvees.set(cle, { moyen, kind, nom: n, facultatif: f });
  };
  const conteneurs = [...liste(spec.initContainers), ...liste(spec.containers), ...liste(spec.ephemeralContainers)];
  for (const c of conteneurs) {
    if (!estObj(c)) continue;
    for (const e of liste(c.env)) {
      if (!estObj(e) || !estObj(e.valueFrom)) continue;
      const cm = e.valueFrom.configMapKeyRef;
      const s = e.valueFrom.secretKeyRef;
      if (estObj(cm)) ajouter('env', 'ConfigMap', cm.name, cm.optional);
      if (estObj(s)) ajouter('env', 'Secret', s.name, s.optional);
    }
    for (const e of liste(c.envFrom)) {
      if (!estObj(e)) continue;
      if (estObj(e.configMapRef)) ajouter('envFrom', 'ConfigMap', e.configMapRef.name, e.configMapRef.optional);
      if (estObj(e.secretRef)) ajouter('envFrom', 'Secret', e.secretRef.name, e.secretRef.optional);
    }
  }
  for (const v of liste(spec.volumes)) {
    if (!estObj(v)) continue;
    if (estObj(v.configMap)) ajouter('volumes', 'ConfigMap', v.configMap.name, v.configMap.optional);
    if (estObj(v.secret)) ajouter('volumes', 'Secret', v.secret.secretName, v.secret.optional);
    if (estObj(v.persistentVolumeClaim)) ajouter('volumes', 'PersistentVolumeClaim', v.persistentVolumeClaim.claimName, false);
    if (estObj(v.projected)) {
      for (const s of liste(v.projected.sources)) {
        if (!estObj(s)) continue;
        if (estObj(s.configMap)) ajouter('projected', 'ConfigMap', s.configMap.name, s.configMap.optional);
        if (estObj(s.secret)) ajouter('projected', 'Secret', s.secret.name, s.secret.optional);
      }
    }
  }
  for (const s of liste(spec.imagePullSecrets)) if (estObj(s)) ajouter('imagePullSecrets', 'Secret', s.name, false);
  return [...trouvees.values()];
}

// Ports nommés déclarés par les conteneurs des pods.
function portsNommes(spec: Obj): Map<string, string> {
  const ports = new Map<string, string>();
  for (const c of [...liste(spec.initContainers), ...liste(spec.containers)]) {
    if (!estObj(c)) continue;
    for (const p of liste(c.ports)) {
      if (!estObj(p)) continue;
      const nom = chaine(p.name);
      const numero = chaine(p.containerPort);
      if (nom && numero && !ports.has(nom)) ports.set(nom, numero);
    }
  }
  return ports;
}

interface PortService {
  nom?: string;
  port: string;
  cible: string;
}

function portsService(spec: Obj): PortService[] {
  return liste(spec.ports)
    .filter(estObj)
    .map((p) => {
      const port = chaine(p.port) ?? '?';
      return { nom: chaine(p.name), port, cible: chaine(p.targetPort) ?? port };
    });
}

const ns = (corps: Obj, kind: string): string => {
  if (GLOBALES.has(kind)) return CLUSTER;
  const meta = estObj(corps.metadata) ? corps.metadata : {};
  return chaine(meta.namespace) || 'default';
};

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 && !/s$/.test(mot) ? 's' : ''}`;

export function analyserKubernetes(ressourcesLues: Obj[]): Analyse {
  const avis: Alerte[] = [];
  const parCle = new Map<string, Ressource>();
  const nonDessinees = new Map<string, Map<string, number>>();
  const groupesVus: string[] = [];
  const voirGroupe = (n: string) => {
    if (!groupesVus.includes(n)) groupesVus.push(n);
  };

  ressourcesLues.forEach((corps, i) => {
    const kind = chaine(corps.kind);
    const numero = i + 1;
    if (!kind) {
      avis.push({ niveau: 'attention', titre: 'Document sans kind', message: `Le document n° ${numero} n’a pas de kind. Il n’est pas dessiné.` });
      return;
    }
    const meta = estObj(corps.metadata) ? corps.metadata : {};
    const nom = chaine(meta.name);
    const espace = ns(corps, kind);
    if (!DESSINES.has(kind)) {
      const types = nonDessinees.get(espace) ?? new Map<string, number>();
      types.set(kind, (types.get(kind) ?? 0) + 1);
      nonDessinees.set(espace, types);
      return;
    }
    if (!nom) {
      avis.push({
        niveau: 'attention',
        titre: 'Ressource sans nom',
        message: `Le ${kind} du document n° ${numero} n’a pas de metadata.name. Il n’est pas dessiné.`,
      });
      return;
    }
    const cle = `${kind}\u0000${espace}\u0000${nom}`;
    if (parCle.has(cle)) {
      avis.push({
        niveau: 'attention',
        titre: `Doublon : ${kind} ${nom}`,
        message: `Deux ${kind} portent le nom ${nom} dans ${espace}. Seul le dernier compte, comme avec kubectl apply.`,
      });
      parCle.set(cle, { ...parCle.get(cle)!, corps });
      return;
    }
    parCle.set(cle, { kind, nom, ns: espace, corps });
    voirGroupe(espace);
  });

  const ressources = [...parCle.values()];
  const trouver = (kind: string, espace: string, nom: string) => parCle.get(`${kind}\u0000${espace}\u0000${nom}`);
  const noeuds: NoeudInfra[] = [];
  const liens: LienInfra[] = [];
  const parId = new Map<string, NoeudInfra>();
  const groupe = (espace: string) => `ns:${espace}`;
  const ajouterNoeud = (n: NoeudInfra) => {
    if (!parId.has(n.id)) {
      parId.set(n.id, n);
      noeuds.push(n);
    }
    return parId.get(n.id)!;
  };
  const idRessource = (r: Ressource) => `${r.kind}/${r.ns}/${r.nom}`;
  const idPods = (r: Ressource) => `pods/${r.ns}/${r.kind}/${r.nom}`;
  const absent = (kind: string, type: string, espace: string, nom: string) =>
    ajouterNoeud({
      id: `absent/${kind}/${espace}/${nom}`,
      titre: `${type} ${nom}`,
      detail: 'absent',
      genre: 'absent',
      groupe: groupe(espace),
      nom,
      type,
    });

  // Nœuds, dans l'ordre du fichier.
  for (const r of ressources) {
    const g = groupe(r.ns);
    if (CONTROLEURS.includes(r.kind)) {
      ajouterNoeud({
        id: idPods(r),
        titre: `Pods ${de(r.nom)}`,
        detail: `${r.kind} / ${r.nom}`,
        controleur: `${r.kind} / ${r.nom}`,
        genre: 'pods',
        groupe: g,
        nom: r.nom,
        type: r.kind,
      });
    } else if (r.kind === 'Service') {
      const spec = estObj(r.corps.spec) ? r.corps.spec : {};
      const ports = portsService(spec).map((p) => p.port);
      const externe = spec.type === 'ExternalName';
      const sansSelecteur = !externe && Object.keys(labels(spec.selector)).length === 0;
      const detail = externe
        ? `ExternalName : ${chaine(spec.externalName) ?? '?'}`
        : `${r.nom}${ports.length ? ` : ${ports.join(', ')}` : ''}${sansSelecteur ? ', sans sélecteur' : ''}`;
      ajouterNoeud({ id: idRessource(r), titre: `Service ${r.nom}`, detail, genre: 'service', groupe: g, nom: r.nom, type: 'Service' });
    } else if (r.kind === 'Ingress') {
      ajouterNoeud({ id: idRessource(r), titre: `Ingress ${r.nom}`, genre: 'ingress', groupe: g, nom: r.nom, type: 'Ingress' });
    } else {
      const d = DEPENDANCES[r.kind];
      ajouterNoeud({ id: idRessource(r), titre: `${d.type} ${r.nom}`, genre: d.genre, groupe: g, nom: r.nom, type: d.type });
    }
  }

  const controleurs = ressources.filter((r) => CONTROLEURS.includes(r.kind));

  // Contrôleur dont le sélecteur ne retrouve pas ses propres pods.
  for (const r of controleurs) {
    const sel = selecteurControleur(r);
    if (sel && !correspond(sel, gabarit(r).labels)) {
      parId.get(idPods(r))!.alerte = 'Sélecteur sans ses pods';
      avis.push({
        niveau: 'danger',
        titre: `Sélecteur du ${r.kind} ${r.nom}`,
        message: `Le sélecteur ne correspond pas aux labels des pods de son modèle. Kubernetes refusera ce ${r.kind}.`,
      });
    }
  }

  // Ingress → Service, une flèche par règle (hôte, chemin) et par défaut.
  for (const r of ressources.filter((x) => x.kind === 'Ingress')) {
    const spec = estObj(r.corps.spec) ? r.corps.spec : {};
    const cibles: { route: string; backend: Obj }[] = [];
    const parDefaut = estObj(spec.defaultBackend) ? spec.defaultBackend : estObj(spec.backend) ? spec.backend : undefined;
    if (parDefaut) cibles.push({ route: 'par défaut', backend: parDefaut });
    for (const regle of liste(spec.rules)) {
      if (!estObj(regle)) continue;
      const hote = chaine(regle.host) ?? 'tout hôte';
      const http = estObj(regle.http) ? regle.http : {};
      for (const p of liste(http.paths)) {
        if (estObj(p) && estObj(p.backend)) cibles.push({ route: `${hote} ${chaine(p.path) ?? '/'}`, backend: p.backend });
      }
    }
    const noeud = parId.get(idRessource(r))!;
    noeud.detail = cibles.length ? [...new Set(cibles.map((c) => c.route))].join(', ') : 'aucune règle';
    for (const { route, backend } of cibles) {
      const svc = estObj(backend.service) ? backend.service : undefined;
      const nomSvc = svc ? chaine(svc.name) : chaine(backend.serviceName);
      if (!nomSvc) continue;
      const port = svc && estObj(svc.port) ? svc.port : {};
      const portVoulu = chaine(port.name) ?? chaine(port.number) ?? chaine(backend.servicePort);
      const service = trouver('Service', r.ns, nomSvc);
      if (!service) {
        const cible = absent('Service', 'Service', r.ns, nomSvc);
        liens.push({ de: noeud.id, vers: cible.id, route, port: portVoulu ?? '', libelle: `${route}${portVoulu ? ` → ${portVoulu}` : ''}`, etat: 'casse' });
        avis.push({
          niveau: 'danger',
          titre: `Lien cassé : ${r.nom} → ${nomSvc}`,
          message: `L’Ingress ${r.nom} vise le Service ${nomSvc}, absent de ${r.ns}. Vérifie le nom du Service.`,
        });
        continue;
      }
      const sspec = estObj(service.corps.spec) ? service.corps.spec : {};
      const ports = portsService(sspec);
      const trouve = ports.find((p) => p.nom === portVoulu || p.port === portVoulu);
      const externe = sspec.type === 'ExternalName';
      let texte: string;
      let etat: 'ok' | 'casse' = 'ok';
      if (trouve) texte = trouve.nom ? `${trouve.nom} : ${trouve.port}` : trouve.port;
      else if (externe || !portVoulu) texte = portVoulu ?? '';
      else {
        texte = `port ${portVoulu} absent`;
        etat = 'casse';
        avis.push({
          niveau: 'danger',
          titre: `Lien cassé : ${r.nom} → ${nomSvc}`,
          message: `L’Ingress ${r.nom} vise le port ${portVoulu} du Service ${nomSvc}, qui ne le déclare pas.`,
        });
      }
      liens.push({ de: noeud.id, vers: idRessource(service), route, port: texte, libelle: `${route} → ${texte}`, etat });
    }
  }

  // Service → pods : tous les labels du sélecteur, dans le même namespace.
  for (const s of ressources.filter((x) => x.kind === 'Service')) {
    const spec = estObj(s.corps.spec) ? s.corps.spec : {};
    if (spec.type === 'ExternalName') continue;
    const sel = labels(spec.selector);
    if (Object.keys(sel).length === 0) continue;
    const id = idRessource(s);
    const vises = controleurs.filter((c) => c.ns === s.ns && correspond({ matchLabels: sel }, gabarit(c).labels));
    if (vises.length === 0) {
      parId.get(id)!.alerte = 'aucun pod';
      const manque = (c: Ressource) => {
        const l = gabarit(c).labels;
        return Object.entries(sel).filter(([k, v]) => l[k] !== v);
      };
      const proche = controleurs.find((c) => c.ns === s.ns && manque(c).length < Object.keys(sel).length);
      const ailleurs = controleurs.find((c) => c.ns !== s.ns && manque(c).length === 0);
      let message: string;
      if (proche) {
        message = `Les pods ${de(proche.nom)} n’ont pas ${texteLabels(Object.fromEntries(manque(proche)))}. Tous les labels du sélecteur doivent correspondre.`;
      } else if (ailleurs) {
        message = `Les pods ${de(ailleurs.nom)} correspondent, mais dans ${ailleurs.ns}. Un Service ne sélectionne que dans son namespace.`;
      } else {
        message = `Aucun pod de ${s.ns} ne porte ${texteLabels(sel)}. Vérifie tous les labels, dans le même namespace.`;
      }
      avis.push({ niveau: 'danger', titre: `Lien cassé : Service ${s.nom} sans pod`, message });
      continue;
    }
    for (const c of vises) {
      const nommes = portsNommes(gabarit(c).spec);
      const ports = portsService(spec);
      const cibles = ports.length ? ports : [undefined];
      for (const p of cibles) {
        if (!p) {
          liens.push({ de: id, vers: idPods(c), libelle: '', port: '', etat: 'ok' });
          continue;
        }
        let texte: string;
        let etat: 'ok' | 'casse' = 'ok';
        if (/^\d+$/.test(p.cible)) texte = p.nom ? `${p.nom} : ${p.cible}` : p.cible;
        else if (nommes.has(p.cible)) texte = `${p.cible} : ${nommes.get(p.cible)}`;
        else {
          texte = `port ${p.cible} introuvable`;
          etat = 'casse';
          avis.push({
            niveau: 'danger',
            titre: `Lien cassé : ${s.nom} → pods ${de(c.nom)}`,
            message: `Le Service ${s.nom} vise le port nommé ${p.cible}, qu’aucun conteneur des pods ${de(c.nom)} ne déclare.`,
          });
        }
        liens.push({ de: id, vers: idPods(c), libelle: texte, port: texte, etat });
      }
    }
  }

  // Pods → ConfigMap, Secret, PVC.
  for (const c of controleurs) {
    for (const ref of references(gabarit(c).spec)) {
      const d = DEPENDANCES[ref.kind];
      const cible = trouver(ref.kind, c.ns, ref.nom);
      const base = { de: idPods(c), libelle: ref.moyen, moyen: ref.moyen };
      if (cible) {
        liens.push({ ...base, vers: idRessource(cible), etat: 'ok' });
        continue;
      }
      const n = absent(ref.kind, d.type, c.ns, ref.nom);
      if (ref.facultatif) {
        liens.push({ ...base, vers: n.id, etat: 'ok', facultatif: true });
        continue;
      }
      liens.push({ ...base, vers: n.id, etat: 'casse' });
      avis.push({
        niveau: 'danger',
        titre: `Lien cassé : ${c.nom} → ${ref.nom}`,
        message: `Le ${c.kind} ${c.nom} utilise ${d.article} ${d.feminin ? 'absente' : 'absent'} de ${c.ns}. Ajoute ${ref.nom} ou corrige son nom dans ${ref.moyen}.`,
      });
    }
  }

  // Groupes : un par namespace qui a au moins un nœud, dans l'ordre du fichier.
  for (const n of noeuds) voirGroupe(n.groupe!.slice(3));
  const groupes = groupesVus
    .filter((g) => noeuds.some((n) => n.groupe === groupe(g)))
    .map((g) => ({ id: groupe(g), titre: `Namespace : ${g}` }));
  const graphe: GrapheInfra = { sens: 'LR', noeuds, liens, groupes };

  const espaces = groupes.map((g) => g.id.slice(3));
  // Les cassés d'abord : ce sont eux qu'on cherche.
  avis.sort((a, b) => Number(b.niveau === 'danger') - Number(a.niveau === 'danger'));

  return {
    format: 'Kubernetes',
    graphe,
    lues: ressourcesLues.length,
    nonDessinees: [...nonDessinees.entries()].map(([g, types]) => ({
      groupe: g === CLUSTER ? 'au niveau du cluster' : `dans ${g}`,
      types: [...types.entries()].map(([type, nombre]) => ({ type, nombre })),
    })),
    avis,
    detail: espaces.length <= 1 ? `Namespace : ${espaces[0] ?? 'default'}` : `Namespaces : ${espaces.join(', ')}`,
  };
}

export { pluriel };
