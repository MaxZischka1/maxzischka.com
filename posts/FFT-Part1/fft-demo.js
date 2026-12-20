// Roots of unity (#roots-demo): opposite points are +/- partners (w^(k+N/2) = -w^k).
//    Squaring doubles every angle, so each pair slides together and merges: N points fold
//    onto N/2, then N/4, ... down to 1. After L squarings, point j of the M = N/2^L that
//    remain is where the original points j, j+M, j+2M, ... landed.
(() => {
  const $ = id => document.getElementById(id);
  const fmt = v => v.toLocaleString('en-US');

  // ---------- 1) roots of unity, squared over and over ----------
  const root = $('roots-demo');
  if (root) {
    const SVG = 'http://www.w3.org/2000/svg';
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const SIZES = [8, 16, 32, 64];
    const LABEL_MAX = 16; // index labels only while they fit
    const el = (tag, attrs = {}, parent) => {
      const e = document.createElementNS(SVG, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(e);
      return e;
    };

    root.innerHTML = `
      <div class="roots-sizes" role="group" aria-label="Number of points">N =
        ${SIZES.map(n => `<button type="button" data-n="${n}">${n}</button>`).join('')}
      </div>
      <svg class="roots-svg" viewBox="-1.32 -1.32 2.64 2.64" role="img"
        aria-label="Points evenly spaced on the unit circle, joined to their opposites. Squaring merges each opposite pair into one point."></svg>
      <div class="roots-controls">
        <div class="roots-steps" role="group" aria-label="Squarings"></div>
        <button type="button" class="roots-square"></button>
      </div>
      <p class="roots-note" aria-live="polite"></p>
      <figcaption>Point <var>k</var> is ω<sub>N</sub><sup>k</sup>, counted clockwise from 1 on the right. Lines join each point to its opposite, −x. Squaring doubles every angle, and the marks outside the circle keep the original <var>N</var> positions. Hover or tap a point to see its partner and where it came from.</figcaption>`;

    const q = s => root.querySelector(s);
    const svg = q('.roots-svg'), steps = q('.roots-steps'), note = q('.roots-note'), squareButton = q('.roots-square');
    const sizeButtons = [...root.querySelectorAll('[data-n]')];

    // Layers, back to front: axes, origin ticks, circle, chords, dots, labels
    el('path', { class: 'roots-axis', d: 'M-1.18 0H1.18M0 -1.18V1.18' }, svg);
    const tickLayer = el('g', { class: 'roots-ticks' }, svg);
    el('circle', { class: 'roots-unit', r: 1 }, svg);
    const chordLayer = el('g', { class: 'roots-chords' }, svg);
    const dotLayer = el('g', {}, svg);
    const labelLayer = el('g', { class: 'roots-index' }, svg);
    // Value labels for ±1; only shown when the index labels are not
    const axisLabels = el('g', { class: 'roots-label' }, svg);
    el('text', { x: 0.92, y: -0.07, 'text-anchor': 'end' }, axisLabels).textContent = '1';
    el('text', { x: -0.92, y: -0.07 }, axisLabels).textContent = '−1';
    const chords = [], dots = [], labels = [];
    for (let i = 0; i < 64; i++) {
      if (i < 32) chords.push(el('line', {}, chordLayer));
      dots.push(el('circle', { class: 'roots-dot' }, dotLayer));
      if (i < LABEL_MAX) labels.push(el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central' }, labelLayer));
    }
    let ticks = [];

    let N = 16, level = 0, p = 0, chordAlpha = 1, hover = -1;
    let target = 0, raf = 0, busy = false;
    const depth = () => Math.log2(N);
    const count = L => N >> L; // distinct points left after L squarings

    // k-th point at this level, angle -2*pi*k/M, scaled by (1 + p) while squaring
    const angle = k => (-2 * Math.PI * k / count(level)) * (1 + p);
    const pos = (k, r = 1) => { const a = angle(k); return [r * Math.cos(a), -r * Math.sin(a)]; };
    // the original points that have landed on point j of this level
    const origins = j => Array.from({ length: N / count(level) }, (_, i) => j + i * count(level));

    function buildForN() {
      tickLayer.replaceChildren();
      ticks = Array.from({ length: N }, (_, k) => {
        const a = -2 * Math.PI * k / N, c = Math.cos(a), s = -Math.sin(a);
        return el('line', { x1: 1.035 * c, y1: 1.035 * s, x2: 1.085 * c, y2: 1.085 * s }, tickLayer);
      });
      steps.replaceChildren();
      for (let L = 0; L <= depth(); L++) {
        if (L) steps.insertAdjacentHTML('beforeend', '<span class="roots-arrow" aria-hidden="true">→</span>');
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = count(L);
        b.setAttribute('aria-label', `${count(L)} point${count(L) > 1 ? 's' : ''}, after ${L} squaring${L === 1 ? '' : 's'}`);
        b.addEventListener('click', () => goTo(L));
        steps.appendChild(b);
      }
      sizeButtons.forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === N));
    }

    function draw() {
      const M = count(level), h = M / 2;
      const r = Math.min(0.045, 1.6 / N);
      const partner = hover < 0 || M < 2 ? -1 : (hover + h) % M;
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        if (i >= M) { d.style.display = 'none'; continue; }
        const [x, y] = pos(i);
        d.style.display = '';
        d.setAttribute('cx', x); d.setAttribute('cy', y); d.setAttribute('r', r);
        d.classList.toggle('on', i === hover || i === partner);
      }
      for (let i = 0; i < chords.length; i++) {
        const c = chords[i];
        if (M < 2 || i >= h) { c.style.display = 'none'; continue; }
        const [x1, y1] = pos(i), [x2, y2] = pos(i + h);
        c.style.display = '';
        c.setAttribute('x1', x1); c.setAttribute('y1', y1); c.setAttribute('x2', x2); c.setAttribute('y2', y2);
        c.style.opacity = chordAlpha;
        c.classList.toggle('on', hover >= 0 && i === hover % h);
      }
      // Index labels sit outside the origin ticks; hidden while points are moving
      const showLabels = N <= LABEL_MAX && !busy;
      axisLabels.style.display = N <= LABEL_MAX ? 'none' : '';
      labels.forEach((t, i) => {
        if (!showLabels || i >= M) { t.style.display = 'none'; return; }
        const [x, y] = pos(i, 1.19);
        t.style.display = '';
        t.setAttribute('x', x); t.setAttribute('y', y);
        t.textContent = i;
        t.classList.toggle('on', i === hover || i === partner);
      });
      // Origin ticks: light up every original point that landed on the hovered pair
      const lit = new Set(hover < 0 ? [] : [...origins(hover), ...(partner < 0 ? [] : origins(partner))]);
      ticks.forEach((t, k) => t.classList.toggle('on', lit.has(k)));
    }

    const omega = (m, k) => `ω<sub>${m}</sub><sup>${k}</sup>`;
    const list = xs => xs.length < 3 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
    function text() {
      const M = count(level), L = level, n = N;
      if (hover >= 0 && !busy) {
        const j = hover, j2 = (j + M / 2) % M;
        if (M === 1) {
          note.innerHTML = `All ${n} points land on 1 after ${L} squarings: a DFT of size one, where the recursion stops.`;
        } else if (L === 0) {
          note.innerHTML = `${omega(n, j)} and ${omega(n, j2)} = −${omega(n, j)} are x and −x. One evaluation of E and O gives both outputs.`;
        } else {
          const from = origins(j).map(k => omega(n, k));
          note.innerHTML = `${list(from)} all land on ${omega(M, j)} after ${L} squaring${L > 1 ? 's' : ''}. ` +
            `Its opposite, ${omega(M, j2)} = −${omega(M, j)}, is its partner at this size.`;
        }
      } else if (L === 0) {
        note.textContent = `${n} points in ${n / 2} opposite pairs. Each pair is x and −x, so evaluating E and O once gives two outputs.`;
      } else if (M > 1) {
        note.textContent = `Squaring folded ${M * 2} points onto ${M}, each hit twice. They still come in opposite pairs, so the half-size problem splits the same way.`;
      } else {
        note.textContent = `All ${n} points have folded onto 1 after log₂${n} = ${depth()} squarings. Each level costs about N = ${n} operations, so about ${fmt(n * depth())} in total instead of N² = ${fmt(n * n)}.`;
      }
      squareButton.textContent = level === depth() ? 'Start over' : 'Square';
      [...steps.querySelectorAll('button')].forEach((b, i) => {
        b.classList.toggle('past', i < level);
        if (i === level) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      });
    }

    // Run onFrame with smoothstep-eased progress 0..1 over ms
    function tween(ms, onFrame) {
      return new Promise(resolve => {
        if (reduceMotion.matches) { onFrame(1); resolve(); return; }
        const start = performance.now();
        const frame = now => {
          const t = Math.min(1, (now - start) / ms);
          onFrame(t * t * (3 - 2 * t));
          if (t < 1) raf = requestAnimationFrame(frame); else resolve();
        };
        raf = requestAnimationFrame(frame);
      });
    }

    async function run() {
      if (busy) return;
      busy = true; hover = -1; draw();
      while (level !== target) {
        const ms = Math.abs(target - level) > 1 ? 480 : 760;
        if (level < target) {
          await tween(ms, e => { p = e; draw(); });
          level++; p = 0; chordAlpha = 0; text(); draw();
          await tween(260, e => { chordAlpha = e; draw(); });
        } else {
          level--; p = 1; chordAlpha = 1; text();
          await tween(ms, e => { p = 1 - e; draw(); });
        }
      }
      busy = false; text(); draw();
    }

    function goTo(L) { target = L; run(); }

    squareButton.addEventListener('click', () => goTo(level === depth() ? 0 : Math.min(depth(), target + 1)));
    sizeButtons.forEach(b => b.addEventListener('click', () => {
      cancelAnimationFrame(raf);
      busy = false; N = +b.dataset.n; level = target = 0; p = 0; chordAlpha = 1; hover = -1;
      buildForN(); text(); draw();
    }));

    // Nearest point to the pointer, if it is close enough
    function pick(ev) {
      if (busy) return;
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const pt = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ctm.inverse());
      let best = -1, bestD = 0.18;
      for (let k = 0; k < count(level); k++) {
        const [x, y] = pos(k), d = Math.hypot(x - pt.x, y - pt.y);
        if (d < bestD) { best = k; bestD = d; }
      }
      if (best !== hover) { hover = best; text(); draw(); }
    }
    svg.addEventListener('pointermove', pick);
    svg.addEventListener('pointerdown', pick);
    svg.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse' && hover >= 0) { hover = -1; text(); draw(); } });

    buildForN(); text(); draw();
  }
})();
