// ============================================================
// js/projects/drone-meteo.js
// Graphe de la prédiction météo : température réelle et prédite.
// Dépend de : data/drone-meteo.js (DRONE_METEO), TRANSLATIONS
// ============================================================

(() => {
  const root = document.getElementById("meteo");
  if (!root || typeof DRONE_METEO === "undefined") return;

  const lang = document.documentElement.lang === "en" ? "en" : "fr";
  const t = (key) => TRANSLATIONS[lang][key];
  const locale = lang === "en" ? "en-CA" : "fr-CA";
  const { debut, reel, predit } = DRONE_METEO;

  const plot = root.querySelector(".mt-plot");
  const tip = root.querySelector(".mt-tip");
  const tbody = root.querySelector("tbody");
  const buttons = [...root.querySelectorAll("[data-days]")];

  const NS = "http://www.w3.org/2000/svg";
  const H = 300, M = { top: 12, right: 12, bottom: 28, left: 40 };
  const day0 = Date.parse(debut + "T00:00:00Z");
  const dateAt = (i) => new Date(day0 + i * 864e5);
  const format = (options) => {
    const f = new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...options });
    return (i) => f.format(dateAt(i));
  };
  const fullDate = format({ day: "numeric", month: "long", year: "numeric" });
  const dayMonth = format({ day: "numeric", month: "short" });
  const monthOnly = format({ month: "short" });
  const number = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const degrees = (v) => `${number.format(v)} °C`;

  let days = 90, active = null, view = null;

  function node(name, attrs, parent, text) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    parent.appendChild(e);
    return e;
  }

  function draw() {
    const W = plot.clientWidth;
    if (!W) return;
    const first = reel.length - days, last = reel.length - 1;
    const shown = [...reel.slice(first), ...predit.slice(first)];
    const lo = Math.floor(Math.min(...shown) / 10) * 10;
    const hi = Math.ceil(Math.max(...shown) / 10) * 10;
    const x = (i) => M.left + ((i - first) / (days - 1)) * (W - M.left - M.right);
    const y = (v) => M.top + ((hi - v) / (hi - lo)) * (H - M.top - M.bottom);

    plot.querySelector("svg")?.remove();
    const svg = node("svg", { width: W, height: H, "aria-hidden": "true" }, plot);

    for (let v = lo; v <= hi; v += 10) {
      node("line", { x1: M.left, x2: W - M.right, y1: y(v), y2: y(v), class: v ? "mt-grid" : "mt-grid mt-zero" }, svg);
      node("text", { x: M.left - 8, y: y(v) + 4, class: "mt-tick", "text-anchor": "end" }, svg, `${v}°`);
    }
    // Repères : une date par semaine sur un mois, sinon le début de chaque mois
    let previous = -Infinity;
    for (let i = first; i <= last; i++) {
      const isTick = days <= 31 ? (i - first) % 7 === 0 : dateAt(i).getUTCDate() === 1;
      if (!isTick || x(i) - previous < 46 || x(i) > W - M.right - 16) continue;
      previous = x(i);
      node("text", { x: x(i), y: H - 8, class: "mt-tick", "text-anchor": "middle" }, svg, days <= 31 ? dayMonth(i) : monthOnly(i));
    }

    const cross = node("line", { y1: M.top, y2: H - M.bottom, class: "mt-cross", visibility: "hidden" }, svg);
    const path = (serie) => {
      let d = "";
      for (let i = first; i <= last; i++) d += `${d ? "L" : "M"}${x(i).toFixed(1)} ${y(serie[i]).toFixed(1)}`;
      return d;
    };
    node("path", { d: path(reel), class: "mt-line mt-real" }, svg);
    node("path", { d: path(predit), class: "mt-line mt-pred" }, svg);
    const dots = [["mt-real", reel], ["mt-pred", predit]].map(([cls, serie]) => ({
      serie, el: node("circle", { r: 4.5, class: `mt-dot ${cls}`, visibility: "hidden" }, svg),
    }));
    view = { W, first, last, x, y, cross, dots };
    if (active !== null) show(Math.max(first, active));
  }

  function row(cls, value, label) {
    const line = document.createElement("div");
    const key = document.createElement("i");
    key.className = cls;
    const strong = document.createElement("strong");
    strong.textContent = value;
    line.append(key, strong, ` ${label}`);
    return line;
  }

  function show(i) {
    active = Math.min(view.last, Math.max(view.first, i));
    const px = view.x(active);
    view.cross.setAttribute("x1", px);
    view.cross.setAttribute("x2", px);
    view.cross.setAttribute("visibility", "visible");
    view.dots.forEach(({ serie, el }) => {
      el.setAttribute("cx", px);
      el.setAttribute("cy", view.y(serie[active]));
      el.setAttribute("visibility", "visible");
    });
    const date = document.createElement("span");
    date.textContent = fullDate(active);
    tip.replaceChildren(
      date,
      row("mt-real", degrees(reel[active]), t("dr_mt_real")),
      row("mt-pred", degrees(predit[active]), t("dr_mt_pred")),
      row("", degrees(Math.abs(reel[active] - predit[active])), t("dr_mt_gap"))
    );
    tip.hidden = false;
    const w = tip.offsetWidth;
    const left = px + 14 + w > view.W ? px - 14 - w : px + 14;
    tip.style.left = `${Math.max(0, left)}px`;
  }

  function hide() {
    active = null;
    tip.hidden = true;
    view?.cross.setAttribute("visibility", "hidden");
    view?.dots.forEach(({ el }) => el.setAttribute("visibility", "hidden"));
  }

  function fillTable() {
    const rows = [];
    for (let i = reel.length - 1; i >= reel.length - days; i--) {
      const tr = document.createElement("tr");
      [fullDate(i), degrees(reel[i]), degrees(predit[i]), degrees(Math.abs(reel[i] - predit[i]))].forEach((text) => {
        const td = document.createElement("td");
        td.textContent = text;
        tr.appendChild(td);
      });
      rows.push(tr);
    }
    tbody.replaceChildren(...rows);
  }

  function setDays(n) {
    days = n;
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.days === n)));
    hide();
    draw();
    fillTable();
  }

  const follow = (e) => {
    if (!view) return;
    const ratio = (e.clientX - plot.getBoundingClientRect().left - M.left) / (view.W - M.left - M.right);
    show(view.first + Math.round(ratio * (days - 1)));
  };
  plot.addEventListener("pointermove", follow);
  plot.addEventListener("pointerdown", follow);
  plot.addEventListener("pointerleave", hide);
  plot.addEventListener("focus", () => { if (active === null && view) show(view.last); });
  plot.addEventListener("blur", hide);
  plot.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, PageUp: -7, PageDown: 7 }[e.key];
    if (e.key === "Escape") return hide();
    if (!step || !view) return;
    e.preventDefault();
    show((active ?? view.last) + step);
  });
  buttons.forEach((b) => b.addEventListener("click", () => setDays(+b.dataset.days)));

  plot.setAttribute("aria-label", t("dr_mt_aria"));
  new ResizeObserver(() => { if (view?.W !== plot.clientWidth) draw(); }).observe(plot);
  setDays(90);
})();
