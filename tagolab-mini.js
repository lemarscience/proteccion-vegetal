(() => {
  const logo = document.querySelector(".tagolab-mini");
  const intro = document.querySelector(".intro-pv");
  if (!logo) return;
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const img = logo.querySelector(".tagolab-mini-rest");
  let ready = false, loaded = false;
  const sync = () => logo.classList.toggle("is-playing", ready && loaded && !document.hidden && !preference.matches);
  const start = () => { ready = true; sync(); };
  preference.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  img.decode().then(() => { loaded = true; sync(); }).catch(() => {});
  if (!intro || intro.hidden || getComputedStyle(intro).display === "none") start();
  else {
    intro.addEventListener("animationend", (ev) => { if (ev.target === intro) start(); });
    const state = new MutationObserver(() => { if (intro.hidden) { state.disconnect(); start(); } });
    state.observe(intro, { attributes: true, attributeFilter: ["hidden"] });
    setTimeout(() => { state.disconnect(); start(); }, 5200);
  }
})();