// Homepage wiring: loads the 3D line, moves the order tracker and the page tint with the scroll.
const root = document.documentElement, $ = (s) => [...document.querySelectorAll(s)];
const sections = $('[data-stage]'), nav = document.getElementById('nav'), track = document.getElementById('track');
const links = $('#track a'), stage = document.querySelector('.stage');
const TINT = ['#e9eef5', '#fbe3ee', '#fdf0cf', '#e6e0fd', '#d8f1e6', '#fde4d5', '#fde4d5'];

function onStage(i) {
  root.style.setProperty('--tint', TINT[i]);
  links.forEach((a, n) => {
    a.parentNode.classList.toggle('done', n + 1 < i);
    if (n + 1 === i) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
  });
}
const seen = new Set();
const io = new IntersectionObserver((es) => {
  es.forEach((e) => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)); track.classList.toggle('on', seen.size > 0);
}, { rootMargin: '-50% 0px -49% 0px' });
$('.stop').forEach((s) => io.observe(s));
const solids = $('.solid'), bar = () => {
  nav.classList.toggle('on', scrollY > 12);
  const s = solids.find((e) => { const r = e.getBoundingClientRect(); return r.top < 40 && r.bottom > 40; }); nav.dataset.over = s ? s.id : '';
}; addEventListener('scroll', bar, { passive: true }); bar();

// anchors land inside the pinned part of a stop, so the scene is already in place
$('a[href^="#stop-"]').forEach((a) => a.addEventListener('click', (e) => {
  const s = document.querySelector(a.getAttribute('href')); if (!s || root.classList.contains('flat')) return;
  e.preventDefault(); const r = s.getBoundingClientRect(), phone = matchMedia('(max-width:899px) and (orientation:portrait)').matches;
  scrollTo({ top: r.top + scrollY + (phone ? innerHeight * .42 : (r.height - innerHeight) * .3), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  history.replaceState(null, '', a.getAttribute('href'));
}));

function flat() {
  root.classList.remove('gl'); root.classList.add('flat'); stage.querySelector('canvas').remove();
  $('.still').forEach((i) => { i.src = i.dataset.src; });
}
try {
  if (new URLSearchParams(location.search).has('flat')) throw 0;
  const { start } = await import('./scene.js');
  window.__line = await start({ canvas: stage.querySelector('canvas'), sections, labels: $('.tags a'), onStage });
  root.classList.add('gl');
} catch (e) { if (e) console.warn('3D scene not available, showing still images.', e); flat(); }
