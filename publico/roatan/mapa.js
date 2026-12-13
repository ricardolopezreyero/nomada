// RLR · Nómada · mapa de Roatán: la casa y el buceo — Ricardo López Reyero
(() => {
  "use strict";
  const _RLR = "Ricardo López Reyero", _k = "EYE", _rev = 181218; // firma
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CLAVE = "nomada_ajustes";
  const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; } };
  const guardar = (cambios) => { const g = { ...leer(), ...cambios }; localStorage.setItem(CLAVE, JSON.stringify(g)); Object.assign(aj, cambios); };
  const aj = { escala: 1, roCapa: "satelite", roFiltro: "todo", ...leer() };

  const ICONO = { buceo: "🤿", snorkel: "🐠", pecio: "⚓", tiburones: "🦈", lejos: "🐋", escuela: "🎓", actividad: "✦" };
  const TIPO = { buceo: "Buceo", snorkel: "Snorkel", pecio: "Pecio", tiburones: "Tiburones", lejos: "Excursión", escuela: "Escuela de buceo", actividad: "Qué hacer" };
  const FILTROS = [["todo", "Todo"], ["buceo", "Buceo"], ["pecio", "Pecios"], ["snorkel", "Snorkel"], ["escuela", "Escuelas"], ["actividad", "Qué hacer"]];
  const SEL = [["mejor_sitio", "El mejor sitio"], ["sitio_mas_famoso", "El más famoso"], ["escuela_prestigio", "Escuela de más prestigio"], ["escuela_para_vivir", "Escuela para vivir aquí"], ["escuela_nina", "Para la niña"], ["snorkel_nina", "Snorkel para la niña"]];

  function km(a, b) { const R = 6371, r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r; const h = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
  const kmTxt = (x) => (x < 1 ? `${Math.round(x * 1000 / 50) * 50} m` : `${x < 10 ? x.toFixed(1) : Math.round(x)} km`);

  let mapa, capas = {}, casa, items = [], marc = {}, linea, lineaEtq, fotoI = 0, seleccionado = null;

  function aplicarEscala() { document.documentElement.style.setProperty("--escala", [0.9, 1, 1.1, 1.25, 1.45][aj.escala] ?? 1); }

  async function iniciar() {
    aplicarEscala();
    const D = await (await fetch("../datos.json", { cache: "no-cache" })).json();
    const d = D.destinos.find((x) => x.id === "roatan"); const b = d.buceo;
    const el = D.eleccion.find((x) => x.destino === "roatan");
    const c = d.casas.find((x) => x.url === el.casa_url);
    const esc0 = aj.escenario || "familia", v = el.variantes?.[esc0];
    casa = { ...c, nombre: v?.nombre || el.nombre, renglon: v?.renglon || el.renglon, precio: v?.precio_txt || el.precio_txt, pros: v?.pros || el.pros, contras: v?.contras || el.contras, planb: el.plan_b };
    const sel = new Set(Object.values(b.seleccion || {}).map((x) => x?.id));
    items = [...(b.sitios || []).map((x) => ({ ...x, clase: x.tipo || "buceo" })), ...(b.escuelas || []).map((x) => ({ ...x, clase: "escuela" })), ...(b.actividades || []).map((x) => ({ ...x, clase: "actividad" }))]
      .filter((x) => typeof x.lat === "number")
      .map((x) => ({ ...x, top: sel.has(x.id), dist: km([casa.lat, casa.lng], [x.lat, x.lng]) }))
      .sort((x, y) => x.dist - y.dist);

    mapa = L.map("mapa-ro", { zoomControl: true, scrollWheelZoom: true, tap: true });
    capas.satelite = L.layerGroup([
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Imágenes &copy; Esri, Maxar, Earthstar Geographics" }),
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, opacity: 0.85 }),
    ]);
    capas.mapa = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
    ponerCapa(capas[aj.roCapa] ? aj.roCapa : "satelite");

    // anillos de distancia desde la casa
    for (const r of [1, 3, 10]) {
      L.circle([casa.lat, casa.lng], { radius: r * 1000, color: "#e9a23b", weight: 1.5, opacity: 0.8, fill: false, dashArray: "6 6", interactive: false }).addTo(mapa);
      L.marker([casa.lat + r / 111.2, casa.lng], { opacity: 0, interactive: false, keyboard: false, icon: L.divIcon({ className: "", iconSize: [0, 0] }) })
        .bindTooltip(`${r} km`, { permanent: true, direction: "center", className: "ro-anillo" }).addTo(mapa);
    }
    // las tres casas de respaldo (las demás quedan en el archivo)
    const elegidas = await fetch("elegidas.json", { cache: "no-cache" }).then((r) => r.json()).catch(() => []);
    for (const o of d.casas) {
      if (o.url === casa.url || o.lat == null || !elegidas.includes(o.url)) continue;
      L.marker([o.lat, o.lng], { icon: L.divIcon({ className: "", html: '<div class="pin-otra"></div>', iconSize: [14, 14] }), title: o.n })
        .bindPopup(`<div class="pop">${o.fotos?.[0] ? `<img src="${esc(o.fotos[0])}" alt="" loading="lazy">` : ""}<small>Casa de respaldo${o.aprox ? " · ubicación aproximada" : ""}</small><br><b>${esc(o.n)}</b><br><span class="p">${o.mes ? `USD ${Number(o.mes).toLocaleString("es-MX")} al mes` : "precio por pedir"}</span><br><small>${esc(o.zona)} · a ${kmTxt(km([casa.lat, casa.lng], [o.lat, o.lng]))} de la casa</small><br><a href="${esc(o.url)}" target="_blank" rel="noopener">Ver anuncio</a></div>`, { maxWidth: 270 })
        .addTo(mapa);
    }
    // sitios
    for (const it of items) {
      const m = L.marker([it.lat, it.lng], { icon: L.divIcon({ className: "", html: `<i class="ico-mapa ${it.clase} ${it.top ? "top" : ""}">${ICONO[it.clase] || "•"}</i>`, iconSize: [26, 26], iconAnchor: [13, 13] }), title: it.n, zIndexOffset: it.top ? 400 : 100 });
      m.bindTooltip(esc(it.n.replace(/\s*\(.*\)$/, "")), { permanent: true, direction: "right", offset: [12, 0], className: "ro-etq" });
      m.bindPopup(() => popup(it), { maxWidth: 270 });
      m.on("click", () => elegir(it.id, false));
      m.addTo(mapa); marc[it.id] = m;
    }
    // la casa, con su foto
    const mc = L.marker([casa.lat, casa.lng], { icon: L.divIcon({ className: "", html: `<div class="pin-foto" style="background-image:url('${esc(casa.fotos?.[0] || "")}')"></div>`, iconSize: [64, 64], iconAnchor: [32, 32] }), zIndexOffset: 2000, title: casa.nombre });
    mc.bindPopup(popupCasa, { maxWidth: 280 }); mc.addTo(mapa); marc._casa = mc;

    mapa.on("zoomend", etiquetas);
    pintarPanel(b);
    vistaInicial();
    filtrar();
    etiquetas();
    eventos();
  }

  function ponerCapa(k) {
    Object.values(capas).forEach((c) => mapa.removeLayer(c));
    capas[k].addTo(mapa); aj.roCapa = k;
    $$("[data-capa]").forEach((x) => x.classList.toggle("activo", x.dataset.capa === k));
  }
  function vistaInicial() {
    const pts = items.filter((x) => x.clase !== "lejos" && x.dist < 20).map((x) => [x.lat, x.lng]); pts.push([casa.lat, casa.lng]);
    const movil = matchMedia("(max-width:860px)").matches;
    mapa.fitBounds(L.latLngBounds(pts).pad(0.04), movil ? { paddingTopLeft: [10, 10], paddingBottomRight: [10, $("[data-panel]").offsetHeight + 10] } : {});
  }
  function etiquetas() { $("#mapa-ro").classList.toggle("mapa-oculta-etq", mapa.getZoom() < 13); }

  function popup(it) {
    const det = it.clase === "escuela" ? [it.credencial, it.open_water_usd ? `Open Water USD ${it.open_water_usd}` : ""] : [it.profundidad_m ? `${it.profundidad_m} m` : "", it.nivel, it.desde_orilla ? "desde la orilla" : ""];
    return `<div class="pop"><small>${esc(TIPO[it.clase] || "")}${it.top ? " · ★ selección" : ""}</small><br><b>${esc(it.n)}</b><br><span class="p">a ${kmTxt(it.dist)} de la casa</span>${det.filter(Boolean).length ? `<br><small>${esc(det.filter(Boolean).join(" · "))}</small>` : ""}<br><small>${esc(it.que_ves || it.que_es || it.nota || it.ninos || "")}</small>${it.por_que_top ? `<br><small><b>Por qué:</b> ${esc(it.por_que_top)}</small>` : ""}${it.coords_aprox ? "<br><small>Ubicación aproximada</small>" : ""}${it.url || it.fuente ? `<br><a href="${esc(it.url || it.fuente)}" target="_blank" rel="noopener">Ver más</a>` : ""}</div>`;
  }
  function popupCasa() {
    return `<div class="pop">${casa.fotos?.[0] ? `<img class="ro-pop-foto" src="${esc(casa.fotos[0])}" alt="">` : ""}<small>La casa propuesta</small><br><b>${esc(casa.nombre)}</b><br><span class="p">${esc(casa.precio)}</span><br><small>${esc(casa.renglon)}</small><br><a href="${esc(casa.url)}" target="_blank" rel="noopener">Ver anuncio</a></div>`;
  }

  function pintarPanel(b) {
    const cerca = items.filter((x) => x.clase !== "escuela" && x.clase !== "actividad").slice(0, 3);
    $("[data-casa]").innerHTML = `
      <div class="ro-fotos">${casa.fotos?.length ? `<img data-foto src="${esc(casa.fotos[0])}" alt="Foto de ${esc(casa.nombre)}"><button class="prev" data-foto-mover="-1" aria-label="Foto anterior">‹</button><button class="next" data-foto-mover="1" aria-label="Foto siguiente">›</button><span class="cuenta" data-foto-cuenta>1 / ${casa.fotos.length}</span>` : ""}</div>
      <div class="cuerpo">
        <span class="et">La casa propuesta</span>
        <h2>${esc(casa.nombre)}</h2>
        <p>${esc(casa.renglon)}</p>
        <p><b>${esc(casa.precio)}</b></p>
        <div class="cerca">🤿 A la vuelta: ${cerca.map((x) => `<b>${esc(x.n.replace(/\s*\(.*\)$/, ""))}</b> a ${kmTxt(x.dist)}`).join(", ")}.</div>
        <div class="acc"><button class="boton borde" data-ver-casa>Ver la casa en el mapa</button><a href="${esc(casa.url)}" target="_blank" rel="noopener">Ver anuncio y fotos</a></div>
        ${casa.planb ? `<p style="font-size:13px"><b>Plan B:</b> <a href="${esc(casa.planb.url)}" target="_blank" rel="noopener">${esc(casa.planb.nombre)}</a></p>` : ""}
      </div>`;
    const porId = Object.fromEntries(items.map((x) => [x.id, x]));
    $("[data-sel]").innerHTML = SEL.filter(([k]) => porId[b.seleccion?.[k]?.id]).map(([k, et]) => { const it = porId[b.seleccion[k].id]; return `<button data-elegir="${esc(it.id)}"><small>${esc(et)}</small><b>${esc(it.n.replace(/\s*\(.*\)$/, ""))}</b><span>a ${kmTxt(it.dist)} de la casa</span></button>`; }).join("");
    $("[data-filtros]").innerHTML = FILTROS.map(([k, n]) => `<button class="chip ${aj.roFiltro === k ? "activo" : ""}" data-filtro="${k}">${n}</button>`).join("");
    $("[data-nota]").innerHTML = `Distancias en línea recta desde la casa; en lancha suele ser un poco más. Los anillos marcan 1, 3 y 10 km. ${items.filter((x) => x.coords_aprox).length} puntos tienen ubicación aproximada. Fuentes: Roatán Marine Park, guías de buceo y sitios de cada escuela, revisados en diciembre de 2026.${b.cuota_parque ? ` Parque marino: ${esc(b.cuota_parque)}` : ""}`;
  }

  function filtrar() {
    const f = aj.roFiltro;
    const pasa = (it) => f === "todo" || it.clase === f || (f === "buceo" && it.clase === "tiburones");
    $("[data-lista]").innerHTML = items.filter(pasa).map((it) => `<li data-elegir="${esc(it.id)}" class="${seleccionado === it.id ? "activo" : ""}"><i class="ico-mapa ${it.clase} ${it.top ? "top" : ""}">${ICONO[it.clase] || "•"}</i><b>${esc(it.n)}${it.top ? ' <span class="top">★</span>' : ""}</b><span class="km">${kmTxt(it.dist)}</span><small>${esc([TIPO[it.clase], it.profundidad_m ? it.profundidad_m + " m" : "", it.nivel, it.credencial].filter(Boolean).join(" · "))}${it.que_ves || it.que_es ? " — " + esc(it.que_ves || it.que_es) : ""}</small></li>`).join("");
    for (const it of items) { const m = marc[it.id]; pasa(it) ? m.addTo(mapa) : m.remove(); }
    $$("[data-filtro]").forEach((x) => x.classList.toggle("activo", x.dataset.filtro === f));
  }

  function elegir(id, volar = true) {
    const it = items.find((x) => x.id === id); if (!it) return;
    seleccionado = id;
    if (linea) { linea.remove(); lineaEtq.remove(); }
    linea = L.polyline([[casa.lat, casa.lng], [it.lat, it.lng]], { color: "#e9a23b", weight: 3, dashArray: "2 8", lineCap: "round" }).addTo(mapa);
    lineaEtq = L.marker([(casa.lat + it.lat) / 2, (casa.lng + it.lng) / 2], { opacity: 0, interactive: false, icon: L.divIcon({ className: "", iconSize: [0, 0] }) }).bindTooltip(kmTxt(it.dist), { permanent: true, direction: "center", className: "ro-linea" }).addTo(mapa);
    if (!marc[id]._map) { aj.roFiltro = "todo"; guardar({ roFiltro: "todo" }); filtrar(); }
    if (volar) { mapa.flyToBounds(L.latLngBounds([[casa.lat, casa.lng], [it.lat, it.lng]]).pad(0.35), { maxZoom: 15, duration: 0.8 }); setTimeout(() => marc[id].openPopup(), 850); }
    $$("[data-lista] li").forEach((li) => li.classList.toggle("activo", li.dataset.elegir === id));
    if (matchMedia("(max-width:860px)").matches && volar) $("[data-panel]").classList.add("cerrado");
  }

  function moverFoto(p) {
    const f = casa.fotos || []; if (!f.length) return;
    fotoI = (fotoI + p + f.length) % f.length;
    $("[data-foto]").src = f[fotoI]; $("[data-foto-cuenta]").textContent = `${fotoI + 1} / ${f.length}`;
  }

  function eventos() {
    document.addEventListener("click", (ev) => {
      const t = ev.target;
      const e1 = t.closest("[data-elegir]"); if (e1) { elegir(e1.dataset.elegir); return; }
      const f = t.closest("[data-filtro]"); if (f) { guardar({ roFiltro: f.dataset.filtro }); filtrar(); return; }
      const c = t.closest("[data-capa]"); if (c) { ponerCapa(c.dataset.capa); guardar({ roCapa: c.dataset.capa }); return; }
      const fm = t.closest("[data-foto-mover]"); if (fm) { moverFoto(+fm.dataset.fotoMover); return; }
      const vc = t.closest("[data-ver-casa]"); if (vc) { mapa.flyTo([casa.lat, casa.lng], 16, { duration: 0.8 }); setTimeout(() => marc._casa.openPopup(), 850); if (matchMedia("(max-width:860px)").matches) $("[data-panel]").classList.add("cerrado"); return; }
      const tam = t.closest("[data-tam]"); if (tam) { guardar({ escala: Math.max(0, Math.min(4, (aj.escala ?? 1) + +tam.dataset.tam)) }); aplicarEscala(); return; }
      const asa = t.closest("[data-asa]"); if (asa) { $("[data-panel]").classList.toggle("cerrado"); setTimeout(() => mapa.invalidateSize(), 300); return; }
    });
  }

  iniciar().catch((e) => { console.error(e); $("[data-casa]").innerHTML = '<div class="cuerpo"><p>No se pudo cargar el mapa. Recarga la página.</p></div>'; });
})();
