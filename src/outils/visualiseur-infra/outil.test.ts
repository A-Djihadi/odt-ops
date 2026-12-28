import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyser, outil } from './outil.ts';
import type { Analyse } from './modele.ts';
import type { Resultat, Sortie } from '../../lib/types.ts';

const fixture = (nom: string) => readFileSync(new URL(`./fixtures/${nom}`, import.meta.url), 'utf8');
const ctx = { maintenant: new Date('2026-12-28T00:00:00Z'), donnees: {} };

function analyse(texte: string): Analyse {
  const a = analyser(texte);
  if ('ok' in a) throw new Error(`refusé : ${JSON.stringify(a)}`);
  return a;
}

// « de -> vers [libellé] (casse) », avec les identifiants du graphe.
function liens(a: Analyse): string[] {
  return a.graphe.liens.map((l) => `${l.de} -> ${l.vers}${l.etat === 'casse' ? ' (casse)' : ''}`).sort();
}

async function infra(texte: string): Promise<Extract<Sortie, { type: 'infra' }>> {
  const r = await outil.executer({ manifest: texte }, ctx);
  if (!r.ok) throw new Error(JSON.stringify(r.erreur));
  return r.sorties[0] as Extract<Sortie, { type: 'infra' }>;
}

const k = (docs: string[]) => docs.join('\n---\n');
const deploiement = (nom: string, labels: string, extra = '', ns = '') => `apiVersion: apps/v1
kind: Deployment
metadata:
  name: ${nom}${ns ? `\n  namespace: ${ns}` : ''}
spec:
  selector:
    matchLabels: {${labels}}
  template:
    metadata:
      labels: {${labels}}
    spec:
      containers:
      - name: c
        image: x
        ports:
        - {name: http, containerPort: 8080}
${extra}`;
const service = (nom: string, selecteur: string, ns = '', ports = '[{name: http, port: 80, targetPort: http}]') => `apiVersion: v1
kind: Service
metadata:
  name: ${nom}${ns ? `\n  namespace: ${ns}` : ''}
spec:
  selector: {${selecteur}}
  ports: ${ports}`;

describe('microservices-demo v0.10.8 (release/kubernetes-manifests.yaml, Apache-2.0)', () => {
  const a = analyse(fixture('microservices-demo.yaml'));

  it('chaque Service relié à son Deployment, sans lien inventé', () => {
    // Liste écrite à la main depuis le fichier : 12 Services, 12 liens.
    const attendus = [
      ['adservice', 'adservice'],
      ['cartservice', 'cartservice'],
      ['checkoutservice', 'checkoutservice'],
      ['currencyservice', 'currencyservice'],
      ['emailservice', 'emailservice'],
      ['frontend', 'frontend'],
      ['frontend-external', 'frontend'],
      ['paymentservice', 'paymentservice'],
      ['productcatalogservice', 'productcatalogservice'],
      ['recommendationservice', 'recommendationservice'],
      ['redis-cart', 'redis-cart'],
      ['shippingservice', 'shippingservice'],
    ].map(([s, d]) => `Service/default/${s} -> pods/default/Deployment/${d}`);
    const obtenus = liens(a);
    expect(obtenus.filter((l) => !attendus.includes(l))).toEqual([]); // aucun inventé
    expect(attendus.filter((l) => !obtenus.includes(l))).toEqual([]); // aucun manquant
  });

  it('ports : emailservice 5000 vise 8080, frontend et frontend-external visent 8080', () => {
    const port = (s: string) => a.graphe.liens.find((l) => l.de === `Service/default/${s}`)?.port;
    expect(port('emailservice')).toBe('grpc : 8080');
    expect(port('frontend')).toBe('http : 8080');
    expect(port('frontend-external')).toBe('http : 8080');
    expect(port('redis-cart')).toBe('tcp-redis : 6379');
  });

  it('35 ressources lues, 11 ServiceAccounts comptés et dits, loadgenerator sans Service', async () => {
    const s = await infra(fixture('microservices-demo.yaml'));
    expect(s.titre).toBe('35 ressources');
    expect(s.groupes[0].notes).toEqual([{ titre: '11 ressources lues, non dessinées', message: '11 ServiceAccounts dans default.' }]);
    const frontend = s.groupes[0].sections.find((x) => x.titre === 'frontend')!;
    expect(frontend.etapes[0]).toEqual({
      noeuds: [
        { titre: 'Service', detail: 'frontend : 80' },
        { titre: 'Service', detail: 'frontend-external : 80' },
      ],
    });
    expect(frontend.etapes[1]).toEqual({ lien: 'Les deux visent http : 8080', casse: false });
    const lg = s.groupes[0].sections.find((x) => x.titre === 'loadgenerator')!;
    expect(lg.etapes).toEqual([{ noeuds: [{ titre: 'Pods de loadgenerator', detail: 'Aucun Service ne les sélectionne' }] }]);
    expect(s.avis).toEqual([]);
  });
});

