import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyser, outil } from './outil.ts';
import { textePort } from './compose.ts';
import type { Analyse } from './modele.ts';
import type { Sortie } from '../../lib/types.ts';

const fixture = (nom: string) => readFileSync(new URL(`./fixtures/${nom}`, import.meta.url), 'utf8');
const ctx = { maintenant: new Date('2026-12-28T00:00:00Z'), donnees: {} };

function analyse(texte: string): Analyse {
  const a = analyser(texte);
  if ('ok' in a) throw new Error(JSON.stringify(a));
  return a;
}
const liens = (a: Analyse) => a.graphe.liens.map((l) => `${l.de} -> ${l.vers} [${l.libelle}]${l.etat === 'casse' ? ' (casse)' : ''}`);

async function infra(texte: string) {
  const r = await outil.executer({ manifest: texte }, ctx);
  if (!r.ok) throw new Error(JSON.stringify(r.erreur));
  return r.sorties[0] as Extract<Sortie, { type: 'infra' }>;
}

describe('Compose : fixture courte (listes)', () => {
  it('format détecté et dit, depends_on, réseau, volume nommé et port', async () => {
    const a = analyse(fixture('compose-court.yaml'));
    expect(a.format).toBe('Compose');
    expect(liens(a)).toEqual([
      'svc/web -> svc/api [depends_on]',
      'svc/web -> net/local [networks]',
      'svc/api -> net/local [networks]',
      'svc/api -> vol/data [volumes : /data]',
    ]);
    const s = await infra(fixture('compose-court.yaml'));
    expect(s.titre).toBe('4 ressources');
    expect(s.detail).toBe('Compose. Réseau : local');
    expect(s.groupes[0].sections[0]).toEqual({
      titre: 'web',
      etapes: [{ noeuds: [{ titre: 'web', detail: '8080 sur l’hôte → 80 dans le conteneur' }] }],
      deps: [
        { moyen: 'depends_on', type: 'Service', nom: 'api', etat: 'présent', casse: false },
        { moyen: 'networks', type: 'Réseau', nom: 'local', etat: 'présent', casse: false },
      ],
    });
    expect(s.avis).toEqual([]);
  });
});

describe('Compose : fixture longue (objets)', () => {
  const a = analyse(fixture('compose-long.yaml'));

  it('depends_on en objet, réseaux en objet, volumes en objet, dossier monté, cibles absentes', () => {
    expect(liens(a)).toEqual([
      'svc/proxy -> svc/api [depends_on : service_healthy]',
      'svc/proxy -> net/public [networks]',
      'svc/proxy -> dir/./traefik.yaml [volumes : /etc/traefik/traefik.yaml]',
      'svc/api -> svc/db [depends_on : service_healthy]',
      'svc/api -> absent/svc/cache [depends_on]',
      'svc/api -> net/public [networks]',
      'svc/api -> net/interne [networks]',
      'svc/api -> vol/televersements [volumes : /srv/uploads]',
      'svc/db -> net/interne [networks]',
      'svc/db -> absent/net/supervision [networks] (casse)',
      'svc/db -> vol/pgdata [volumes : /var/lib/postgresql/data]',
      'svc/db -> absent/vol/sauvegardes [volumes : /backup] (casse)',
    ]);
    expect(a.avis.map((x) => x.titre)).toEqual(['Lien cassé : db → supervision', 'Lien cassé : db → sauvegardes']);
    expect(a.detail).toBe('Réseaux : public, interne, supervision');
  });

  it('ports publiés en forme courte et longue', () => {
    expect(a.graphe.noeuds.find((n) => n.id === 'svc/proxy')?.detail).toBe(
      '127.0.0.1:80 sur l’hôte → 80 dans le conteneur ; 443 sur l’hôte → 443 dans le conteneur',
    );
    expect(textePort('3000')).toBe('3000 dans le conteneur, port de l’hôte au hasard');
    expect(textePort(8080)).toBe('8080 dans le conteneur, port de l’hôte au hasard');
  });

  it('dépendance facultative (required: false) absente sans être cassée ; dossier « sur l’hôte »', async () => {
    const s = await infra(fixture('compose-long.yaml'));
    const api = s.groupes[0].sections.find((x) => x.titre === 'api')!;
    expect(api.deps[1]).toEqual({ moyen: 'depends_on', type: 'Service', nom: 'cache', etat: 'absent, facultatif', casse: false });
    const proxy = s.groupes[0].sections.find((x) => x.titre === 'proxy')!;
    expect(proxy.deps[2]).toEqual({ moyen: 'volumes : /etc/traefik/traefik.yaml', type: 'Dossier', nom: './traefik.yaml', etat: 'sur l’hôte', casse: false });
  });
});
