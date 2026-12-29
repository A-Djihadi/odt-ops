// Exports du visualiseur d'infra : SVG et PNG téléchargés, Mermaid copié.
// Le SVG et le texte Mermaid sont déjà dans la page (produits par l'outil
// depuis le graphe) ; le PNG est dessiné depuis ce même SVG.

export function telecharger(blob: Blob, nom: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// URL data: (permise par la CSP img-src), dessinée au double de sa taille.
export async function svgVersPng(svg: string, echelle = 2): Promise<Blob> {
  const image = new Image();
  await new Promise((ok, ko) => {
    image.onload = ok;
    image.onerror = ko;
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * echelle));
  canvas.height = Math.max(1, Math.round(image.height * echelle));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas indisponible');
  ctx.scale(echelle, echelle);
  ctx.drawImage(image, 0, 0);
  return new Promise((ok, ko) => canvas.toBlob((b) => (b ? ok(b) : ko(new Error('PNG vide'))), 'image/png'));
}

function signaler(bouton: HTMLButtonElement, texte: string): void {
  const span = bouton.querySelector('span');
  const libelle = bouton.dataset.label ?? bouton.textContent ?? '';
  const cible = span ?? bouton;
  cible.textContent = texte;
  setTimeout(() => {
    cible.textContent = libelle;
  }, 2000);
}

// Un calcul en cours (saisie qui vient d'arriver) : on attend son résultat,
// pour exporter le schéma du texte affiché et non celui d'avant.
async function attendreCalcul(racine: HTMLElement): Promise<void> {
  const debut = Date.now();
  while (racine.dataset.calcul !== undefined && Date.now() - debut < 6000) {
    await new Promise((ok) => setTimeout(ok, 30));
  }
}

// Délégation sur le conteneur du résultat : survit à chaque re-rendu.
export function brancherExports(racine: HTMLElement): void {
  if (racine.dataset.exportsBranches !== undefined) return;
  racine.dataset.exportsBranches = '';
  racine.addEventListener('click', (e) => {
    const bouton = (e.target as Element | null)?.closest?.('[data-export]');
    if (!(bouton instanceof HTMLButtonElement)) return;
    const type = bouton.dataset.export;
    const source = (nom: string) => racine.querySelector<HTMLElement>(`[data-infra] [data-source="${nom}"]`)?.textContent ?? '';
    const libelle = (nom: string) => racine.querySelector<HTMLButtonElement>(`[data-export="${nom}"]`) ?? bouton;
    const agir = () => {
      // Le calcul a pu finir en erreur : plus de schéma, rien à exporter.
      if (!racine.querySelector('[data-infra]')) return;
      if (type === 'svg') {
        telecharger(new Blob([source('svg')], { type: 'image/svg+xml' }), 'infra.svg');
      } else if (type === 'png') {
        svgVersPng(source('svg')).then(
          (b) => telecharger(b, 'infra.png'),
          () => signaler(libelle('png'), 'PNG impossible'),
        );
      } else if (type === 'mermaid') {
        navigator.clipboard.writeText(source('mermaid')).then(
          () => signaler(libelle('mermaid'), 'Copié'),
          () => signaler(libelle('mermaid'), 'Copie refusée'),
        );
      }
    };
    // Sans calcul en cours, l'action part dans le geste lui-même (presse-papiers).
    if (racine.dataset.calcul === undefined) agir();
    else void attendreCalcul(racine).then(agir);
  });
}
