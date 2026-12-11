(() => {
  const logo = document.querySelector(".tagolab-mini");
  const intro = document.querySelector(".intro-pv");
  const photoMotion = document.querySelector("button.motion");
  if (!logo) return;
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const img = logo.querySelector(".tagolab-mini-rest");
  const letters = logo.querySelector(".tagolab-mini-left");
  const period = 5000;
  let ready = false, loaded = false, enabled = true, nextCycle, stopTimer;
  const rest = () => { clearTimeout(stopTimer); logo.classList.remove("is-playing"); };
  const playable = () => ready && loaded && enabled && !document.hidden && !preference.matches;
  const cycle = () => {
    if (!playable()) return;
    logo.classList.add("is-playing");
    stopTimer = setTimeout(rest, 4100);
  };
  const sync = () => {
    clearInterval(nextCycle);
    rest();
    if (playable()) {
      cycle();
      nextCycle = setInterval(cycle, period);
    }
  };
  const start = () => { if (!ready) { ready = true; sync(); } };
  letters.addEventListener("animationend", rest);
  preference.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  photoMotion?.addEventListener("pv-motion-change", (event) => {
    const selected = event.detail.playing === true;
    if (enabled !== selected) { enabled = selected; sync(); }
  });
  img.decode().then(() => { loaded = true; sync(); }).catch(() => {});
  if (!intro || intro.hidden || getComputedStyle(intro).display === "none") start();
  else {
    intro.addEventListener("animationend", (event) => { if (event.target === intro) start(); });
    const state = new MutationObserver(() => { if (intro.hidden) { state.disconnect(); start(); } });
    state.observe(intro, { attributes: true, attributeFilter: ["hidden"] });
    setTimeout(() => { state.disconnect(); start(); }, 5200);
  }
})();