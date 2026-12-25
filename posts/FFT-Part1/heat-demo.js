// Heat on a rod, taken apart into sine waves (#heat-demo).
//   u(x,t) = sum of b_n sin(nπx) e^{-(nπ)²t},  n = 1..N,  both ends held at 0.
// One stage: the whole sum as a surface over (x, time) on top, its first four waves below.
// A pane cuts every surface at the same moment t. Color always means temperature.
// Drawn with plain WebGL2: grey meshes, and lines as batches of soft-edged ribbons.
(() => {
  const root = document.getElementById('heat-demo');
  if (!root) return;

  // ---------- 1) the mathematics ----------
  const PI = Math.PI, MAX_N = 40, T_MAX = 0.06, REST_T = 0.017;
  const AGREE = 0.0003;              // from here on 40 waves and the exact answer look the same
  const M = 480;                     // every curve has M + 1 points across the rod
  const WAVES = [1, 2, 3, 4];        // the waves that get a stage of their own
  // Starting temperatures: corner points, and b_n = 2∫₀¹ f(x) sin(nπx) dx worked out by hand
  const SHAPES = {
    block: { name: 'Hot block', path: [[0, 0], [.27, 0], [.27, 1], [.57, 1], [.57, 0], [1, 0]],
      coefficient: n => 2 * (Math.cos(n * PI * .27) - Math.cos(n * PI * .57)) / (n * PI) },
    tent: { name: 'Tent', path: [[0, 0], [.3, 1], [1, 0]],
      coefficient: n => 2 * Math.sin(n * PI * .3) / ((n * PI) ** 2 * .3 * .7) },
    ramp: { name: 'Ramp', path: [[0, 0], [1, 1], [1, 0]],
      coefficient: n => 2 * (n % 2 ? 1 : -1) / (n * PI) },
  };
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const mix = (p, q, k) => p + (q - p) * k;
  const blend = (p, q, k) => p.map((v, i) => mix(v, q[i], k));
  // The same for every number and list in q
  const between = (p, q, k) => Object.fromEntries(Object.entries(q).map(([key, v]) => [key, (v.map ? blend : mix)(p[key], v, k)]));
  const X = Float32Array.from({ length: M + 1 }, (_, i) => i / M), ZERO = new Float32Array(M + 1);
  const SIN = Array.from({ length: MAX_N + 1 }, (_, n) => X.map(x => Math.sin(n * PI * x)));
  const kept = (n, t) => Math.exp(-((n * PI) ** 2) * t); // share of its height wave n still has
  // How much of each wave is in a sum of the first `count`; a fraction adds part of the next wave
  const upTo = count => Array.from({ length: MAX_N + 1 }, (_, n) => (n ? clamp(count - n + 1) : 0));
  function sum(share, t) {
    const y = new Float32Array(M + 1);
    for (let n = 1; n <= MAX_N; n++) {
      const k = share[n] * b[n] * kept(n, t);
      if (Math.abs(k) > 1e-6) for (let i = 0; i <= M; i++) y[i] += k * SIN[n][i];
    }
    return y;
  }
  // Each outline as M + 1 points, equally many on every side, and its height f above each x
  for (const s of Object.values(SHAPES)) {
    const at = (i, k) => s.path[i].map((v, j) => mix(v, s.path[i + 1][j], k)), sides = s.path.length - 1;
    const line = Array.from(X, v => { const i = Math.min(sides - 1, Math.floor(v * sides)); return at(i, v * sides - i); });
    const f = X.map(v => { const i = s.path.findIndex(([x], i) => i < sides && x < s.path[i + 1][0] && v <= s.path[i + 1][0]); return at(i, (v - s.path[i][0]) / (s.path[i + 1][0] - s.path[i][0]))[1]; });
    s.path = { x: X.map((_, i) => line[i][0]), u: X.map((_, i) => line[i][1]), f };
    s.b = Float32Array.from({ length: MAX_N + 1 }, (_, n) => (n ? s.coefficient(n) : 0));
  }
  const wave = (n, t, size = 1) => SIN[n].map(s => size * b[n] * kept(n, t) * s);

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // Moves ease in and out, or cut with reduced motion. Time itself always runs linearly.
  const ease = p => { p = clamp(p); return reduceMotion.matches ? +(p > 0) : p * p * p * (p * (6 * p - 15) + 10); };

  // ---------- 2) the story: seconds since Play -> what is on stage ----------
  const START = -.7, SPLIT = 1.2, LAG = .15, ADD = [2.8, 3.25, 3.7, 4.15], MANY = 4.6, ALL = 5.2, EXACT = 5.4, REVEAL = 6.7, SWEEP = 8.7, END = 19.7;
  const TURN = -30, FAR_TURN = -54;                 // degrees around the stage: at rest, and as the cooling starts
  function story(s) {
    if (s < 0) {                                    // turn back to the front, and clear the stage
      const p = ease(1 - s / START);
      return { ...from, cam: from.cam * (1 - p), show: from.show * (1 - p) };
    }
    const k = ADD.filter(at => s >= at).length, len = (ADD[k] || MANY) - ADD[k - 1], p = (s - ADD[k - 1]) / len;
    const t = T_MAX * clamp((s - SWEEP) / (END - SWEEP)), exact = +(t < AGREE);
    return {
      show: 1, draw: ease(s / 1.1),                 // starting curve drawn so far
      melt: WAVES.map(n => ease((s - SPLIT - LAG * (n - 1)) / .6)),       // copies of it turn into waves,
      fly: WAVES.map(n => ease((s - SPLIT - LAG * (n - 1) - .55) / .6)),  // and fly down to the strip
      on: WAVES.map(n => (n > N ? 0 : 1 - ease((s - ADD[0]) / .4) * (1 - ease((s - ADD[n - 1] + .1) / .35)))),
      // One wave joining the sum: it rises, pauses while its stems appear, bends, and rests
      wave: k > 0 && s < MANY && { n: k, rise: ease(p / (k > 1 ? .45 : .7)), stem: clamp((p - .45) * len / .1), bend: ease((p - .55) / .35), rest: clamp((p - .9) / .1) },
      share: upTo(s < MANY ? Math.max(0, k - 1) : reduceMotion.matches ? N : 4 + (N - 4) * clamp((s - MANY) / (ALL - MANY)) ** 2),
      exact: exact * ease((s - EXACT) / .5), rod: exact, // the sum, and the rod, as the exact starting shape
      cam: ease((s - REVEAL) / 2), turn: mix(FAR_TURN, TURN, clamp((s - SWEEP) / (END - SWEEP))), grow: ease((s - REVEAL - .1) / 2), pane: ease((s - REVEAL - 1.7) / .5), t,
    };
  }
  const CAPTIONS = [
    [END, 'By now almost only wave 1 is left: one smooth hump, still fading.'],
    [SWEEP + 5.5, 'Add them up at any moment and you get the cooling rod.'],
    [SWEEP, 'Each wave fades at its own rate. The wiggliest go flat first.'],
    [REVEAL, 'Now give time its own direction.'],
    [MANY, 'Waves 5 to 40 sharpen the corners, and the starting shape is back.'],
    [ADD[0], 'Add them back one at a time.'],
    [SPLIT, 'It is a sum of sine waves. Here are the first four.'],
    [START, 'Start with any temperature along the rod.'],
  ];

  // ---------- 3) the page around the stage ----------
  root.insertAdjacentHTML('afterbegin', `
    <div class="heat-shapes" role="group" aria-label="Starting temperature">Start with
      ${Object.entries(SHAPES).map(([key, s]) => `<button type="button" data-shape="${key}">${s.name}</button>`).join('')}
    </div>
    <div class="heat-stage">
      <canvas class="heat-gl" role="img" aria-label="A surface showing the temperature along the rod over time, above the surfaces of its first four sine waves. A pane marks one moment on all of them."></canvas>
      <span class="heat-label heat-var" data-at="x">x</span><span class="heat-label" data-at="time">time</span><span class="heat-label" data-at="temp">temperature</span><span class="heat-label heat-soft" data-at="rod">rod</span><span class="heat-label heat-name" data-at="wave"><i>n</i> = <span></span></span>
      ${WAVES.map(n => `<button type="button" class="heat-wave" data-n="${n}" aria-pressed="false"><span><i>n</i> = ${n}</span><small></small><b>show on the sum</b></button><span class="heat-label heat-plus">${n < 4 ? '+' : '+ ⋯'}</span>`).join('')}
    </div>
    <p class="heat-note" aria-live="polite"></p>
    <div class="heat-controls">
      <button type="button" class="heat-play">Play</button>
      <label><span>Waves <i>N</i></span><input type="range" class="heat-n" min="1" max="${MAX_N}" step="1"><output aria-live="off"></output></label>
      <label><span>Time <i>t</i></span><input type="range" class="heat-t" min="0" max="${T_MAX}" step="0.0001"><output aria-live="off"></output></label>
    </div>`);
  const q = s => root.querySelector(s), all = s => [...root.querySelectorAll(s)];
  const stage = q('.heat-stage'), canvas = q('.heat-gl'), note = q('.heat-note'), play = q('.heat-play');
  const nSlider = q('.heat-n'), tSlider = q('.heat-t');
  const label = Object.fromEntries(all('[data-at]').map(e => [e.dataset.at, e]));
  const waveButtons = all('.heat-wave'), pluses = all('.heat-plus'), shapeButtons = all('[data-shape]');

  // ---------- 4) camera and layout ----------
  // A view turns (x, time, height, 1) into stage pixels: a 3 x 4 matrix, stored by columns, whose
  // third row is the perspective divide. The shaders and the HTML labels share it.
  // cam = 0 looks straight at the rod, so the stage reads as a flat graph; cam = 1 is the 3D view.
  // It stands to the right of the rod, so time runs back to the left. The temperature axis moves
  // from the rod's left end to its right one, where no surface is behind it.
  const DEG = PI / 180;
  function look({ size: [W, L, H], pitch }, cam, yaw) {
    const a = yaw * cam * DEG, e = pitch * cam * DEG, far = 1 / 85, mid = [.5, .5, .4], v = new Float32Array(12);
    const ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
    [[W * ca, L * sa, 0], [W * sa * se, -L * ca * se, -H * ce], [-W * sa * ce * far, L * ca * ce * far, -H * se * far]] // right, down, away
      .forEach((row, i) => { row.forEach((c, j) => { v[3 * j + i] = c; v[9 + i] -= c * mid[j]; }); });
    v[11] += 1;
    return v;
  }
  const sideOn = cam => clamp(Math.abs(4 * cam - 2) - .6);  // fades out and in again as the temperature axis changes ends
  // The box is lower at late times, when less heat is left
  const top = (box, s) => mix(box.hi, box.late, s);
  // Scale and shift that make the box around a surface fill its place on the stage
  function fit(box, cam, yaw) {
    const v = look(box, cam, yaw), px = [], py = [];
    for (let c = 0; c < 8; c++) { const [x, y] = project(v, c & 1, c >> 1 & 1, c & 4 ? top(box, c >> 1 & 1) + (c === 4 && box.room) : box.lo); px.push(x); py.push(y); }
    const x0 = Math.min(...px), x1 = Math.max(...px), y0 = Math.min(...py), y1 = Math.max(...py);
    const k = Math.min(box.w / (x1 - x0), box.h / (y1 - y0));
    return [k, box.x + box.w / 2 - k * (x0 + x1) / 2, box.y + box.h / 2 - k * (y0 + y1) / 2];
  }
  function makeView({ front, rest }, cam, yaw) {
    const v = look(rest, cam, yaw), [k, ox, oy] = blend(fit(front, 0, 0), fit(rest, 1, yaw), cam);
    for (let j = 0; j < 12; j += 3) { v[j] = k * v[j] + ox * v[j + 2]; v[j + 1] = k * v[j + 1] + oy * v[j + 2]; }
    return v;
  }
  function project(v, x, s, u) {
    const w = v[2] * x + v[5] * s + v[8] * u + v[11];
    return [(v[0] * x + v[3] * s + v[6] * u + v[9]) / w, (v[1] * x + v[4] * s + v[7] * u + v[10]) / w];
  }

  let size = [1, 1], hero, slots = [], phone = false;
  function layout() {
    const w = stage.clientWidth, h = stage.clientHeight;
    size = [w, h]; phone = h > w;
    const small = WAVES.map(n => Math.abs(b[n])), high = Math.max(...small) * 1.08, low = -Math.max(...small.slice(1)) * 1.12;
    const heroH = (phone ? .5 : .655) * h;
    // Seen from the front, waves dip below the axis, so the rod hangs lower and the box reaches further down
    const both = { x: .04 * w, w: .92 * w, hi: 1.12, late: .7, room: phone ? .2 : .13, size: phone ? [9, 11, 5.4] : [10.5, 13, 3.7], pitch: phone ? 22 : 20 };
    hero = { front: { ...both, y: 14, h: heroH - 26, lo: -.42, rod: -.38 }, rest: { ...both, y: 14, h: heroH - 20, lo: -.31, rod: -.29 } };
    // The strip: one row of four, or two rows of two; a gap for each plus sign
    const cols = phone ? 2 : 4, gap = phone ? 24 : 40, pad = phone ? 10 : 26, last = phone ? 48 : 70, text = phone ? 26 : 36;
    const sw = (w - 2 * pad - last - gap * (cols - 1)) / cols, rowH = (h - heroH - 6) / (4 / cols);
    slots = WAVES.map((n, i) => {
      const s = { ...both, x: pad + (i % cols) * (sw + gap), y: heroH + Math.floor(i / cols) * rowH, w: sw, h: rowH - text,
        size: phone ? [9, 11, 7] : [10.5, 13, 9], lo: low, hi: high, late: high, room: 0 };
      Object.assign(waveButtons[i].style, { left: `${s.x}px`, top: `${s.y}px`, width: `${s.w}px`, height: `${rowH}px` });
      const edge = i % cols === cols - 1;
      Object.assign(pluses[i].style, { left: `${s.x + s.w + (edge && i === 3 ? last : gap) / 2}px`, top: `${s.y + s.h * .62}px` });
      return { front: s, rest: s };
    });
    Object.values(label).forEach(e => { e.wide = e.offsetWidth; });
    const dpr = Math.min(2, devicePixelRatio || 1), cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  }

  // ---------- 5) WebGL ----------
  // Temperature colors: cold blue, neutral grey at 0, then orange to yellow
  const STOPS = [[-.5, 47, 155, 255], [-.16, 104, 178, 245], [0, 184, 189, 196], [.18, 240, 138, 75], [.55, 255, 138, 31], [1, 255, 213, 74]];
  const HEAD = '#version 300 es\nprecision highp float;\n';
  const PLACE = 'uniform vec2 size; vec4 place(vec3 p) { return vec4(2.*p.x/size.x - p.z, p.z - 2.*p.y/size.y, 0., p.z); }\n';
  // Surfaces and panes. The mesh is not geometry: each pixel asks how far the nearest grid line is.
  const MESH_VS = HEAD + PLACE + `layout(location=0) in vec3 at; layout(location=1) in float u;
    uniform mat4x3 view; uniform float shift; out vec2 cell; out float s;
    void main() { cell = at.xy; s = at.z; gl_Position = place(view * vec4(at.x, at.z + shift, u, 1.)); }`;
  const MESH_FS = HEAD + `in vec2 cell; in float s; out vec4 o;
    uniform vec2 lines; uniform float width, ink, fill; uniform vec3 span;
    vec2 grid(vec2 g, vec2 px) { return clamp(.5*width + .5 - abs(fract(g - .5) - .5) / px, 0., 1.); }
    void main() {
      if (s < span.x) discard;
      vec2 g = cell * lines, dx = dFdx(g), dy = dFdy(g), px = sqrt(dx*dx + dy*dy) + 1e-6; // cells per pixel
      // Where lines would crowd closer than 6 widths, fade out every second one, then every fourth...
      vec2 skip = max(log2(6. * width * px), 0.), far = exp2(floor(skip));
      vec2 line = mix(grid(g / far, px / far), grid(g / far / 2., px / far / 2.), fract(skip));
      float a = max(line.x, line.y) * ink, f = fill * (1. - a);
      o = vec4(vec3(a + .73 * f), a + f) * (1. - smoothstep(span.y - span.z, span.y, s));
    }`;
  // Lines: one instance per segment, reading four neighbouring points. A pixel belongs to the
  // segment on its side of the bisector at each joint, so joins are round and never blend twice.
  const LINE_VS = HEAD + PLACE + `layout(location=0) in vec2 before; layout(location=1) in vec4 p1; layout(location=2) in vec3 pen;
    layout(location=3) in vec4 p2; layout(location=4) in vec2 after; uniform float dpr;
    out vec2 u; flat out vec4 ends; flat out vec3 cut1, cut2; flat out vec4 style;
    vec3 cut(vec2 P, vec2 from, vec2 to, float none) {
      if (length(from) < 1e-3 || length(to) < 1e-3) return vec3(0, 0, none);
      vec2 n = normalize(from) + normalize(to); return vec3(n, -dot(n, P));
    }
    void main() {
      if (p1.w < 0. || p2.w < 0.) { gl_Position = vec4(2, 2, 0, 1); return; }
      vec2 P = p1.xy * dpr, Q = p2.xy * dpr, d = Q - P, c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
      d = length(d) > 1e-4 ? normalize(d) : vec2(1, 0);
      float r = (.5 * pen.x + pen.z) * dpr + 1.;
      vec2 at = (c.x < 0. ? P : Q) + r * (d * c.x + vec2(-d.y, d.x) * c.y);
      ends = vec4(P, Q); u = vec2(p1.z, p2.z); style = vec4(.5 * pen.x * dpr, pen.y, pen.z * dpr, p1.w);
      cut1 = cut(P, P - before * dpr, Q - P, 1.); cut2 = cut(Q, Q - P, after * dpr - Q, -1.);
      gl_Position = place(vec3(at / dpr, 1));
    }`;
  const LINE_FS = HEAD + `in vec2 u; uniform vec2 size; uniform float dpr; flat in vec4 ends; flat in vec3 cut1, cut2; flat in vec4 style; out vec4 o;
    vec3 heat(float t) {
      vec3 c = vec3(${STOPS[0].slice(1)});
      ${STOPS.slice(1).map((s, i) => `c = mix(c, vec3(${s.slice(1)}), clamp((t - (${STOPS[i][0].toFixed(3)})) / ${(s[0] - STOPS[i][0]).toFixed(3)}, 0., 1.));`).join('\n')}
      return c / 255.;
    }
    void main() {
      vec2 at = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y);
      vec3 p = vec3(at, 1);
      if (dot(p, cut1) < 0. || dot(p, cut2) >= 0.) discard;
      vec2 e = ends.zw - ends.xy; float h = clamp(dot(at - ends.xy, e) / max(dot(e, e), 1e-6), 0., 1.);
      float far = length(at - ends.xy - h * e) - style.x;              // distance outside the core
      float a = clamp(.5 - far, 0., 1.) * min(1., 2. * style.x);
      if (style.z > 0.) a += (1. - a) * .34 * pow(clamp(1. - far / style.z, 0., 1.), 2.5); // soft halo
      a *= style.w;
      o = vec4(mix(heat(mix(u.x, u.y, h)), vec3(.8), style.y) * a, a);
    }`;

  let gl = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: false });
  let meshProgram, lineProgram, lineBuffer, lineArray, meshes = [], pane;
  function program(vs, fs) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || 'WebGL link failed');
    const at = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i--;) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
    return { p, at };
  }
  // A grid of (nx + 1) x (nt + 1) points. Rows crowd towards t = 0, where the heat moves fastest;
  // only the spacing of the mesh changes, the time axis stays linear. The first row sits just after
  // t = 0, once the ringing of a sum cut off at 40 waves has died down.
  function makeMesh(nx, nt, first = .0035, last = 1) {
    const grid = [], index = [], times = Array.from({ length: nt + 1 }, (_, j) => mix(first, last, (j / nt) ** 1.6));
    times.forEach((s, j) => { for (let i = 0; i <= nx; i++) grid.push(i / nx, j / nt, s); });
    for (let j = 0; j < nt; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; index.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); }
    const vao = gl.createVertexArray(), heights = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, heights);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    return { vao, heights, times, step: M / nx, count: index.length };
  }
  // Heights over the whole mesh, adding share[n] of wave n. Runs only when the shape or N changes.
  function fillMesh(mesh, share) {
    const row = M / mesh.step + 1, h = new Float32Array(row * mesh.times.length);
    for (let n = 1; n <= MAX_N; n++) if (share[n]) mesh.times.forEach((s, j) => {
      const k = share[n] * b[n] * kept(n, T_MAX * s);
      if (Math.abs(k) > 1e-6) for (let i = 0; i < row; i++) h[j * row + i] += k * SIN[n][i * mesh.step];
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.heights); gl.bufferData(gl.ARRAY_BUFFER, h, gl.DYNAMIC_DRAW);
  }
  const TRAIL = [0, .03, .09, .18, .3, .45, .63, .84]; // where the pane leaves a slice behind
  const PEN = 7, points = new Float32Array(PEN * 16000);
  function startGL() {
    meshProgram = program(MESH_VS, MESH_FS); lineProgram = program(LINE_VS, LINE_FS);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // premultiplied, painter's order
    meshes = [makeMesh(M / 2, 64), ...WAVES.map(() => makeMesh(M / 4, 32))];
    pane = makeMesh(1, 1, 0, 0);
    lineArray = gl.createVertexArray(); lineBuffer = gl.createBuffer();
    gl.bindVertexArray(lineArray); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
    // Attributes 0..4 look at points i, i+1, i+1, i+2, i+3 of the same buffer
    [[2, 0], [4, PEN], [3, PEN + 4], [4, 2 * PEN], [2, 3 * PEN]].forEach(([count, offset], i) => {
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, count, gl.FLOAT, false, 4 * PEN, 4 * offset); gl.vertexAttribDivisor(i, 1);
    });
    dirty = true;
  }

  // ---------- 6) drawing ----------
  let used = 0, dirty = true, meshed = 0;           // meshed: how many waves the big mesh holds
  function point(v, x, s, z, u, pen, alpha) {
    const w = v[2] * x + v[5] * s + v[8] * z + v[11], k = PEN * used++;
    points[k] = (v[0] * x + v[3] * s + v[6] * z + v[9]) / w; points[k + 1] = (v[1] * x + v[4] * s + v[7] * z + v[10]) / w;
    points[k + 2] = u; points[k + 3] = alpha; points[k + 4] = pen.width; points[k + 5] = pen.grey || 0; points[k + 6] = pen.halo || 0;
  }
  // A curve at time s (0..1 of the range), colored by temperature `u`. `end` may stop between points.
  function curve(v, xs, z, s, pen, end = M, u = z) {
    const alpha = pen.alpha ?? 1, last = Math.floor(end), f = end - last;
    if (alpha < .004 || end <= 0) return;
    point(v, xs[0], s, z[0], u[0], pen, -1);
    for (let i = 0; i <= last; i++) point(v, xs[i], s, z[i], u[i], pen, alpha);
    if (f > .01) point(v, mix(xs[last], xs[last + 1], f), s, mix(z[last], z[last + 1], f), mix(u[last], u[last + 1], f), pen, alpha);
    const k = PEN * used++; points.copyWithin(k, k - PEN, k); points[k + 3] = -1;
  }
  function segment(v, p, r, pen) {
    if (pen.alpha < .004) return;
    point(v, ...p, 0, pen, -1); point(v, ...p, 0, pen, pen.alpha); point(v, ...r, 0, pen, pen.alpha); point(v, ...r, 0, pen, -1);
  }
  // Thin uprights from a baseline to the wave standing on it: their length is what the wave adds
  function stems(v, y, base, s, alpha) {
    for (let i = 12; i < M; i += 12) segment(v, [X[i], s, base[i]], [X[i], s, base[i] + y[i]], { width: 1, grey: 1, alpha });
  }
  function flushLines() {
    if (used > 3) {
      gl.useProgram(lineProgram.p); gl.bindVertexArray(lineArray); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
      gl.uniform2f(lineProgram.at.size, ...size); gl.uniform1f(lineProgram.at.dpr, canvas.width / size[0]);
      gl.bufferData(gl.ARRAY_BUFFER, points.subarray(0, used * PEN), gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, used - 3);
    }
    used = 0;
  }
  // span: draw the times from span[0] to span[1], with a soft end span[2] long
  function drawMesh(mesh, v, { lines = [1, 1], width = 1, ink = 0, fill, span = [0, 2, 1], shift = 0 }) {
    const { p, at } = meshProgram;
    gl.useProgram(p); gl.bindVertexArray(mesh.vao);
    gl.uniform2f(at.size, ...size); gl.uniformMatrix4x3fv(at.view, false, v); gl.uniform2f(at.lines, ...lines);
    gl.uniform1f(at.width, width * canvas.width / size[0]); gl.uniform1f(at.ink, ink); gl.uniform1f(at.fill, fill);
    gl.uniform3f(at.span, ...span); gl.uniform1f(at.shift, shift);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }
  function axes(v, box, st, ticks, alpha) {
    const pen = { width: phone || !ticks ? 1 : 1.25, grey: 1, alpha: .75 * alpha }, tick = .028;
    segment(v, [0, 0, 0], [1, 0, 0], pen);
    const upright = { ...pen, alpha: pen.alpha * sideOn(st.cam) }, end = +(st.cam > .5);
    segment(v, [end, 0, ticks ? mix(-.36, -.05, st.cam) : box.lo], [end, 0, box.hi], upright);
    const depth = { ...pen, alpha: pen.alpha * clamp(2 * st.cam - .3) * st.show };
    segment(v, [1, 0, 0], [1, st.grow, 0], { ...depth, alpha: depth.alpha * .7 });
    segment(v, [0, 0, 0], [0, st.grow, 0], depth);
    if (!ticks) return;
    for (let i = 1; i <= 8; i++) segment(v, [i / 8, 0, -tick], [i / 8, 0, tick], pen);
    for (let i = 1; i <= 6 * st.grow; i++) segment(v, [0, i / 6, -tick], [0, i / 6, tick], depth);
    for (const u of [.5, 1]) segment(v, [end - .012, 0, u], [end + .012, 0, u], upright);
  }

  function draw() {
    if (dirty) {                                    // the shape or the size changed, or something is still easing
      const k = ease(settle);
      b = blend(from.b, goal.b, k); path = between(from.path, goal.path, k);
      layout();
    }
    const st = state(), s = st.t / T_MAX;
    if (flat()) st.cam = 0;
    const angle = clamp(st.turn + yaw, -66, -6), view = makeView(hero, st.cam, angle), views = slots.map(slot => makeView(slot, st.cam, angle));
    const now = sum(st.share, st.t), drawn = path.x[Math.floor(st.draw * M)];
    const scale = phone ? .72 : 1, main = { width: 5 * scale, halo: 9 * scale };
    updatePage(st, view, now);
    if (flat()) { dirty = false; return drawFlat(st, now, view, views); }
    const waves = st.share.reduce((p, r) => p + r);
    if (st.grow > 0 && (dirty || waves !== meshed)) { fillMesh(meshes[0], st.share); meshed = waves; }
    if (dirty) WAVES.forEach(n => fillMesh(meshes[n], upTo(n).map((_, i) => +(i === n))));
    dirty = false;
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);

    // Axes, and the rod itself, always at the current temperature
    const lit = st.on.map(on => mix(.35, 1, on) * st.show);     // waves outside the sum are dim
    axes(view, hero.rest, st, true, 1);
    views.forEach((v, i) => axes(v, slots[i].rest, st, false, st.fly[i] * lit[i]));
    const rod = X.map((x, i) => st.show * mix(now[i], x <= drawn && st.draw > 0 ? path.f[i] : 0, st.rod));
    curve(view, X, ZERO.map(() => mix(hero.front.rod, hero.rest.rod, st.cam)), 0, { width: 7 * scale }, M, rod);
    flushLines();

    // From back to front: the surfaces still to come, the panes at this moment, the surfaces already cut
    const surfaces = (...span) => [view, ...views].forEach((v, i) => {
      const alpha = i ? lit[i - 1] : st.show, lines = phone ? [24, 16] : [40, 32];
      drawMesh(meshes[i], v, { lines: i ? lines.map(l => l / 2) : lines, width: i ? .6 : .65, ink: .48 * alpha, fill: .12 * alpha, span });
    });
    if (st.grow > 0) surfaces(s, st.grow + .001, .04 * (1 - st.grow) + .0005);
    if (st.pane > 0) [view, ...views].forEach((v, i) => {
      const box = i ? slots[i - 1].rest : hero.rest, hi = top(box, s), lo = i ? box.lo : (1 - st.exact) * Math.min(0, ...now);
      gl.bindBuffer(gl.ARRAY_BUFFER, pane.heights);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([lo, lo, hi, hi]), gl.DYNAMIC_DRAW);
      drawMesh(pane, v, { fill: .16 * st.pane * (i ? lit[i - 1] : st.show), shift: s });
    });
    if (st.grow > 0 && s > 0) surfaces(0, s, .0005);

    // The starting shape: drawn in full color, then a thin grey outline to aim for. It gets its color
    // back once the full sum has a surface, where it marks the start.
    const quiet = st.show * mix(1, .25, lift * st.cam), gone = st.melt[0];
    const start = st.cam * st.grow * st.share[MAX_N] * Math.max(st.rod, clamp(st.t / AGREE));
    curve(view, path.x, path.u, 0, { width: mix(5, mix(1.25, 2.4, start), gone) * scale, grey: gone * (1 - start), alpha: mix(1, mix(.55, 1, start), gone) * quiet, halo: 9 * (1 - gone) * scale }, st.draw * M);
    // Slices left behind on the surface as the pane passes
    if (st.grow > 0) for (const at of TRAIL) {
      const age = s - at, a = clamp(age * 20) * (at ? 1 : 1 - st.share[MAX_N]), fresh = clamp(1 - age * 1.6);
      if (a > 0) curve(view, X, sum(st.share, at * T_MAX), at, { width: mix(1.3, 2.4, fresh) * scale, alpha: a * mix(.7, 1, fresh) * quiet });
    }
    if (st.grow > 0) views.forEach((v, i) => curve(v, X, wave(i + 1, 0), 0, { width: 1.1, alpha: .6 * clamp(s * 24) * lit[i] }));

    // The curves you are meant to look at go last
    if (st.grow > 0 && st.grow < 1) curve(view, X, sum(st.share, st.grow * T_MAX), st.grow, { width: 2 * scale, alpha: clamp(60 * st.grow - .3) * (1 - st.grow) * st.show });
    WAVES.forEach((n, i) => {
      const y = wave(n, st.t), melt = st.melt[i], fly = st.fly[i];
      if (melt > 0 && fly < 1) curve(blend(view, views[i], fly), path.x, path.x.map((x, j) => mix(path.u[j], b[n] * Math.sin(n * PI * x), melt)), 0, { width: mix(mix(5, 3.6, melt), 2.6, fly) * scale, alpha: Math.min(1, 6 * melt) });
      if (fly === 1) curve(views[i], X, y, s, { width: phone ? 2 : 2.6, alpha: lit[i] });
    });
    if (st.wave) {                                  // y = bend * (sum so far) + b_n sin(nπx)
      const { n, rise, stem, bend, rest } = st.wave, y = wave(n, 0), base = now.map(h => bend * h), up = stem * (1 - rest);
      if (n > 1) {
        curve(view, X, now, 0, { width: mix(5, 1.25, stem) * scale, grey: stem, alpha: mix(1, .35, stem) * (1 - rest), halo: main.halo * (1 - stem) });
        curve(view, X, base, 0, { width: 1.25, grey: 1, alpha: .6 * up });
        stems(view, y, base, 0, .4 * up);
      }
      curve(blend(views[n - 1], view, rise), X, y.map((h, i) => h + base[i]), 0, { width: mix(mix(2.6, 3.6, rise), 5, bend) * scale, halo: main.halo * bend });
    } else if (st.share[1]) {
      curve(view, X, now, s, { ...main, alpha: (1 - st.exact) * st.show });
      curve(view, path.x, path.u, 0, { ...main, alpha: st.exact * st.show });
    }
    if (lift * st.cam > 0) {                        // one wave shown on the sum, from a flat baseline
      const y = wave(lifted, st.t, lift), alpha = Math.min(1, 3 * lift) * st.cam * st.show;
      segment(view, [0, s, 0], [1, s, 0], { width: 1.25, grey: 1, alpha: .9 * alpha });
      stems(view, y, ZERO, s, .35 * alpha);
      curve(view, X, y, s, { width: 4 * scale, halo: main.halo, alpha });
    }
    flushLines();
  }

  // No WebGL2, or its context was lost: one moment at a time, as plain 2D graphs in the same places
  let sheet = null;
  const flat = () => !gl || gl.isContextLost();
  function drawFlat(st, now, view, views) {
    if (!sheet) canvas.after(sheet = Object.assign(document.createElement('canvas'), { className: 'heat-gl' }));
    sheet.width = canvas.width; sheet.height = canvas.height;
    const c = sheet.getContext('2d');
    c.scale(canvas.width / size[0], canvas.height / size[1]); c.lineCap = 'round';
    const line = (v, xs, u, width) => {              // seen from the front, color is just a vertical gradient
      const heat = c.createLinearGradient(0, project(v, 0, 0, -.5)[1], 0, project(v, 0, 0, 1)[1]);
      STOPS.forEach(([at, ...rgb]) => heat.addColorStop((at + .5) / 1.5, `rgb(${rgb})`));
      c.beginPath(); xs.forEach((x, i) => c.lineTo(...project(v, x, 0, u[i])));
      c.lineWidth = width; c.strokeStyle = width > 1 ? heat : '#777'; c.stroke();
    };
    line(view, X, ZERO, 1); line(view, ZERO, X, 1); line(view, path.x, path.u, 1); line(view, X, now, 4);
    views.forEach((v, i) => { line(v, X, ZERO, 1); line(v, X, wave(i + 1, st.t), 2.5); });
  }

  // ---------- 7) state, text and controls ----------
  let goal, b, path, N = MAX_N, t = REST_T;         // what the reader chose, and b_n and outline as drawn
  let telling = false, playing = false, clock = 0;  // the story, in seconds
  let from, settle = 1;                             // easing from an earlier state into the reader's own
  let yaw = 0, yawTo = 0, lift = 0, lifted = 1, hovered = 0, pinned = 0;

  function state() {
    if (telling) return story(clock);
    const own = { show: 1, draw: 1, melt: [1, 1, 1, 1], fly: [1, 1, 1, 1], on: WAVES.map(n => +(n <= N)), share: upTo(N), exact: 0, rod: 0, cam: 1, turn: TURN, grow: 1, pane: 1, t };
    return settle < 1 ? between(from, own, ease(settle)) : own;
  }
  // Keep what is on stage now, to ease away from
  function leave() {
    const st = state(), { n, bend } = st.wave || {};
    if (bend) st.share = st.share.map((v, i) => (i === n ? 1 : v * bend)); // caught halfway onto the sum
    from = { ...st, wave: null, b, path }; settle = 0;
  }

  const text = (e, s) => { if (e.textContent !== s) e.textContent = s; };
  function updatePage(st, view, now) {
    const put = (e, x, s, u, dx, dy, alpha) => {
      const [px, py] = project(view, x, s, u);
      e.style.transform = `translate(${clamp(px + dx, 4, size[0] - e.wide - 4).toFixed(1)}px, ${(py + dy).toFixed(1)}px)`;
      e.style.opacity = alpha;
    };
    put(label.temp, +(st.cam > .5), 0, hero.rest.hi, -label.temp.wide / 2, mix(-36, -26, st.cam), sideOn(st.cam));
    put(label.x, 1, 0, 0, 12, -8, 1);
    put(label.time, 0, .52, 0, -label.time.wide - 10, 6, clamp(2 * st.cam - 1) * st.show);
    put(label.rod, 0, 0, mix(hero.front.rod, hero.rest.rod, st.cam), mix(-label.rod.wide - 12, 0, clamp(2 * st.cam - 1)), mix(-10, 12, clamp(3 * st.cam)), +!flat());
    // Name the wave shown on the sum above its crest, or below when the sum runs close overhead
    const y = wave(lifted, st.t), crest = y.indexOf(Math.max(...y)), near = now[crest] - y[crest];
    text(label.wave.lastChild, String(lifted));
    put(label.wave, X[crest], st.t / T_MAX, y[crest], -label.wave.wide / 2, near > 0 && near < .3 && y[crest] > .25 ? 14 : -30, flat() ? 0 : clamp(3 * lift - 2) * st.cam * st.show);
    WAVES.forEach((n, i) => {
      const share = 100 * kept(n, st.t), seen = st.fly[i] * st.show, [name, left] = waveButtons[i].children;
      waveButtons[i].style.visibility = seen ? '' : 'hidden'; waveButtons[i].disabled = flat();
      name.style.opacity = seen * mix(.6, 1, st.on[i]); left.style.opacity = flat() ? 1 : name.style.opacity * clamp(2 * st.cam - 1);
      name.style.transform = `translateX(${flat() ? 0 : 2.5 * clamp(1 - 2 * st.cam)}em)`;
      pluses[i].style.opacity = seen * sideOn(st.cam);
      text(left, share < 1 ? '<1% left' : `${share.toFixed(0)}% left`);
    });
    const count = telling ? clamp(Math.floor(st.share.reduce((p, r) => p + r)), 1, MAX_N) : N, time = telling ? st.t : t;
    [[nSlider, count, String(count)], [tSlider, time, time.toFixed(3)]].forEach(([e, value, words]) => {
      e.value = value; e.setAttribute('aria-valuetext', words); text(e.nextElementSibling, words);
    });
    text(play, playing ? 'Pause' : time >= T_MAX ? 'Replay' : 'Play');
    stage.classList.toggle('flat', flat());
    text(note, flat() ? 'This browser cannot show the 3D view, so here is one moment at a time. The sliders still work.'
      : telling ? CAPTIONS.find(([at]) => clock >= at)[1]
      : N < MAX_N ? 'With fewer waves, the sum only roughly matches the starting shape.'
      : 'One moment of the cooling rod, and the waves that add up to it.');
  }

  let raf = 0, last = 0, visible = true;
  const request = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, .1) : 0;
    const quick = reduceMotion.matches ? 1 : 1 - Math.exp(-dt * 12);
    if (playing) { clock = Math.min(END, clock + dt); playing = clock < END; }
    if (settle < 1) { dirty = true; settle = Math.min(1, settle + dt / (from.cam < 1 ? .8 : .5)); }
    yaw = Math.abs(yawTo - yaw) < .02 ? yawTo : mix(yaw, yawTo, quick);
    const want = hovered || pinned;
    if (want && want !== lifted) { lifted = want; lift = 0; }
    lift = Math.abs(+!!want - lift) < .004 ? +!!want : mix(lift, +!!want, quick);
    draw();
    const busy = playing || settle < 1 || yaw !== yawTo || lift !== +!!want;
    last = busy ? now : 0;
    if (busy) request();
  }

  function setShape(key) {
    goal = SHAPES[key];
    shapeButtons.forEach(e => e.setAttribute('aria-pressed', e.dataset.shape === key));
  }
  // Leave the story: stop, and settle into the 3D view from wherever things are
  function takeOver() {
    if (!telling) return;
    leave(); t = from.t;
    if (from.cam === 1) { settle = 1; yaw += from.turn - TURN; yawTo = yaw; }
    telling = playing = false;
  }

  play.addEventListener('click', e => {
    if (e.detail > 1) return;                       // a double-click is one press
    if (playing) playing = false;
    else {
      // After the reader has moved a slider mid-sweep, carry on from there; otherwise start over
      if (!telling && clock >= SWEEP && t < T_MAX) { clock = SWEEP + (END - SWEEP) * t / T_MAX; yaw += TURN - story(clock).turn; yawTo = yaw; }
      else if (!telling || clock >= END) { leave(); clock = flat() ? SWEEP : reduceMotion.matches ? 0 : START; N = MAX_N; yawTo = 0; pin(0); }
      telling = playing = true;
    }
    request();
  });
  shapeButtons.forEach(e => e.addEventListener('click', () => {
    leave();
    if (telling) t = REST_T;
    telling = playing = false; clock = 0; setShape(e.dataset.shape); request();
  }));
  nSlider.addEventListener('input', () => { const v = +nSlider.value; takeOver(); N = v; request(); });
  tSlider.addEventListener('input', () => { const v = +tSlider.value; takeOver(); t = v; request(); });
  // Fine steps under the pointer, bigger ones for the arrow keys
  ['pointerdown', 'keydown'].forEach(type => tSlider.addEventListener(type, () => { tSlider.step = type === 'keydown' ? .001 : .0001; }));

  const pin = n => { pinned = n; waveButtons.forEach((e, i) => e.setAttribute('aria-pressed', n === i + 1)); };
  waveButtons.forEach((e, i) => {
    const set = n => () => { hovered = n; request(); };
    e.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') set(i + 1)(); });
    e.addEventListener('pointerleave', set(0));
    e.addEventListener('focus', () => { if (e.matches(':focus-visible')) set(i + 1)(); });
    e.addEventListener('blur', set(0));
    e.addEventListener('click', () => {
      if (turned) return;                           // that was a drag, not a tap
      pin(pinned === i + 1 ? 0 : i + 1); request();
    });
  });

  // Drag sideways to turn the camera a little; up and down still scrolls the page
  let grabbed = null, turned = false;
  const release = () => {
    grabbed = null; stage.classList.remove('turning');
    setTimeout(() => { turned = false; });          // after the click that ends the drag
  };
  stage.addEventListener('pointerdown', e => { if (!e.button && !flat()) { grabbed = { x: e.clientX, yaw: yawTo, id: e.pointerId }; turned = false; } });
  stage.addEventListener('pointermove', e => {
    if (grabbed && !e.buttons) release();           // let go outside the stage
    if (!grabbed || e.pointerId !== grabbed.id) return;
    const dx = e.clientX - grabbed.x;
    if (!turned && Math.abs(dx) < 5) return;
    if (!turned) { turned = true; stage.setPointerCapture(e.pointerId); stage.classList.add('turning'); }
    yawTo = clamp(grabbed.yaw - dx * 60 / size[0], -25, 25); request();
  });
  ['pointerup', 'pointercancel'].forEach(type => stage.addEventListener(type, release));
  // A tap beside the waves, or Escape, puts a chosen wave back
  const clear = () => { pin(0); hovered = 0; request(); };
  stage.addEventListener('click', e => { if (!turned && !e.target.closest('.heat-wave')) clear(); });
  root.addEventListener('keydown', e => { if (e.key === 'Escape') clear(); });

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); request(); });
  canvas.addEventListener('webglcontextrestored', () => { startGL(); if (sheet) sheet.remove(); sheet = null; request(); });

  if (gl) try { startGL(); } catch { gl = null; }
  setShape('block'); from = goal;
  const relayout = () => { dirty = true; draw(); };
  new ResizeObserver(relayout).observe(stage);
  addEventListener('resize', relayout);
  document.fonts?.addEventListener('loadingdone', relayout);
  (function watchDensity() {                         // zoom, or a move to another screen
    relayout(); matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', watchDensity, { once: true });
  })();
  new IntersectionObserver(seen => { visible = seen.at(-1).isIntersecting; last = 0; if (visible) request(); }).observe(root);
})();
