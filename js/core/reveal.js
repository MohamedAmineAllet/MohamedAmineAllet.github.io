// ============================================================
// js/core/reveal.js
// Fait apparaître les éléments "reveal" quand ils entrent à
// l'écran. Animations réduites : tout est affiché tout de suite.
// ============================================================

const Reveal = (() => {
  function init({ threshold = 0.15 } = {}) {
    const elements = document.querySelectorAll(".reveal");

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      elements.forEach((el) => el.classList.add("in"));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      });
    }, { threshold });

    elements.forEach((el) => observer.observe(el));
  }

  return { init };
})();
