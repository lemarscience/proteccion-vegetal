(() => {
  const views = [...document.querySelectorAll('[data-vista]')];
  const update = focus => {
    const requested = location.hash.slice(1);
    const target = views.find(view => view.dataset.vista === requested) || views[0];
    views.forEach(view => { view.hidden = view !== target; });
    const title = target.querySelector('h1');
    document.title = title.textContent + ' · Protección Vegetal';
    if (focus) title.focus();
  };
  window.addEventListener('hashchange', () => update(true));
  update(false);
})();
