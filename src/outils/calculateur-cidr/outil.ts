import { analyserCidr } from '../../lib/cidr.ts';
import type { Contexte, Entree, Outil, Resultat, Sortie } from '../../lib/types.ts';

export const outil: Outil = {
  slug: 'calculateur-cidr',
  titre: 'Calculateur CIDR',
  resume:
    "Trouve le masque et les adresses disponibles à partir d’une IPv4 en notation CIDR. Tu peux aussi découper le réseau en sous-réseaux.",
  famille: 'devops',
  publics: ['P1', 'P2'],
  exempleAccueil: '192.168.1.0/24',
  champs: [
    { type: 'texte', nom: 'cidr', libelle: 'Adresse CIDR', exemple: '192.168.1.10/26' },
    { type: 'texte', nom: 'decouper', libelle: 'Préfixe des sous-réseaux, sans / (facultatif)', exemple: '' },
  ],
  lies: ['decodeur-jwt'],
  async executer(entree: Entree, _ctx: Contexte): Promise<Resultat> {
    const r = analyserCidr(entree['cidr'] ?? '', entree['decouper'] ?? '');
    if (!r.ok) return { ok: false, erreur: { message: r.erreur } };
    const lignes = [
      ['Réseau', r.info.reseau],
      ['Masque', r.info.masque],
      ['Diffusion', r.info.diffusion],
      ['Plage', `${r.info.premiere} – ${r.info.derniere}`],
      ['Adresses utilisables', r.info.utilisables],
    ];
    const sorties: Sortie[] = [
      { type: 'tableau', titre: 'Adresse réseau', colonnes: ['Propriété', 'Valeur'], lignes },
    ];
    if (r.sousReseaux.length > 0) {
      sorties.push({
        type: 'tableau',
        titre: `Découpage en ${r.sousReseaux.length} sous-réseaux`,
        colonnes: ['Réseau', 'Plage', 'Diffusion'],
        lignes: r.sousReseaux.map((s) => [s.reseau, s.plage, s.diffusion]),
      });
    }
    return { ok: true, sorties, alertes: r.alertes };
  },
};
