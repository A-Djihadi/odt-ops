// Calcul d'une adresse IPv4 en notation CIDR : réseau, masque, diffusion,
// plage, nombre d'hôtes et découpage en sous-réseaux. IPv4 uniquement (v1).

export interface InfoCidr {
  adresse: string;
  prefixe: number;
  reseau: string;
  masque: string;
  diffusion: string;
  premiere: string;
  derniere: string;
  utilisables: string;
}

export interface SousReseau {
  reseau: string;
  plage: string;
  diffusion: string;
}

export type ResultatCidr =
  | {
      ok: true;
      info: InfoCidr;
      sousReseaux: SousReseau[];
      alertes: { niveau: 'info' | 'attention' | 'danger'; message: string }[];
    }
  | { ok: false; erreur: string };

function octetsVersEntier(octets: number[]): number {
  return ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
}

function entierVersIp(n: number): string {
  return `${(n >>> 24) & 255}.${(n >>> 16) & 255}.${(n >>> 8) & 255}.${n & 255}`;
}

function masquePour(prefixe: number): number {
  return prefixe === 0 ? 0 : (~0 << (32 - prefixe)) >>> 0;
}

export function analyserCidr(entree: string, decouper: string): ResultatCidr {
  const brut = entree.trim();
  if (brut === '') {
    return {
      ok: false,
      erreur: 'Adresse CIDR : saisie vide. Donne une adresse IPv4 avec son préfixe, par exemple « 192.168.1.10/26 ».',
    };
  }
  if (brut.includes(':')) {
    return { ok: false, erreur: 'IPv6 non prise en charge : cet outil traite les adresses IPv4 uniquement.' };
  }
  const morceaux = brut.split('/');
  if (morceaux.length !== 2) {
    return {
      ok: false,
      erreur: 'Adresse CIDR : il faut une adresse IPv4 suivie de « /préfixe », par exemple « 192.168.1.10/26 ».',
    };
  }
  const [ipBrut, prefixeBrut] = morceaux;
  const octetsBruts = ipBrut.split('.');
  if (octetsBruts.length !== 4 || octetsBruts.some((o) => !/^\d+$/.test(o))) {
    return { ok: false, erreur: `Adresse IPv4 invalide : « ${ipBrut} ». Chaque octet doit être entre 0 et 255.` };
  }
  const octets = octetsBruts.map(Number);
  if (octets.some((o) => o < 0 || o > 255)) {
    return { ok: false, erreur: `Adresse IPv4 invalide : « ${ipBrut} ». Chaque octet doit être entre 0 et 255.` };
  }
  if (!/^\d+$/.test(prefixeBrut)) {
    return { ok: false, erreur: `Préfixe invalide : « ${prefixeBrut} ».` };
  }
  const prefixe = Number(prefixeBrut);
  if (prefixe < 0 || prefixe > 32) {
    return { ok: false, erreur: `Préfixe invalide : ${prefixe} doit être compris entre 0 et 32.` };
  }

  const ip = octetsVersEntier(octets);
  const masque = masquePour(prefixe);
  const reseau = (ip & masque) >>> 0;
  const diffusion = (reseau | (~masque >>> 0)) >>> 0;

  const alertes: NonNullable<Extract<ResultatCidr, { ok: true }>['alertes']> = [];
  let premiere: string;
  let derniere: string;
  let utilisables: string;
  if (prefixe === 32) {
    premiere = entierVersIp(reseau);
    derniere = premiere;
    utilisables = '1';
    alertes.push({ niveau: 'info', message: 'Préfixe /32 : une seule adresse (l\u2019hôte lui-même).' });
  } else if (prefixe === 31) {
    premiere = entierVersIp(reseau);
    derniere = entierVersIp(diffusion);
    utilisables = '2';
    alertes.push({ niveau: 'info', message: 'Préfixe /31 : les deux adresses sont utilisables (RFC 3021).' });
  } else {
    premiere = entierVersIp((reseau + 1) >>> 0);
    derniere = entierVersIp((diffusion - 1) >>> 0);
    utilisables = String(2 ** (32 - prefixe) - 2);
  }

  const info: InfoCidr = {
    adresse: entierVersIp(ip),
    prefixe,
    reseau: entierVersIp(reseau),
    masque: `${entierVersIp(masque)} (/${prefixe})`,
    diffusion: entierVersIp(diffusion),
    premiere,
    derniere,
    utilisables,
  };

  const sousReseaux: SousReseau[] = [];
  const brutDecouper = decouper.trim();
  if (brutDecouper !== '') {
    if (!/^\d+$/.test(brutDecouper)) {
      return { ok: false, erreur: `Préfixe de découpage invalide : « ${brutDecouper} ».` };
    }
    const q = Number(brutDecouper);
    if (q < 0 || q > 32) {
      return { ok: false, erreur: `Préfixe de découpage invalide : ${q} doit être compris entre 0 et 32.` };
    }
    if (q <= prefixe) {
      return {
        ok: false,
        erreur: `Le préfixe de découpage (/${q}) doit être plus grand que celui du réseau (/${prefixe}).`,
      };
    }
    const taille = 2 ** (32 - q);
    const nombre = 2 ** (q - prefixe);
    for (let i = 0; i < nombre; i++) {
      const r = (reseau + i * taille) >>> 0;
      const b = (r + taille - 1) >>> 0;
      sousReseaux.push({
        reseau: `${entierVersIp(r)}/${q}`,
        plage: `${entierVersIp((r + 1) >>> 0)} – ${entierVersIp((b - 1) >>> 0)}`,
        diffusion: entierVersIp(b),
      });
    }
  }

  return { ok: true, info, sousReseaux, alertes };
}
