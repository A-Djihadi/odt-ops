// Dépôt de fichier commun aux outils du lot 2 (critique, brief point 1) :
// glisser-déposer et bouton passent par la même fonction `lireFichier`. La
// taille est lue sur File.size avant toute lecture ; Excel, Word, PDF et les
// binaires sont refusés avec un message clair. Le fichier est lu dans le
// navigateur : aucune requête réseau, aucun stockage.

export const formatRefuse =
  'Les fichiers Excel, Word, PDF et les autres fichiers binaires ne sont pas pris en charge. Choisis du texte, du YAML ou du JSON.';

export type LectureFichier = { ok: true; texte: string } | { ok: false; titre: string; message: string };

const EXTENSIONS_BINAIRES =
  /\.(xlsx?|xlsm|docx?|docm|pptx?|odt|ods|odp|pdf|rtf|zip|gz|tgz|bz2|xz|7z|rar|tar|jar|war|exe|dll|so|dylib|bin|iso|dmg|png|jpe?g|gif|webp|bmp|ico|tiff?|heic|mp3|mp4|mov|avi|mkv|wav|ogg|flac|woff2?|ttf|otf|class|pyc|wasm|sqlite|db)$/i;

// Signatures de début de fichier : PDF, ZIP (xlsx, docx, jar), OLE (xls, doc),
// gzip, PNG, JPEG, GIF.
const SIGNATURES: number[][] = [
  [0x25, 0x50, 0x44, 0x46],
  [0x50, 0x4b, 0x03, 0x04],
  [0xd0, 0xcf, 0x11, 0xe0],
  [0x1f, 0x8b],
  [0x89, 0x50, 0x4e, 0x47],
  [0xff, 0xd8, 0xff],
  [0x47, 0x49, 0x46, 0x38],
];

export function tailleLisible(octets: number): string {
  if (octets < 1_000_000) return `${Math.ceil(octets / 1000)} Ko`;
  const mo = Math.round(octets / 100_000) / 10;
  if (mo <= 1) return 'plus de 1 Mo';
  return `${String(mo).replace('.', ',')} Mo`;
}

const limiteLisible = (octets: number) =>
  octets >= 1_000_000 ? `${String(octets / 1_000_000).replace('.', ',')} Mo` : `${octets / 1000} Ko`;

export async function lireFichier(fichier: File, limite: number): Promise<LectureFichier> {
  // 1. Taille, sans lire un seul octet.
  if (fichier.size > limite) {
    return {
      ok: false,
      titre: 'Fichier refusé',
      message: `Ce fichier fait ${tailleLisible(fichier.size)}. Choisis un fichier de ${limiteLisible(limite)} maximum.`,
    };
  }
  // 2. Extension parlante, toujours sans lecture.
  if (EXTENSIONS_BINAIRES.test(fichier.name)) return { ok: false, titre: 'Format refusé', message: formatRefuse };

  // 3. Contenu : signature connue ou octet nul = binaire ; sinon UTF-8 strict.
  const octets = new Uint8Array(await fichier.arrayBuffer());
  const binaire =
    SIGNATURES.some((sig) => sig.every((o, i) => octets[i] === o)) || octets.subarray(0, 8000).includes(0);
  if (binaire) return { ok: false, titre: 'Format refusé', message: formatRefuse };
  try {
    // ignoreBOM : la marque BOM reste dans le texte, pour être signalée.
    const texte = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(octets);
    return { ok: true, texte };
  } catch {
    return { ok: false, titre: 'Encodage refusé', message: 'Enregistre ce fichier en UTF-8, puis dépose-le de nouveau.' };
  }
}

// Texte brut d'un fichier déposé. Un textarea ramène toute fin de ligne à LF
// (norme HTML) : sans ce texte gardé à part, un fichier CRLF paraîtrait LF.
// Il sert tant que le champ montre exactement ce fichier.
const bruts = new WeakMap<HTMLTextAreaElement, string>();

export function valeurChamp(champ: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): string {
  if (!(champ instanceof HTMLTextAreaElement)) return champ.value;
  const brut = bruts.get(champ);
  if (brut !== undefined && brut.replace(/\r\n?/g, '\n') === champ.value) return brut;
  return champ.value;
}