describe('exemple de la page (maquette infra.html)', () => {
  it('Ingress → Service → pods avec les ports, port nommé résolu, ConfigMap absente cassée depuis les pods', async () => {
    const s = await infra(outil.champs[0].exemple);
    expect(s.titre).toBe('12 ressources');
    expect(s.detail).toBe('Kubernetes. Namespace : default');
    const [web, api, jobs] = s.groupes[0].sections;
    expect(web.etapes).toEqual([
      { noeuds: [{ titre: 'Ingress', detail: 'web.example.com /' }] },
      { lien: 'http : 80', casse: false },
      { noeuds: [{ titre: 'Service', detail: 'web : 80' }] },
      { lien: 'http : 8080', casse: false },
      { noeuds: [{ titre: 'Pods de web', detail: 'Deployment / web' }] },
    ]);
    expect(web.deps).toEqual([{ moyen: 'envFrom', type: 'ConfigMap', nom: 'web-config', etat: 'présente', casse: false }]);
    expect(api.etapes[4]).toEqual({ noeuds: [{ titre: 'Pods d’api', detail: 'Deployment / api' }] });
    expect(api.deps).toEqual([
      { moyen: 'env', type: 'Secret', nom: 'api-env', etat: 'présent', casse: false },
      { moyen: 'envFrom', type: 'ConfigMap', nom: 'api-config', etat: 'absente', casse: true },
    ]);
    expect(jobs.deps).toEqual([{ moyen: 'volumes', type: 'PVC', nom: 'jobs-data', etat: 'présent', casse: false }]);
    expect(s.avis).toEqual([
      {
        niveau: 'danger',
        titre: 'Lien cassé : api → api-config',
        message: 'Le Deployment api utilise une ConfigMap absente de default. Ajoute api-config ou corrige son nom dans envFrom.',
      },
    ]);
  });
});

