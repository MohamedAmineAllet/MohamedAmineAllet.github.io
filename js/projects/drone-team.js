// ============================================================
// js/projects/drone-team.js
// Easter egg : la photo de l'équipe.
// S'ouvre avec le petit monstre du pied de page, ou après
// 4 vrilles du drone (une par membre de l'équipe).
// ============================================================

(() => {
  const dialog = document.getElementById("team");
  const opener = document.querySelector(".invader");
  if (!dialog?.showModal || !opener) return;

  const img = dialog.querySelector("img");
  const canvas = dialog.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const STEPS = [12, 20, 32, 52, 84, 140, 240]; // pixels en largeur, de gros à fin
  let timer = 0, flips = 0;

  // La photo apparaît en gros pixels, puis devient nette
  function reveal(step) {
    if (step >= STEPS.length) {
      canvas.hidden = true;
      return;
    }
    canvas.width = STEPS[step];
    canvas.height = Math.round((STEPS[step] * img.naturalHeight) / img.naturalWidth);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    canvas.hidden = false;
    timer = setTimeout(() => reveal(step + 1), 130);
  }

  async function open() {
    if (dialog.open) return;
    img.src = img.dataset.src; // chargée seulement si on trouve le secret
    dialog.showModal();
    if (reduced) return;
    try {
      await img.decode();
      if (dialog.open) reveal(0);
    } catch { /* la photo s'affiche sans effet */ }
  }

  opener.addEventListener("click", open);
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => {
    clearTimeout(timer);
    canvas.hidden = true;
    flips = 0;
  });
  document.getElementById("drone-stage")?.addEventListener("drone:flip", () => {
    if (++flips === 4) setTimeout(open, 900); // laisse finir la vrille
  });
})();