// --- Câblage dans la page ---------------------------------------------------

// Relie un champ à ses messages d'erreur visibles (aria-describedby) : les
// identifiants possibles sont listés dans data-erreurs, un message masqué
// n'est jamais lu.
export function relierErreurs(champ: HTMLElement): void {
  const ids = (champ.dataset.erreurs ?? '')
    .split(' ')
    .filter((id) => id && document.getElementById(id)?.hidden === false);
  if (ids.length > 0) champ.setAttribute('aria-describedby', ids.join(' '));
  else champ.removeAttribute('aria-describedby');
}

export function brancherDepots(racine: HTMLElement): void {
  for (const zone of racine.querySelectorAll<HTMLElement>('[data-depot]')) brancherDepot(zone);
}

function brancherDepot(zone: HTMLElement): void {
  const nom = zone.dataset.depot ?? '';
  const champ = zone.closest('form')?.querySelector<HTMLTextAreaElement>(`textarea[name="${CSS.escape(nom)}"]`);
  const entree = zone.querySelector<HTMLInputElement>('input[type="file"]');
  const choisir = zone.querySelector<HTMLButtonElement>('[data-choisir]');
  const charges = [...zone.querySelectorAll<HTMLElement>('[data-charge]')];
  const vide = zone.querySelector<HTMLElement>('[data-vide]');
  const nomFichier = zone.querySelector<HTMLElement>('[data-nom-fichier]');
  const retirer = zone.querySelector<HTMLButtonElement>('[data-retirer]');
  const erreur = zone.parentElement?.querySelector<HTMLElement>(`[data-erreur-depot="${CSS.escape(nom)}"]`);
  if (!champ || !entree || !choisir || !vide || !nomFichier || !retirer || !erreur) return;
  const limite = Number(zone.dataset.tailleMax ?? '1000000');
  let nomCharge = '';

  const montrerErreur = (message: string | null) => {
    if (message) {
      erreur.textContent = message;
      erreur.hidden = false;
    } else {
      erreur.textContent = '';
      erreur.hidden = true;
    }
    relierErreurs(champ);
  };

  const afficherCharge = (nomAffiche: string | null) => {
    nomCharge = nomAffiche ?? '';
    for (const el of charges) el.hidden = nomAffiche === null;
    vide.hidden = nomAffiche !== null;
    choisir.hidden = nomAffiche !== null;
    nomFichier.textContent = nomAffiche ?? '';
    retirer.setAttribute('aria-label', nomAffiche ? `Retirer ${nomAffiche}` : 'Retirer le fichier');
  };

  const poser = (texte: string) => {
    bruts.set(champ, texte);
    champ.value = texte;
    champ.dispatchEvent(new Event('input', { bubbles: true }));
  };

  // Un seul chemin pour le glisser-déposer et le bouton.
  const charger = async (fichier: File | undefined) => {
    if (!fichier) return;
    const r = await lireFichier(fichier, limite);
    if (!r.ok) {
      montrerErreur(`${r.titre} : ${r.message}`);
      return;
    }
    montrerErreur(null);
    afficherCharge(fichier.name);
    poser(r.texte);
  };

  choisir.addEventListener('click', () => entree.click());
  entree.addEventListener('change', () => {
    void charger(entree.files?.[0]);
    entree.value = '';
  });

  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    zone.classList.add('over');
  });
  zone.addEventListener('dragleave', (e) => {
    if (!zone.contains(e.relatedTarget as Node | null)) zone.classList.remove('over');
  });
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('over');
    void charger(e.dataTransfer?.files?.[0]);
  });

  retirer.addEventListener('click', () => {
    afficherCharge(null);
    montrerErreur(null);
    poser('');
    // Le focus revient sur le bouton qui permet d'en choisir un autre.
    choisir.focus();
  });

  // Une saisie après un dépôt : le nom reste, marqué comme modifié.
  champ.addEventListener('input', (e) => {
    if (!e.isTrusted || !nomCharge) return;
    nomFichier.textContent = `${nomCharge} (modifié)`;
  });
}