describe('sélecteurs', () => {
  it('tous les labels, dans le même namespace : correspondance partielle refusée et expliquée', async () => {
    const s = await infra(k([deploiement('web', 'app: web'), service('web', 'app: web, tier: front')]));
    const sec = s.groupes[0].sections.find((x) => x.titre === 'web' && x.etapes.some((e) => 'noeuds' in e && e.noeuds[0].titre === 'Service'))!;
    expect(sec.etapes).toContainEqual({ lien: 'Lien cassé : aucun pod', casse: true });
    expect(s.avis[0].message).toBe('Les pods de web n’ont pas tier=front. Tous les labels du sélecteur doivent correspondre.');
  });

  it('même nom dans deux namespaces : chaque Service ne voit que son namespace', () => {
    const a = analyse(
      k([deploiement('web', 'app: web', '', 'a'), deploiement('web', 'app: web', '', 'b'), service('web', 'app: web', 'a'), service('web', 'app: web', 'b')]),
    );
    expect(liens(a)).toEqual(['Service/a/web -> pods/a/Deployment/web', 'Service/b/web -> pods/b/Deployment/web']);
    expect(a.graphe.groupes.map((g) => g.titre)).toEqual(['Namespace : a', 'Namespace : b']);
  });

  it('namespace absent vaut default ; un autre namespace ne correspond pas', () => {
    const a = analyse(k([deploiement('web', 'app: web', '', 'default'), service('web', 'app: web'), service('autre', 'app: web', 'prod')]));
    expect(liens(a)).toEqual(['Service/default/web -> pods/default/Deployment/web']);
    expect(a.avis[0].message).toBe('Les pods de web correspondent, mais dans default. Un Service ne sélectionne que dans son namespace.');
  });

  it('matchExpressions du contrôleur : un modèle hors sélecteur est signalé', () => {
    const d = `apiVersion: apps/v1
kind: Deployment
metadata: {name: web}
spec:
  selector:
    matchLabels: {app: web}
    matchExpressions:
    - {key: tier, operator: In, values: [front, back]}
    - {key: canary, operator: DoesNotExist}
  template:
    metadata:
      labels: {app: web, tier: %TIER%}
    spec:
      containers: [{name: c, image: x}]`;
    expect(analyse(d.replace('%TIER%', 'front')).avis).toEqual([]);
    const a = analyse(d.replace('%TIER%', 'cache'));
    expect(a.avis[0].titre).toBe('Sélecteur du Deployment web');
  });

  it('Service sans sélecteur et Service ExternalName : ni pod, ni lien cassé', async () => {
    const s = await infra(
      k([
        'apiVersion: v1\nkind: Service\nmetadata: {name: manuel}\nspec:\n  ports: [{port: 5432}]',
        'apiVersion: v1\nkind: Service\nmetadata: {name: db}\nspec: {type: ExternalName, externalName: db.example.com}',
      ]),
    );
    expect(s.avis).toEqual([]);
    expect(s.groupes[0].sections.map((x) => x.etapes)).toEqual([
      [{ noeuds: [{ titre: 'Service', detail: 'manuel : 5432, sans sélecteur' }] }],
      [{ noeuds: [{ titre: 'Service', detail: 'ExternalName : db.example.com' }] }],
    ]);
  });

  it('deux Services vers les mêmes pods, et des pods sans Service', () => {
    const a = analyse(k([deploiement('web', 'app: web'), deploiement('seul', 'app: seul'), service('a', 'app: web'), service('b', 'app: web')]));
    expect(liens(a)).toEqual(['Service/default/a -> pods/default/Deployment/web', 'Service/default/b -> pods/default/Deployment/web']);
  });
});

describe('Ingress', () => {
  const ingress = `apiVersion: networking.k8s.io/v1
kind: Ingress
metadata: {name: entree}
spec:
  defaultBackend:
    service: {name: web, port: {number: 80}}
  rules:
  - host: a.example.com
    http:
      paths:
      - {path: /, pathType: Prefix, backend: {service: {name: web, port: {name: http}}}}
  - host: b.example.com
    http:
      paths:
      - {path: /api, pathType: Prefix, backend: {service: {name: api, port: {name: http}}}}`;

  it('defaultBackend et plusieurs hôtes : une flèche par règle, Service absent cassé', async () => {
    const texte = k([ingress, deploiement('web', 'app: web'), service('web', 'app: web')]);
    const a = analyse(texte);
    expect(a.graphe.liens.filter((l) => l.de === 'Ingress/default/entree').map((l) => [l.route, l.vers, l.port, l.etat])).toEqual([
      ['par défaut', 'Service/default/web', 'http : 80', 'ok'],
      ['a.example.com /', 'Service/default/web', 'http : 80', 'ok'],
      ['b.example.com /api', 'absent/Service/default/api', 'http', 'casse'],
    ]);
    expect(a.avis[0].message).toBe('L’Ingress entree vise le Service api, absent de default. Vérifie le nom du Service.');
    const s = await infra(texte);
    const absent = s.groupes[0].sections.find((x) => x.titre === 'api')!;
    expect(absent.etapes).toEqual([
      { noeuds: [{ titre: 'Ingress', detail: 'b.example.com /api' }] },
      { lien: 'Lien cassé : Service api absent', casse: true },
      { noeuds: [{ titre: 'Service', detail: 'api : absent', absent: true }] },
    ]);
  });

  it('port nommé inconnu du conteneur : lien cassé', () => {
    const a = analyse(k([deploiement('web', 'app: web'), service('web', 'app: web', '', '[{port: 80, targetPort: metrics}]')]));
    expect(a.graphe.liens[0]).toMatchObject({ etat: 'casse', port: 'port metrics introuvable' });
  });
});

