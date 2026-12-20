// Heat on a rod with both ends held at 0.
// Act 1: add sine waves b_n sin(nπx) until they rebuild the starting temperature.
// Act 2: let heat flow. Each wave fades on its own, by e^{-(nπ)²t}, so the
//        fast wiggles (big n) vanish first and sharp corners round off.
(() => {
  const $ = id => document.getElementById(id);
  const plot = $('heat-plot'), spectrum = $('heat-spectrum');
  if (!plot || !spectrum) return;
  const shapeSelect = $('heat-shape'), playButton = $('heat-play'), resetButton = $('heat-reset');
  const nSlider = $('heat-n'), tSlider = $('heat-t');
  const nOut = $('heat-n-out'), tOut = $('heat-t-out'), status = $('heat-status');

  const MAX_N = 40;
  const T_MAX = 0.3;                  // t slider runs 0..T_MAX
  const tFromSlider = s => T_MAX * s ** 3; // cubed, so the short times where high n die get room
  const sliderFromT = t => Math.cbrt(t / T_MAX);

  // Starting temperatures. All are 0 at both ends, to match T(0,t) = T(1,t) = 0.
  const shapes = {
    block: x => (x > 0.3 && x < 0.7 ? 1 : 0),
    tent: x => 1 - Math.abs(2 * x - 1),
    ramp: x => x,                     // jumps back to 0 at the cold end x = 1
  };

  const colors = { grid: '#2c3a4b', axis: '#8796a8', label: '#c4d0df', target: '#aebacb', sum: '#ffffff', term: '#61baff', ghost: '#46586c', bar: '#61baff', barNew: '#ffd166' };

  let b = [];      // b[n], n = 1..MAX_N
  let n = 1, t = 0;
  let playing = false, last = 0, wait = 0;

  // b_n = 2 ∫₀¹ f(x) sin(nπx) dx, by the midpoint rule
  function computeCoefficients() {
    const f = shapes[shapeSelect.value], samples = 4000;
    b = [0];
    for (let k = 1; k <= MAX_N; k++) {
      let s = 0;
      for (let i = 0; i < samples; i++) { const x = (i + 0.5) / samples; s += f(x) * Math.sin(k * Math.PI * x); }
      const v = 2 * s / samples;
      b.push(Math.abs(v) < 1e-6 ? 0 : v);
    }
  }

  const decay = (k, time) => Math.exp(-k * k * Math.PI * Math.PI * time);
  const u = (x, time) => { let y = 0; for (let k = 1; k <= n; k++) y += b[k] * Math.sin(k * Math.PI * x) * decay(k, time); return y; };
  const nextNonZero = k => { do k++; while (k < MAX_N && b[k] === 0); return Math.min(k, MAX_N); };

  // Canvas sized for the screen's pixel density, so lines stay sharp on retina
  function prepare(canvas) {
    const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, r.width, r.height);
    ctx.font = '12px system-ui, sans-serif';
    return { ctx, w: r.width, h: r.height };
  }

  function drawPlot() {
    const { ctx, w, h } = prepare(plot);
    const L = 50, R = 14, T = 16, B = 34, yMin = -0.45, yMax = 1.25;
    const X = x => L + x * (w - L - R), Y = y => T + (yMax - y) / (yMax - yMin) * (h - T - B);

    ctx.lineWidth = 1; ctx.strokeStyle = colors.grid; ctx.fillStyle = colors.label;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    [0, 0.5, 1].forEach(v => { ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(w - R, Y(v)); ctx.stroke(); ctx.fillText(v, L - 6, Y(v)); });
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    [0, 0.5, 1].forEach(v => ctx.fillText(v, X(v), h - B + 6));
    ctx.fillText('position on rod, x', (L + w - R) / 2, h - 14);
    ctx.save(); ctx.translate(11, (T + h - B) / 2); ctx.rotate(-Math.PI / 2); ctx.textBaseline = 'middle'; ctx.fillText('temperature', 0, 0); ctx.restore();

    // The two ends are clamped at 0
    ctx.fillStyle = colors.term;
    [0, 1].forEach(x => { ctx.beginPath(); ctx.arc(X(x), Y(0), 4, 0, 2 * Math.PI); ctx.fill(); });

    const line = (fn, color, width, dash = []) => {
      ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
      const steps = Math.ceil(w - L - R);
      for (let i = 0; i <= steps; i++) { const x = i / steps; i ? ctx.lineTo(X(x), Y(fn(x))) : ctx.moveTo(X(x), Y(fn(x))); }
      ctx.stroke(); ctx.setLineDash([]);
    };
    ctx.save(); ctx.beginPath(); ctx.rect(L, T, w - L - R, h - T - B); ctx.clip();
    const f = shapes[shapeSelect.value];
    line(f, colors.target, 1.5, [6, 6]);
    if (t === 0) line(x => b[n] * Math.sin(n * Math.PI * x), colors.term, 2); // newest wave, on its own
    else line(x => u(x, 0), colors.ghost, 1.5);                            // the sum before heat flowed
    line(x => u(x, t), colors.sum, 3);
    ctx.restore();
  }

  function drawSpectrum() {
    const { ctx, w, h } = prepare(spectrum);
    const L = 36, R = 8, T = 16, B = 34;
    const top = Math.max(...b.map(Math.abs)) * 1.1 || 1;
    const Y = v => T + (1 - v / top) * (h - T - B);
    const slot = (w - L - R) / MAX_N, bw = Math.max(1, slot * 0.7);

    ctx.strokeStyle = colors.grid; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(L, Y(0)); ctx.lineTo(w - R, Y(0)); ctx.stroke();
    ctx.fillStyle = colors.label; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    [1, 10, 20, 30, 40].forEach(k => ctx.fillText(k, L + (k - 0.5) * slot, h - B + 6));
    ctx.fillText('wave number, n', (L + w - R) / 2, h - 14);
    ctx.save(); ctx.translate(11, (T + h - B) / 2); ctx.rotate(-Math.PI / 2); ctx.textBaseline = 'middle'; ctx.fillText('size of wave', 0, 0); ctx.restore();

    for (let k = 1; k <= MAX_N; k++) {
      const x = L + (k - 1) * slot + (slot - bw) / 2, start = Math.abs(b[k]);
      if (start === 0) continue;
      ctx.strokeStyle = colors.ghost; ctx.strokeRect(x, Y(start), bw, Y(0) - Y(start)); // size at t = 0
      if (k > n) continue;
      const now = start * decay(k, t);
      ctx.fillStyle = k === n && t === 0 ? colors.barNew : colors.bar;
      ctx.fillRect(x, Y(now), bw, Y(0) - Y(now));
    }
  }

  function updateText() {
    nSlider.value = n; tSlider.value = Math.round(sliderFromT(t) * 1000);
    nOut.textContent = n; tOut.textContent = t.toFixed(t < 0.01 ? 4 : 3);
    if (t === 0) {
      const zero = b[n] === 0 ? ' This wave is not needed for this shape (bₙ = 0).' : '';
      status.textContent = `Building the shape: ${n} wave${n > 1 ? 's' : ''}. Newest: ${b[n].toFixed(3)}·sin(${n}πx).${zero}`;
    } else {
      const kept = k => { const p = 100 * decay(k, t); return p < 0.5 ? 'almost none' : `${p.toFixed(0)}%`; };
      status.textContent = `Heat is flowing. Wave 1 keeps ${kept(1)} of its size, wave 3 keeps ${kept(3)}, wave 9 keeps ${kept(9)}. Wave n fades like e^(−(nπ)²t), so wave 9 fades 81× faster than wave 1.`;
    }
    playButton.textContent = playing ? 'Pause' : (n === MAX_N && t >= T_MAX ? 'Replay' : 'Play');
  }

  function draw() { drawPlot(); drawSpectrum(); updateText(); }

  // The guided tour: slow for the first waves, quick later; then heat flows.
  function frame(now) {
    if (!playing) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0; last = now;
    if (n < MAX_N && t === 0) {
      wait += dt;
      const pause = Math.max(0.08, 0.9 / Math.sqrt(n)); // ~0.9 s for wave 1, faster after
      if (wait >= pause) { wait = 0; n = nextNonZero(n); }
    } else if (wait < 1 && t === 0) {
      wait += dt;                                      // short hold before heat flows
    } else {
      const s = Math.min(1, sliderFromT(t) + dt / 9);  // about 9 s for act 2
      t = tFromSlider(s);
      if (s >= 1) playing = false;
    }
    draw();
    if (playing) requestAnimationFrame(frame);
  }

  function play() {
    if (n === MAX_N && t >= T_MAX) { n = 1; t = 0; }
    playing = true; last = 0; wait = 0;
    updateText(); requestAnimationFrame(frame);
  }
  const pause = () => { playing = false; updateText(); };
  function reset() { playing = false; n = 1; t = 0; wait = 0; computeCoefficients(); draw(); }

  playButton.addEventListener('click', () => (playing ? pause() : play()));
  resetButton.addEventListener('click', reset);
  shapeSelect.addEventListener('change', reset);
  // Read the slider before anything redraws, since updateText writes slider values back
  nSlider.addEventListener('input', () => { n = +nSlider.value; playing = false; draw(); });
  tSlider.addEventListener('input', () => { t = tFromSlider(tSlider.value / 1000); playing = false; draw(); });
  new ResizeObserver(() => draw()).observe(plot);

  nSlider.max = MAX_N;
  reset();
})();
