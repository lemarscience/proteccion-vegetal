(() => {
  const logo = document.querySelector(".tagolab-mini");
  const intro = document.querySelector(".intro-pv");
  if (!logo) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const img = logo.querySelector(".tagolab-mini-rest");
  const letters = logo.querySelector(".tagolab-mini-left");
  let once = false, timer;
  const finish = () => { clearTimeout(timer); logo.classList.remove("is-playing"); };
  const start = async () => {
    if (once || motion.matches) return;
    once = true;
    try { await img.decode(); } catch { return; }
    if (motion.matches) return;
    logo.classList.add("is-playing");
    timer = setTimeout(finish, 6420);
  };
  letters.addEventListener("animationend", finish);
  motion.addEventListener("change", () => { if (motion.matches) finish(); });
  if (!intro || intro.hidden || getComputedStyle(intro).display === "none") start();
  else {
    intro.addEventListener("animationend", (e) => { if (e.target === intro) start(); });
    const state = new MutationObserver(() => { if (intro.hidden) { state.disconnect(); start(); } });
    state.observe(intro,{attributes:true,attributeFilter:["hidden"]});
    setTimeout(() => { state.disconnect(); start(); }, 5200);
  }
})();