describe('dépendances des pods', () => {
  const pod = (refs: string) =>
    deploiement(
      'app',
      'app: app',
      `        env:
        - name: A
          valueFrom: {configMapKeyRef: {name: cm-env, key: a, optional: true}}
        - name: B
          valueFrom: {secretKeyRef: {name: s-env, key: b}}
        envFrom:
        - secretRef: {name: s-from}
      imagePullSecrets: [{name: registre}]
      volumes:
      - {name: v1, configMap: {name: cm-vol}}
      - {name: v2, persistentVolumeClaim: {claimName: donnees}}
      - name: v3
        projected:
          sources:
          - secret: {name: s-proj}
          - configMap: {name: cm-proj, optional: true}
${refs}`,
    );

  it('env, envFrom, volumes, projected, imagePullSecrets ; optional: true n’est pas cassé', async () => {
    const s = await infra(k([pod(''), 'apiVersion: v1\nkind: Secret\nmetadata: {name: s-env}\ndata: {b: c2VjcmV0}']));
    expect(s.groupes[0].sections[0].deps).toEqual([
      { moyen: 'env', type: 'ConfigMap', nom: 'cm-env', etat: 'absente, facultative', casse: false },
      { moyen: 'env', type: 'Secret', nom: 's-env', etat: 'présent', casse: false },
      { moyen: 'envFrom', type: 'Secret', nom: 's-from', etat: 'absent', casse: true },
      { moyen: 'volumes', type: 'ConfigMap', nom: 'cm-vol', etat: 'absente', casse: true },
      { moyen: 'volumes', type: 'PVC', nom: 'donnees', etat: 'absent', casse: true },
      { moyen: 'projected', type: 'Secret', nom: 's-proj', etat: 'absent', casse: true },
      { moyen: 'projected', type: 'ConfigMap', nom: 'cm-proj', etat: 'absente, facultative', casse: false },
      { moyen: 'imagePullSecrets', type: 'Secret', nom: 'registre', etat: 'absent', casse: true },
    ]);
    expect(s.avis.filter((x) => x.niveau === 'danger')).toHaveLength(5);
  });

  it('StatefulSet, DaemonSet, Job et CronJob : leurs pods sont dessinés et reliés', () => {
    const modele = (kind: string, spec: string) => `apiVersion: apps/v1\nkind: ${kind}\nmetadata: {name: ${kind.toLowerCase()}}\nspec:\n${spec}`;
    const tpl = (ind: string) =>
      `${ind}template:\n${ind}  metadata: {labels: {app: x}}\n${ind}  spec:\n${ind}    containers: [{name: c, image: x, envFrom: [{configMapRef: {name: cfg}}]}]`;
    const a = analyse(
      k([
        modele('StatefulSet', `  selector: {matchLabels: {app: x}}\n${tpl('  ')}`),
        modele('DaemonSet', `  selector: {matchLabels: {app: x}}\n${tpl('  ')}`),
        modele('Job', tpl('  ')),
        modele('CronJob', `  schedule: "0 * * * *"\n  jobTemplate:\n    spec:\n${tpl('      ')}`),
        'apiVersion: v1\nkind: ConfigMap\nmetadata: {name: cfg}',
        service('x', 'app: x', '', '[{port: 80}]'),
      ]),
    );
    expect(liens(a)).toEqual(
      [
        'pods/default/CronJob/cronjob -> ConfigMap/default/cfg',
        'pods/default/DaemonSet/daemonset -> ConfigMap/default/cfg',
        'pods/default/Job/job -> ConfigMap/default/cfg',
        'pods/default/StatefulSet/statefulset -> ConfigMap/default/cfg',
        'Service/default/x -> pods/default/CronJob/cronjob',
        'Service/default/x -> pods/default/DaemonSet/daemonset',
        'Service/default/x -> pods/default/Job/job',
        'Service/default/x -> pods/default/StatefulSet/statefulset',
      ].sort(),
    );
  });
});

