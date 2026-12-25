// Heat on a rod, taken apart into sine waves (#heat-demo).
//   u(x,t) = sum of b_n sin(nπx) e^{-(nπ)²t},  n = 1..N,  both ends held at 0.
// Built from the parts on the bench: the rod's temperature is a bare wire that glows where it is hot,
// each of the first eight waves is a jumper wire plugged into a breadboard at both ends, and the
// 8x8 LED panel shows how tall each wave is. Wire n has the color of digit n in the resistor code.
// Drawn with plain WebGL2. World units are breadboard holes: x right, y up the page, z off the board.
(() => {
  const root = document.getElementById('heat-demo');
  if (!root) return;

  // ---------- 1) the mathematics ----------
  const PI = Math.PI, MAX_N = 40, T_MAX = .06, REST_T = .0012, AGREE = .0003;
  const M = 320;                     // every wire has M + 1 points
  const WIRES = [1, 2, 3, 4, 5, 6, 7, 8];
  // Starting temperatures: corner points, and b_n = 2∫₀¹ f(x) sin(nπx) dx worked out by hand
  const SHAPES = {
    block: { name: 'Hot block', path: [[0, 0], [.21, 0], [.21, 1], [.42, 1], [.42, 0], [1, 0]],
      coefficient: n => 2 * (Math.cos(n * PI * .21) - Math.cos(n * PI * .42)) / (n * PI) },
    tent: { name: 'Tent', path: [[0, 0], [.3, 1], [1, 0]],
      coefficient: n => 2 * Math.sin(n * PI * .3) / ((n * PI) ** 2 * .3 * .7) },
    ramp: { name: 'Ramp', path: [[0, 0], [1, 1], [1, 0]],
      coefficient: n => 2 * (n % 2 ? 1 : -1) / (n * PI) },
  };
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const mix = (p, q, k) => p + (q - p) * k;
  const X = Float32Array.from({ length: M + 1 }, (_, i) => i / M);
  const kept = (n, t) => Math.exp(-((n * PI) ** 2) * t); // share of its height wave n still has
  for (const s of Object.values(SHAPES)) {
    // The outline as M + 1 points, equally many on every side
    const sides = s.path.length - 1;
    const at = v => { const i = Math.min(sides - 1, Math.floor(v * sides)), k = v * sides - i; return s.path[i].map((p, j) => mix(p, s.path[i + 1][j], k)); };
    s.x = X.map(v => at(v)[0]); s.u = X.map(v => at(v)[1]);
    s.b = Float32Array.from({ length: MAX_N + 1 }, (_, n) => (n ? s.coefficient(n) : 0));
    s.tallest = Math.max(...s.b.map(Math.abs));
  }
  // The rod's temperature. share[n]: how much of wave n is in it. exact: start from the outline itself
  // and take away what is missing, instead of adding up the 40 waves.
  function rod({ share, t, exact }) {
    const x = exact ? shape.x : X, u = exact ? shape.u.slice() : new Float32Array(M + 1);
    for (let n = 1; n <= MAX_N; n++) {
      const k = (exact ? share[n] - 1 : share[n]) * shape.b[n] * kept(n, t);
      if (Math.abs(k) > 1e-6) for (let i = 0; i <= M; i++) u[i] += k * Math.sin(n * PI * x[i]);
    }
    return { x, u };
  }

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // Moves ease in and out, or cut with reduced motion. Time itself always runs linearly.
  const ease = p => { p = clamp(p); return reduceMotion.matches ? +(p > 0) : p * p * p * (p * (6 * p - 15) + 10); };

  // ---------- 2) the story: seconds since Play -> what is on the bench ----------
  const PULL = [2.2, 3.7, 4.9, 5.9, 6.8, 7.5, 8.1, 8.6], REST = 10, BACK = 12, SWEEP = 16, END = 27;
  function story(s) {
    const out = PULL.map(at => ease((s - at) / .9)), back = PULL.map((_, i) => ease((s - BACK - .3 * i) / 1.1));
    const share = new Array(MAX_N + 1).fill(1), t = T_MAX * clamp((s - SWEEP) / (END - SWEEP));
    out.forEach((v, i) => { share[i + 1] = 1 - v * (1 - ease((s - BACK - .3 * i - .8) / .6)); });
    return {
      share, t, exact: t < AGREE, warm: ease((s - .3) / 1.1),
      on: PULL.map(at => +(s > at)),                     // wire n exists,
      at: PULL.map(at => ease((s - at - .25) / 1)),      // is this far down to its own row,
      lead: PULL.map(at => ease((s - at - 1.15) / .6)),  // and is connected to the panel
      back: back.map(v => (v < 1 ? v : 0)),              // copies on their way back up
    };
  }
  const CAPTIONS = [
    [END, 'Almost only wave 1 is left, and it is still fading.'],
    [SWEEP + 4, 'Add the wires up at any moment and you get the cooling rod.'],
    [SWEEP, 'Let it cool. Each wave shrinks at its own rate, the wiggliest first.'],
    [BACK, 'Put them back, and the starting shape is whole again.'],
    [REST, 'What is left up there is made of finer waves still.'],
    [PULL[1], 'Keep going. The panel shows how tall each wave is.'],
    [PULL[0], 'Pull one sine wave out of it. Both its ends stay plugged in at 0.'],
    [0, 'Heat up part of a rod, and hold both ends at 0.'],
  ];

  // ---------- 3) the page around the bench ----------
  root.insertAdjacentHTML('afterbegin', `
    <div class="heat-shapes" role="group" aria-label="Starting temperature">Start with
      ${Object.entries(SHAPES).map(([key, s]) => `<button type="button" data-shape="${key}">${s.name}</button>`).join('')}
    </div>
    <div class="heat-stage">
      <canvas class="heat-gl" role="img" aria-label="A glowing wire bent into the shape of the temperature along a rod, above eight jumper wires bent into the sine waves that add up to it. An LED panel shows the height of each wave."></canvas>
      ${WIRES.map(n => `<button type="button" class="heat-wire" aria-pressed="true" aria-label="Wave ${n}"></button>`).join('')}
    </div>
    <p class="heat-note" aria-live="polite"></p>
    <div class="heat-controls">
      <button type="button" class="heat-play">Play</button>
      <label><span>Waves <i>N</i></span><input type="range" class="heat-n" min="1" max="${MAX_N}" step="1"><output aria-live="off"></output></label>
      <label><span>Time <i>t</i></span><input type="range" class="heat-t" min="0" max="${T_MAX}" step="0.0001"><output aria-live="off"></output></label>
    </div>`);
  const q = s => root.querySelector(s), all = s => [...root.querySelectorAll(s)];
  const stage = q('.heat-stage'), canvas = q('.heat-gl'), note = q('.heat-note'), play = q('.heat-play');
  const nSlider = q('.heat-n'), tSlider = q('.heat-t'), wireButtons = all('.heat-wire'), shapeButtons = all('[data-shape]');

  // ---------- 4) where things lie ----------
  const LONG = 56, TALL = 14;        // holes along the rod, and holes per unit of temperature
  const rowOf = n => -12 - 7 * (n - 1);                  // each wave has its own five rows of holes
  const BOARD = { x0: -6, x1: 60, y0: -67, y1: 19, z: 0, thick: 3.4 }, TABLE = -BOARD.thick, LEAD_X = 58;
  const PANELS = {
    wide: { x0: 70, x1: 103, y0: -10.5, y1: 22.5, view: [-6, 105.5, -70, 23] },
    phone: { x0: 6, x1: 42, y0: -109, y1: -73, view: [-6, 72.5, -121, 19] },
  };
  for (const p of Object.values(PANELS)) {
    p.k = (p.x1 - p.x0) / 42; p.z = -.6; p.thick = .8;
    p.pin = n => [(p.x0 + p.x1) / 2 + (n - 4.5) * 2 * p.k, p.y0 + 2.4 * p.k];
  }
  let panel = PANELS.wide;

  // A lead from the end of row n to pin n of the panel. They nest, so none of them cross.
  function leadPath(n) {
    const y = rowOf(n), [px, py] = panel.pin(n), pts = [];
    const corners = panel === PANELS.wide ? [[LEAD_X, y], [px, y], [px, py]]
      : [[LEAD_X, y], [70.5 - n, y], [70.5 - n, panel.y0 - 9.5 + n * .95], [px, panel.y0 - 9.5 + n * .95], [px, py]];
    const lens = corners.slice(1).map((c, i) => Math.hypot(c[0] - corners[i][0], c[1] - corners[i][1])), total = lens.reduce((a, b) => a + b);
    for (let i = 0; i <= M; i++) {
      let d = total * i / M, k = 0;
      while (k < lens.length - 1 && d > lens[k]) d -= lens[k++];
      pts.push([0, 1].map(j => mix(corners[k][j], corners[k + 1][j], lens[k] ? d / lens[k] : 0)));
    }
    // Real wire does not turn sharp corners
    const reach = panel === PANELS.wide ? 34 : 9;
    for (let pass = 0; pass < 3; pass++) {
      const old = pts.map(p => p.slice());
      for (let i = 1; i < M; i++) {
        const w = Math.min(reach, i, M - i);
        for (let j = 0; j < 2; j++) { let s = 0; for (let k = -w; k <= w; k++) s += old[i + k][j]; pts[i][j] = s / (2 * w + 1); }
      }
    }
    return pts.map(([x, y], i) => {
      const d = total * i / M, left = total - d, ground = x < BOARD.x1 && y > BOARD.y0 ? 0 : TABLE;
      const z = mix(-.8, 2.2, Math.sin(PI / 2 * clamp(d / 2))) - (2.2 - TABLE - .9 - .12 * n) * ease3((d - 2) / 8);
      return [x, y, mix(panel.z - .2, z, ease3(left / 7)), ground];
    });
  }
  const ease3 = p => { p = clamp(p); return p * p * (3 - 2 * p); };

  // The camera looks down on the bench, tipped back a little. V is a 4 x 4 matrix stored by columns.
  const LEAN = 22, FAR = 380;
  let size = [1, 1], V = new Float32Array(16);
  function look(yaw, pitch, k = 1, ox = 0, oy = 0) {
    const [vx0, vx1, vy0, vy1] = panel.view, mid = [(vx0 + vx1) / 2, (vy0 + vy1) / 2, 0];
    const a = yaw * PI / 180, e = pitch * PI / 180, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
    const right = [ca, 0, sa], up = [-sa * se, ce, ca * se], near = [-sa * ce, -se, ca * ce];
    const v = new Float32Array(16);
    const w = near.map(c => -c / FAR), rows = [right.map((c, i) => k * c + ox * w[i]), up.map((c, i) => k * c + oy * w[i]), near.map(c => -c / 400), w];
    rows.forEach((r, i) => { r.forEach((c, j) => { v[4 * j + i] = c; v[12 + i] -= c * mid[j]; }); });
    v[12] += ox; v[13] += oy; v[15] += 1;
    return v;
  }
  const project = (v, x, y, z) => { const w = v[3] * x + v[7] * y + v[11] * z + v[15]; return [0, 1].map(i => (v[i] * x + v[4 + i] * y + v[8 + i] * z + v[12 + i]) / w); };
  // Fit the bench into the stage. Turning it never makes it bigger, and never cuts a corner off.
  function aim() {
    const fit = (yaw, pitch) => {
      const v = look(yaw, pitch), [x0, x1, y0, y1] = panel.view, c = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(p => project(v, ...p, 0));
      const [xs, ys] = [0, 1].map(i => c.map(p => p[i])).map(a => [Math.min(...a), Math.max(...a)]);
      return { k: Math.min(size[0] * .975 / (xs[1] - xs[0]), size[1] * .965 / (ys[1] - ys[0])), x: (xs[0] + xs[1]) / 2, y: (ys[0] + ys[1]) / 2 };
    };
    const { k: most } = fit(0, LEAN), { k: own, x, y } = fit(yaw, LEAN + tip), k = Math.min(most, own);
    V = look(yaw, LEAN + tip, k, -k * x, -k * y);
    for (let j = 0; j < 16; j += 4) { V[j] *= 2 / size[0]; V[j + 1] *= 2 / size[1]; }
  }

  // ---------- 5) printed surfaces ----------
  const DIGIT = ['', '#7a4a2a', '#d3262b', '#ef7d1a', '#e9c313', '#2f9e4c', '#2b62c9', '#8246b4', '#7d8288']; // resistor code
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  function print(w, h, px, draw) {
    const c = document.createElement('canvas'); c.width = w * px; c.height = h * px;
    const g = c.getContext('2d'); g.scale(px, px); draw(g); return c;
  }
  function printBoard() {
    const { x0, x1, y0, y1 } = BOARD;
    return print(x1 - x0, y1 - y0, 23.5, g => {
      g.translate(-x0, y1); g.scale(1, -1);
      g.fillStyle = '#eceae4'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      const bar = (y, h, c) => { g.fillStyle = c; g.fillRect(x0, y - h / 2, x1 - x0, h); };
      // The channel between two blocks of rows
      const channel = y => { bar(y, 1.15, '#d4d1c9'); bar(y + .5, .16, '#b4b0a6'); bar(y - .55, .1, '#fbfaf7'); };
      WIRES.slice(1).forEach(n => channel(rowOf(n) + 3.5)); channel(7);
      bar(-8.5, .1, '#a9a59b'); bar(-8.62, .08, '#fff');              // where two boards meet
      const hole = (x, y) => {
        g.fillStyle = '#d2cfc6'; g.fillRect(x - .36, y - .36, .72, .72);
        g.fillStyle = '#fffefb'; g.fillRect(x - .36, y - .36, .72, .1);
        g.fillStyle = '#4a4843'; g.fillRect(x - .25, y - .25, .5, .5);
        g.fillStyle = '#26241f'; g.fillRect(x - .25, y - .05, .5, .3);
      };
      const rows = [16, 17, 0, ...[1.5, 8.5].flatMap(y => [0, 1, 2, 3, 4].map(i => y + i)), ...[-7, -6, -5, -4, -3], ...WIRES.flatMap(n => [-2, -1, 0, 1, 2].map(i => rowOf(n) + i))];
      for (const y of rows) for (let x = 0; x <= LEAD_X; x++) if (y || x === 0 || x === LONG) hole(x, y);
      // The rail lines are the axes: blue is 0, red is the hottest start
      g.lineWidth = .3; g.lineCap = 'round';
      [[0, '#2f6fd0', .7], [TALL, '#d8353a', 0]].forEach(([y, c, gap]) => { g.strokeStyle = c; g.beginPath(); g.moveTo(gap, y); g.lineTo(LONG - gap, y); g.stroke(); });
      const write = (s, x, y, px, c) => { g.save(); g.translate(x, y); g.scale(1, -1); g.font = `600 ${px}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, 0, 0); g.restore(); };
      write('hot', -3.2, TALL, 2.4, '#c42a30'); write('0', -3.2, 0, 3, '#2760b8');
      WIRES.forEach(n => write(n, -3.2, rowOf(n), 3.3, '#55524b'));
    });
  }
  function printPanel() {
    return print(42, 42, 24, g => {
      g.fillStyle = '#0d7a33'; g.fillRect(0, 0, 42, 42);
      g.strokeStyle = '#0a6a2b'; g.lineWidth = .32;
      for (let i = 0; i < 8; i++) {                                    // traces: columns down to the header, rows across
        const x = ledX(i) - 1.7, mid = 21 + (i - 3.5) * .95;
        g.beginPath(); g.moveTo(x, 3); g.lineTo(x, 35 - Math.abs(i - 3.5)); g.lineTo(mid, 38.4); g.stroke();
        g.beginPath(); g.moveTo(3, ledY(i) + 1.3); g.lineTo(39, ledY(i) + 1.3); g.stroke();
      }
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {        // LEDs, not lit
        const x = ledX(i), y = ledY(j);
        g.fillStyle = '#c9cdbf'; g.fillRect(x - 1.15, y - .55, 2.3, 1.1);
        g.fillStyle = '#8b937f'; g.fillRect(x - .7, y - .55, 1.4, 1.1);
        g.fillStyle = '#e9ecd9'; g.fillRect(x - .5, y - .38, 1, .76);
      }
      g.strokeStyle = '#e6efe6'; g.lineWidth = .14; g.strokeRect(11.6, 38.3, 18.8, 2.6);
      WIRES.forEach((n, i) => { g.fillStyle = '#1a1a1a'; g.fillRect(21 + (n - 4.5) * 2 - .8, 38.8, 1.6, 1.6);
        g.fillStyle = '#e6efe6'; g.font = '600 1.7px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(n, ledX(i), 36.6); });
    });
  }
  const ledX = i => 4.55 + 4.7 * i, ledY = j => 32.6 - 4.05 * j;       // from the panel's top left; j counts up

  // ---------- 6) WebGL ----------
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  const ROWS = 26;                   // wires that can be on the bench at once
  const points = new Float32Array(4 * (M + 1) * ROWS);
  let G = null, wires = [];
  const HEAT = `vec3 ember(float u) {        // what a wire at temperature u gives off
    vec3 c = mix(vec3(.5,.07,.03), vec3(.93,.2,.03), smoothstep(.05,.35,u));
    c = mix(c, vec3(1.,.5,.06), smoothstep(.3,.7,u)); return mix(c, vec3(1.,.85,.42), smoothstep(.7,1.1,u)); }`;
  function startGL() {
    const program = (vs, fs) => {
      const p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
        const s = gl.createShader(type); gl.shaderSource(s, `#version 300 es\nprecision highp float; precision highp int;\n${src}`); gl.compileShader(s); gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s));
      });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p));
      const u = {};
      for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const name = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name); }
      return { p, u };
    };
    const texture = (filter, mip) => {
      const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip || filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return x;
    };
    const picture = c => {
      const x = texture(gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR), sharp = gl.getExtension('EXT_texture_filter_anisotropic');
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      return x;
    };
    G = {
      // A box: its top carries a picture, its sides are plain. Corners come from the vertex number.
      box: program(`uniform mat4 V; uniform vec4 at; uniform vec2 zs; out vec2 uv; flat out int face; out float deep;
        void main() { int f = gl_VertexID / 6, c = int[6](0,1,2,2,1,3)[gl_VertexID % 6]; vec2 k = vec2(c & 1, c >> 1); face = f; vec3 p;
          if (f == 0) p = vec3(mix(at.xz, at.yw, k), zs.x);
          else if (f < 3) p = vec3(mix(at.x, at.y, k.x), f == 1 ? at.z : at.w, mix(zs.y, zs.x, k.y));
          else p = vec3(f == 3 ? at.x : at.y, mix(at.z, at.w, k.x), mix(zs.y, zs.x, k.y));
          uv = vec2(k.x, 1. - k.y); deep = k.y; gl_Position = V * vec4(p, 1); }`,
        `uniform sampler2D img; uniform vec3 side; uniform float light; in vec2 uv; flat in int face; in float deep; out vec4 o;
        void main() { vec3 c = face == 0 ? texture(img, uv).rgb * (1.08 - .07 * uv.x - .06 * uv.y) : side * (face == 1 ? .72 : .6) * (.75 + .25 * deep); o = vec4(c * light, 1); }`),
      // The soft shadow a box throws on the page
      under: program(`uniform mat4 V; uniform vec4 at; uniform float z, soft; uniform vec2 off; out vec2 p; out vec2 h;
        void main() { vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1); h = (at.yw - at.xz) / 2.; p = (2. * k - 1.) * (h + soft); gl_Position = V * vec4((at.xz + at.yw) / 2. + off + p, z, 1); }`,
        `uniform float soft, dark; in vec2 p, h; out vec4 o;
        void main() { vec2 d = abs(p) - h + soft; float k = length(max(d, 0.)) / (2. * soft); o = vec4(0, 0, 0, dark * pow(1. - smoothstep(0., 1., k), 1.5)); }`),
      // A wire: a ring of vertices around every point of its middle line
      tube: program(`uniform mat4 V; uniform sampler2D pts; uniform int row; uniform float r; out vec3 n, at; out float up; const float S = 12.;
        vec3 P(int i) { return texelFetch(pts, ivec2(clamp(i, 0, ${M}), row), 0).xyz; }
        void main() { int i = gl_InstanceID + (gl_VertexID & 1); float a = 6.2831853 * float(gl_VertexID >> 1) / S;
          vec3 p = P(i), T = normalize(P(i + 1) - P(i - 1) + vec3(1e-5, 0, 0)), side = normalize(cross(T, abs(T.z) > .95 ? vec3(0, 1, 0) : vec3(0, 0, 1))), v = cross(side, T); up = texelFetch(pts, ivec2(i, row), 0).w;
          n = cos(a) * side + sin(a) * v; at = p; up = p.z - up; gl_Position = V * vec4(p + r * n, 1); }`,
        `uniform vec3 color, eye; uniform float hot, alpha, light; in vec3 n, at; in float up; out vec4 o; ${HEAT}
        void main() { vec3 N = normalize(n), L = normalize(vec3(-.42, .3, .9)), H = normalize(L + eye); float d = dot(N, L), u = at.y / ${TALL}.;
          bool bare = hot > .5 || up < .3; vec3 base = bare ? vec3(.66, .65, .63) : color;
          float s = pow(max(dot(N, H), 0.), bare ? 24. : 60.); float rim = pow(1. - max(dot(N, eye), 0.), 3.);
          vec3 c = base * (.46 + .7 * max(d * .8 + .2, 0.)) + (bare ? .55 : .5) * s + .12 * rim * (.4 + base);
          c *= light;
          if (hot > .5) { float g = smoothstep(.04, .3, u); c = mix(c, ember(u) * (.82 + .3 * max(dot(N, eye), 0.)), g); }
          o = vec4(c, 1) * alpha; }`),
      // Shadow (red) and glow (green) on the board: distance to each short piece of wire, largest wins
      cast: program(`uniform mat4 V; uniform sampler2D pts; uniform int row, mode; uniform float r, power; out vec2 p; flat out vec2 a, b; flat out vec2 w; flat out float k;
        vec4 P(int i) { return texelFetch(pts, ivec2(i, row), 0); }
        void main() { vec4 A = P(gl_InstanceID), B = P(gl_InstanceID + 1); float g = min(A.w, B.w), ha = max(A.z - g, 0.), hb = max(B.z - g, 0.), h = (ha + hb) / 2.; vec2 slide = vec2(.5, -.62);
          if (mode == 0) { a = A.xy + slide * ha; b = B.xy + slide * hb; w = vec2(r * .5, r + .35 + .42 * h); k = power / (1. + .1 * h); }
          else { a = A.xy; b = B.xy; w = vec2(0, 8.5); k = power * smoothstep(.03, 1., (A.y + B.y) / ${2 * TALL}.); }
          vec2 t = b - a; t = length(t) > 1e-4 ? normalize(t) : vec2(1, 0); vec2 c = 2. * vec2(gl_VertexID & 1, gl_VertexID >> 1) - 1.;
          p = (c.x < 0. ? a : b) + w.y * (c.x * t + c.y * vec2(-t.y, t.x)); gl_Position = k > 0. ? V * vec4(p, g, 1) : vec4(2, 2, 2, 1); }`,
        `uniform int mode; in vec2 p; flat in vec2 a, b, w; flat in float k; out vec4 o;
        void main() { vec2 t = b - a; float d = distance(p, a + t * clamp(dot(p - a, t) / max(dot(t, t), 1e-6), 0., 1.)), s = 1. - smoothstep(w.x, w.y, d);
          o = mode == 0 ? vec4(k * s, 0, 0, 0) : vec4(0, k * pow(1. - min(d / w.y, 1.), 2.2), 0, 0); }`),
      spill: program(`out vec2 uv; void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(uv * 2. - 1., 0, 1); }`,
        `uniform sampler2D img; in vec2 uv; out vec4 o; void main() { vec2 c = texture(img, uv).rg; float g = c.g * .85, s = c.r * (1. - .7 * g);
          o = vec4(vec3(1., .5, .12) * g, g) * (1. - s) + vec4(.05, .045, .06, 1.) * s; }`),
      led: program(`uniform mat4 V; uniform vec4 at; uniform float z, lit[8]; out vec2 p; flat out float on;
        void main() { int c = gl_InstanceID % 8, r = gl_InstanceID / 8; on = float(r) < lit[c] ? 1. : 0.; vec2 m = vec2(4.55 + 4.7 * float(c), 32.6 - 4.05 * float(r));
          p = 3.4 * (2. * vec2(gl_VertexID & 1, gl_VertexID >> 1) - 1.); vec2 s = (m + p) / 42.; gl_Position = on > 0. ? V * vec4(mix(at.x, at.y, s.x), mix(at.w, at.z, s.y), z, 1) : vec4(2, 2, 2, 1); }`,
        `in vec2 p; out vec4 o;
        void main() { vec2 d = abs(p) - vec2(1.05, .5); float e = length(max(d, 0.)), core = 1. - smoothstep(0., .22, e), g = pow(max(1. - e / 2.6, 0.), 2.4);
          vec3 c = mix(vec3(.6, .98, .04), vec3(.97, 1., .7), 1. - smoothstep(.1, .6, length(p * vec2(.6, 1.)))); float a = max(core, .62 * g); o = vec4(mix(vec3(.45, .95, .05), c, core) * a, a); }`),
      board: picture(printBoard()), panel: picture(printPanel()), pts: texture(gl.NEAREST), soft: texture(gl.LINEAR), fbo: gl.createFramebuffer(), softSize: '',
    };
    gl.bindTexture(gl.TEXTURE_2D, G.pts); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, M + 1, ROWS, 0, gl.RGBA, gl.FLOAT, null);
    gl.bindVertexArray(gl.createVertexArray());
  }
  const use = (prog, set) => {
    gl.useProgram(prog.p);
    for (const [k, v] of Object.entries({ V, ...set })) {
      const at = prog.u[k]; if (at === undefined) continue;
      if (k === 'V') gl.uniformMatrix4fv(at, false, v);
      else if (k === 'row' || k === 'mode' || k === 'img' || k === 'pts') gl.uniform1i(at, v);
      else if (k === 'lit') gl.uniform1fv(at, v);
      else if (v.length) gl[`uniform${v.length}fv`](at, v);
      else gl.uniform1f(at, v);
    }
  };

  // ---------- 7) laying out the wires ----------
  function addWire(style, point) {
    const row = wires.length; if (row >= ROWS) return;
    for (let i = 0; i <= M; i++) points.set(point(i), 4 * (row * (M + 1) + i));
    wires.push({ row, r: .5, color: [0, 0, 0], hot: 0, alpha: 1, count: M, ...style });
  }
  // Along a row, both ends dip into their holes. lift carries a wire over the others.
  const height = (x, lift) => mix(-.8, 1.05 + lift, Math.sin(PI / 2 * clamp(Math.min(x, 1 - x) * LONG / 1.6 + .02)));
  function lay(p) {
    wires = [];
    addWire({ hot: 1, r: .48 }, i => [p.x[i] * LONG, p.u[i] * TALL, height(p.x[i], .5), 0]);
    WIRES.forEach(n => {
      const i = n - 1, color = rgb(DIGIT[n]), a = p.amp[i] * TALL, wave = X.map(x => a * Math.sin(n * PI * x));
      if (p.on[i] > 0) {
        const y = mix(0, rowOf(n), p.at[i]), up = 5 * Math.sin(PI * p.at[i]) + 7 * (1 - p.on[i]);
        addWire({ color, alpha: p.on[i] }, j => [X[j] * LONG, y + wave[j], height(X[j], up) + (up > .01 ? up * .4 : 0), 0]);
      }
      const b = p.back[i];
      if (b) addWire({ color, alpha: 1 - clamp(8 * b - 7) }, j => [X[j] * LONG, mix(rowOf(n), 0, b) + wave[j], height(X[j], 6 * Math.sin(PI * b) + 1), 0]);
      if (p.lead[i] > 0) { const path = leads[i]; addWire({ color, count: Math.ceil(M * p.lead[i]) }, j => path[j]); }
    });
  }

  let leads = [], layout = '';
  function draw() {
    const w = stage.clientWidth, h = stage.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2.5);
    if (!w || !h) return;
    size = [w, h];
    const kind = h > w ? 'phone' : 'wide';
    if (kind !== layout) { layout = kind; panel = PANELS[kind]; leads = WIRES.map(leadPath); }
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    aim();
    const p = picture(); lay(p);
    const lit = p.amp.map((a, i) => Math.round(8 * Math.abs(a) * p.on[i] * p.lead[i] / shape.tallest));
    updatePage(p);
    if (flat()) return drawFlat(p, lit);
    const light = getComputedStyle(stage).getPropertyValue('--lamp') || 1, a = yaw * PI / 180, e = (LEAN + tip) * PI / 180;
    const eye = [-Math.sin(a) * Math.cos(e), -Math.sin(e), Math.cos(a) * Math.cos(e)];
    const bind = (unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); };
    bind(1, G.pts); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, M + 1, wires.length, gl.RGBA, gl.FLOAT, points, 0);

    // Shadows and glow first, at half size, on a sheet of their own
    const sw = W >> 1, sh = H >> 1;
    bind(0, G.soft);
    if (G.softSize !== sw + 'x' + sh) { G.softSize = sw + 'x' + sh; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
    bind(0, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.soft, 0);
    gl.viewport(0, 0, sw, sh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX);
    wires.forEach(s => { use(G.cast, { pts: 1, row: s.row, mode: 0, r: s.r, power: .5 * s.alpha }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.count); });
    use(G.cast, { pts: 1, row: 0, mode: 1, r: 1, power: 1 }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, M);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const board = [BOARD.x0, BOARD.x1, BOARD.y0, BOARD.y1], card = [panel.x0, panel.x1, panel.y0, panel.y1];
    [[board, 2.2, .5, [1.2, -1.5]], [board, 4.5, .24, [1.8, -2.2]], [card, 4, .42, [1.6, -2]]].forEach(([at, soft, dark, off]) => {
      use(G.under, { at, z: TABLE, soft, dark, off }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
    const box = (at, z, thick, img, side) => { bind(0, img); use(G.box, { at, zs: [z, z - thick], img: 0, side, light: +light }); gl.enable(gl.DEPTH_TEST); gl.drawArrays(gl.TRIANGLES, 0, 30); gl.disable(gl.DEPTH_TEST); };
    box(board, 0, BOARD.thick, G.board, [.93, .92, .89]);
    bind(0, G.soft); use(G.spill, { img: 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    box(card, panel.z, panel.thick, G.panel, [.12, .42, .2]);
    use(G.led, { at: card, z: panel.z, lit }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 64);
    gl.enable(gl.DEPTH_TEST);
    [...wires].sort((a, b) => b.alpha - a.alpha).forEach(s => {      // see-through ones last
      use(G.tube, { pts: 1, row: s.row, r: s.r, color: s.color, hot: s.hot, alpha: s.alpha, eye, light: +light });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 26, s.count);
    });
  }

  // No WebGL2, or its context was lost: the same bench seen straight from above, in plain 2D
  let sheet = null, prints = null;
  const flat = () => !gl || !G || gl.isContextLost();
  function drawFlat(p, lit) {
    prints ||= [printBoard(), printPanel()];
    if (!sheet) canvas.after(sheet = Object.assign(document.createElement('canvas'), { className: 'heat-gl' }));
    sheet.width = canvas.width; sheet.height = canvas.height;
    const c = sheet.getContext('2d'), [x0, x1, y0, y1] = panel.view, k = .97 * Math.min(sheet.width / (x1 - x0), sheet.height / (y1 - y0));
    c.setTransform(k, 0, 0, -k, sheet.width / 2 - k * (x0 + x1) / 2, sheet.height / 2 + k * (y0 + y1) / 2);
    const place = (img, b) => { c.save(); c.translate(b.x0, b.y1); c.scale(1, -1); c.drawImage(img, 0, 0, b.x1 - b.x0, b.y1 - b.y0); c.restore(); };
    place(prints[0], BOARD); place(prints[1], panel);
    c.fillStyle = '#b6ff1a';
    for (let i = 0; i < 64; i++) if ((i >> 3) < lit[i % 8]) c.fillRect(panel.x0 + (ledX(i % 8) - 1.1) * panel.k, panel.y1 - (ledY(i >> 3) + .55) * panel.k, 2.2 * panel.k, 1.1 * panel.k);
    c.lineJoin = c.lineCap = 'round';
    [...wires].reverse().forEach(s => {
      c.beginPath(); for (let i = 0; i <= s.count; i++) { const o = 4 * (s.row * (M + 1) + i); c.lineTo(points[o], points[o + 1]); }
      const heat = c.createLinearGradient(0, 0, 0, TALL); [[0, '#a8a6a1'], [.15, '#a8a6a1'], [.35, '#ee3a08'], [.7, '#ff8412'], [1, '#ffd96b']].forEach(v => heat.addColorStop(...v));
      c.globalAlpha = s.alpha; c.lineWidth = 2 * s.r; c.strokeStyle = s.hot ? heat : `rgb(${s.color.map(v => 255 * v)})`; c.stroke(); c.globalAlpha = 1;
    });
  }

  // ---------- 8) state, text and controls ----------
  let shape, N = MAX_N, t = REST_T;                 // what the reader chose
  const pulled = new Set();                         // wires the reader has unplugged
  let telling = false, playing = false, clock = 0;  // the story, in seconds
  let from = null, settle = 1;                      // easing from an earlier picture into the reader's own
  let yaw = 0, yawTo = 0, tip = 0, tipTo = 0;

  function picture() {
    let s, now;
    if (telling) {
      s = story(clock); now = rod(s);
      if (s.warm < 1) now.u = now.u.map(v => v * s.warm);
    } else {
      const has = n => +(n <= N && !pulled.has(n)), on = WIRES.map(has);
      s = { t, share: Array.from({ length: MAX_N + 1 }, (_, n) => has(n)), on, lead: on, at: WIRES.map(() => 1), back: [] }; now = rod(s);
    }
    const p = { ...now, on: s.on, lead: s.lead, at: s.at, back: s.back, amp: WIRES.map(n => shape.b[n] * kept(n, s.t)), t: s.t };
    if (settle === 1) return p;
    const k = ease(settle);
    for (const key of ['x', 'u', 'on', 'lead', 'at', 'amp']) p[key] = p[key].map((v, i) => mix(from[key][i], v, k));
    return p;
  }
  const leave = () => { from = { ...picture(), back: [] }; settle = 0; };

  const text = (e, s) => { if (e.textContent !== s) e.textContent = s; };
  const list = a => a.length < 2 ? String(a[0]) : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
  function updatePage(p) {
    const px = (x, y) => { const [cx, cy] = project(V, x, y, 0); return [(cx + 1) / 2 * size[0], (1 - cy) / 2 * size[1]]; };
    wireButtons.forEach((e, i) => {
      const n = i + 1, y = rowOf(n), c = [[BOARD.x0, y + 3.4], [BOARD.x1, y + 3.4], [BOARD.x0, y - 3.4], [BOARD.x1, y - 3.4]].map(v => px(...v));
      const x0 = Math.min(...c.map(v => v[0])), x1 = Math.max(...c.map(v => v[0])), y0 = Math.min(...c.map(v => v[1])), y1 = Math.max(...c.map(v => v[1]));
      Object.assign(e.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
      e.setAttribute('aria-pressed', String(telling || (n <= N && !pulled.has(n))));
    });
    const time = telling ? p.t : t, count = telling ? MAX_N : N;
    [[nSlider, count, String(count)], [tSlider, time, time.toFixed(3)]].forEach(([e, value, words]) => {
      e.value = value; e.setAttribute('aria-valuetext', words); text(e.nextElementSibling, words);
    });
    text(play, playing ? 'Pause' : time >= T_MAX ? 'Replay' : 'Play');
    const gone = [...pulled].filter(n => n <= N).sort();
    text(note, telling ? CAPTIONS.find(([at]) => clock >= at)[1]
      : gone.length ? `The rod without wave${gone.length > 1 ? 's' : ''} ${list(gone)}. Tap a row to plug its wire back in.`
      : N < 9 ? `Only ${N === 1 ? 'wave 1' : `the first ${N} waves`}: a rough match for the starting shape.`
      : N < MAX_N ? `The glowing wire is the sum of ${N} waves. The first eight have a wire of their own.`
      : 'The glowing wire is the colored ones added up, plus finer waves. Tap one to unplug it.');
  }

  let raf = 0, last = 0, visible = true;
  const request = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, .1) : 0, quick = reduceMotion.matches ? 1 : 1 - Math.exp(-dt * 12);
    if (playing) { clock = Math.min(END, clock + dt); playing = clock < END; }
    if (settle < 1) settle = Math.min(1, settle + dt / .55);
    yaw = Math.abs(yawTo - yaw) < .02 ? yawTo : mix(yaw, yawTo, quick);
    tip = Math.abs(tipTo - tip) < .02 ? tipTo : mix(tip, tipTo, quick);
    draw();
    const busy = playing || settle < 1 || yaw !== yawTo || tip !== tipTo;
    last = busy ? now : 0;
    if (busy) request();
  }

  const mark = () => shapeButtons.forEach(e => e.setAttribute('aria-pressed', String(shape === SHAPES[e.dataset.shape])));
  // Leave the story: stop, and settle into the reader's own view from wherever things are
  function takeOver() {
    if (!telling) return;
    leave(); t = from.t; telling = playing = false; pulled.clear();
    if (clock >= SWEEP) settle = 1;
  }
  play.addEventListener('click', e => {
    if (e.detail > 1) return;                       // a double-click is one press
    if (playing) playing = false;
    else {
      // After the reader has moved a slider mid-sweep, carry on from there; otherwise start over
      if (!telling && clock >= SWEEP && t < T_MAX) { if (pulled.size || N < MAX_N) leave(); clock = SWEEP + (END - SWEEP) * t / T_MAX; }
      else if (!telling || clock >= END) { leave(); clock = 0; }
      N = MAX_N; pulled.clear(); telling = playing = true;
    }
    request();
  });
  shapeButtons.forEach(e => e.addEventListener('click', () => {
    leave(); if (telling) t = REST_T;
    telling = playing = false; clock = 0; shape = SHAPES[e.dataset.shape]; mark(); request();
  }));
  nSlider.addEventListener('input', () => { const v = +nSlider.value; takeOver(); if (settle === 1) leave(); N = v; request(); });
  tSlider.addEventListener('input', () => { const v = +tSlider.value; takeOver(); t = v; request(); });
  // Fine steps under the pointer, bigger ones for the arrow keys
  ['pointerdown', 'keydown'].forEach(type => tSlider.addEventListener(type, () => { tSlider.step = type === 'keydown' ? .001 : .0001; }));
  wireButtons.forEach((e, i) => e.addEventListener('click', () => {
    if (turned) return;                             // that was a drag, not a tap
    const n = i + 1; takeOver(); leave();
    if (n > N) { for (let k = N + 1; k < n; k++) pulled.add(k); N = n; pulled.delete(n); }
    else if (!pulled.delete(n)) pulled.add(n);
    request();
  }));

  // Drag to tilt the bench. On touch screens only sideways: up and down still scrolls the page
  let grabbed = null, turned = false;
  const release = () => { grabbed = null; stage.classList.remove('turning'); setTimeout(() => { turned = false; }); };
  stage.addEventListener('pointerdown', e => { if (!e.button && !flat()) { grabbed = { x: e.clientX, y: e.clientY, yaw: yawTo, tip: tipTo, id: e.pointerId }; turned = false; } });
  stage.addEventListener('pointermove', e => {
    if (grabbed && !e.buttons) release();           // let go outside the stage
    if (!grabbed || e.pointerId !== grabbed.id) return;
    const dx = e.clientX - grabbed.x, dy = e.pointerType === 'touch' ? 0 : e.clientY - grabbed.y;
    if (!turned && Math.hypot(dx, dy) < 5) return;
    if (!turned) { turned = true; stage.setPointerCapture(e.pointerId); stage.classList.add('turning'); }
    yawTo = clamp(grabbed.yaw - dx * 70 / size[0], -30, 30); tipTo = clamp(grabbed.tip - dy * 60 / size[1], -20, 22); request();
  });
  ['pointerup', 'pointercancel'].forEach(type => stage.addEventListener(type, release));

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); G = null; request(); });
  canvas.addEventListener('webglcontextrestored', () => { startGL(); if (sheet) sheet.remove(); sheet = null; request(); });

  if (gl) try { startGL(); } catch (e) { console.warn(e); G = null; }
  shape = SHAPES.block; mark();
  new ResizeObserver(draw).observe(stage);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);
  (function watchDensity() {                         // zoom, or a move to another screen
    draw(); matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', watchDensity, { once: true });
  })();
  new IntersectionObserver(seen => { visible = seen.at(-1).isIntersecting; last = 0; if (visible) request(); }).observe(root);
})();
