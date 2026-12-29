// Compile au build les validateurs Kubernetes (ticket 14) : un module ES par
// version mineure, en code Ajv « standalone ». Aucun eval ni new Function dans
// le navigateur : la CSP reste `script-src 'self'`. Vite en fait un fichier
// haché sous /_astro/, chargé seulement pour la version choisie.
//
// Entrée : data/kubernetes/v1.X.Y.json (définitions de yannh/kubernetes-json-schema,
// copiées par scripts/telecharger-schemas-kubernetes.mjs). Le schéma de chaque
// type reproduit la variante `-standalone-strict` utilisée par
// `kubeconform -strict`, mais partage ses définitions au lieu de les recopier
// dans chaque type (même règles, voir openapi2jsonschema/util.py) :
//   - additionalProperties: false sur tout objet qui a des propriétés ;
//   - format int-or-string remplacé par « texte ou entier » ;
//   - apiVersion et kind fixés par type ;
//   - champ facultatif : `null` accepté, champ requis : `null` refusé.
//
//   node scripts/schemas-kubernetes.mjs        (ne recompile que si l'entrée change)
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import standaloneCode from 'ajv/dist/standalone/index.js';

const ici = fileURLToPath(import.meta.url);
const racine = resolve(dirname(ici), '..');
const SORTIE = resolve(racine, 'src/outils/validateur-kubernetes/generes');
export const VERSIONS = ['v1.36.8', 'v1.37.4', 'v1.38.0'];

// Types absents de la variante standalone de yannh (donc ignorés par
// kubeconform) : leur schéma décrit un schéma JSON, ou vit sous `pkg`.
const EXCLUS = /\.(?:CustomResourceDefinition|CustomResourceDefinitionList)$/;

