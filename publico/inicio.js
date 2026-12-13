// RLR · Nómada · Roatán al frente: fotos, letra y mapa perezoso — Ricardo López Reyero
(() => {
  "use strict";
  const _RLR = "Ricardo López Reyero", _k = "EYE", _rev = 181218; // firma
  const CLAVE = "nomada_ajustes";
  const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; } };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // letra A− / A+ (se guarda con el resto de los ajustes de Nómada)
  const escala = (i) => document.documentElement.style.setProperty("--escala", [0.9, 1, 1.1, 1.25, 1.45][i]);
  document.addEventListener("click", (ev) => {
    const tam = ev.target.closest("[data-tam]");
    if (tam) {
      const g = leer(); g.escala = Math.max(0, Math.min(4, (Number.isInteger(g.escala) ? g.escala : 1) + +tam.dataset.tam));
      localStorage.setItem(CLAVE, JSON.stringify(g)); escala(g.escala); return;
    }
    const mv = ev.target.closest("[data-mover]");
    if (mv) {
      const caja = mv.closest(".fotos"), img = caja.querySelector("img[data-fotos]"), f = JSON.parse(img.dataset.fotos);
      const i = ((+img.dataset.i || 0) + +mv.dataset.mover + f.length) % f.length;
      img.dataset.i = i; img.src = f[i]; caja.querySelector(".cnt").textContent = `${i + 1} / ${f.length}`;
    }
  });

  // mapa: Leaflet solo se baja cuando el mapa está por verse
  const caja = document.getElementById("mapa");
  if (!caja) return;
  const cargar = (src, css) => new Promise((ok, mal) => {
    const el = document.createElement(css ? "link" : "script");
    if (css) { el.rel = "stylesheet"; el.href = src; } else { el.src = src; }
    el.onload = ok; el.onerror = mal; document.head.appendChild(el);
  });
  let hecho = false;
  const pintar = async () => {
    if (hecho) return; hecho = true;
    await Promise.all([cargar("/lib/leaflet.css", true), cargar("/lib/leaflet.js")]);
    const P = JSON.parse(document.getElementById("puntos").textContent);
    const m = L.map(caja, { scrollWheelZoom: false });
    L.layerGroup([
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Imágenes &copy; Esri, Maxar" }),
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, opacity: 0.8 }),
    ]).addTo(m);
    const b = [];
    for (const p of P) {
      const fav = p.t === "casa" && p.i === 1;
      const html = p.t === "casa" ? (fav ? "★" : p.i) : p.t === "bu" ? "🤿" : p.ico;
      const cls = p.t === "casa" ? (fav ? "pin fav" : "pin") : p.t === "bu" ? "pin bu" : "pin lugar";
      const s = fav ? 46 : 30;
      const mk = L.marker([p.lat, p.lng], { icon: L.divIcon({ className: "", html: `<span class="${cls}">${html}</span>`, iconSize: [s, s], iconAnchor: [s / 2, s / 2] }), zIndexOffset: fav ? 1000 : p.t === "casa" ? 500 : 0, title: p.n }).addTo(m);
      mk.bindTooltip(esc(p.n), { permanent: p.t !== "lugar", direction: fav ? "top" : "right", offset: fav ? [0, -s / 2] : [s / 2, 0], className: "etq" });
      mk.bindPopup(`${p.f ? `<img src="${esc(p.f)}" alt="">` : ""}<b>${esc(p.n)}</b><br>${esc(p.p)}${p.aprox ? "<br><small>Ubicación aproximada</small>" : ""}${p.u ? `<br><a href="${esc(p.u)}"${p.u.startsWith("http") ? ' target="_blank" rel="noopener"' : ""}>${p.t === "casa" ? "Ver la casa y su contacto" : p.t === "bu" ? "Ver contacto" : "Ver más"}</a>` : ""}`, { maxWidth: 260 });
      if (p.t !== "lugar" || p.cerca) b.push([p.lat, p.lng]);
    }
    m.fitBounds(L.latLngBounds(b).pad(0.18));
    m.on("click", () => m.scrollWheelZoom.enable());
  };
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); pintar(); } }, { rootMargin: "400px" });
    io.observe(caja);
  } else pintar();
})();
