(() => {
const carousel = document.querySelector('#inicio');
const escena = carousel.querySelector('.carrusel-escena');
const intro = document.querySelector('.intro-pv');
const frames = Array.from(carousel.querySelectorAll('.frame'));
const fotos = Array.from(carousel.querySelectorAll('.carrusel-foto'));
const choices = Array.from(carousel.querySelectorAll('.choice'));
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const interval = 7000;
let current = 0;
let hovered = false;
let timer, deadline;
let remaining = interval;

function show(index) {
  if (index === current) return;
  const previous = current;
  current = index;
  fotos[0].classList.add('foto-reingresa');
  fotos.forEach((foto, i) => {
    foto.classList.toggle('foto-saliente', i === previous);
    foto.classList.toggle('foto-activa', i === current);
  });
  frames.forEach((frame, i) => {
    const active = i === current;
    frame.inert = !active;
    if (active) frame.removeAttribute('aria-hidden');
    else frame.setAttribute('aria-hidden', 'true');
    frame.classList.toggle('frame-activa', active);
    choices[i].setAttribute('aria-pressed', String(active));
  });
}

function pauseTimer() {
  if (timer === undefined) return;
  clearTimeout(timer);
  remaining = Math.max(0, deadline - performance.now());
  timer = undefined;
}
function schedule() {
  if (hovered || !intro.hidden || document.hidden || preference.matches ||
      carousel.querySelector('.carrusel-enlace:focus-visible')) {
    pauseTimer();
    return;
  }
  if (timer !== undefined) return;
  deadline = performance.now() + remaining;
  timer = setTimeout(() => {
    timer = undefined;
    remaining = interval;
    show((current + 1) % frames.length);
    schedule();
  }, remaining);
}
function navigate(index) {
  pauseTimer();
  remaining = interval;
  show((index + frames.length) % frames.length);
  schedule();
}

choices.forEach((choice, i) => choice.addEventListener('click', () => navigate(i)));
carousel.querySelector('.carrusel-anterior').addEventListener('click', () => navigate(current - 1));
carousel.querySelector('.carrusel-siguiente').addEventListener('click', () => navigate(current + 1));
carousel.addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key) ||
      event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  const index = (current + (event.key === 'ArrowRight' ? 1 : -1) + frames.length) % frames.length;
  // Keep keyboard focus off the outgoing link when it becomes inert.
  if (event.target.closest('.frame')) choices[index].focus();
  navigate(index);
});
carousel.addEventListener('focusin', () => schedule());
carousel.addEventListener('focusout', () => queueMicrotask(() => schedule()));
escena.addEventListener('pointerenter', (event) => {
  if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
  hovered = true;
  schedule();
});
const resumePointer = (event) => {
  if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
  hovered = false;
  schedule();
};
escena.addEventListener('pointerleave', resumePointer);
escena.addEventListener('pointercancel', resumePointer);
function terminarIntro() {
  if (intro.hidden) return;
  intro.hidden = true;
  schedule();
}
if (!preference.matches) {
  intro.addEventListener('animationend', (event) => {
    if (event.target === intro) terminarIntro();
  });
  document.addEventListener('focusin', terminarIntro, { once: true });
  setTimeout(terminarIntro, 5000);
} else {
  intro.hidden = true;
}
preference.addEventListener('change', () => {
  if (preference.matches) terminarIntro();
  schedule();
});
document.addEventListener('visibilitychange', () => schedule());
schedule();

const mira = escena.querySelector('.carrusel-reticula');

escena.addEventListener('pointermove', evento => {
  if (evento.pointerType !== 'mouse') return;
  const area = escena.getBoundingClientRect();
  const margenX = mira.offsetWidth / 2 + 8;
  const margenY = mira.offsetHeight / 2 + 8;
  const x = Math.max(margenX, Math.min(area.width - margenX, evento.clientX - area.left));
  const y = Math.max(margenY, Math.min(area.height - margenY, evento.clientY - area.top));
  mira.style.setProperty('--mira-x', x + 'px');
  mira.style.setProperty('--mira-y', y + 'px');
});

escena.addEventListener('pointerleave', () => {
  mira.style.removeProperty('--mira-x');
  mira.style.removeProperty('--mira-y');
});

})();
