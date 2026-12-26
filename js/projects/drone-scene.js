// ============================================================
// js/projects/drone-scene.js
// Animation du haut de la page Drone : un quadrirotor 3D piloté
// par une main virtuelle (21 points, comme MediaPipe).
// Les gestes suivent la logique de HandTracking.update() du projet :
//   x : -1 gauche / +1 droite     (position de la main)
//   y : +1 avancer (2 doigts) / -1 reculer (3 doigts)
//   z : -1 monter / +1 descendre  (position de la main)
// Dépend de : three.js r128, data/i18n/ et
// js/projects/drone-camera.js (facultatifs)
// ============================================================

(() => {
  const stage  = document.getElementById("drone-stage");
  const canvas = document.getElementById("proj-canvas");
  if (!stage || !canvas || typeof THREE === "undefined") return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch (e) {
    stage.style.display = "none"; // pas de WebGL : la page reste lisible
    return;
  }

  const panel  = stage.querySelector(".cam-panel");
  const elCmd  = stage.querySelector(".hud-cmd");
  const elAxes = stage.querySelector(".hud-axes");
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const ACCENT = 0x38bdf8, ICE = 0xe0f2fe;
  const GROUND = -2.1, HOVER = 0.35;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const damp  = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

  renderer.autoClear = false;
  renderer.outputEncoding = THREE.sRGBEncoding;

  const scene  = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);

  scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x0b1424, 0.5));
  const key = new THREE.DirectionalLight(0xffffff, 1.15);  key.position.set(4, 7, 5);
  const rim = new THREE.DirectionalLight(ACCENT, 1.5);    rim.position.set(-5, 2, -4);
  const low = new THREE.DirectionalLight(ACCENT, 0.6);    low.position.set(0, -4, 3);
  scene.add(key, rim, low);

  // ── Matériaux ─────────────────────────────────────────────
  const shell  = new THREE.MeshStandardMaterial({ color: 0x1d2c44, roughness: 0.42, metalness: 0.25 });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x101a2b, roughness: 0.6,  metalness: 0.3 });
  const metal  = new THREE.MeshStandardMaterial({ color: 0x7f97ad, roughness: 0.3,  metalness: 0.5 });
  const accent = new THREE.MeshStandardMaterial({ color: ACCENT, emissive: ACCENT, emissiveIntensity: 0.55, roughness: 0.4 });
  const edges  = new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.4 });

  const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const outline = (m) => m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), edges));

  // Halo lumineux (texture générée, aucun fichier à charger)
  const glowTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.25, "rgba(255,255,255,.45)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const glow = (color, size, parent, x, y, z) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    s.scale.setScalar(size);
    s.position.set(x, y, z);
    parent.add(s);
    return s;
  };

  // ── Drone (l'avant pointe vers -Z) ────────────────────────
  const drone = new THREE.Group();
  const props = [], leds = [];

  const buildBody = () => {
    const s = new THREE.Shape();
    [[-0.2, -0.62], [0.2, -0.62], [0.36, -0.34], [0.36, 0.34], [0.22, 0.58], [-0.22, 0.58], [-0.36, 0.34], [-0.36, -0.34]]
      .forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 });
    geo.rotateX(Math.PI / 2);
    outline(mesh(geo, shell, drone, 0, 0.09, 0));

    const canopy = mesh(new THREE.SphereGeometry(0.3, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), carbon, drone, 0, 0.13, -0.05);
    canopy.scale.set(0.9, 0.62, 1.45);
    mesh(new THREE.BoxGeometry(0.03, 0.02, 0.5), accent, drone, 0, 0.32, -0.04);

    // Antenne GPS
    mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 8), metal, drone, 0, 0.32, 0.42);
    mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.045, 24), shell, drone, 0, 0.46, 0.42);

    // Patins d'atterrissage
    [-1, 1].forEach((sx) => {
      const skid = mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.05, 10), carbon, drone, sx * 0.42, -0.5, 0);
      skid.rotation.x = Math.PI / 2;
      [-0.28, 0.28].forEach((z) => {
        const leg = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 8), carbon, drone, sx * 0.34, -0.28, z);
        leg.rotation.z = sx * 0.36;
      });
    });
  };

  const buildArm = (sx, sz, dir) => {
    const L = 1.22, a = Math.atan2(sx, sz);
    const arm = new THREE.Group();
    arm.rotation.y = a;
    drone.add(arm);

    const tube = mesh(new THREE.CylinderGeometry(0.045, 0.07, L - 0.2, 12), carbon, arm, 0, 0.03, L / 2 + 0.08);
    tube.rotation.x = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.12, 24), carbon, arm, 0, 0.05, L);
    mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.1, 24), metal, arm, 0, 0.16, L);
    mesh(new THREE.TorusGeometry(0.118, 0.012, 8, 28), accent, arm, 0, 0.11, L).rotation.x = Math.PI / 2;

    // Hélice : deux pales vrillées + disque de flou
    const rotor = new THREE.Group();
    rotor.position.set(0, 0.24, L);
    arm.add(rotor);
    const blades = new THREE.Group();
    rotor.add(blades);
    const bladeMat = new THREE.MeshStandardMaterial({ color: ICE, roughness: 0.5, transparent: true, side: THREE.DoubleSide });
    [0, Math.PI].forEach((r) => {
      const g = new THREE.PlaneGeometry(0.58, 0.1, 10, 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = (p.getX(i) + 0.29) / 0.58;
        const w = p.getY(i) * (0.55 + Math.sin(u * Math.PI) * 0.75);
        const twist = (0.55 - 0.4 * u) * dir;
        p.setXYZ(i, 0.05 + u * 0.58, w * Math.sin(twist), w * Math.cos(twist));
      }
      g.computeVertexNormals();
      const b = new THREE.Mesh(g, bladeMat);
      b.rotation.y = r;
      blades.add(b);
    });
    mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.07, 14), metal, rotor);
    const blurMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { a: { value: 0 }, r: { value: 0 }, c: { value: new THREE.Color(0x7dd3fc) } },
      vertexShader: "varying vec2 v;void main(){v=position.xy/.63;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 v;uniform float a,r;uniform vec3 c;
        void main(){
          float d=length(v);
          float sweep=.6+.4*cos(2.*(atan(v.y,v.x)-r));
          float rim=smoothstep(.9,.98,d)*smoothstep(1.,.985,d);
          gl_FragColor=vec4(c,a*(smoothstep(.08,.5,d)*smoothstep(1.,.96,d)*.2*sweep+rim*.55));
        }`,
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.63, 56), blurMat);
    disc.rotation.x = -Math.PI / 2;
    rotor.add(disc);
    props.push({ blades, bladeMat, blurMat, dir, angle: Math.random() * 6 });

    // Feux de position : blancs devant, rouges derrière
    leds.push(glow(sz < 0 ? 0xbfe6ff : 0xff4d5e, 0.34, arm, 0, -0.04, L));
  };

  // Nacelle et caméra
  const gimbal = new THREE.Group();
  const buildCamera = () => {
    gimbal.position.set(0, -0.2, -0.46);
    drone.add(gimbal);
    outline(mesh(new THREE.BoxGeometry(0.22, 0.18, 0.18), shell, gimbal));
    const lens = mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.09, 24), carbon, gimbal, 0, 0, -0.13);
    lens.rotation.x = Math.PI / 2;
    mesh(new THREE.CircleGeometry(0.045, 24), accent, gimbal, 0, 0, -0.178).rotation.y = Math.PI;

    // Champ de vision
    const w = 0.42, h = 0.31, d = -1.15;
    const c = [[-w, h, d], [w, h, d], [w, -h, d], [-w, -h, d]], v = [];
    c.forEach((p, i) => v.push(0, 0, -0.18, ...p, ...p, ...c[(i + 1) % 4]));
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    gimbal.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.22 })));
  };

  buildBody();
  buildArm(-1, -1, 1); buildArm(1, -1, -1); buildArm(1, 1, 1); buildArm(-1, 1, -1);
  buildCamera();
  const rig = new THREE.Group(); // position + cap ; `drone` porte l'inclinaison
  rig.add(drone);
  scene.add(rig);

  // ── Flèches : montrent la direction demandée ──────────────
  const arrows = new THREE.Group();
  rig.add(arrows);
  const chevrons = [0, 1, 2].map((i) => {
    const s = new THREE.Shape();
    [[-0.3, -0.02], [0, 0.22], [0.3, -0.02], [0.3, -0.14], [0, 0.1], [-0.3, -0.14]]
      .forEach(([x, y], n) => (n ? s.lineTo(x, y) : s.moveTo(x, y)));
    const g = new THREE.ShapeGeometry(s);
    g.rotateX(-Math.PI / 2); // à plat, pointe vers l'avant (-Z)
    const m = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    return mesh(g, m, arrows, 0, -0.1, -1.75 - i * 0.3);
  });
  function showArrows(lift) {
    const power = Math.min(1, Math.hypot(cmd.x, cmd.y)) * lift;
    if (power > 0.05) arrows.rotation.y = Math.atan2(cmd.x, cmd.y);
    chevrons.forEach((c, i) => {
      const wave = 0.5 + 0.5 * Math.sin(time * 7 - i * 1.3); // l'onde part du drone
      c.material.opacity = power * (0.25 + 0.7 * wave);
    });
  }

  // ── Sol : nuage de points qui défile, souffle et balayage ──
  const STEP = 0.24, N = 92;
  const ground = (() => {
    const v = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) v.push((i - N / 2) * STEP, 0, (j - N / 2) * STEP);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        t: { value: 0 }, off: { value: new THREE.Vector2() }, d: { value: new THREE.Vector3() },
        power: { value: 0 }, px: { value: 1 }, c: { value: new THREE.Color(ACCENT) },
      },
      vertexShader: `uniform float t,power,px;uniform vec2 off;uniform vec3 d;varying float a;
        void main(){
          vec3 p=position;
          p.xz-=mod(off,${STEP.toFixed(2)});
          vec2 w=p.xz+off;
          float h=.26*sin(w.x*.55)*cos(w.y*.45)+.11*sin(w.x*1.3+w.y*.9);
          float r=distance(p.xz,d.xz);
          float near=power/(1.+max(d.y+2.1,0.)*.55);
          float wash=exp(-r*r*.55)*near;
          h+=-.55*wash+.1*sin(r*5.-t*9.)*exp(-r*.75)*near;
          float R=mod(t*2.6,13.);
          float scan=smoothstep(.45,0.,abs(r-R))*(1.-R/13.)*power;
          p.y+=h;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv;
          // Quelques points plus brillants servent de repères au mouvement
          vec2 cell=floor(w/${STEP.toFixed(2)}+.5);
          float mark=step(.93,fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453));
          a=(.4+.2*h+.7*scan+.45*wash+.6*mark)*smoothstep(10.5,2.5,length(p.xz));
          gl_PointSize=px*(2.1+2.2*scan+1.2*wash+2.2*mark)*(10./-mv.z);
        }`,
      fragmentShader: `uniform vec3 c;varying float a;
        void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;gl_FragColor=vec4(c,a*smoothstep(.5,.2,r));}`,
    });
    const p = new THREE.Points(g, m);
    p.position.y = GROUND;
    p.frustumCulled = false;
    scene.add(p);
    return m.uniforms;
  })();

  // ── Main virtuelle : 21 points et liaisons de MediaPipe ───
  const handScene = new THREE.Scene();
  const handCam = new THREE.OrthographicCamera(-3.33, 3.33, 2.5, -2.5, 0.1, 20);
  handCam.position.z = 8;
  const OPEN = [
    [0, 0, 0],
    [-0.36, 0.22, 0.05], [-0.66, 0.5, 0.08], [-0.87, 0.8, 0.08], [-1.02, 1.06, 0.06],
    [-0.32, 1.0, 0], [-0.4, 1.46, 0], [-0.44, 1.74, 0], [-0.47, 1.98, 0],
    [-0.05, 1.08, 0], [-0.06, 1.6, 0], [-0.06, 1.9, 0], [-0.06, 2.16, 0],
    [0.2, 1.0, 0], [0.26, 1.48, 0], [0.29, 1.76, 0], [0.31, 2.0, 0],
    [0.43, 0.84, 0], [0.54, 1.2, 0], [0.6, 1.42, 0], [0.65, 1.62, 0],
  ];
  const FIST = OPEN.map((p, i) => {
    if (i < 1) return p;
    if (i < 5) return [[-0.34, 0.24, 0.1], [-0.5, 0.52, 0.25], [-0.32, 0.7, 0.42], [-0.08, 0.74, 0.5]][i - 1];
    const base = OPEN[i - ((i - 1) % 4)], k = (i - 1) % 4;
    return [base[0] * (1 - 0.06 * k), base[1] + [0, 0.2, 0.04, -0.2][k], [0, 0.3, 0.46, 0.34][k]];
  });
  const LINKS = [0,1,1,2,2,3,3,4,0,5,5,6,6,7,7,8,5,9,9,10,10,11,11,12,9,13,13,14,14,15,15,16,13,17,0,17,17,18,18,19,19,20];

  const hand = new THREE.Group();
  handScene.add(hand);
  const boneGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 8);
  const boneMat = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.75 });
  const joints = OPEN.map((_, i) => mesh(
    new THREE.SphereGeometry(i && i % 4 === 0 ? 0.12 : 0.085, 14, 10),
    new THREE.MeshBasicMaterial({ color: ICE }), hand));
  const bones = [];
  for (let i = 0; i < LINKS.length; i += 2) bones.push([mesh(boneGeo, boneMat, hand), LINKS[i], LINKS[i + 1]]);

  const up = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();
  const fingers = [1, 1, 1, 1, 1]; // pouce → auriculaire, 1 = levé
  let fresh = true; // main qui vient d'apparaître : pas de lissage
  let thick = 1; // les traits s'affinent quand la main est loin
  const linkBones = () => bones.forEach(([b, p, q]) => {
    const A = joints[p].position, B = joints[q].position;
    tmp.subVectors(B, A);
    const len = tmp.length() || 0.001;
    b.position.addVectors(A, B).multiplyScalar(0.5);
    b.scale.set(thick, len, thick);
    b.quaternion.setFromUnitVectors(up, tmp.divideScalar(len));
  });
  // Vraie main : points MediaPipe (0 à 1) placés dans le cadre
  const poseLive = (pts) => {
    const size = Math.hypot((pts[9].x - pts[0].x) * 6.66, (pts[9].y - pts[0].y) * 5);
    thick = clamp(size / 1.1, 0.3, 1);
    joints.forEach((j, i) => {
      j.scale.setScalar(thick);
      tmp.set((pts[i].x - 0.5) * 6.66, (0.5 - pts[i].y) * 5, 0);
      j.position.lerp(tmp, fresh ? 1 : 0.35); // lissé entre deux analyses
      j.material.color.setHex(i && i % 4 === 0 ? 0xffffff : 0x7dd3fc);
    });
    fresh = false;
    linkBones();
  };
  const poseHand = () => {
    thick = 1;
    joints.forEach((j, i) => {
      j.scale.setScalar(1);
      const f = i ? fingers[Math.floor((i - 1) / 4)] : 1;
      j.position.set(...[0, 1, 2].map((k) => FIST[i][k] + (OPEN[i][k] - FIST[i][k]) * f));
      const lit = i && i % 4 === 0 && f > 0.6;
      j.material.color.setHex(lit ? 0xffffff : 0x7dd3fc);
    });
    linkBones();
  };

  // ── Commandes ─────────────────────────────────────────────
  const ALL = [1, 1, 1, 1, 1];
  const GESTURES = {
    hover: { x: 0,  y: 0,  z: 0,  f: ALL },
    up:    { x: 0,  y: 0,  z: -1, f: ALL },
    down:  { x: 0,  y: 0,  z: 1,  f: ALL },
    left:  { x: -1, y: 0,  z: 0,  f: ALL },
    right: { x: 1,  y: 0,  z: 0,  f: ALL },
    fwd:   { x: 0,  y: 1,  z: 0,  f: [0, 1, 1, 0, 0] },
    back:  { x: 0,  y: -1, z: 0,  f: [0, 1, 1, 1, 0] },
  };
  const DEMO = ["hover", "fwd", "right", "up", "back", "left", "down"];
  const FR = {
    hover: "Stationnaire", up: "Monter", down: "Descendre", left: "Gauche",
    right: "Droite", fwd: "Avancer", back: "Reculer", flip: "Vrille !",
  };
  const label = (k) => {
    const T = typeof TRANSLATIONS !== "undefined" && TRANSLATIONS[document.documentElement.lang];
    return (T && T["dr_hud_" + k]) || FR[k];
  };

  const cmd = { x: 0, y: 0, z: 0 };
  let current = "hover", lastShown = "", lastAxes = "";
  let mouse = null, mouseAt = -99;
  let live = false, seen = null; // caméra active, dernière main détectée

  const hero = stage.parentElement;
  hero.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return; // ne gêne pas le défilement
    const r = canvas.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right) return;
    mouse = {
      x: clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1),
      z: clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1),
    };
    mouseAt = time;
  });
  let flip = 0, flipFrom = 0;
  stage.addEventListener("click", (e) => {
    if (e.target.closest(".cam-ctl")) return;
    if (!flip && time > 3 && !REDUCED) { flip = 0.001; flipFrom = cmd.x < 0 ? -1 : 1; stage.dispatchEvent(new Event("drone:flip")); }
  });

  const dead = (v) => (Math.abs(v) < 0.22 ? 0 : clamp((v - Math.sign(v) * 0.22) / 0.55, -1, 1));

  function pilot(dt) {
    let g, target;
    if (live) {
      seen = DroneCamera.read();
      target = seen || GESTURES.hover;
      g = GESTURES.hover;
      const on = [target.y > 0 && "fwd", target.y < 0 && "back", target.x < 0 && "left", target.x > 0 && "right",
        target.z < 0 && "up", target.z > 0 && "down"].filter(Boolean);
      current = on.join("+") || "hover";
      say(seen ? "live" : "show");
    } else if (mouse && time - mouseAt < 2.5) {
      target = { x: dead(mouse.x), y: 0, z: dead(mouse.z) };
      const horizontal = Math.abs(target.x) >= Math.abs(target.z);
      current = !target.x && !target.z ? "hover"
        : horizontal ? (target.x > 0 ? "right" : "left") : (target.z > 0 ? "down" : "up");
      g = GESTURES.hover;
    } else {
      current = time < 3.2 ? "up" : DEMO[Math.floor((time - 3.2) / 2.3) % DEMO.length];
      g = target = GESTURES[current];
    }
    ["x", "y", "z"].forEach((k) => (cmd[k] = damp(cmd[k], target[k], 7, dt)));
    g.f.forEach((f, i) => (fingers[i] = damp(fingers[i], f, 11, dt)));

    const name = flip ? "flip" : current;
    if (name !== lastShown) { elCmd.textContent = name.split("+").map(label).join(" + "); lastShown = name; }
    const axes = ["x", "y", "z"].map((k) => `${k} ${(Math.abs(cmd[k]) < 0.05 ? 0 : cmd[k]).toFixed(1)}`).join("   ");
    if (axes !== lastAxes) { elAxes.textContent = axes; lastAxes = axes; }
  }

  // ── Vol : ressort amorti, l'inclinaison suit l'accélération ─
  const pos = new THREE.Vector3(0, GROUND + 0.62, 0), vel = new THREE.Vector3(), acc = new THREE.Vector3();
  const go = new THREE.Vector3();
  const tilt = { x: 0, z: 0 };
  let time = 0, spin = 0;

  function fly(dt) {
    spin = damp(spin, 1, 1.3, dt);
    const lift = THREE.MathUtils.smoothstep(time, 1.2, 3.2);
    const rest = GROUND + 0.62 + (HOVER - GROUND - 0.62) * lift;
    const k = 5, c = 3.4;
    const yaw = 0.24 + Math.sin(time * 0.35) * 0.1;
    // Le drone fait face au visiteur : avancer = venir vers l'écran.
    // Gauche et droite sont celles du visiteur, comme dans un miroir.
    go.set(0, 0, cmd.y).applyAxisAngle(up, yaw);
    go.x += cmd.x;
    acc.set(go.x * 4 - k * pos.x, -cmd.z * 3.6 * lift - k * (pos.y - rest), go.z * 7 - k * pos.z).addScaledVector(vel, -c);
    vel.addScaledVector(acc, dt);
    pos.addScaledVector(vel, dt);
    rig.position.copy(pos);
    rig.position.y += Math.sin(time * 1.7) * 0.05 * lift;
    rig.rotation.y = Math.PI + yaw;
    showArrows(lift);

    tilt.x = damp(tilt.x, -cmd.y * 0.36 * lift, 5, dt);
    tilt.z = damp(tilt.z, cmd.x * 0.42 * lift, 5, dt);
    let roll = 0;
    if (flip) {
      flip += dt / 0.8;
      if (flip >= 1) flip = 0;
      else {
        roll = THREE.MathUtils.smootherstep(flip, 0, 1) * Math.PI * 2 * flipFrom;
        rig.position.y += Math.sin(flip * Math.PI) * 0.5;
      }
    }
    drone.rotation.set(tilt.x + Math.sin(time * 2.3) * 0.012, 0, tilt.z + roll + Math.sin(time * 1.9) * 0.014);
    gimbal.rotation.x = -tilt.x - 0.12; // la nacelle reste stable
    gimbal.rotation.z = -tilt.z;

    const thrust = spin * (1 - cmd.z * 0.18);
    props.forEach((p) => {
      p.angle += p.dir * thrust * 34 * dt;
      p.blades.rotation.y = p.angle;
      p.bladeMat.opacity = 1 - 0.72 * spin;
      p.blurMat.uniforms.a.value = spin;
      p.blurMat.uniforms.r.value = p.angle * 0.12;
    });
    leds.forEach((l, i) => (l.material.opacity = i < 2 ? 0.85 : (time * 1.4) % 1 < 0.5 ? 1 : 0.25));

    // Le sol défile avec la vitesse demandée : impression d'avancer
    // (vitesse limitée : trop vite, les points semblent partir à l'envers)
    ground.off.value.x += go.x * 1.7 * dt * lift;
    ground.off.value.y += go.z * 1.7 * dt * lift;
    ground.t.value = time;
    ground.power.value = spin;
    ground.d.value.copy(rig.position);
  }

  function moveHand() {
    hand.visible = !live || !!seen;
    if (live) {
      hand.position.set(0, 0, 0);
      hand.rotation.set(0, 0, 0);
      if (seen) poseLive(seen.points);
      else fresh = true;
      return;
    }
    hand.position.set(cmd.x * 1.75, -cmd.z * 1.05 - 1.08 + Math.sin(time * 2) * 0.04, 0);
    hand.rotation.set(0.06, Math.sin(time * 0.9) * 0.22, -cmd.x * 0.12);
    poseHand();
  }

  // ── Rendu ─────────────────────────────────────────────────
  let W = 0, H = 0, box = null;
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    const ratio = Math.min(devicePixelRatio, live ? 1 : 2); // plus léger avec la caméra
    renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const d = Math.max(1, 1.12 / camera.aspect);
    camera.position.set(1.5 * d, 2.3 * d, 8.6 * d);
    camera.lookAt(W < hero.clientWidth ? -0.32 : 0, -0.35, 0);
    camera.updateProjectionMatrix();
    ground.px.value = ratio;
    const c = canvas.getBoundingClientRect(), p = panel.getBoundingClientRect();
    box = { x: p.left - c.left, y: c.bottom - p.bottom, w: p.width, h: p.height };
  }

  function draw() {
    if (!W || !H) return;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
    renderer.clear();
    renderer.render(scene, camera);
    // La main est dessinée dans le cadre « caméra »
    renderer.setScissorTest(true);
    renderer.setScissor(box.x, box.y, box.w, box.h);
    renderer.setViewport(box.x, box.y, box.w, box.h);
    renderer.clear();
    renderer.render(handScene, handCam);
  }

  function update(dt) {
    time += dt;
    pilot(dt);
    fly(dt);
    moveHand();
  }

  let raf = 0, last = 0, visible = true;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, 0.04);
    last = now;
    update(dt);
    draw();
  }
  function toggle() {
    const run = visible && !document.hidden && (!REDUCED || live);
    if (run && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  // ── Caméra du visiteur ────────────────────────────────────
  const video = stage.querySelector(".cam-video");
  const btn   = stage.querySelector(".cam-btn");
  const note  = stage.querySelector(".cam-note");
  const TEXT = {
    start: "Piloter avec ma caméra", stop: "Arrêter la caméra", cancel: "Annuler",
    private: "Analysée sur ton appareil, jamais envoyée.",
    ask: "Autorise la caméra dans ton navigateur.",
    loading: "Chargement de la détection…",
    show: "Montre ta main à la caméra.",
    live: "2 doigts : avancer. 3 doigts : reculer.",
    denied: "Caméra refusée. La démo continue.",
    nocam: "Aucune caméra trouvée. La démo continue.",
    busy: "Caméra indisponible. Une autre application l'utilise peut-être.",
    unsupported: "La caméra demande une page en HTTPS.",
    load: "La détection n'a pas pu se charger. Réessaie.",
  };
  const camText = (k) => {
    const T = typeof TRANSLATIONS !== "undefined" && TRANSLATIONS[document.documentElement.lang];
    return (T && T["dr_cam_" + k]) || TEXT[k];
  };
  let said = "", busy = false;
  function say(k) { if (k !== said) { said = k; note.textContent = camText(k); } }

  function setLive(on) {
    live = on;
    seen = null;
    mouse = null;
    stage.classList.toggle("live", on);
    btn.textContent = camText(on ? "stop" : "start");
    resize();
    toggle();
  }
  function stopCamera(message) {
    busy = false;
    DroneCamera.stop();
    setLive(false);
    say(message);
  }
  if (btn && typeof DroneCamera !== "undefined") {
    btn.addEventListener("click", async () => {
      if (live || busy) return stopCamera("private");
      busy = true;
      btn.textContent = camText("cancel");
      say("ask");
      try {
        const stream = await DroneCamera.start(video, () => say("loading"));
        busy = false;
        setLive(true);
        // Caméra débranchée ou permission retirée en cours de route
        stream.getVideoTracks()[0].addEventListener("ended", () => { if (live) stopCamera("nocam"); });
      } catch (e) {
        if (e.code !== "cancelled") stopCamera(e.code || "load");
      }
    });
    // Onglet caché : on coupe la caméra, par respect de la vie privée
    document.addEventListener("visibilitychange", () => { if (document.hidden && live) stopCamera("private"); });
    stage.querySelector(".cam-ctl").hidden = false;
  }

  resize();
  if (REDUCED) for (let i = 0; i < 130; i++) update(0.03); // image fixe, en vol
  draw();
  new ResizeObserver(() => { resize(); draw(); }).observe(stage);
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; toggle(); }).observe(stage);
  document.addEventListener("visibilitychange", toggle);
  toggle();
})();
