// Copie locale des définitions Kubernetes de yannh/kubernetes-json-schema
// (Apache-2.0, fichier LICENSE lu : ADR-0010), à un commit fixe. Lancé à la
// main pour changer de version ; le build ne télécharge rien.
//
// Seule modification : les descriptions sont retirées (le validateur ne les
// affiche pas, et elles font les deux tiers du poids). Le reste est le
// `_definitions.json` publié, tel quel.
//
//   node scripts/telecharger-schemas-kubernetes.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const COMMIT = 'd1c4696e4196b30341bd6831f1eaead0585ce936';
export const VERSIONS = ['v1.36.8', 'v1.37.4', 'v1.38.0'];

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Retire le mot-clé `description`, jamais une propriété nommée « description ».
function sansDescriptions(n, dansProprietes = false) {
  if (Array.isArray(n)) return n.map((x) => sansDescriptions(x));
  if (n && typeof n === 'object') {
    const o = {};
    for (const [k, v] of Object.entries(n)) {
      if (k === 'description' && !dansProprietes) continue;
      o[k] = sansDescriptions(v, k === 'properties' && !dansProprietes);
    }
    return o;
  }
  return n;
}

for (const v of VERSIONS) {
  const url = `https://raw.githubusercontent.com/yannh/kubernetes-json-schema/${COMMIT}/${v}/_definitions.json`;
  const rep = await fetch(url);
  if (!rep.ok) throw new Error(`${url} : ${rep.status}`);
  const brut = await rep.json();
  const sortie = resolve(racine, 'data/kubernetes', `${v}.json`);
  mkdirSync(dirname(sortie), { recursive: true });
  writeFileSync(sortie, JSON.stringify({ source: url, definitions: sansDescriptions(brut.definitions) }) + '\n');
  console.log(`${v} : ${sortie}`);
}
