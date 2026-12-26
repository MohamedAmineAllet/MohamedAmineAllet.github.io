// ============================================================
// js/projects/budgets-scene.js
// Cartes 3D qui flottent derrière le titre de BudgETS et
// suivent légèrement la souris. Dépend de Three.js.
// ============================================================

(() => {
  const canvas = document.getElementById("proj-canvas");
  if (!canvas || !(canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))) return;

  const CARTES = [
    { taille: [1.8, 1.1, 0.12], position: [-4.2,  1.8, -2],   couleur: 0x4ade80, opacite: 0.9,  filaire: true  },
    { taille: [1.4, 0.9, 0.10], position: [ 4.0,  2.0, -3],   couleur: 0x22c55e, opacite: 0.35, filaire: false },
    { taille: [2.0, 1.2, 0.14], position: [ 3.5, -2.2, -1],   couleur: 0x4ade80, opacite: 0.8,  filaire: true  },
    { taille: [1.2, 0.8, 0.08], position: [-3.8, -1.8, -2.5], couleur: 0x86efac, opacite: 0.3,  filaire: false },
    { taille: [0.9, 0.6, 0.08], position: [ 0.5,  0.5, -5],   couleur: 0x4ade80, opacite: 0.7,  filaire: true  },
  ];

  // ── Scène ─────────────────────────────────────────────────
  const scene  = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
  camera.position.z = 14;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  function ajouterLumiere(couleur, intensite, position) {
    const lumiere = new THREE.DirectionalLight(couleur, intensite);
    lumiere.position.set(...position);
    scene.add(lumiere);
  }
  scene.add(new THREE.AmbientLight(0xffffff, 0.4));
  ajouterLumiere(0x4ade80, 1.2, [5, 5, 6]);
  ajouterLumiere(0x22c55e, 0.6, [-5, -3, 4]);

  // ── Cartes ────────────────────────────────────────────────
  const cartes = CARTES.map(({ taille, position, couleur, opacite, filaire }) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(...taille),
      new THREE.MeshStandardMaterial({
        color: couleur, wireframe: filaire, transparent: true, opacity: opacite, roughness: 0.4, metalness: 0.2,
      })
    );
    mesh.position.set(...position);
    scene.add(mesh);
    return {
      mesh,
      hauteur:   position[1],
      rotationX: (Math.random() - 0.5) * 0.005,
      rotationY: (Math.random() - 0.5) * 0.007,
      vitesse:   0.4 + Math.random() * 0.3,
      phase:     Math.random() * Math.PI * 2,
    };
  });

  // ── Souris et taille ──────────────────────────────────────
  const souris = { x: 0, y: 0 };
  const vue    = { x: 0, y: 0 }; // suit la souris en douceur

  addEventListener("mousemove", (e) => {
    souris.x = e.clientX / innerWidth - 0.5;
    souris.y = e.clientY / innerHeight - 0.5;
  });

  function redimensionner() {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
  }
  addEventListener("resize", redimensionner);
  redimensionner();

  // ── Animation ─────────────────────────────────────────────
  const debut = Date.now();
  (function animer() {
    requestAnimationFrame(animer);
    const t = (Date.now() - debut) / 1000;

    vue.x += (souris.x - vue.x) * 0.04;
    vue.y += (souris.y - vue.y) * 0.04;

    cartes.forEach(({ mesh, hauteur, rotationX, rotationY, vitesse, phase }) => {
      mesh.rotation.x += rotationX;
      mesh.rotation.y += rotationY;
      mesh.position.y = hauteur + Math.sin(t * vitesse + phase) * 0.3;
    });

    camera.position.x = vue.x * 1.5;
    camera.position.y = -vue.y;
    camera.lookAt(scene.position);
    renderer.render(scene, camera);
  })();
})();
