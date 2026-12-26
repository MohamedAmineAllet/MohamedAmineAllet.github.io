// ============================================================
// js/home/hero-scene.js
// Accueil : un nuage de particules ("données brutes") qui
// s'assemble en réseau de neurones, en drone, puis en graphique.
//   • les particules s'écartent devant la souris
//   • glisser fait tourner la forme
//   • défiler la page la disperse
// Three.js r128.
// ============================================================

const HeroScene = (() => {

  const REDUCED  = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COUNT    = innerWidth < 760 ? 9000 : 17000;
  const HOLD     = 6.5;   // secondes avant de changer de forme
  const MORPH    = 2.4;   // durée d'une transformation
  const FOV      = 34;
  const ROTOR    = 1.5;   // distance des hélices au centre (x et z)
  const SPIN     = 10;    // ajouté à la teinte : particule d'hélice
  const TILT     = { network: 0.16, drone: 0.5, data: 0.28 };
  const YAW      = { network: -0.45, drone: 0.6, data: -0.5 };

  const ZOOM     = { network: 1, drone: 0.8, data: 0.86 };

  // Teintes : 0 = turquoise, 1 = ambre
  const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

  // ── Formes ────────────────────────────────────────────────
  // Chaque forme renvoie COUNT particules [x, y, z, teinte]

  function fill(parts) {
    // parts : [poids, fonction → [x, y, z, teinte]]
    const total = parts.reduce((s, p) => s + p[0], 0);
    const out = new Float32Array(COUNT * 4);
    let i = 0;
    parts.forEach(([weight, make], k) => {
      const end = k === parts.length - 1 ? COUNT : Math.min(COUNT, i + Math.round((weight / total) * COUNT));
      for (; i < end; i++) out.set(make(), i * 4);
    });
    // Mélange, pour que chaque transformation croise les particules
    for (let a = COUNT - 1; a > 0; a--) {
      const b = Math.floor(rnd(a + 1));
      for (let c = 0; c < 4; c++) {
        const t = out[a * 4 + c]; out[a * 4 + c] = out[b * 4 + c]; out[b * 4 + c] = t;
      }
    }
    return out;
  }

  function onSphere(r) {
    const u = rnd(-1, 1), a = rnd(Math.PI * 2), s = Math.sqrt(1 - u * u);
    return [r * s * Math.cos(a), r * u, r * s * Math.sin(a)];
  }

  function onBox(cx, cy, cz, w, h, d, edges) {
    const p = [rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(-0.5, 0.5)];
    const free = Math.floor(rnd(3));
    for (let k = 0; k < 3; k++) {
      // arête : deux axes collés au bord ; face : un seul
      if (edges ? k !== free : k === free) p[k] = Math.random() < 0.5 ? -0.5 : 0.5;
    }
    return [cx + p[0] * w, cy + p[1] * h, cz + p[2] * d];
  }

  function network() {
    const layers = [[2, 2], [3, 3], [3, 3], [2, 1]].map(([rows, cols], l) => {
      const nodes = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        nodes.push([(l - 1.5) * 1.65, (r - (rows - 1) / 2) * 1.25, (c - (cols - 1) / 2) * 1.25]);
      }
      return nodes;
    });
    const nodes = layers.flatMap((n, l) => n.map((p) => [...p, l === 3 ? 1 : 0]));
    const edges = [];
    for (let l = 0; l < 3; l++) for (const a of layers[l]) for (const b of layers[l + 1]) edges.push([a, b, l]);
    let e = 0;
    return fill([
      [40, () => {
        const n = nodes[Math.floor(rnd(nodes.length))], s = onSphere(rnd() < 0.75 ? 0.2 : rnd(0.2));
        return [n[0] + s[0], n[1] + s[1], n[2] + s[2], n[3]];
      }],
      [60, () => {
        const [a, b, l] = edges[e++ % edges.length], t = rnd();
        return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t).concat(l === 2 ? t : 0);
      }],
    ]);
  }

  function drone() {
    const corner = () => [rnd() < 0.5 ? -1 : 1, rnd() < 0.5 ? -1 : 1];
    return fill([
      [16, () => [...onBox(0, 0, 0, 1.15, 0.3, 1.5, rnd() < 0.45), 0]],          // corps
      [6,  () => [...onBox(0, 0.24, -0.1, 0.7, 0.16, 0.95, rnd() < 0.5), 1]],    // batterie
      [4,  () => { const s = onSphere(0.17); return [s[0], s[1] - 0.12, s[2] + 0.88, 1]; }], // caméra
      [15, () => {                                                                // bras
        const [x, z] = corner(), t = rnd(0.24, 1), a = rnd(Math.PI * 2);
        return [x * ROTOR * t + Math.cos(a) * 0.07, Math.sin(a) * 0.07, z * ROTOR * t - Math.cos(a) * 0.07 * x * z, 0];
      }],
      [7,  () => {                                                                // moteurs
        const [x, z] = corner(), a = rnd(Math.PI * 2);
        return [x * ROTOR + Math.cos(a) * 0.17, rnd(-0.06, 0.26), z * ROTOR + Math.sin(a) * 0.17, 1];
      }],
      [26, () => {                                                                // anneaux
        const [x, z] = corner(), a = rnd(Math.PI * 2), b = rnd(Math.PI * 2), r = 1.18 + Math.cos(b) * 0.045;
        return [x * ROTOR + Math.cos(a) * r, 0.3 + Math.sin(b) * 0.07, z * ROTOR + Math.sin(a) * r, 0];
      }],
      [20, () => {                                                                // hélices
        const [x, z] = corner(), r = rnd(0.08, 1.06), side = rnd() < 0.5 ? -1 : 1;
        const w = rnd(-1, 1) * 0.12 * Math.sin(Math.PI * Math.min(1, r / 1.1 + 0.12));
        return [x * ROTOR + r * side, 0.32 + w * 0.35 * side, z * ROTOR + w, SPIN + 0.15];
      }],
      [6,  () => {                                                                // pieds
        const [x, z] = corner(), t = rnd();
        return [x * (0.5 + t * 0.22) + rnd(-0.03, 0.03), -0.15 - t * 0.62, z * (0.55 + t * 0.15) + rnd(-0.03, 0.03), 0];
      }],
    ]);
  }

  function data() {
    const bars = [];
    const H = [0.7, 1.15, 0.95, 1.7, 2.1, 2.75];
    for (let x = 0; x < 6; x++) for (let z = 0; z < 3; z++) {
      bars.push([(x - 2.5) * 0.86, H[x] * (1 - z * 0.24), (1 - z) * -0.86]);
    }
    const top = (t) => {           // courbe de tendance au-dessus des barres
      const x = (t - 0.5) * 5;
      return [x, -0.95 + 2.2 * t * t + 0.95 * t + Math.sin(t * 13) * 0.12, 0.95];
    };
    return fill([
      [50, () => {
        const [x, h, z] = bars[Math.floor(rnd(bars.length))];
        return [...onBox(x, h / 2 - 1.6, z, 0.52, h, 0.52, true), (h / 2.75) * 0.25];
      }],
      [20, () => {
        const [x, h, z] = bars[Math.floor(rnd(bars.length))];
        return [...onBox(x, h / 2 - 1.6, z, 0.52, h, 0.52, false), 0];
      }],
      [10, () => {                                                                // sol quadrillé
        const v = rnd() < 0.5, k = Math.floor(rnd(8)) / 7 - 0.5, s = rnd(-0.5, 0.5);
        return v ? [k * 5.6, -1.62, s * 3.4, 0] : [s * 5.6, -1.62, k * 3.4, 0];
      }],
      [13, () => { const p = top(rnd()), s = onSphere(0.035); return [p[0] + s[0], p[1] + s[1], p[2] + s[2], 1]; }],
      [7,  () => { const p = top(Math.floor(rnd(6)) / 5), s = onSphere(0.12); return [p[0] + s[0], p[1] + s[1], p[2] + s[2], 1]; }],
    ]);
  }

  function chaos() {
    return fill([[1, () => [...onSphere(rnd(2.5, 9)), rnd() < 0.2 ? 1 : 0]]]);
  }

  // ── Shaders ───────────────────────────────────────────────
  const VERT = `
    attribute vec4 aFrom;
    attribute vec4 aTo;
    attribute float aSeed;
    uniform float uTime, uMorph, uScatter, uSize, uAspect;
    uniform vec2 uMouse;
    uniform float uPush;
    varying float vTint;
    varying float vGlow;

    // Fait tourner les particules des hélices autour de leur moteur
    vec3 place(vec4 p) {
      if (p.w < 5.0) return p.xyz;
      vec2 s = sign(p.xz);
      vec2 c = s * ${ROTOR.toFixed(1)};
      float a = uTime * 9.0 * s.x * s.y;
      vec2 d = p.xz - c;
      d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d;
      return vec3(c.x + d.x, p.y, c.y + d.y);
    }

    void main() {
      float t = clamp(uMorph * 1.7 - aSeed * 0.7, 0.0, 1.0);
      t = t * t * (3.0 - 2.0 * t);
      vec3 p = mix(place(aFrom), place(aTo), t);

      // Tourbillon pendant le trajet
      float fly = sin(t * 3.14159);
      float a = fly * (0.9 + aSeed);
      p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
      p += position * fly * 0.9;

      // Légère vie au repos, dispersion au défilement
      p += 0.018 * sin(uTime * 1.3 + position.yzx * 20.0);
      p += position * uScatter * (2.0 + 7.0 * aSeed);

      // Signal lumineux qui traverse la forme
      float wave = mod(uTime * 1.5, 9.0) - 4.0;
      vGlow = exp(-9.0 * (p.x - wave) * (p.x - wave)) * (1.0 - fly);
      vTint = mix(mod(aFrom.w, 10.0), mod(aTo.w, 10.0), t);

      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;

      // Les particules s'écartent devant la souris
      vec2 d = gl_Position.xy / gl_Position.w - uMouse;
      d.x *= uAspect;
      float l = length(d) + 0.0001;
      float f = uPush * smoothstep(0.3, 0.0, l) * 0.16;
      gl_Position.xy += d / l * f * vec2(1.0 / uAspect, 1.0) * gl_Position.w;

      gl_PointSize = uSize * (0.65 + 0.7 * aSeed + vGlow * 0.9) / -mv.z;
    }`;

  const FRAG = `
    uniform vec3 uA, uB, uHot;
    uniform float uAlpha, uFade;
    varying float vTint;
    varying float vGlow;
    void main() {
      float r = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.18, r);
      if (a < 0.02) discard;
      vec3 c = mix(mix(uA, uB, vTint), uHot, vGlow * 0.7);
      gl_FragColor = vec4(c, a * uFade * min(1.0, uAlpha + vGlow * 0.4));
    }`;

  // ── État ──────────────────────────────────────────────────
  let hero, stage, canvas, renderer, scene, camera, points, geo, mat, buttons;
  let shapes, current = "network", wanted = null, auto = !REDUCED;
  let morph = 0, held = 0, time = 0, last = 0, visible = true, running = false;
  let yaw = YAW.network, tilt = TILT.network, zoom = 1, dragYaw = 0, dragTilt = 0, drag = null;
  let push = 0, pushTo = 0, centerY = 0;

  function theme() {
    const light = document.documentElement.getAttribute("data-theme") === "light";
    const u = mat.uniforms;
    u.uA.value.set(light ? 0x0b7f71 : 0x5eead4);
    u.uB.value.set(light ? 0xb0660a : 0xf2a93b);
    u.uHot.value.set(light ? 0x073f3a : 0xffffff);
    u.uAlpha.value = light ? 0.72 : 0.5;
    mat.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    mat.needsUpdate = true;
    draw();
  }

  function resize() {
    const box = hero.getBoundingClientRect(), s = stage.getBoundingClientRect();
    const w = box.width, h = box.height;
    centerY = s.top + scrollY + s.height / 2;
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // La forme (≈ 6,6 unités) remplit la zone prévue, sans déformation
    camera.position.z = (3.3 * h) / Math.min(s.width, s.height * 1.15) / half;
    camera.setViewOffset(w, h, w / 2 - (s.left - box.left + s.width / 2), h / 2 - (s.top - box.top + s.height / 2), w, h);
    mat.uniforms.uAspect.value = w / h;
    mat.uniforms.uSize.value = (0.034 * h * renderer.getPixelRatio()) / (2 * half);
    draw();
  }

  function select(name) {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.shape === name)));
  }

  function go(name) {
    if (name === current && !wanted) return;
    if (morph < 1 && !REDUCED) { wanted = name; select(name); return; } // attend la fin du trajet
    geo.attributes.aFrom.array.set(shapes[current]);
    geo.attributes.aTo.array.set(shapes[name]);
    geo.attributes.aFrom.needsUpdate = geo.attributes.aTo.needsUpdate = true;
    current = name;
    wanted = null;
    morph = REDUCED ? 1 : 0;
    held = 0;
    select(name);
    if (REDUCED) { yaw = YAW[name]; tilt = TILT[name]; zoom = ZOOM[name]; draw(); }
  }

  function draw() {
    if (!renderer || !points) return;
    const u = mat.uniforms;
    u.uTime.value = time;
    u.uMorph.value = morph;
    // La dispersion commence quand la forme passe au-dessus du milieu de l'écran
    const y = (centerY - scrollY) / innerHeight;
    u.uScatter.value = REDUCED ? 0 : THREE.MathUtils.clamp((0.45 - y) * 1.3, 0, 1.2);
    u.uFade.value = 1 - THREE.MathUtils.smoothstep(u.uScatter.value, 0.1, 0.75); // disparaît en se dispersant
    u.uPush.value = push;
    points.rotation.set(tilt + dragTilt, yaw + dragYaw + (REDUCED ? 0 : Math.sin(time * 0.28) * 0.42), 0);
    points.scale.setScalar(zoom);
    renderer.render(scene, camera);
  }

  function frame(now) {
    if (!visible || document.hidden) { running = false; return; }
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    if (morph < 1) morph = Math.min(1, morph + dt / (wanted ? MORPH / 2 : MORPH));
    else if (wanted) { const w = wanted; wanted = null; go(w); }
    else if (auto && !drag && (held += dt) > HOLD) {
      const names = Object.keys(shapes);
      go(names[(names.indexOf(current) + 1) % names.length]);
    }
    const k = 1 - Math.exp(-dt * 3);
    yaw  += (YAW[current] - yaw) * k;
    tilt += (TILT[current] - tilt) * k;
    zoom += (ZOOM[current] - zoom) * k;
    push += (pushTo - push) * k * 2;
    if (!drag) dragTilt *= 1 - k * 0.5;
    draw();
  }

  function start() {
    if (running || REDUCED) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  function listen() {
    addEventListener("resize", resize);
    new ResizeObserver(resize).observe(hero); // la langue change la hauteur du texte
    new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(hero);
    document.addEventListener("visibilitychange", start);

    buttons.forEach((b) => b.addEventListener("click", () => { auto = false; go(b.dataset.shape); }));

    if (!REDUCED) {
      hero.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch" && !drag) return;
        const r = canvas.getBoundingClientRect();
        mat.uniforms.uMouse.value.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
        pushTo = 1;
      });
      hero.addEventListener("pointerleave", () => { pushTo = 0; });
    }

    // Glisser pour tourner
    stage.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      drag = { x: e.clientX, y: e.clientY, yaw: dragYaw, tilt: dragTilt };
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener("pointermove", (e) => {
      if (!drag) return;
      dragYaw  = drag.yaw + (e.clientX - drag.x) * 0.009;
      dragTilt = THREE.MathUtils.clamp(drag.tilt + (e.clientY - drag.y) * 0.006, -0.9, 0.9);
      if (REDUCED) draw();
    });
    for (const type of ["pointerup", "pointercancel"]) {
      stage.addEventListener(type, (e) => { drag = null; if (e.pointerType === "touch") pushTo = 0; });
    }
  }

  function init() {
    hero   = document.getElementById("hero");
    stage  = document.getElementById("hero-stage");
    canvas = document.getElementById("hero-canvas");
    if (!hero || !stage || !canvas || typeof THREE === "undefined") return;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "high-performance" });
    } catch { return; } // sans WebGL, l'accueil reste comme avant, sans la forme
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    stage.hidden = false;
    buttons = [...stage.querySelectorAll("button")];

    shapes = { network: network(), drone: drone(), data: data() };
    scene  = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);

    const dirs = new Float32Array(COUNT * 3), seeds = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) { dirs.set(onSphere(1), i * 3); seeds[i] = Math.random(); }
    geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(dirs, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute("aFrom", new THREE.BufferAttribute(chaos(), 4));
    geo.setAttribute("aTo", new THREE.BufferAttribute(shapes.network.slice(), 4));
    mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: false,
      uniforms: {
        uTime: { value: 0 }, uMorph: { value: 0 }, uScatter: { value: 0 }, uSize: { value: 1 }, uAspect: { value: 1 },
        uMouse: { value: new THREE.Vector2(9, 9) }, uPush: { value: 0 }, uAlpha: { value: 0.5 }, uFade: { value: 1 },
        uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uHot: { value: new THREE.Color() },
      },
    });
    points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);

    if (REDUCED) morph = 1;
    select(current);
    theme();
    resize();
    listen();
    start();
  }

  return { init };
})();
