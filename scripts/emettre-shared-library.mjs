// Émet la shared library à partir du Jenkinsfile de référence (même enveloppe
// que le générateur : un pipeline entier dans `def call`, plus le Jenkinsfile
// d'appel). Utilisé par la CI Jenkins jetable.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const racine = resolve(ici, '..');
const destination = process.argv[2] ?? '/tmp';

const jenkinsfile = readFileSync(resolve(racine, 'docs/references/pipeline.Jenkinsfile'), 'utf8').trimEnd();
const corps = jenkinsfile.split('\n').map((l) => (l ? `  ${l}` : l)).join('\n');
const groovy = `#!/usr/bin/env groovy\n// Shared library « my-shared-library ». Un pipeline entier dans une méthode \`call\`.\ndef call(Map params = [:]) {\n${corps}\n}\n`;
const appel = `@Library('my-shared-library@main') _\n\nmy-shared-library()\n`;

writeFileSync(resolve(destination, 'vars-my-shared-library.groovy'), groovy);
writeFileSync(resolve(destination, 'Jenkinsfile-appel'), appel);
console.log('shared library écrite');
