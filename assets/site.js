// Case study pages: click-through figures, the refund calculator and the chapter list.
document.documentElement.classList.add('js');
(function () {
  var fr = document.documentElement.lang === 'fr';

  // <div class="pick" aria-label="…"> with <section class="pane" data-tab="…"> children becomes tabs.
  // data-steps adds Back / Next buttons for figures that are read in order.
  document.querySelectorAll('.pick').forEach(function (box, n) {
    var panes = [].slice.call(box.querySelectorAll('.pane')), bar = document.createElement('div'), prev, next;
    bar.className = 'pick-tabs'; bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', box.dataset.label || '');
    var tabs = panes.map(function (p, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = p.dataset.tab; b.id = 'tab-' + n + '-' + i; p.id = 'pane-' + n + '-' + i;
      b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', p.id);
      p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id);
      b.addEventListener('click', function () { show(i); });
      bar.appendChild(b); return b;
    });
    bar.addEventListener('keydown', function (e) {
      var i = tabs.indexOf(document.activeElement), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined || i < 0) return;
      e.preventDefault(); to = (to + tabs.length) % tabs.length; show(to); tabs[to].focus();
    });
    function show(i) {
      panes.forEach(function (p, k) { p.hidden = k !== i; tabs[k].setAttribute('aria-selected', k === i); tabs[k].tabIndex = k === i ? 0 : -1; });
      if (prev) { prev.disabled = i === 0; next.disabled = i === panes.length - 1; prev.onclick = function () { show(i - 1); }; next.onclick = function () { show(i + 1); }; }
    }
    panes[0].before(bar);
    if ('steps' in box.dataset) {
      var s = document.createElement('div'); s.className = 'stepper';
      prev = document.createElement('button'); next = document.createElement('button'); prev.type = next.type = 'button';
      prev.textContent = fr ? 'Étape précédente' : 'Previous step'; next.textContent = fr ? 'Étape suivante' : 'Next step';
      s.append(prev, next); box.appendChild(s);
    }
    show(0);
  });

  // Refund calculator: still owed = max(0, net - paid), sent back = max(0, paid - net), net = order - returned.
  var calc = document.querySelector('.calc');
  if (calc) {
    var TOTAL = 100000, money = function (v) { return v.toLocaleString(fr ? 'fr-FR' : 'en-US') + (fr ? ' DA' : ' DZD'); };
    var run = function () {
      var paid = +calc.querySelector('[name=paid]:checked').value, back = +calc.querySelector('[name=back]:checked').value;
      var net = TOTAL - back, owed = Math.max(0, net - paid), send = Math.max(0, paid - net);
      calc.querySelector('[data-o=credit]').textContent = money(back);
      calc.querySelector('[data-o=net]').textContent = money(net);
      calc.querySelector('[data-o=owed]').textContent = money(owed);
      calc.querySelector('[data-o=send]').textContent = money(send);
      calc.querySelector('.say').textContent = calc.dataset[send ? 'send' : owed ? 'owed' : 'even'];
    };
    calc.addEventListener('change', run); run();
  }

  // Chapter list: mark the chapter being read.
  var links = [].slice.call(document.querySelectorAll('.toc a')), chapters = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });
  if (links.length) {
    var wait = false, mark = function () {
      wait = false; var at = 0;
      chapters.forEach(function (c, i) { if (c.getBoundingClientRect().top < innerHeight * .4) at = i; });
      links.forEach(function (a, i) { if (i === at) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    };
    addEventListener('scroll', function () { if (!wait) { wait = true; requestAnimationFrame(mark); } }, { passive: true }); mark();
  }
})();
