// ============================================================
// js/projects/drone-camera.js
// Pilotage du drone avec la vraie caméra du visiteur.
// L'image est analysée sur son appareil et n'est envoyée nulle part.
// MediaPipe n'est téléchargé qu'au clic sur le bouton.
//
// DroneCamera.start(video) → demande la caméra puis charge MediaPipe
// DroneCamera.read()       → { points, x, y, z } ou null si aucune main
// DroneCamera.stop()       → coupe la caméra
// ============================================================

const DroneCamera = (() => {
  const LIB   = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0";
  const MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
  const EDGE  = 0.2;     // zones de 20 % de chaque bord, comme dans le projet
  const RATIO = 4 / 3;   // format du cadre
  const GAP   = 65;      // ms entre deux analyses (environ 15 par seconde)

  let landmarker = null, loading = null;
  let stream = null, video = null, session = 0;
  let lastFrame = -1, lastStamp = 0, result = null;
  let votes = [];

  async function load() {
    const { FilesetResolver, HandLandmarker } = await import(`${LIB}/vision_bundle.mjs`);
    const files = await FilesetResolver.forVisionTasks(`${LIB}/wasm`);
    const create = (delegate) => HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: "VIDEO",
      numHands: 1,
    });
    try { return await create("GPU"); } catch (e) { return create("CPU"); }
  }

  const fail = (code) => Object.assign(new Error(code), { code });

  async function start(el, onLoading) {
    stop();
    const id = ++session;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw fail("unsupported");

    let s;
    try {
      s = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
      });
    } catch (e) {
      if (id !== session) throw fail("cancelled");
      throw fail(e.name === "NotAllowedError" || e.name === "SecurityError" ? "denied"
        : e.name === "NotFoundError" || e.name === "OverconstrainedError" ? "nocam" : "busy");
    }
    // Arrêté pendant la demande de permission : on libère tout de suite
    if (id !== session) { s.getTracks().forEach((t) => t.stop()); throw fail("cancelled"); }

    stream = s;
    video = el;
    video.srcObject = s;
    try {
      await video.play();
      if (onLoading) onLoading();
      if (!loading) loading = load();
      landmarker = await loading;
    } catch (e) {
      if (id !== session) throw fail("cancelled");
      if (!landmarker) loading = null; // permet de réessayer
      stop();
      throw fail("load");
    }
    if (id !== session) throw fail("cancelled");
    return s;
  }

  function stop() {
    session++;
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (video) video.srcObject = null;
    stream = video = result = null;
    votes = [];
    lastFrame = -1;
  }

  // Image en miroir, recadrée au format 4:3 comme l'affichage
  function toPanel(p) {
    const ratio = video.videoWidth / video.videoHeight;
    let x = 1 - p.x, y = p.y;
    if (ratio > RATIO) x = (x - 0.5) * (ratio / RATIO) + 0.5;
    else y = (y - 0.5) * (RATIO / ratio) + 0.5;
    return { x, y, z: p.z };
  }

  // Doigt levé = bout plus loin du poignet que l'articulation du milieu.
  // Le pouce ne compte pas : trop ambigu entre 2 et 3 doigts.
  function countFingers(pts) {
    const dist = (i) => Math.hypot((pts[i].x - pts[0].x) * RATIO, pts[i].y - pts[0].y);
    return [8, 12, 16, 20].filter((tip) => dist(tip) > dist(tip - 2) * 1.08).length;
  }

  // Même logique que HandTracking.update() dans main_Application.py
  function toCommand(pts) {
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const lo = EDGE, hi = 1 - EDGE;
    let x = 0, y = 0, z = 0;
    if (y1 > hi && y0 > lo) z = 1;    // bas
    if (y1 < hi && y0 < lo) z = -1;   // haut
    if (x1 > hi && x0 > lo) x = 1;    // droite
    if (x1 < hi && x0 < lo) x = -1;   // gauche

    // Vote sur 3 images : évite les sursauts entre deux gestes
    votes.push(countFingers(pts));
    if (votes.length > 3) votes.shift();
    const wins = (n) => votes.filter((v) => v === n).length >= 2;
    if (wins(2)) y = 1;               // avancer
    else if (wins(3)) y = -1;         // reculer
    return { x, y, z };
  }

  function read() {
    if (!landmarker || !video || video.readyState < 2) return result;
    if (video.currentTime === lastFrame) return result; // pas de nouvelle image
    if (performance.now() - lastStamp < GAP) return result; // laisse du temps au rendu 3D
    lastFrame = video.currentTime;
    lastStamp = Math.max(lastStamp + 1, performance.now());
    const found = landmarker.detectForVideo(video, lastStamp).landmarks[0];
    if (!found) { votes = []; return (result = null); }
    const points = found.map(toPanel);
    return (result = { points, ...toCommand(points) });
  }

  return { start, stop, read };
})();
