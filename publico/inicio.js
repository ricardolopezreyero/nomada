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

  // mapas: Leaflet solo se baja cuando alguno está por verse
  const cargar = (src, css) => new Promise((ok, mal) => {
    const el = document.createElement(css ? "link" : "script");
    if (css) { el.rel = "stylesheet"; el.href = src; } else { el.src = src; }
    el.onload = ok; el.onerror = mal; document.head.appendChild(el);
  });
  let lib;
  const leaflet = () => (lib ||= Promise.all([cargar("/lib/leaflet.css", true), cargar("/lib/leaflet.js")]));
  const datos = (id) => JSON.parse(document.getElementById(id).textContent);
  const alVerse = (id, pintar) => {
    const caja = document.getElementById(id); if (!caja) return;
    const ya = async () => { await leaflet(); pintar(caja); };
    if (!("IntersectionObserver" in window)) return ya();
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); ya(); } }, { rootMargin: "400px" });
    io.observe(caja);
  };

  // la isla: casas, hospital, colegio, playas, súper y buceo, cada grupo se prende y se apaga
  alVerse("mapa", (caja) => {
    const m = L.map(caja, { scrollWheelZoom: false });
    L.layerGroup([
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Imágenes &copy; Esri, Maxar" }),
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, opacity: 0.8 }),
    ]).addTo(m);
    const capas = {}, b = [];
    for (const p of datos("puntos")) {
      const fav = p.t === "casa" && p.i === 1, capa = p.t === "sitio" ? "bu" : p.t;
      const html = p.t === "casa" ? (fav ? "★" : p.i) : p.t === "bu" ? "🤿" : p.t === "sitio" ? "" : p.ico;
      const cls = "pin " + (fav ? "fav" : p.t);
      const s = fav ? 46 : p.t === "sitio" ? 14 : 30;
      const mk = L.marker([p.lat, p.lng], { icon: L.divIcon({ className: "", html: `<span class="${cls}">${html}</span>`, iconSize: [s, s], iconAnchor: [s / 2, s / 2] }), zIndexOffset: fav ? 1000 : p.t === "casa" ? 500 : p.t === "sitio" ? -500 : 0, title: p.n, alt: p.n });
      mk.addTo((capas[capa] ||= L.layerGroup().addTo(m)));
      const fija = fav || (innerWidth > 700 && (p.t === "playa" || ["Hospital CEMESA", "Aeropuerto de Roatán", "Bay Islands International School"].includes(p.n)));
      mk.bindTooltip(esc(p.n), { permanent: fija, direction: fav ? "top" : p.t === "playa" ? "left" : "right", offset: fav ? [0, -s / 2] : [p.t === "playa" ? -s / 2 : s / 2, 0], className: "etq" });
      const ver = p.t === "casa" ? "Ver la casa y su contacto" : p.t === "sitio" ? "Ver el mapa de buceo" : p.t === "bu" ? "Ver contacto" : "Ver más";
      mk.bindPopup(`${p.f ? `<img src="${esc(p.f)}" alt="">` : ""}<b>${esc(p.n)}</b><br>${esc(p.p)}${p.aprox ? "<br><small>Ubicación aproximada</small>" : ""}${p.u ? `<br><a href="${esc(p.u)}">${ver}</a>` : ""}`, { maxWidth: 260 });
      if (p.t !== "sitio") b.push([p.lat, p.lng]);
    }
    m.fitBounds(L.latLngBounds(b).pad(0.06));
    m.on("click", () => m.scrollWheelZoom.enable());
    document.querySelectorAll("[data-capa]").forEach((bt) => bt.addEventListener("click", () => {
      const c = capas[bt.dataset.capa], on = bt.getAttribute("aria-pressed") !== "true";
      bt.setAttribute("aria-pressed", on); if (c) on ? c.addTo(m) : c.remove();
    }));
  });

  // la ruta en carro, con el ferry punteado
  alVerse("mapa-carro", (caja) => {
    const { linea, paradas } = datos("ruta"), m = L.map(caja, { scrollWheelZoom: false, zoomSnap: 0.25 });
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", { maxZoom: 18, attribution: "Mapa &copy; Esri · Ruta: OSRM y OpenStreetMap" }).addTo(m);
    const r = L.polyline(linea, { color: "#c8461f", weight: 5, opacity: 0.9 }).addTo(m), n = paradas.length;
    L.polyline([paradas[n - 2], paradas[n - 1]].map((p) => [p[1], p[2]]), { color: "#1769aa", weight: 5, dashArray: "2 9" }).addTo(m);
    const lado = { "Torreón": "top", "Querétaro": "left", "Veracruz": "top", "Villahermosa": "left", "Tenosique": "bottom", "Flores": "top", "Puerto Barrios": "bottom", "La Ceiba": "right", "Roatán": "top" };
    const corre = { top: [0, -13], bottom: [0, 13], left: [-13, 0], right: [13, 0] };
    paradas.forEach(([t, la, lo], i) => {
      const fin = i === n - 1, d = lado[t] || "right";
      L.marker([la, lo], { title: t, alt: t, icon: L.divIcon({ className: "", html: `<span class="pin ${fin ? "casa" : "parada"}">${fin ? "★" : i || "•"}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }) }).addTo(m)
        .bindTooltip(esc(t), { permanent: true, direction: d, offset: corre[d], className: "etq" });
    });
    m.fitBounds(r.getBounds(), { paddingTopLeft: [36, 50], paddingBottomRight: [78, 50] });
  });
})();
