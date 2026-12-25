// Décodage d'un JWT (en-tête et contenu), sans jamais vérifier la signature.
// Base64url → UTF-8, alertes sur exp et alg:none, refus des JWE (5 parties).

export interface EnteteJwt {
  alg?: string;
  [k: string]: unknown;
}

export type ResultatJwt =
  | {
      ok: true;
      entete: string;
      contenu: string;
      alertes: { niveau: 'info' | 'attention' | 'danger'; message: string }[];
    }
  | { ok: false; erreur: string };

function base64urlDecode(s: string): string {
  const b64 = s.replaceAll('-', '+').replaceAll('_', '/');
  const rembourrage = '='.repeat((4 - (b64.length % 4)) % 4);
  let binaire: string;
  try {
    binaire = atob(b64 + rembourrage);
  } catch {
    throw new Error('base64url invalide');
  }
  const octets = Uint8Array.from(binaire, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(octets);
}

function lireJson(s: string, partie: string): unknown {
  let texte: string;
  try {
    texte = base64urlDecode(s);
  } catch {
    throw new Error(`Encodage base64url incorrect dans ${partie}. Vérifie que tu as copié le jeton en entier.`);
  }
  try {
    return JSON.parse(texte);
  } catch {
    throw new Error(`Le texte décodé dans ${partie} n’est pas du JSON valide.`);
  }
}

export function analyserJwt(entree: string, maintenant: Date): ResultatJwt {
  const brut = entree.trim();
  if (brut === '') {
    return { ok: false, erreur: 'Colle un JWT de test au format en-tête.contenu.signature.' };
  }
  const parties = brut.split('.');
  if (parties.length === 5) {
    return { ok: false, erreur: 'Ces cinq parties ressemblent à un JWE. Le décodeur ne peut pas déchiffrer ce jeton.' };
  }
  if (parties.length !== 3) {
    return {
      ok: false,
      erreur: `Le décodeur attend trois parties séparées par des points. Nombre de parties reçues : ${parties.length}.`,
    };
  }

  let enteteObj: unknown;
  let contenuObj: unknown;
  try {
    enteteObj = lireJson(parties[0], "l’en-tête");
  } catch (e) {
    return { ok: false, erreur: e instanceof Error ? e.message : String(e) };
  }
  try {
    contenuObj = lireJson(parties[1], 'le contenu');
  } catch (e) {
    return { ok: false, erreur: e instanceof Error ? e.message : String(e) };
  }

  const entete = enteteObj as EnteteJwt;
  const contenu = contenuObj as Record<string, unknown>;
  const alertes: NonNullable<Extract<ResultatJwt, { ok: true }>['alertes']> = [];

  alertes.push({ niveau: 'info', message: 'Signature non vérifiée. Le contenu a pu être modifié.' });

  if (entete.alg === 'none') {
    alertes.push({ niveau: 'danger', message: '« alg: none » indique que le jeton n’est pas signé. Ne l’utilise pas comme preuve d’identité.' });
  }

  if (typeof contenu.exp === 'number') {
    if (contenu.exp * 1000 < maintenant.getTime()) {
      const date = new Intl.DateTimeFormat('fr-FR', {
        dateStyle: 'long',
        timeStyle: 'short',
      }).format(new Date(contenu.exp * 1000));
      alertes.push({ niveau: 'danger', message: `Jeton expiré depuis le ${date}.` });
    }
  } else {
    alertes.push({ niveau: 'attention', message: 'Expiration inconnue : le champ « exp » manque ou n’est pas un nombre.' });
  }

  return {
    ok: true,
    entete: JSON.stringify(enteteObj, null, 2),
    contenu: JSON.stringify(contenuObj, null, 2),
    alertes,
  };
}