const nomRef = (ref) => ref.replace(/^.*#\/definitions\//, '');

function strict(n) {
  if (Array.isArray(n)) return n.map(strict);
  if (!n || typeof n !== 'object') return n;
  const o = {};
  for (const [k, v] of Object.entries(n)) o[k] = strict(v);
  if (o.properties && !('additionalProperties' in o)) o.additionalProperties = false;
  if (o.format === 'int-or-string') return { oneOf: [{ type: 'string' }, { type: 'integer' }] };
  return o;
}

// `"type": "x"` devient `["x", "null"]` sauf pour un champ requis de son objet.
// Port de allow_null_optional_fields : `parent` et `grand` suivent la même
// logique. Un $ref garde sa cible partagée ; la cible existe en deux
// variantes, dont seule la ligne `type` du sommet diffère (suffixe __n).
function requis(grand, cle) {
  return Boolean(grand && !Array.isArray(grand) && Array.isArray(grand.required) && grand.required.includes(cle));
}
function nullable(n, parent, grand, cle) {
  if (Array.isArray(n)) return n.map((x) => nullable(x, n, parent, cle));
  if (!n || typeof n !== 'object') return n;
  if (typeof n.$ref === 'string') {
    return { $ref: `#/definitions/${nomRef(n.$ref)}${requis(grand, cle) ? '' : '__n'}` };
  }
  const o = {};
  for (const [k, v] of Object.entries(n)) {
    if (k === 'type' && typeof v === 'string' && v !== 'null') o[k] = requis(grand, cle) ? v : [v, 'null'];
    else if (v && typeof v === 'object') o[k] = nullable(v, n, parent, k);
    else o[k] = v;
  }
  return o;
}

// Valeurs permises que l'OpenAPI v2 de Kubernetes ne liste plus, mais que le
// serveur d'API refuse hors liste. Seul écart volontaire avec kubeconform,
// plus strict : `imagePullPolicy: Sometimes` est une erreur ici. `null` reste
// permis, comme pour tout champ facultatif.
const PULL = ['Always', 'IfNotPresent', 'Never'];
const PROTOCOLE = ['TCP', 'UDP', 'SCTP'];
export const LISTES = {
  'io.k8s.api.core.v1.Container': { imagePullPolicy: PULL },
  'io.k8s.api.core.v1.EphemeralContainer': { imagePullPolicy: PULL },
  'io.k8s.api.core.v1.PodSpec': {
    restartPolicy: ['Always', 'OnFailure', 'Never'],
    dnsPolicy: ['ClusterFirst', 'ClusterFirstWithHostNet', 'Default', 'None'],
  },
  'io.k8s.api.core.v1.ServiceSpec': {
    type: ['ClusterIP', 'NodePort', 'LoadBalancer', 'ExternalName'],
    externalTrafficPolicy: ['Cluster', 'Local'],
    sessionAffinity: ['ClientIP', 'None'],
  },
  'io.k8s.api.core.v1.ServicePort': { protocol: PROTOCOLE },
  'io.k8s.api.core.v1.ContainerPort': { protocol: PROTOCOLE },
  'io.k8s.api.apps.v1.DeploymentStrategy': { type: ['Recreate', 'RollingUpdate'] },
};

function ajouterListes(defs) {
  for (const [nom, champs] of Object.entries(LISTES)) {
    for (const [champ, valeurs] of Object.entries(champs)) {
      const schema = defs[nom]?.properties?.[champ];
      if (schema) schema.enum = [...valeurs, null];
    }
  }
  return defs;
}

export function construireSchema(definitions) {
  const defs = ajouterListes(strict(definitions));
  const sortie = {};
  for (const [nom, def] of Object.entries(defs)) {
    // Les enfants d'une cible partagée sont traités hors contexte : le
    // contexte d'appel ne change que la ligne `type` du sommet.
    const enfants = {};
    for (const [k, v] of Object.entries(def)) enfants[k] = v && typeof v === 'object' ? nullable(v, def, {}, k) : v;
    sortie[nom] = enfants;
    sortie[`${nom}__n`] = typeof def.type === 'string' && def.type !== 'null' ? { ...enfants, type: [def.type, 'null'] } : enfants;
  }
  const types = {};
  for (const [nom, def] of Object.entries(defs)) {
    const gvks = def['x-kubernetes-group-version-kind'];
    if (!gvks || EXCLUS.test(nom) || nom.includes('.pkg.') || !def.properties) continue;
    for (const g of gvks) {
      const apiVersion = g.group ? `${g.group}/${g.version}` : g.version;
      const proprietes = {};
      for (const [champ, schema] of Object.entries(def.properties)) proprietes[champ] = nullable(schema, def.properties, null, champ);
      if (proprietes.apiVersion) proprietes.apiVersion = { ...proprietes.apiVersion, enum: [apiVersion] };
      if (proprietes.kind) proprietes.kind = { ...proprietes.kind, enum: [g.kind] };
      const racineType = { type: 'object', additionalProperties: false, properties: proprietes };
      if (def.required) racineType.required = def.required;
      const id = `${apiVersion}/${g.kind}`;
      sortie[`R:${id}`] = racineType;
      types[id] = `R:${id}`;
    }
  }
  return { definitions: sortie, types };
}

// Squelette des schémas : seulement les noms de champs, pour proposer le plus
// proche d'un champ inconnu (`replica` → `replicas`). Un nœud vaut le nom
// d'une définition, ou { p: champs, i: éléments, a: valeurs d'une table }.
function reduire(n) {
  if (!n || typeof n !== 'object') return 0;
  if (typeof n.$ref === 'string') return nomRef(n.$ref).replace(/__n$/, '');
  const o = {};
  if (n.properties) o.p = Object.fromEntries(Object.entries(n.properties).map(([k, v]) => [k, reduire(v)]));
  if (n.items && typeof n.items === 'object') o.i = reduire(n.items);
  if (n.additionalProperties && typeof n.additionalProperties === 'object') o.a = reduire(n.additionalProperties);
  return Object.keys(o).length ? o : 0;
}
function champsPermis(definitions) {
  const squelette = {};
  for (const [nom, def] of Object.entries(definitions)) if (!nom.endsWith('__n')) squelette[nom] = reduire(def);
  return squelette;
}

export function compiler(source) {
  const { definitions, types } = construireSchema(source.definitions);
  const ajv = new Ajv({
    code: { source: true, esm: true, lines: false },
    strict: false,
    allErrors: true,
    validateFormats: false,
    logger: false,
  });
  ajv.addSchema({ $id: 'k8s', definitions });
  const exports = {};
  const index = {};
  Object.entries(types).forEach(([id, nom], i) => {
    exports[`r${i}`] = `k8s#/definitions/${nom.replaceAll('~', '~0').replaceAll('/', '~1')}`;
    index[id] = `r${i}`;
  });
  const code = standaloneCode(ajv, exports);
  return { code, index, champs: champsPermis(definitions) };
}

function generer(version) {
  const entree = resolve(racine, 'data/kubernetes', `${version}.json`);
  const mineure = version.replace(/^v(\d+\.\d+)\..*$/, '$1');
  const fichier = resolve(SORTIE, `${mineure}.js`);
  const empreinte = createHash('sha256').update(readFileSync(entree)).update(readFileSync(ici)).digest('hex').slice(0, 16);
  if (existsSync(fichier) && readFileSync(fichier, 'utf8').startsWith(`// ${empreinte}\n`)) return;
  const source = JSON.parse(readFileSync(entree, 'utf8'));
  const { code, index, champs } = compiler(source);
  mkdirSync(SORTIE, { recursive: true });
  writeFileSync(
    fichier,
    `// ${empreinte}\n// Généré par scripts/schemas-kubernetes.mjs depuis ${source.source}. Ne pas modifier.\n` +
      `${code}\nexport const version = ${JSON.stringify(version.slice(1))};\n` +
      `export const types = ${JSON.stringify(index)};\nexport const champs = ${JSON.stringify(champs)};\n`,
  );
  console.log(`schémas Kubernetes ${mineure} : ${Object.keys(index).length} types`);
}

if (process.argv[1] && resolve(process.argv[1]) === ici) {
  for (const v of VERSIONS) generer(v);
}
