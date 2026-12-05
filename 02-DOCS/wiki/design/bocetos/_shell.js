/* Shell común de los bocetos PULSE · PMO (T020): barra lateral, barra superior en tableta y teléfono,
   tema oscuro/claro recordado por persona e íconos de estado. Copiado del boceto aprobado pmo-proyecto.html.
   Cada página declara <div class="app" data-page="proyectos|parametros|recuperar|nada" data-folder="ok|no|sin">. */
(function () {
  const MARK = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="1" width="22" height="22" rx="6" fill="none" stroke="var(--accent)" stroke-width="1.5"/><path d="M5 13h3l2-5 3 9 2-6 1 2h3" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const ICO = {
    proyectos: '<path d="M2 4.5h4l1.5 1.5H14v6.5H2z"/>',
    parametros: '<path d="M3 4h10M3 8h10M3 12h10"/><circle cx="6" cy="4" r="1.3" fill="var(--ground)"/><circle cx="10" cy="8" r="1.3" fill="var(--ground)"/><circle cx="5" cy="12" r="1.3" fill="var(--ground)"/>',
    recuperar: '<path d="M3 8a5 5 0 1 0 1.5-3.5M3 2.5v3h3"/>',
  };
  window.SVG = {
    ok: '<svg class="ico" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.3 5 8.8 9.6 3.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    warn: '<svg class="ico" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2.2v5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="6" cy="9.6" r="1.1" fill="currentColor"/></svg>',
    crit: '<svg class="ico" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3 3 9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    wait: '<svg class="ico" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="3.8" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
    sort: '<svg class="ico" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 4 5 6.5 7.5 4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    folder: '<svg class="ico" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 4.5h4l1.5 1.5H14v6.5H2z"/></svg>',
  };
  const TONO = { Saludable: "good", "Atención": "warn", "Crítico": "crit" };
  const GLIFO = { Saludable: SVG.ok, "Atención": SVG.warn, "Crítico": SVG.crit };
  window.pillSalud = (e) => `<span class="pill ${TONO[e]}">${GLIFO[e]}${e}</span>`;
  window.esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  window.fmtN = (n) => n.toLocaleString("es-ES", { useGrouping: "always" });
  window.fmt1 = (n) => n.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  window.fmt2 = (n) => n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const app = document.querySelector(".app");
  const page = app.dataset.page;
  const folder = app.dataset.folder || "ok";
  const nav = [
    ["proyectos", "Mis proyectos", "mis-proyectos.html"],
    ["parametros", "Parámetros del equipo", "parametros.html"],
    ["recuperar", "Recuperar proyectos", "recuperar.html"],
  ];
  const folderHtml = folder === "sin"
    ? `<div class="k">Carpeta del equipo</div><div class="v"><span class="pill neutral">${SVG.wait}Sin elegir</span></div>`
    : folder === "no"
      ? `<div class="k">Carpeta del equipo</div><div class="v"><span class="pill warn">${SVG.warn}No disponible</span></div><div class="k" style="margin-top:6px">Lo capturado está guardado en la app. Se publica cuando vuelva.</div>`
      : `<div class="k">Carpeta del equipo</div><div class="v"><span class="pill good">${SVG.ok}Conectada</span><span>PMO TI Energía</span></div>`;
  const title = (nav.find((n) => n[0] === page) || [0, "PULSE · PMO"])[1];
  app.insertAdjacentHTML("afterbegin", `
  <header class="topbar">${MARK(22)}<b>${title}</b>
    <button class="btn small" id="menu" type="button" aria-expanded="false" aria-controls="side">Menú</button></header>
  <aside class="side" id="side" aria-label="Navegación">
    <div class="brand">${MARK(28)}<div><b>PULSE · PMO</b><small>TI Energía</small></div></div>
    <nav class="nav">${nav.map(([k, label, href]) => `<a href="${href}"${k === page ? ' aria-current="page"' : ""}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">${ICO[k]}</svg><span>${label}</span></a>`).join("")}</nav>
    <div class="side-foot">
      <div class="folder">${folderHtml}</div>
      <button class="btn ghost theme" id="theme" type="button"></button>
      <div class="who"><span class="av">LA</span><div>Lucía Andino<small>Gerente de proyecto</small></div></div>
    </div>
  </aside>`);

  /* Tema: oscuro por defecto; se recuerda por persona (en la app: setup.setTheme) */
  const root = document.documentElement, tbtn = document.getElementById("theme");
  function setTheme(t) {
    root.dataset.theme = t;
    tbtn.innerHTML = t === "dark"
      ? `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1"/></svg>Fondo claro`
      : `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M13 9.5A5.5 5.5 0 0 1 6.5 3a5.5 5.5 0 1 0 6.5 6.5z"/></svg>Fondo oscuro`;
    tbtn.setAttribute("aria-label", t === "dark" ? "Cambiar a fondo claro" : "Cambiar a fondo oscuro");
    try { localStorage.setItem("pulse-tema", t); } catch (e) {}
  }
  let saved = null; try { saved = localStorage.getItem("pulse-tema"); } catch (e) {}
  setTheme(new URLSearchParams(location.search).get("tema") || saved || "dark");
  tbtn.addEventListener("click", () => setTheme(root.dataset.theme === "dark" ? "light" : "dark"));
  const menu = document.getElementById("menu"), side = document.getElementById("side");
  menu.addEventListener("click", () => { const o = side.classList.toggle("open"); menu.setAttribute("aria-expanded", o); });

  /* Diálogos: abrir con [data-open], cerrar con [data-close] o Escape; el foco vuelve al botón */
  let opener = null;
  document.addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]"); const c = e.target.closest("[data-close]");
    if (o) { opener = o; const d = document.getElementById(o.dataset.open); d.classList.add("open"); (d.querySelector("[autofocus]") || d.querySelector("button, input")).focus(); }
    if (c) { c.closest(".scrim").classList.remove("open"); if (opener) opener.focus(); }
  });
  document.addEventListener("keydown", (e) => {
    const d = document.querySelector(".scrim.open");
    if (e.key === "Escape" && d) { d.classList.remove("open"); if (opener) opener.focus(); }
  });
})();
