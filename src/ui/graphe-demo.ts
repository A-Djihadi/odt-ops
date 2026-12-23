// Export SVG/PNG de la brique graphe, pour la page de démonstration.
export function brancherTelechargements(svg: SVGSVGElement): void {
  const serialiser = () => new XMLSerializer().serializeToString(svg);
  const ouvrir = (blob: Blob, nom: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nom;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };
  document.querySelector('#telecharger-svg')?.addEventListener('click', () => {
    ouvrir(new Blob([serialiser()], { type: 'image/svg+xml' }), 'schema.svg');
  });
  document.querySelector('#telecharger-png')?.addEventListener('click', async () => {
    // URL data: (permise par la CSP img-src) plutôt que blob:, bloqué.
    const data = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialiser())}`;
    const image = new Image();
    await new Promise((res, rej) => {
      image.onload = res;
      image.onerror = rej;
      image.src = data;
    });
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d')?.drawImage(image, 0, 0);
    canvas.toBlob((blob) => blob && ouvrir(blob, 'schema.png'), 'image/png');
  });
}
