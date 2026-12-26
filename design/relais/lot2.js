// Démonstration locale des variantes, sans analyse des saisies.
const one = selector => document.querySelector(selector);
function show(button) {
  for (const item of button.parentElement.querySelectorAll('[data-view]')) {
    item.setAttribute('aria-pressed', String(item === button));
    document.getElementById(item.dataset.view).hidden = item !== button;
  }
}
for (const item of document.querySelectorAll('[data-view]')) {
  item.setAttribute('aria-controls', item.dataset.view);
  item.addEventListener('click', () => show(item));
  if (location.hash === '#' + item.dataset.view) show(item);
}
for (const zone of document.querySelectorAll('.drop:not(.over)')) {
  zone.ondragover = event => {
    event.preventDefault();
    zone.classList.add('over');
    zone.firstElementChild.textContent = 'Dépose ici';
  };
  zone.ondragleave = zone.ondrop = event => {
    event.preventDefault();
    zone.classList.remove('over');
    zone.firstElementChild.textContent = 'Dépose un fichier';
  };
}
if (one('#cpu')) {
  const cpu = one('#cpu'), hpa = one('#hpa'), msg = one('#cpu-msg');
  const help = msg.textContent;
  const initial = one('#manifest').innerHTML;
  function update(event) {
    const auto = hpa.selectedIndex === 0;
    const invalid = auto && !cpu.value.trim();
    one('#fixed').hidden = auto;
    one('#auto').hidden = !auto;
    cpu.setAttribute('aria-invalid', String(invalid));
    msg.classList.toggle('error', invalid);
    msg.textContent = invalid ? 'HPA refusé. Indique la demande de CPU ou désactive le HPA.' : help;
    one('#valid').classList.toggle('danger', invalid);
    one('#valid').textContent = invalid ? 'HPA refusé. Dernier code valide affiché.' : `Validation : ${auto ? 4 : 3} documents conformes au schéma.`;
    one('#yaml button').disabled = invalid;
    one('#yaml details').hidden = invalid;
    one('#plan .bar small').textContent = auto ? '4 ressources' : '3 ressources';
    one('.scale').hidden = one('.scale + .node').hidden = !auto;
    if (invalid) return;
    const code = one('#manifest');
    code.innerHTML = initial;
    if (!auto) {
      const spec = [...code.children].find(el => el.textContent === 'spec:');
      const replicas = document.createElement('span');
      replicas.textContent = '  replicas: 2';
      const last = [...code.children].filter(el => el.textContent === '---').pop();
      while (last.nextSibling) last.nextSibling.remove();
      last.remove();
      spec.after('\n',replicas);
    }
    const rows = [...code.children];
    const request = rows.find(row => row.textContent.trim() === 'cpu: 100m');
    const cpuLine = cpu.value.trim() ? request : request.nextElementSibling;
    if (cpu.value.trim()) request.lastChild.textContent = ': ' + cpu.value.trim();
    else request.remove();
    let changed = cpuLine;
    if (event?.target === hpa) {
      changed = rows.find(row => row.textContent.trim() === (auto ? 'selector:' : 'replicas: 2'));
    }
    if (auto) {
      const values = [...document.querySelectorAll('#auto input')];
      ['minReplicas', 'maxReplicas', 'averageUtilization'].forEach((key, index) => {
        const row = rows.find(item => item.textContent.trim().startsWith(key + ':'));
        row.lastChild.textContent = ': ' + values[index].value;
        if (event?.target === values[index]) changed = row;
      });
      one('.scale + .node small').textContent = `${values[0].value} à ${values[1].value} pods / CPU à ${values[2].value} %`;
    }
    changed.classList.add('changed');
    reveal();
  }
  function reveal() {
    const pre = one('#yaml pre'), line = one('#manifest .changed');
    if (!line || !pre.clientHeight) return;
    let first = line;
    for (let n = 0; n < 6 && first.previousElementSibling; n++) first = first.previousElementSibling;
    pre.scrollTop += first.getBoundingClientRect().top - pre.getBoundingClientRect().top;
  }
  window.addEventListener('hashchange', reveal);
  new ResizeObserver(reveal).observe(one('#yaml pre'));
  hpa.onchange = cpu.oninput = update;
  one('[data-settings="hpa"]').oninput = update;
  update();
}
