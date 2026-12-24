// ============================================================
// js/scene.js
// SkillsScene → skills section (rotating tori + scroll boost)
// The hero scene lives in hero-scene.js.
// Reads window.portfolioState set by scroll-fx.js.
// ============================================================


// ── SKILLS BACKGROUND SCENE ───────────────────────────────────

const SkillsScene = (() => {

  const RINGS = [
    { r: 3.2, t: 0.06, color: 0x5eead4, rx:  0.4, rz:  0.2,  vy:  0.003,  vx:  0.001  },
    { r: 4.8, t: 0.05, color: 0xf2a93b, rx:  1.1, rz: -0.5,  vy: -0.002,  vx:  0.0015 },
    { r: 2.4, t: 0.07, color: 0x5eead4, rx: -0.8, rz:  0.9,  vy:  0.004,  vx: -0.002  },
    { r: 6.0, t: 0.04, color: 0xe9ecf1, rx:  0.2, rz:  1.2,  vy:  0.0015, vx:  0.001  },
    { r: 1.6, t: 0.08, color: 0xf2a93b, rx:  1.5, rz: -1.0,  vy: -0.005,  vx:  0.003  },
  ];

  let _scene, _camera, _renderer, _rings = [], _canvas;
  let _mouseX = 0, _targetX = 0;
  let _visible = false, _running = false;

  function buildScene() {
    _scene  = new THREE.Scene();
    _camera = new THREE.PerspectiveCamera(55, _canvas.clientWidth / _canvas.clientHeight, 0.1, 100);
    _camera.position.z = 10;

    _renderer = new THREE.WebGLRenderer({ canvas: _canvas, alpha: true, antialias: true });
    _renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    _renderer.setSize(_canvas.clientWidth, _canvas.clientHeight, false);

    _scene.add(new THREE.AmbientLight(0xffffff, 0.4));
    const dl = new THREE.DirectionalLight(0x5eead4, 0.9); dl.position.set(4, 6, 5); _scene.add(dl);

    RINGS.forEach((cfg) => {
      const mat = new THREE.MeshStandardMaterial({
        color: cfg.color, roughness: 0.5, metalness: 0.3,
        transparent: true, opacity: 0.5,
      });
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(cfg.r, cfg.t, 16, 120), mat);
      mesh.rotation.x = cfg.rx;
      mesh.rotation.z = cfg.rz;
      mesh.userData   = { vy: cfg.vy, vx: cfg.vx };
      _scene.add(mesh);
      _rings.push(mesh);
    });
  }

  function animate() {
    if (!_visible) { _running = false; return; } // en pause hors de l'écran
    _running = true;
    requestAnimationFrame(animate);
    _targetX += (_mouseX - _targetX) * 0.02;

    // Scroll velocity boosts ring speed
    const scrollVel = window.portfolioState?.scrollVelocity || 0;
    const boost     = Math.abs(scrollVel) * 0.25;

    _rings.forEach((ring) => {
      const dir = ring.userData.vy > 0 ? 1 : -1;
      ring.rotation.y += ring.userData.vy + dir * boost * 0.003;
      ring.rotation.x += ring.userData.vx;
    });

    _camera.position.x = _targetX * 0.8;
    _camera.lookAt(_scene.position);
    _renderer.render(_scene, _camera);
  }

  function onResize() {
    const w = _canvas.clientWidth, h = _canvas.clientHeight;
    _camera.aspect = w / h;
    _camera.updateProjectionMatrix();
    _renderer.setSize(w, h, false); // la taille affichée reste celle du CSS
    _renderer.render(_scene, _camera);
  }

  function init(canvasId = 'skills-canvas') {
    _canvas = document.getElementById(canvasId);
    if (!_canvas) return;
    if (!(_canvas.getContext('webgl') || _canvas.getContext('experimental-webgl'))) return;

    buildScene();
    window.addEventListener('resize', onResize);

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.addEventListener('mousemove', (e) => {
        _mouseX = e.clientX / window.innerWidth - 0.5;
      });
      new IntersectionObserver(([entry]) => {
        _visible = entry.isIntersecting;
        if (_visible && !_running) animate();
      }).observe(_canvas);
    } else {
      onResize(); // une seule image, sans mouvement
    }
  }

  return { init };
})();
