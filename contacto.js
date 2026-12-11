(() => {
  const dialog = document.querySelector('#pv-contacto');
  const open = document.querySelector('.pv-contacto-abrir');
  if (!dialog || !open) return;
  const output = dialog.querySelector('.pv-contacto-respuesta');
  const buttons = [...dialog.querySelectorAll('[data-tema]')];
  const topics = {
    alumnado: ['Alumnado', 'Lunes a viernes de 8 a 14 h.', '(0379) 4427589 · interno 140'],
    extension: ['Secretaría de Extensión y Transferencia', 'Lunes a viernes de 8 a 16 h.', '(0379) 4427589 · interno 136'],
    investigacion: ['Secretaría de Investigación y Posgrado', 'Lunes a viernes de 6 a 14 h.', '(0379) 4427589 · interno 137'],
    sede: ['Campus Sargento Cabral', 'Juan Bautista Cabral 2131', 'Corrientes Capital']
  };
  open.addEventListener('click', () => { if (!dialog.open) dialog.showModal(); });
  dialog.addEventListener('close', () => open.focus({ preventScroll: true }));
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right ||
        event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
  buttons.forEach(button => button.addEventListener('click', () => {
    const lines = topics[button.dataset.tema];
    if (!lines) return;
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    const heading = document.createElement('strong');
    heading.textContent = lines[0];
    const paragraphs = lines.slice(1).map(text => {
      const p = document.createElement('p'); p.textContent = text; return p;
    });
    const bubble = document.createElement('div');
    bubble.className = 'pv-burbuja';
    bubble.append(heading, ...paragraphs);
    output.replaceChildren(bubble);
  }));
})();
