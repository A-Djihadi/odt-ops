// Interactions de maquette : aucune exécution du pipeline.
for (const node of document.querySelectorAll('.node[data-blocks]')) {
  node.addEventListener('click', () => {
    for (const other of document.querySelectorAll('.node[data-blocks]')) {
      other.setAttribute('aria-pressed', String(other === node));
    }
    const detail = document.querySelector('#blocs');
    detail.hidden = false;
    detail.textContent = `${node.querySelector('strong').textContent} : ${node.dataset.blocks}`;
  });
}

for (const button of document.querySelectorAll('[data-copy]')) {
  let timer;
  button.addEventListener('click', async () => {
    const source = document.querySelector(button.dataset.copy);
    const text = source.id === 'dates'
      ? [...source.children].map(row => `${row.firstChild.textContent} ${row.querySelector('samp').textContent}`).join('\n')
      : source.textContent;
    const status = button.querySelector('span');
    try {
      await navigator.clipboard.writeText(text);
      clearTimeout(timer);
      status.textContent = 'Copié';
      timer = setTimeout(() => { status.textContent = button.dataset.label; }, 2000);
    } catch {
      document.querySelector('#copy-error').hidden = false;
    }
  });
}
