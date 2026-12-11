const frames = Array.from(document.querySelectorAll('.frame'));
const fotos = Array.from(document.querySelectorAll('.carrusel-foto'));
const choices = Array.from(document.querySelectorAll('.choice'));
const motion = document.querySelector('.motion');
const carousel = document.querySelector('#inicio');
const intro = document.querySelector('.intro-pv');
let current = 0;
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let timer;
function show(index) {
  if (index === current) return;
  const anterior = current;
  fotos[anterior].classList.remove('foto-inicial');
  current = index;
  fotos.forEach((foto, i) => {
    foto.classList.toggle('foto-saliente', i === anterior);
    foto.classList.toggle('foto-activa', i === index);
  });
  frames.forEach((frame, i) => {
    frame.hidden = i !== index;
    choices[i].setAttribute('aria-pressed', String(i === index));
  });
}
function schedule() {
  clearInterval(timer);
  motion.textContent = playing ? 'Pausar' : 'Reproducir';
  motion.setAttribute('aria-label', playing ? 'Pausar animaciones' : 'Reproducir animaciones');
  motion.dispatchEvent(new CustomEvent('pv-motion-change',{detail:{playing}}));
  if (playing && !document.hidden && intro.hidden) {
    timer = setInterval(() => show((current + 1) % frames.length), 7000);
  }
}
choices.forEach((choice, i) => choice.addEventListener('click', () => {
  playing = false;
  show(i);
  schedule();
}));
carousel.addEventListener('focusin', event => {
  if (event.target.matches('.cta')) {
    playing = false;
    schedule();
  }
});
motion.addEventListener('click', () => {
  playing = !playing;
  schedule();
});
function terminarIntro() {
  intro.hidden = true;
  schedule();
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  intro.addEventListener('animationend', evento => {
    if (evento.target === intro) terminarIntro();
  });
  // Permite entrar directamente al navegar con teclado.
  document.addEventListener('focusin', () => {
    if (!intro.hidden) terminarIntro();
  }, { once: true });
  setTimeout(() => {
    if (!intro.hidden) terminarIntro();
  }, 5000);
} else {
  intro.hidden = true;
}
document.addEventListener('visibilitychange', schedule);
schedule();

const escena = carousel.querySelector('.carrusel-escena');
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