describe('lecture robuste', () => {
  it('documents vides, ressource sans nom, doublon, CRD inconnue : signalés, jamais inventés', async () => {
    const s = await infra(
      [
        '---',
        '',
        '---',
        'apiVersion: v1\nkind: ConfigMap\nmetadata: {}',
        '---',
        'apiVersion: v1\nkind: ConfigMap\nmetadata: {name: cfg}',
        '---',
        'apiVersion: v1\nkind: ConfigMap\nmetadata: {name: cfg}',
        '---',
        'apiVersion: example.com/v1\nkind: Widget\nmetadata: {name: w}',
        '---',
        '# commentaire seul',
      ].join('\n'),
    );
    expect(s.titre).toBe('4 ressources');
    expect(s.avis.map((x) => x.titre)).toEqual(['Ressource sans nom', 'Doublon : ConfigMap cfg']);
    expect(s.groupes[0].notes).toEqual([{ titre: '1 ressource lue, non dessinée', message: '1 Widget dans default.' }]);
  });

  it('kind: List déplié', () => {
    const a = analyse(`apiVersion: v1
kind: List
items:
- ${service('web', 'app: web').replaceAll('\n', '\n  ')}
- ${deploiement('web', 'app: web').trimEnd().replaceAll('\n', '\n  ')}`);
    expect(liens(a)).toEqual(['Service/default/web -> pods/default/Deployment/web']);
  });

  it('300 ressources acceptées, documents vides en plus ; 301 refusées ; nœuds absents non comptés', async () => {
    const cm = (i: number) => `apiVersion: v1\nkind: ConfigMap\nmetadata: {name: c${i}}`;
    const trois = Array.from({ length: 299 }, (_, i) => cm(i));
    // 299 ConfigMaps + un pod qui référence deux ConfigMaps absentes = 300 lues.
    trois.push('apiVersion: v1\nkind: Pod\nmetadata: {name: p}\nspec:\n  containers: [{name: c, image: x, envFrom: [{configMapRef: {name: x1}}, {configMapRef: {name: x2}}]}]');
    const texte = trois.join('\n---\n---\n');
    const s = await infra(texte);
    expect(s.titre).toBe('300 ressources');
    expect(s.exports?.svg).toContain('<svg');
    const r = (await outil.executer({ manifest: `${texte}\n---\n${cm(999)}` }, ctx)) as Extract<Resultat, { ok: false }>;
    expect([r.erreur.titre, r.erreur.message]).toEqual(['Trop de ressources', '301 ressources. Sépare ton fichier en groupes de 300 au maximum.']);
  });

  it('texte ni Kubernetes ni Compose, Helm et Kustomize : refus clairs', async () => {
    const titre = async (t: string) => {
      const r = (await outil.executer({ manifest: t }, ctx)) as Extract<Resultat, { ok: false }>;
      return [r.erreur.titre, r.erreur.message];
    };
    expect(await titre('nom: Alice\nage: 30')).toEqual([
      'Ni Kubernetes ni Compose',
      'Chaque ressource Kubernetes a un kind et une apiVersion. Un fichier Compose a une clé services.',
    ]);
    expect(await titre('image: {{ .Values.image }}')).toEqual(['Modèle Helm', 'Modèle Helm, à rendre d’abord avec helm template.']);
    expect(await titre('apiVersion: kustomize.config.k8s.io/v1beta1\nkind: Kustomization\nresources: [a.yaml]')).toEqual([
      'Kustomize',
      'Génère le YAML avant de le coller, avec kubectl kustomize.',
    ]);
  });
});
