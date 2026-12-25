// Recherche de l'accueil : filtre les lignes du catalogue et la carte du
// constructeur sans requête réseau. Une section dont plus aucune ligne ne
// correspond disparaît (titre et compteur compris).
export function brancherRecherche(): void {
  const champ = document.querySelector<HTMLInputElement>('.search input');
  if (!champ) return;
  champ.addEventListener('input', () => {
    const q = champ.value.trim().toLowerCase();
    const correspond = (el: HTMLElement) => (el.textContent ?? '').toLowerCase().includes(q);
    document.querySelectorAll<HTMLElement>('.directory .row, .directory .feature').forEach((el) => {
      el.hidden = q !== '' && !correspond(el);
    });
    document.querySelectorAll<HTMLElement>('.directory section').forEach((section) => {
      const lignes = [...section.querySelectorAll<HTMLElement>('.row')];
      section.hidden = q !== '' && lignes.length > 0 && lignes.every((l) => l.hidden);
    });
  });
}
