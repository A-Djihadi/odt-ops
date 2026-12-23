// Recherche de l'accueil : filtre les lignes du catalogue sans requête réseau.
export function brancherRecherche(): void {
  const champ = document.querySelector<HTMLInputElement>('.search input');
  if (!champ) return;
  champ.addEventListener('input', () => {
    const q = champ.value.trim().toLowerCase();
    document.querySelectorAll<HTMLElement>('.directory .row').forEach((ligne) => {
      ligne.hidden = q !== '' && !(ligne.textContent ?? '').toLowerCase().includes(q);
    });
  });
}
