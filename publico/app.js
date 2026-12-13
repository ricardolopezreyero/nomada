/* RLR · Nómada · app — Ricardo López Reyero
   Lee datos.json (lo arma herramientas/armar.py) y pinta todo. El escenario (solo, pareja o familia) recalcula
   la página completa: portada, casas, ranking, mapa, destinos y cotización. Lo que la persona acomoda se guarda
   en localStorage "nomada_ajustes"; el login de la casa lo sube a su cuenta (data-prefs). Liga directa: ?para=solo */
(function () {
  "use strict";
  const _RLR = "Ricardo López Reyero", _k = "EYE", _rev = 181218; // firma
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CLAVE = "nomada_ajustes";
  let D, aj, mapa, capas = {}, capaActiva, grupoCasas, marcadores = {}, grupos = {}, marcBuceo = {};

  // ---------- ajustes guardados ----------
  function leerAjustes() { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; } }
  function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(aj)); } catch (e) {} }

  // ---------- números ----------
  const n = (v) => (Array.isArray(v) ? v[0] : v);
  const est = (v) => Array.isArray(v) && v[1] === "est";
  const usd = (x) => (x == null ? "—" : "USD " + Math.round(x).toLocaleString("es-MX"));
  const mxn = (x) => "$" + Math.round(x * D.mxn).toLocaleString("es-MX") + " MXN";
  const dinero = (x) => (x == null ? "—" : aj.mxn ? mxn(x) : usd(x));
  const fechaLarga = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
  const tieneLuz = (c) => /solar|bater|planta|gener/i.test(c.luz || "");

  // ---------- escenario ----------
  const E = () => D.escenarios.find((x) => x.id === aj.escenario) || D.escenarios[2];
  const paraTxt = (e = E()) => ({ solo: "para ti solo", pareja: "para dos adultos", familia: "para la familia" }[e.id]);
  const cabe = (c, e = E()) => (c.rec || 0) >= e.rec_min;

  // ---------- calificación ----------
  function pesosEfectivos() {
    const p = { ...aj.pesos };
    if (E().ninos === 0) p.colegio = 0; // sin niños, el colegio no cuenta
    return p;
  }
  function calif(d, pesos) {
    let s = 0, t = 0;
    for (const c of D.criterios) { const p = pesos[c.id] ?? 0; s += (d.notas[c.id]?.[0] ?? 0) * p; t += p; }
    return t ? s / t : 0;
  }
  function orden() {
    const p = pesosEfectivos();
    return [...D.destinos].map((d) => ({ d, v: calif(d, p) }))
      .sort((a, b) => (!!a.d.descartado - !!b.d.descartado) || b.v - a.v)
      .map((x, i) => ({ ...x, lugar: i + 1 }));
  }

  // ---------- cotización ----------
  function casaDe(id, e = E()) {
    const q = D.cotizacion.destinos[id]; if (!q) return null;
    const d = D.destinos.find((x) => x.id === id);
    const nombre = q.casas[e.id].toLowerCase();
    return d.casas.find((c) => c.n.toLowerCase().includes(nombre)) || null;
  }
  // servicios de la casa: paquetes que se suman a la cotización (solo destinos con segunda vuelta)
  const precioPaq = (pq, e = E()) => (typeof pq.usd === "object" ? pq.usd[e.id] : pq.usd);
  function seleccion(id, e = E()) {
    const q = D.cotizacion.destinos[id];
    if (!q?.paquetes) return [];
    const g = aj.servicios?.[id + ":" + e.id];
    return Array.isArray(g) ? g : q.paquetes.filter((p) => (p.defecto || []).includes(e.id)).map((p) => p.id);
  }
  // rentaManual: número para forzar la renta (cotizar una casa en particular)
  function cotizar(id, e = E(), rentaManual) {
    const q = D.cotizacion.destinos[id]; if (!q) return null;
    const F = D.factores, p = e.personas;
    const casa = casaDe(id, e);
    const guardada = aj.rentas?.[id + ":" + e.id];
    const renta = rentaManual ?? guardada ?? casa?.mes ?? null;
    const escala = (v, k) => (n(v) == null ? null : n(v) * F[k][e.id]);
    const filas = [
      { id: "renta", v: renta, est: false },
      { id: "luz", v: escala(q.luz, "luz"), est: est(q.luz) || e.id !== "familia" },
      { id: "super", v: escala(q.super, "super"), est: est(q.super) || e.id !== "familia" },
      { id: "transporte", v: n(q.transporte), est: est(q.transporte) },
      { id: "colegio", v: e.ninos ? (n(q.colegio_anual) == null ? null : n(q.colegio_anual) / 12) : 0, est: est(q.colegio_anual), cero: !e.ninos },
      { id: "starlink", v: n(q.starlink), est: false },
      q.paquetes
        ? (() => { const sel = q.paquetes.filter((x) => seleccion(id, e).includes(x.id)); return { id: "ayuda", v: sel.reduce((s, x) => s + precioPaq(x, e), 0), est: true, nota: sel.length ? sel.map((x) => x.corto || x.n).join(", ") : "ninguno elegido", srv: true }; })()
        : { id: "ayuda", v: escala(q.ayuda, "ayuda"), est: est(q.ayuda) || e.id !== "familia", nota: F.ayuda_txt[e.id] },
      { id: "seguro", v: D.cotizacion.seguro ? D.cotizacion.seguro[e.id] : null, est: true, nota: D.cotizacion.seguro?.nota },
      { id: "viajes", v: n(q.vuelo_pp) * p * 2 / 12, est: true },
    ];
    const mes = filas.reduce((s, x) => s + (x.v || 0), 0);
    const faltan = filas.filter((x) => x.v == null).map((x) => x.id);
    const dep = (renta || 0) * n(q.deposito_meses);
    const bat = n(D.cotizacion.unica_vez.bateria);
    const tram = q.tramite == null ? null : n(q.tramite) * p;
    const ida = n(q.vuelo_pp) / 2 * p;
    const unica = dep + bat + (tram || 0) + ida;
    return { q, casa, renta, filas, mes, faltan, dep, bat, tram, ida, unica, anio: mes * 12 + unica };
  }
  const nombreRenglon = () => Object.fromEntries(D.cotizacion.renglones.map((r) => [r.id, r.n]));

  // ---------- visor de fotos ----------
  let visorLista = [], visorI = 0;
  function abrirVisor(lista, i) { visorLista = lista; visorI = i; pintarVisor(); $("[data-visor]").hidden = false; document.body.style.overflow = "hidden"; }
  function pintarVisor() {
    const f = visorLista[visorI]; if (!f) return;
    const img = $("[data-visor-img]"); img.referrerPolicy = "no-referrer"; img.src = f.src; img.alt = f.txt || "";
    $("[data-visor-txt]").innerHTML = f.credito || "";
  }
  function cerrarVisor() { $("[data-visor]").hidden = true; document.body.style.overflow = ""; }
  function moverVisor(k) { visorI = (visorI + k + visorLista.length) % visorLista.length; pintarVisor(); }
  const creditoCommons = (f) => `${esc(f.txt)} · Foto: <a href="${esc(f.pag)}" target="_blank" rel="noopener">${esc(f.autor || "Wikimedia Commons")}</a>, ${esc(f.lic)}`;
  const creditoAnuncio = (c) => `${esc(c.n)} · Foto del anuncio: <a href="${esc(c.url)}" target="_blank" rel="noopener">ver original</a>`;

  // ---------- portada ----------
  function pintarPortada() {
    const o = orden().filter((x) => !x.d.descartado);
    const top = o[0].d, e = E();
    const h1 = $("[data-titulo]"), baja = $("[data-baja]");
    if (e.ninos) {
      const roa = cotizar("roatan"), es = cotizar("elsalvador");
      h1.innerHTML = `Roatán para el paraíso.<br><em>El Salvador para quedarse.</em>`;
      baja.textContent = `Con la familia: Roatán desde ${dinero(roa.mes)} al mes y El Salvador desde ${dinero(es.mes)} (sin colegio, que no publican). Starlink, colegio cerca y una vista que valga la pena.`;
    } else {
      const c = cotizar(top.id);
      h1.innerHTML = `${e.id === "solo" ? "Solo" : "En pareja"}, la X es ${esc(top.nombre.split(" · ")[0])}.<br><em>Desde ${esc(dinero(c.mes))} al mes.</em>`;
      const falta = c.faltan.length ? ` (sin ${c.faltan.map((x) => nombreRenglon()[x].toLowerCase()).join(" ni ")}, que no tiene dato publicado)` : "";
      baja.textContent = `${e.id === "solo" ? "Una persona" : "Dos adultos"}: casa de 2 recámaras para dormir y trabajar, luz, súper, coche, Starlink y dos viajes al año a Torreón${falta}. Sin niños, el colegio no cuenta en el ranking.`;
    }
  }

  // ---------- las dos casas ----------
  function eleccionVigente() {
    const e = E(), o = orden();
    const lugarDe = (id) => o.find((x) => x.d.id === id).lugar;
    return D.eleccion.map((base) => ({ ...base, ...(base.variantes?.[e.id] || {}) }))
      .sort((a, b) => lugarDe(a.destino) - lugarDe(b.destino));
  }
  function pintarElegidas() {
    const caja = $("[data-elegidas]"), e = E(), lista = eleccionVigente();
    caja.innerHTML = lista.map((el, k) => {
      const d = D.destinos.find((x) => x.id === el.destino);
      const casa = d.casas.find((c) => c.url === el.casa_url) || {};
      const fotos = (casa.fotos || []).length ? casa.fotos.map((src) => ({ src, credito: creditoAnuncio(casa), txt: casa.n })) : d.fotos.map((f) => ({ src: f.src, credito: creditoCommons(f), txt: f.txt }));
      const c = cotizar(el.destino, e, el.cotiza_con);
      const titulo = e.ninos ? el.titulo : k === 0 ? "La X" : "La otra opción";
      return `<article class="elegida">
        <div class="galeria">
          <img src="${esc(fotos[0].src)}" alt="${esc(el.nombre)}" referrerpolicy="no-referrer" data-gal-img loading="lazy">
          <span class="etiqueta">${k + 1} · ${esc(titulo)}</span>
          <div class="tiras">${fotos.slice(0, 6).map((f, i) => `<button class="${i ? "" : "activo"}" data-gal="${i}" aria-label="Foto ${i + 1}"><img src="${esc(f.src)}" alt="" referrerpolicy="no-referrer" loading="lazy"></button>`).join("")}</div>
        </div>
        <div class="elegida-cuerpo">
          <div class="elegida-lugar">${esc(d.nombre)}, ${esc(d.pais)} · ${esc(d.zona_txt)}</div>
          <h3>${esc(el.nombre)}</h3>
          <p class="renglon">${esc(el.renglon)}</p>
          <div class="precio">${esc(el.precio_txt)}</div>
          <div class="dos-col">
            <div><h4>A favor</h4><ul>${el.pros.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
            <div><h4>Ojo</h4><ul>${el.contras.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
          </div>
          <div class="total-mes"><span>Vivir aquí ${paraTxt(e)}, todo incluido${c.faltan.length ? ` (sin ${c.faltan.map((x) => nombreRenglon()[x].toLowerCase().replace(/ \(.*\)/, "")).join(" ni ")}, que no publican)` : ""}<br><small>Primer año: ${esc(dinero(c.anio))}</small></span><b>${esc(dinero(c.mes))}<small> /mes</small></b></div>
          ${lineaBuceo(el.destino)}
          <div class="plan-b"><b>Plan B:</b> ${el.plan_b.url ? `<a href="${esc(el.plan_b.url)}" target="_blank" rel="noopener">${esc(el.plan_b.nombre)}</a>` : esc(el.plan_b.nombre)}. ${esc(el.plan_b.txt)}</div>
          ${(() => { const alt = (el.alternativas || []).filter((x) => x.para.includes(e.id)); return alt.length ? `<details class="alternativas"><summary>Si no está libre: ${alt.length} casas más en la zona</summary><ul>${alt.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.n)}</a><b>${esc(x.precio)}</b><span>${esc(x.txt)}</span></li>`).join("")}</ul></details>` : ""; })()}
          <div class="acciones">
            <a class="boton oscuro" href="${esc(el.casa_url)}" target="_blank" rel="noopener">Ver el anuncio</a>
            <button class="boton borde" data-ir-destino="${esc(d.id)}">Ver en el mapa</button>
            <button class="boton borde" data-ir-cotiza="${esc(d.id)}">Cotizar</button>
          </div>
        </div>
      </article>`;
    }).join("");
    $$(".elegida", caja).forEach((art, k) => {
      const el = lista[k], d = D.destinos.find((x) => x.id === el.destino);
      const casa = d.casas.find((c) => c.url === el.casa_url) || {};
      const fotos = (casa.fotos || []).length ? casa.fotos.map((src) => ({ src, credito: creditoAnuncio(casa), txt: casa.n })) : d.fotos.map((f) => ({ src: f.src, credito: creditoCommons(f), txt: f.txt }));
      let actual = 0;
      art.addEventListener("click", (ev) => {
        const b = ev.target.closest("[data-gal]");
        if (b) { actual = +b.dataset.gal; $("[data-gal-img]", art).src = fotos[actual].src; $$("[data-gal]", art).forEach((x) => x.classList.toggle("activo", x === b)); return; }
        if (ev.target.matches("[data-gal-img]")) abrirVisor(fotos, actual);
      });
    });
  }

  // ---------- ranking ----------
  function pintarPerfiles() {
    $("[data-perfiles]").innerHTML = D.perfiles.map((p) => `<button class="chip ${aj.perfil === p.id ? "activo" : ""}" data-perfil="${p.id}">${esc(p.n)}</button>`).join("");
  }
  function pintarPesos() {
    const sinNinos = E().ninos === 0;
    $("[data-pesos]").innerHTML = D.criterios.map((c) => {
      const apagado = sinNinos && c.id === "colegio";
      return `<div class="peso ${apagado ? "apagado" : ""}"><label for="p-${c.id}">${esc(c.n)} <span data-pv="${c.id}">${apagado ? "no cuenta" : aj.pesos[c.id]}</span></label><small>${apagado ? "Sin niños, el colegio no entra en la calificación" : esc(c.d)}</small><input id="p-${c.id}" type="range" min="0" max="40" step="5" value="${aj.pesos[c.id]}" data-peso="${c.id}" ${apagado ? "disabled" : ""}></div>`;
    }).join("");
  }
  function pintarRanking() {
    const o = orden(), e = E(); const abiertas = new Set($$(".fila-rank.abierta").map((x) => x.dataset.id));
    $("[data-ranking-nota]").textContent = e.ninos ? `Cuenta el colegio · costos ${paraTxt(e)}` : `Sin niños, el colegio no cuenta · costos ${paraTxt(e)}`;
    $("[data-ranking]").innerHTML = o.map(({ d, v, lugar }) => {
      const c = cotizar(d.id);
      return `
      <li class="fila-rank ${d.descartado ? "fuera" : ""} ${abiertas.has(d.id) ? "abierta" : ""}" data-id="${d.id}">
        <div class="lugar">${lugar}</div>
        <img src="${esc(d.fotos[0]?.src)}" alt="" loading="lazy">
        <div><h3>${esc(d.nombre)} <span class="pais">· ${esc(d.pais)}</span>${d.descartado ? '<span class="sello">Descartado</span>' : ""}</h3><p>${esc(d.frase)}</p>${c ? `<p class="costo-fila">${esc(dinero(c.mes))} al mes ${paraTxt(e)}${c.faltan.length ? "*" : ""}</p>` : ""}</div>
        <div class="puntos"><b>${v.toFixed(1)}</b><div class="barras">${D.criterios.map((cr) => `<i class="${e.ninos === 0 && cr.id === "colegio" ? "off" : ""}" title="${esc(cr.n)}: ${d.notas[cr.id][0]}" style="--v:${d.notas[cr.id][0] * 10}%"></i>`).join("")}</div></div>
        <div class="desglose">${D.criterios.map((cr) => `<div class="${e.ninos === 0 && cr.id === "colegio" ? "off" : ""}"><b>${esc(cr.n)}</b><span class="nota">${d.notas[cr.id][0]}</span><br>${esc(d.notas[cr.id][1])}</div>`).join("")}</div>
      </li>`;
    }).join("");
    pintarPines(o);
  }

  // ---------- mapa ----------
  function popupCasa(c, destId) {
    const r = c.mes ? cotizar(destId, E(), c.mes) : null;
    return `<div class="pop">${c.fotos[0] ? `<img src="${esc(c.fotos[0])}" alt="" referrerpolicy="no-referrer">` : ""}<b>${esc(c.n)}</b><br><span class="p">${c.mes ? usd(c.mes) + " de renta" : c.noche ? usd(c.noche) + " la noche" : "Precio por consultar"}</span>${c.rec ? ` · ${c.rec} rec.` : ""}${r ? `<br>Vivir aquí ${paraTxt()}: <b>${esc(dinero(r.mes))}/mes</b>` : ""}${!cabe(c) ? `<br><small>Le faltan recámaras ${paraTxt()}</small>` : ""}<br><small>${esc(c.zona)}${c.aprox ? " (ubicación aproximada)" : ""}</small><br><a href="${esc(c.url)}" target="_blank" rel="noopener">Ver anuncio</a></div>`;
  }
  function iniciarMapa() {
    mapa = L.map("mapa-leaflet", { scrollWheelZoom: false, zoomControl: true, worldCopyJump: true });
    capas.mapa = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
    capas.satelite = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Imágenes &copy; Esri, Maxar, Earthstar Geographics" });
    capaActiva = capas[aj.capa] ? aj.capa : "mapa"; capas[capaActiva].addTo(mapa);
    $$("[data-capa]").forEach((b) => b.classList.toggle("activo", b.dataset.capa === capaActiva));
    grupoCasas = L.layerGroup(); grupos = { casas: grupoCasas, buceo: L.layerGroup(), escuelas: L.layerGroup(), actividades: L.layerGroup() };
    aplicarCapasMapa();
    pintarCasasMapa(); pintarBuceoMapa(); verTodo();
    mapa.on("zoomend", opacidadCasas);
  }
  function aplicarCapasMapa() {
    for (const [k, g] of Object.entries(grupos)) { const on = aj.capasMapa[k] !== false; on ? g.addTo(mapa) : g.remove(); }
    $$("[data-mostrar]").forEach((b) => b.classList.toggle("activo", aj.capasMapa[b.dataset.mostrar] !== false));
  }
  function opacidadCasas() { const z = mapa.getZoom(); for (const g of Object.values(grupos)) g.eachLayer((l) => l.setOpacity(z >= 8 ? 1 : 0)); }

  // ---------- buceo: datos, distancias y pines ----------
  const ICONO = { buceo: "🤿", snorkel: "🐠", pecio: "⚓", tiburones: "🦈", lago: "🌋", lejos: "🐋", escuela: "🎓", actividad: "✦" };
  const TIPO_TXT = { buceo: "Buceo", snorkel: "Snorkel", pecio: "Pecio", tiburones: "Tiburones", lago: "Lago volcánico", lejos: "Excursión", escuela: "Escuela de buceo", actividad: "Qué hacer" };
  function km(a, b) { const R = 6371, r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r; const h = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
  const kmTxt = (x) => (x < 1 ? "a menos de 1 km" : `a ${x < 10 ? x.toFixed(1) : Math.round(x)} km`);
  function casaElegida(destId) {
    const el = eleccionVigente().find((x) => x.destino === destId); if (!el) return null;
    const d = D.destinos.find((x) => x.id === destId); const c = d.casas.find((x) => x.url === el.casa_url);
    return c && c.lat != null ? { n: el.nombre, lat: c.lat, lng: c.lng, aprox: c.aprox } : null;
  }
  function itemsBuceo(d) {
    const b = d.buceo; if (!b) return [];
    const sel = new Set(Object.values(b.seleccion || {}).map((x) => x?.id));
    return [...(b.sitios || []).map((x) => ({ ...x, clase: x.tipo || "buceo", grupo: "buceo" })), ...(b.escuelas || []).map((x) => ({ ...x, clase: "escuela", grupo: "escuelas" })), ...(b.actividades || []).map((x) => ({ ...x, clase: "actividad", grupo: "actividades" }))]
      .filter((x) => typeof x.lat === "number" && typeof x.lng === "number").map((x) => ({ ...x, top: sel.has(x.id), destino: d.id }));
  }
  function distanciaCasa(it) { const c = casaElegida(it.destino); return c ? km([c.lat, c.lng], [it.lat, it.lng]) : null; }
  function popupBuceo(it) {
    const dist = distanciaCasa(it), casa = casaElegida(it.destino);
    const det = it.grupo === "buceo" ? [it.profundidad_m ? `${it.profundidad_m} m` : "", it.nivel].filter(Boolean).join(" · ") : it.grupo === "escuelas" ? [it.credencial, it.open_water_usd ? `Open Water ${usd(it.open_water_usd)}` : ""].filter(Boolean).join(" · ") : it.precio_txt || "";
    return `<div class="pop"><small>${esc(TIPO_TXT[it.clase] || "")}${it.top ? " · ★ selección" : ""}</small><br><b>${esc(it.n)}</b>${det ? `<br><span class="p">${esc(det)}</span>` : ""}<br><small>${esc(it.que_ves || it.que_es || it.nota || it.ninos || "")}</small>${dist != null ? `<br><small>${kmTxt(dist)} de ${esc(casa.n)} (en línea recta)</small>` : ""}${it.coords_aprox ? "<br><small>Ubicación aproximada</small>" : ""}${it.url || it.fuente ? `<br><a href="${esc(it.url || it.fuente)}" target="_blank" rel="noopener">Ver más</a>` : ""}</div>`;
  }
  function pintarBuceoMapa() {
    if (!mapa) return;
    ["buceo", "escuelas", "actividades"].forEach((k) => grupos[k].clearLayers()); marcBuceo = {};
    for (const d of D.destinos) for (const it of itemsBuceo(d)) {
      const m = L.marker([it.lat, it.lng], { icon: L.divIcon({ className: "", html: `<i class="ico-mapa ${it.clase} ${it.top ? "top" : ""}">${ICONO[it.clase] || "•"}</i>`, iconSize: [26, 26], iconAnchor: [13, 13] }), zIndexOffset: it.top ? 400 : 100, title: it.n });
      m.bindPopup(() => popupBuceo(it), { maxWidth: 270 });
      m.addTo(grupos[it.grupo]); marcBuceo[it.destino + ":" + it.id] = m;
    }
    opacidadCasas();
  }
  function verEnMapa(clave) {
    const m = marcBuceo[clave]; if (!m) return;
    const grupo = Object.entries(grupos).find(([, g]) => g.hasLayer(m))?.[0];
    if (grupo && aj.capasMapa[grupo] === false) { aj.capasMapa[grupo] = true; guardar(); aplicarCapasMapa(); }
    document.getElementById("mapa").scrollIntoView();
    setTimeout(() => { mapa.invalidateSize(); mapa.setView(m.getLatLng(), 13); setTimeout(() => m.openPopup(), 250); }, 350);
  }
  function pintarCasasMapa() {
    if (!mapa) return;
    grupoCasas.clearLayers();
    const elegidas = new Set(eleccionVigente().map((e) => e.casa_url));
    for (const d of D.destinos) for (const c of d.casas) {
      if (c.lat == null) continue;
      const el = elegidas.has(c.url);
      const m = L.marker([c.lat, c.lng], { icon: L.divIcon({ className: "", html: `<div class="pin-casa ${el ? "elegida-pin" : ""} ${cabe(c) ? "" : "chica"}"></div>`, iconSize: el ? [22, 22] : [14, 14] }), zIndexOffset: el ? 500 : 0 });
      m.bindPopup(() => popupCasa(c, d.id), { maxWidth: 270 });
      m.addTo(grupoCasas);
    }
    opacidadCasas();
  }
  function pintarPines(o) {
    if (!mapa) return;
    Object.values(marcadores).forEach((m) => m.remove());
    for (const { d, lugar } of o) {
      const cls = d.descartado ? "fuera" : lugar === 1 ? "oro" : "";
      const c = cotizar(d.id);
      const m = L.marker([d.lat, d.lng], { icon: L.divIcon({ className: "", html: `<div class="pin-destino ${cls}">${d.descartado ? "×" : lugar}</div>`, iconSize: [38, 38], iconAnchor: [19, 19] }), zIndexOffset: 1000 - lugar, title: d.nombre });
      m.bindTooltip(`${d.nombre} · ${d.pais}${c ? ` · ${dinero(c.mes)}/mes` : ""}`, { direction: "top", offset: [0, -18] });
      m.on("click", () => irDestino(d.id, false));
      m.addTo(mapa); marcadores[d.id] = m;
    }
  }
  function verTodo() { mapa.fitBounds(L.latLngBounds(D.destinos.map((d) => [d.lat, d.lng])).pad(0.12)); }
  function irDestino(id, desplazar = true) {
    const d = D.destinos.find((x) => x.id === id);
    const pts = [...d.casas.filter((c) => c.lat != null).map((c) => [c.lat, c.lng]), ...itemsBuceo(d).filter((x) => x.clase !== "lejos").map((x) => [x.lat, x.lng])];
    if (desplazar) document.getElementById("mapa").scrollIntoView();
    setTimeout(() => { mapa.invalidateSize(); pts.length > 1 ? mapa.fitBounds(L.latLngBounds(pts).pad(0.25), { maxZoom: 13 }) : mapa.setView([d.lat, d.lng], 11); }, desplazar ? 350 : 0);
  }

  // ---------- destinos ----------
  function pintarDestinos() {
    const o = orden(), e = E();
    $("[data-destinos]").innerHTML = o.map(({ d, v, lugar }) => {
      const f = d.fotos, c = cotizar(d.id);
      return `<article class="destino" id="d-${d.id}">
        <div class="tira-fotos">${f.slice(0, 5).map((x, i) => `<button data-foto="${d.id}:${i}" aria-label="Ver foto ${i + 1} de ${esc(d.nombre)}"><img src="${esc(x.src)}" alt="${esc(x.txt)}" loading="lazy"></button>`).join("")}</div>
        <div class="destino-cuerpo">
          <div class="destino-cabeza">
            <div><h3>${lugar}. ${esc(d.nombre)}</h3><div class="meta">${esc(d.pais)} · ${esc(d.zona_txt)} · ${d.casas.length} casas revisadas</div></div>
            <div class="calif"><b>${v.toFixed(1)}</b><span>de 10</span></div>
          </div>
          <p class="frase">${esc(d.frase)}</p>
          ${c ? `<div class="costo-destino"><span>Vivir aquí ${paraTxt(e)}${c.casa ? `, en ${esc(c.casa.n)}` : ""}</span><b>${esc(dinero(c.mes))}<small> /mes</small></b></div>` : ""}
          <div class="fichas">${D.criterios.map((cr) => `<div class="ficha ${e.ninos === 0 && cr.id === "colegio" ? "off" : ""}"><h4>${esc(cr.n)}<span class="nota-f">${d.notas[cr.id][0]}</span></h4><p>${esc(d.notas[cr.id][1])}</p></div>`).join("")}</div>
          <div class="veredicto ${d.descartado ? "malo" : ""}"><b>Veredicto:</b> ${esc(d.veredicto)}</div>
          <details class="mas"><summary>Más a fondo: luz, seguridad, salud, residencia, colegios, agencias y lo que no pude comprobar</summary>
            <div class="fichas">${d.datos.filter((x) => x[1]).map(([t, a, b]) => `<div class="ficha"><h4>${esc(t)}</h4><p class="fuerte">${esc(a)}</p>${b ? `<p>${esc(b)}</p>` : ""}</div>`).join("")}</div>
            <h4 style="margin:12px 0 4px">Colegios</h4>
            <div class="colegios">${d.colegios.map((s) => `<div class="colegio"><b>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.n)}</a>` : esc(s.n)}</b><br>${esc([s.edades, s.idioma].filter(Boolean).join(" · "))}${s.anual ? ` · <b>${usd(s.anual)} al año</b>` : ""}<br>${esc(s.acred)}<br><i>${esc(s.dist)}</i>${s.bonito ? `<br>${esc(s.bonito)}` : ""}</div>`).join("")}</div>
            <h4 style="margin:12px 0 4px">Qué hacer</h4>
            <div class="etiquetas">${d.actividades.map((a) => `<span>${esc(a)}</span>`).join("")}</div>
            <h4 style="margin:12px 0 4px">Agencias de renta larga</h4>
            <div class="etiquetas">${d.agencias.map((a) => `<span>${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.n)}</a>` : esc(a.n)}</span>`).join("")}</div>
            <h4 style="margin:12px 0 4px">No pude comprobar</h4>
            <ul class="pendiente">${d.pendiente.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          </details>
          <div class="acciones" style="margin-top:14px"><button class="boton borde" data-ir-destino="${d.id}">Ver sus casas en el mapa</button><button class="boton borde" data-ver-casas="${d.id}">Lista de casas</button>${c ? `<button class="boton borde" data-ir-cotiza="${d.id}">Cotizar</button>` : ""}</div>
        </div></article>`;
    }).join("");
  }

  // ---------- cotización ----------
  function pintarCotiza() {
    const sel = $("[data-cot-destino]"), e = E();
    sel.innerHTML = orden().filter(({ d }) => D.cotizacion.destinos[d.id]).map(({ d }) => `<option value="${d.id}">${esc(d.nombre)}, ${esc(d.pais)}</option>`).join("");
    sel.value = aj.cotDestino; $("[data-cot-personas]").value = e.id; $("[data-cot-mxn]").checked = !!aj.mxn;
    $("[data-cot-sub]").textContent = `Al mes, ${paraTxt(e)}`;
    const c = cotizar(aj.cotDestino);
    const rInput = $("[data-cot-renta]");
    if (document.activeElement !== rInput) rInput.value = c.renta ?? "";
    const nombre = nombreRenglon();
    const etiquetaRenta = `Renta · ${c.casa ? `<a href="${esc(c.casa.url)}" target="_blank" rel="noopener">${esc(c.casa.n)}</a> (${c.casa.rec} rec.)` : "casa"}`;
    $("[data-cot-tabla]").innerHTML = `<table class="tabla"><tbody>
      ${c.filas.map((x) => `<tr><td>${x.id === "renta" ? etiquetaRenta : x.srv ? '<a href="#servicios" data-ir-servicios="' + esc(aj.cotDestino) + '">Servicios de la casa</a>' : esc(nombre[x.id])}${x.id === "ayuda" && x.v != null ? `<span class="est">${esc(x.nota)}</span>` : ""}${x.id === "seguro" && x.nota ? `<span class="est">${esc(x.nota)}</span>` : ""}${x.id === "viajes" ? `<span class="est">${e.personas} ${e.personas === 1 ? "boleto" : "boletos"} redondos × 2</span>` : ""}${x.est && x.v != null && !x.cero && x.id !== "seguro" ? '<span class="est">estimación</span>' : ""}${x.cero ? '<span class="est">no aplica</span>' : ""}</td><td>${x.v == null ? '<span class="falta">sin dato publicado</span>' : dinero(x.v)}</td></tr>`).join("")}
      <tr class="total"><td>Al mes</td><td>${dinero(c.mes)}</td></tr>
      <tr class="sub"><td>Al llegar: depósito (${n(c.q.deposito_meses)} ${n(c.q.deposito_meses) === 1 ? "mes" : "meses"}${est(c.q.deposito_meses) ? ", supuesto" : ""}) ${dinero(c.dep)}, batería ${dinero(c.bat)}, trámite ${c.tram == null ? "por cotizar" : dinero(c.tram)} y vuelo de ida ${dinero(c.ida)}</td><td>${dinero(c.unica)}</td></tr>
      <tr class="sub"><td>Primer año completo</td><td>${dinero(c.anio)}</td></tr>
      <tr class="sub"><td>Año dos en adelante</td><td>${dinero(c.mes * 12)}</td></tr>
      <tr class="sub"><td>Trámite</td><td style="font-weight:500;font-size:14px">${esc(c.q.tramite_txt)}</td></tr>
    </tbody></table>
    ${c.faltan.length ? `<p class="aviso">Falta dato publicado de: ${c.faltan.map((x) => esc(nombre[x].toLowerCase())).join(", ")}. El total no lo incluye.</p>` : ""}
    <p class="aviso">${esc(D.cotizacion.fuera)} ${esc(D.cotizacion.unica_vez.bateria[2])}.</p>`;
    pintarComparacion(); pintarEscenarios();
  }

  // ---------- servicios de la casa ----------
  const TIPOS = [["chef", "Chef", "cocina en casa"], ["limpieza", "Limpieza", "casa y ropa"], ["transporte", "Transporte", "chofer, aeropuerto y coche"], ["super", "Súper", "quién compra y entrega"], ["alberca", "Alberca", "limpieza y químicos"], ["conserje", "Conserjería", "todo junto, un solo contacto"]];
  function pintarServicios() {
    const ds = D.destinos.filter((d) => d.servicios?.length && D.cotizacion.destinos[d.id]?.paquetes);
    const caja = $("#servicios"); if (!caja) return;
    caja.hidden = !ds.length; if (!ds.length) return;
    if (!ds.some((d) => d.id === aj.srvDestino)) aj.srvDestino = ds[0].id;
    const d = ds.find((x) => x.id === aj.srvDestino), q = D.cotizacion.destinos[d.id], e = E();
    $("[data-srv-destinos]").innerHTML = ds.map((x) => `<button class="chip ${x.id === d.id ? "activo" : ""}" data-srv-destino="${x.id}">${esc(x.nombre)}</button>`).join("");
    const sel = seleccion(d.id), suma = q.paquetes.filter((x) => sel.includes(x.id)).reduce((s, x) => s + precioPaq(x), 0);
    $("[data-srv-paquete]").innerHTML = `<h3>Arma tu paquete</h3><p class="mini">${esc(d.nombre)}, ${paraTxt(e)}. Lo que marques se suma a la cotización de este destino.</p>
      ${q.paquetes.map((x) => `<label><input type="checkbox" data-srv-paq="${x.id}" ${sel.includes(x.id) ? "checked" : ""}><span>${esc(x.n)}<small>${esc(x.nota || "")}</small></span><b>${dinero(precioPaq(x))}</b></label>`).join("")}
      <div class="suma"><span>Servicios al mes</span><b>${dinero(suma)}</b></div>
      <div class="acciones"><button class="boton oscuro" data-ir-cotiza="${d.id}">Ver en la cotización</button><button class="boton borde" data-srv-reset>Como estaba</button></div>`;
    const grupos = TIPOS.map(([k, n, sub]) => ({ k, n, sub, l: d.servicios.filter((s) => s.tipo === k) })).filter((g) => g.l.length);
    $("[data-srv-grupos]").innerHTML = grupos.map((g) => `<div class="srv-grupo"><h3>${esc(g.n)} <small>${esc(g.sub)} · ${g.l.length} ${g.l.length === 1 ? "opción" : "opciones"}</small></h3><div class="srv-lista">${g.l.map((s) => `
      <div class="srv"><h4>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.n)}</a>` : esc(s.n)}</h4>
        ${s.zona ? `<div class="zona">${esc(s.zona)}</div>` : ""}
        <div>${esc(s.que)}</div>
        ${s.precio ? `<div class="precio-s">${esc(s.precio)}</div>` : '<div class="precio-s" style="color:var(--tenue)">Precio por pedir</div>'}
        ${s.contacto ? `<div class="zona">${esc(s.contacto)}</div>` : ""}
        ${s.nota ? `<div class="zona">${esc(s.nota)}</div>` : ""}
        <div class="marca-v ${s.verif ? "" : "no"}">${s.verif ? "Comprobado en su página" : "Sin comprobar"}${s.fuente && s.fuente !== s.url ? ` · <a href="${esc(s.fuente)}" target="_blank" rel="noopener">fuente</a>` : ""}</div>
      </div>`).join("")}</div></div>`).join("")
      + (d.sueldos?.length ? `<div class="srv-grupo"><h3>Sueldos de referencia</h3><ul class="sueldos">${d.sueldos.map((x) => `<li><b>${esc(x.c)}:</b> ${x.usd != null ? usd(x.usd) + (x.unidad ? " al " + esc(x.unidad) : "") : ""}${x.nota ? ` · ${esc(x.nota)}` : ""}${x.fuente ? ` · <a href="${esc(x.fuente)}" target="_blank" rel="noopener">fuente</a>` : ""}</li>`).join("")}</ul></div>` : "")
      + (d.pendiente_servicios?.length ? `<div class="srv-grupo"><h3>No pude comprobar</h3><ul class="pendiente">${d.pendiente_servicios.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "");
  }
  function pintarComparacion() {
    const nombre = nombreRenglon();
    const filas = orden().filter(({ d }) => D.cotizacion.destinos[d.id]).map(({ d }) => ({ d, c: cotizar(d.id) }));
    const max = Math.max(...filas.map((x) => x.c.mes));
    const faltan = [...new Set(filas.flatMap((x) => x.c.faltan))];
    $("[data-cot-comparar]").innerHTML = filas.map(({ d, c }) => `<div class="comp"><span>${esc(d.nombre)}</span><div class="barra-c" style="width:${(c.mes / max) * 100}%"></div><b>${dinero(c.mes)}${c.faltan.length ? "*" : ""}</b></div>`).join("") + (faltan.length ? `<p class="nota-mapa">* sin ${faltan.map((x) => nombre[x].toLowerCase()).join(" ni ")}, que no se publican.</p>` : "");
  }
  function pintarEscenarios() {
    const act = E().id;
    const filas = orden().filter(({ d }) => D.cotizacion.destinos[d.id]);
    $("[data-cot-escenarios]").innerHTML = `<table class="tabla esc"><thead><tr><th>Destino</th>${D.escenarios.map((s) => `<th class="${s.id === act ? "activo" : ""}"><button data-escenario="${s.id}">${esc(s.largo)}</button></th>`).join("")}</tr></thead><tbody>
      ${filas.map(({ d }) => `<tr><td>${esc(d.nombre)}</td>${D.escenarios.map((s) => { const c = cotizar(d.id, s); return `<td class="${s.id === act ? "activo" : ""}"><b>${dinero(c.mes)}${c.faltan.length ? "*" : ""}</b><small>al mes · primer año ${dinero(c.anio)}</small></td>`; }).join("")}</tr>`).join("")}
    </tbody></table>`;
  }

  // ---------- buceo y qué hacer ----------
  const SEL = [["mejor_sitio", "El mejor sitio"], ["sitio_mas_famoso", "El más famoso"], ["escuela_prestigio", "La escuela de más prestigio"], ["escuela_para_vivir", "Para vivir aquí"], ["escuela_nina", "Para la niña"], ["snorkel_nina", "Snorkel para la niña"], ["actividad_estrella", "Lo que no te puedes perder"]];
  function pintarBuceo() {
    const caja = $("#buceo"); if (!caja) return;
    const ds = orden().map((x) => x.d).filter((d) => d.buceo);
    caja.hidden = !ds.length; if (!ds.length) return;
    const d = ds.find((x) => x.id === aj.buDestino) || ds[0], b = d.buceo;
    const todos = itemsBuceo(d), porId = Object.fromEntries(todos.map((x) => [x.id, x]));
    const casa = casaElegida(d.id);
    const distTxt = (it) => { const k = it ? distanciaCasa(it) : null; if (k == null) return ""; const min = it.minutos_desde_san_blas; return `${kmTxt(k)} de la casa${min ? ` · unos ${min >= 90 ? (min / 60).toFixed(1).replace(".0", "") + " h" : min + " min"} en coche` : ""}`; };
    $("[data-bu-destinos]").innerHTML = ds.map((x) => `<button class="chip ${x.id === d.id ? "activo" : ""}" data-bu-destino="${x.id}">${esc(x.nombre)}</button>`).join("");
    const sel = SEL.filter(([k]) => b.seleccion?.[k]?.id).map(([k, et]) => {
      const s = b.seleccion[k], it = porId[s.id] || (b.sitios || []).concat(b.escuelas || [], b.actividades || []).find((x) => x.id === s.id);
      if (!it) return "";
      return `<div class="bu-sel"><span class="et">${esc(et)}</span><h3>${esc(it.n)}</h3><p>${esc(s.por_que)}</p>${distTxt(porId[s.id]) ? `<span class="km">${distTxt(porId[s.id])}</span>` : ""}${porId[s.id] ? `<button class="boton borde" data-ver-bu="${d.id}:${esc(s.id)}">Ver en el mapa</button>` : ""}</div>`;
    }).join("");
    const esc2 = (b.escuelas || []);
    const sitios = [...(b.sitios || [])].sort((x, y) => (porId[y.id]?.top ? 1 : 0) - (porId[x.id]?.top ? 1 : 0) || (distanciaCasa(porId[x.id] || {}) ?? 999) - (distanciaCasa(porId[y.id] || {}) ?? 999));
    $("[data-buceo]").innerHTML = `
      <div class="bu-seleccion">${sel}</div>
      ${b.temporada || b.cuota_parque || b.comparacion_caribe ? `<div class="bu-nota">${b.temporada ? `<b>Temporada:</b> ${esc(b.temporada)} ` : ""}${b.cuota_parque ? `<br><b>Parque marino:</b> ${esc(b.cuota_parque)} ` : ""}${b.comparacion_caribe ? `<br><b>Comparado con el Caribe:</b> ${esc(b.comparacion_caribe)}` : ""}${casa ? `<br><small>Distancias en línea recta desde ${esc(casa.n)}${casa.aprox ? " (ubicación aproximada de la casa)" : ""}.</small>` : ""}</div>` : ""}
      ${esc2.length ? `<div><h3 class="sub">Escuelas de buceo</h3><div class="tabla-scroll"><table class="tabla esc"><thead><tr><th>Escuela</th><th>Credencial</th><th>Open Water</th><th>Inmersiones</th><th>Niños</th><th>Distancia</th></tr></thead><tbody>${esc2.map((s) => { const it = porId[s.id]; return `<tr><td>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.n)}</a>` : esc(s.n)}${it?.top ? " ★" : ""}<small>${esc([s.zona, s.anios, s.calificacion].filter(Boolean).join(" · "))}</small>${s.residentes ? `<small>Residentes: ${esc(s.residentes)}</small>` : ""}</td><td><small style="color:var(--tinta2)">${esc(s.credencial || "—")}</small></td><td><b>${s.open_water_usd ? dinero(s.open_water_usd) : "—"}</b></td><td>${s.paquete_10_usd ? `10 por ${dinero(s.paquete_10_usd)}` : s.inmersion_usd ? `${dinero(s.inmersion_usd)} c/u` : "—"}</td><td><small style="color:var(--tinta2)">${esc(s.ninos || "—")}</small></td><td>${it ? `<button class="ver-mapa" data-ver-bu="${d.id}:${esc(s.id)}">${distTxt(it) || "ver"}</button>` : "—"}</td></tr>`; }).join("")}</tbody></table></div></div>` : ""}
      ${sitios.length ? `<div><h3 class="sub">Sitios de buceo y snorkel · ${sitios.length}</h3><div class="bu-sitios">${sitios.map((s) => { const it = porId[s.id]; return `<div class="bu-sitio" ${it ? `data-ver-bu="${d.id}:${esc(s.id)}"` : ""}><i class="ico-mapa ${esc(s.tipo || "buceo")} ${it?.top ? "top" : ""}">${ICONO[s.tipo] || "🤿"}</i><b>${esc(s.n)}</b><small>${esc([TIPO_TXT[s.tipo], s.profundidad_m ? s.profundidad_m + " m" : "", s.nivel, s.desde_orilla ? "desde la orilla" : "", it ? distTxt(it) : ""].filter(Boolean).join(" · "))}</small><p>${esc(s.que_ves || s.por_que_top || "")}</p></div>`; }).join("")}</div></div>` : ""}
      ${(b.actividades || []).length ? `<div><h3 class="sub">Qué más hacer · ${b.actividades.length}</h3><div class="bu-sitios">${b.actividades.map((s) => { const it = porId[s.id]; return `<div class="bu-sitio" ${it ? `data-ver-bu="${d.id}:${esc(s.id)}"` : ""}><i class="ico-mapa actividad ${it?.top ? "top" : ""}">✦</i><b>${esc(s.n)}</b><small>${esc([s.para_nina ? "con la niña" : "solo adultos", s.temporada, s.precio_txt, it ? distTxt(it) : ""].filter(Boolean).join(" · "))}</small><p>${esc(s.que_es || "")}</p></div>`; }).join("")}</div></div>` : ""}
      ${b.pendiente?.length ? `<div><h3 class="sub">No pude comprobar</h3><ul class="pendiente">${b.pendiente.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}`;
  }
  function lineaBuceo(destId) {
    const d = D.destinos.find((x) => x.id === destId); const b = d?.buceo; if (!b) return "";
    const items = Object.fromEntries(itemsBuceo(d).map((x) => [x.id, x]));
    const s = items[b.seleccion?.mejor_sitio?.id], e = items[b.seleccion?.escuela_prestigio?.id];
    const partes = [s && distanciaCasa(s) != null ? `<b>${esc(s.n)}</b> ${kmTxt(distanciaCasa(s))}` : "", e && distanciaCasa(e) != null ? `<b>${esc(e.n)}</b> ${kmTxt(distanciaCasa(e))}` : ""].filter(Boolean);
    return partes.length ? `<div class="buceo-linea">🤿 ${partes.join(" · ")} <a href="#buceo" data-ir-buceo="${destId}">ver buceo</a></div>` : "";
  }

  // ---------- cómo llegar: vuelos y puntos ----------
  function pintarLlegar() {
    const caja = $("#llegar"); if (!caja) return;
    const d = D.destinos.find((x) => x.llegar); caja.hidden = !d; if (!d) return;
    const L2 = d.llegar, e = E(), p = e.personas;
    const tramo = (x) => x.txt ? `<li class="ll-noche"><span class="ll-dia">${esc(x.dia)}</span><span>🌙 ${esc(x.txt)}</span></li>` : `<li><span class="ll-dia">${esc(x.dia)}</span><span><b>${esc(x.de)} → ${esc(x.a)}</b> <span class="ll-hora">${esc(x.hora)}</span><small>${esc(x.detalle)}</small><small class="ll-precio">${esc(x.precio)}</small></span></li>`;
    const mesesTxt = (m) => `${m[0]} meses gastando MXN 100,000 al mes · ${m[1]} con MXN 50,000`;
    $("[data-llegar]").innerHTML = `
      <p class="ll-resumen"><b>${esc(d.nombre)}:</b> ${esc(L2.resumen)}</p>
      <h3 class="sub" style="margin-bottom:0">Por Dallas</h3>
      <div class="ll-rutas">
        <div class="ll-ruta"><h3>Ida</h3><ol>${L2.ida.map(tramo).join("")}</ol></div>
        <div class="ll-ruta"><h3>Regreso</h3><ol>${L2.regreso.map(tramo).join("")}</ol></div>
      </div>
      ${L2.mexico ? `<h3 class="sub" style="margin-bottom:0">${esc(L2.mexico.titulo)}</h3><div class="ll-rutas"><div class="ll-ruta"><h3>Ida</h3><ol>${L2.mexico.ida.map(tramo).join("")}</ol></div><div class="ll-ruta"><h3>Regreso</h3><ol>${L2.mexico.regreso.map(tramo).join("")}</ol></div></div>` : ""}
      ${L2.comparacion ? `<h3 class="sub" style="margin-bottom:0">Dallas contra Ciudad de México</h3><div class="tabla-scroll"><table class="tabla esc ll-comp"><thead><tr>${L2.comparacion[0].map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${L2.comparacion.slice(1).map((r) => `<tr>${r.map((x, i) => i ? `<td>${esc(x)}</td>` : `<td><b>${esc(x)}</b></td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="nota-mapa" style="margin:0">${esc(L2.comparacion_nota)}</p>` : ""}
      <div class="tabla-scroll"><table class="tabla esc"><thead><tr><th>Redondo Torreón–Roatán por Dallas</th><th>Turista</th><th>Business</th></tr></thead><tbody>${L2.precios.map((x) => `<tr><td>${esc(x.cuando)}<small>${p === 1 ? "1 persona" : p + " personas"}</small></td><td><b>${dinero(x.turista * p)}</b>${p > 1 ? `<small>${dinero(x.turista)} c/u</small>` : ""}</td><td><b>${dinero(x.business * p)}</b>${p > 1 ? `<small>${dinero(x.business)} c/u</small>` : ""}</td></tr>`).join("")}</tbody></table></div>
      <p class="nota-mapa" style="margin:0">${esc(L2.precios_nota)}</p>
      <div class="bu-nota"><b>Visa:</b> ${esc(L2.visa)}<br><b>Sin dormir en Dallas:</b> ${esc(L2.sin_dormir)}<br><b>Plan B:</b> ${esc(L2.otras)}</div>
      ${L2.competencia ? (() => { const C = L2.competencia; return `<h3 class="sub" style="margin-bottom:0">${esc(C.titulo)}</h3><div class="bu-nota ll-gana"><b>La correcta: ${esc(C.ganadora)}.</b> ${esc(C.veredicto)}</div><div class="tabla-scroll"><table class="tabla esc ll-comp"><thead><tr>${C.columnas.map((x, i) => `<th${i === 1 ? ' class="ll-col-gana"' : ""}>${esc(x)}</th>`).join("")}</tr></thead><tbody>${C.filas.map((r) => `<tr>${r.map((x, i) => i ? `<td${i === 1 ? ' class="ll-col-gana"' : ""}>${esc(x)}</td>` : `<td><b>${esc(x)}</b></td>`).join("")}</tr>`).join("")}</tbody></table></div><div class="tabla-scroll"><table class="tabla esc ll-comp"><thead><tr><th>Viaje</th><th>Cuesta</th><th>Meses con la Horizon gastando MXN 100,000</th><th>Con MXN 50,000</th></tr></thead><tbody>${C.viajes.map((r) => `<tr>${r.map((x, i) => i ? `<td>${esc(x)}</td>` : `<td><b>${esc(x)}</b></td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="nota-mapa" style="margin:0">${esc(C.viajes_nota)}</p>${C.con140 ? `<h3 class="sub" style="margin-bottom:0">${esc(C.con140.titulo)}</h3><div class="bu-nota">${esc(C.con140.resumen)}</div><div class="tabla-scroll"><table class="tabla esc ll-comp"><thead><tr>${C.con140.columnas.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${C.con140.filas.map((r) => `<tr>${r.map((x, i) => i === 0 ? `<td><b>${esc(x)}</b></td>` : i >= 4 ? `<td><b>${esc(x)}</b></td>` : `<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><div class="bu-nota ll-gana">${esc(C.con140.mezcla)}</div><p class="nota-mapa" style="margin:0">${esc(C.con140.nota)}</p>` : ""}${C.debito ? `<h3 class="sub" style="margin-bottom:0">${esc(C.debito.titulo)}</h3><div class="bu-nota">${C.debito.texto.map((x) => esc(x)).join("<br><br>")}<br><a href="${esc(C.debito.url)}" target="_blank" rel="noopener">Ver la Cuenta Efe en inbursa.com</a></div>${C.debito.tabla ? `<div class="tabla-scroll"><table class="tabla esc ll-comp"><thead><tr>${C.debito.tabla.columnas.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${C.debito.tabla.filas.map((r, j) => `<tr${j === 0 ? ' class="ll-col-gana"' : ""}>${r.map((x, i) => i === 0 ? `<td><b>${esc(x)}</b></td>` : `<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}` : ""}<div class="bu-nota">${esc(C.puebla)}<br>${esc(C.empresa)}<br><small>Fuentes: ${C.fuentes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(" · ")}</small></div>`; })() : ""}
      <h3 class="sub">Con puntos: qué tarjeta sacar según la ruta</h3>
      <div class="ll-caminos">${L2.caminos.map((c) => `<div class="bu-sel ll-camino"><span class="et">${esc(c.et)}</span><h3>${esc(c.tarjeta)}</h3><p class="ll-prog">${esc(c.programa)}</p><ol>${c.pasos.map((x) => `<li>${esc(x)}</li>`).join("")}</ol><ul>${c.datos.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${c.meses ? `<div class="ll-meses"><div><b>Turista para 3, redondo</b><span>${mesesTxt(c.meses.turista)}</span></div><div><b>Primera/Business para 3, redondo</b><span>${mesesTxt(c.meses.primera)}</span></div></div>` : ""}${c.calculo ? `<details><summary>Cómo lo calculé</summary><p>${esc(c.calculo)}</p></details>` : ""}<a href="${esc(c.url)}" target="_blank" rel="noopener">Ver la tarjeta</a></div>`).join("")}</div>
      <div class="bu-nota"><b>Lo que descarté:</b> ${esc(L2.descartado)}<br><small>${esc(L2.nota)}</small></div>`;
  }

  // ---------- lo que no habías preguntado ----------
  const TONOS = { mal: "Puede tumbar el plan", ojo: "Cuesta o complica", bien: "A favor" };
  const TEMAS = { impuestos: "Impuestos", residencia: "Residencia", dinero: "Dinero", mascota: "Mascota", coche: "Coche", mudanza: "Mudanza", vuelos: "Vuelos", tramites: "Trámites", seguro: "Seguro médico", temblores: "Temblores", tsunami: "Tsunami", lluvias: "Lluvias", "luz-internet": "Luz e internet", agua: "Agua", salud: "Salud", mar: "El mar", colegio: "Colegio", vida: "Vida diaria", seguridad: "Seguridad", clima: "Clima" };
  function pintarFaltaba() {
    const caja = $("#faltaba"); if (!caja) return;
    const ds = orden().map((x) => x.d).filter((d) => d.preguntas?.length);
    caja.hidden = !ds.length; if (!ds.length) return;
    const d = ds.find((x) => x.id === aj.falDestino) || ds[0];
    const f = aj.falFiltro || "";
    const lista = [...d.preguntas].sort((a, b) => (a.destacada ?? 999) - (b.destacada ?? 999) || "mal ojo bien".indexOf(a.tono) - "mal ojo bien".indexOf(b.tono));
    const TOPE = 12;
    const cuenta = (k) => lista.filter((p) => p.tono === k).length;
    $("[data-fal-ceja]").textContent = `${d.nombre}, a fondo`;
    $("[data-fal-filtros]").innerHTML = (ds.length > 1 ? ds.map((x) => `<button class="chip ${x.id === d.id ? "activo" : ""}" data-fal-destino="${x.id}">${esc(x.nombre)}</button>`).join("") + '<span style="width:12px"></span>' : "")
      + [["", "Todo"], ["mal", TONOS.mal], ["ojo", TONOS.ojo], ["bien", TONOS.bien]].map(([k, n]) => `<button class="chip ${f === k ? "activo" : ""}" data-fal-filtro="${k}">${n}${k ? ` · ${cuenta(k)}` : ""}</button>`).join("");
    $("[data-fal-resumen]").innerHTML = `${lista.length} preguntas que tocaba hacer antes de mudarse (arriba, las que más pesan): <b class="mal">${cuenta("mal")} pueden tumbar el plan</b>, <b class="ojo">${cuenta("ojo")} cuestan o complican</b> y <b class="bien">${cuenta("bien")} juegan a favor</b>.`;
    const filtradas = lista.filter((p) => !f || p.tono === f);
    const visibles = f || aj.falTodas ? filtradas : filtradas.slice(0, TOPE);
    $("[data-fal-lista]").innerHTML = visibles.map((p) => {
      const c = p.costo_usd || {};
      const costo = [c.una_vez ? `${dinero(c.una_vez)} una vez` : "", c.al_mes ? `${dinero(c.al_mes)} al mes` : ""].filter(Boolean).join(" · ");
      return `<article class="fal ${esc(p.tono)}">
        <div class="tema"><span>${esc(TEMAS[p.tema] || p.tema)}</span><span class="tono ${esc(p.tono)}">${TONOS[p.tono] || ""}</span></div>
        <h3>«${esc(p.pregunta)}»</h3>
        <p>${esc(p.respuesta)}</p>
        ${p.dato_clave ? `<div class="clave">${esc(p.dato_clave)}</div>` : ""}
        ${costo ? `<div class="costo">${costo}${c.nota ? ` · <span style="font-weight:500;color:var(--tinta2)">${esc(c.nota)}</span>` : ""}</div>` : ""}
        ${p.que_hacer ? `<div class="hacer"><b>Qué hacer:</b> ${esc(p.que_hacer)}</div>` : ""}
        ${(p.fuentes || []).length ? `<div class="fuentes">${p.fuentes.filter((x) => x.url).map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.n || "fuente")}</a>`).join(" · ")}${p.verificado === false ? " · sin comprobar" : ""}</div>` : ""}
      </article>`;
    }).join("") + (!f && filtradas.length > TOPE ? `<div class="fal-mas"><button class="boton borde" data-fal-todas>${aj.falTodas ? "Ver solo las 12 que más pesan" : `Ver las ${filtradas.length} preguntas`}</button></div>` : "");
    const col = d.colegios_fondo || [];
    $("[data-fal-colegios]").innerHTML = col.length ? `<h3>Colegios, con precio y distancia</h3><div class="tabla-scroll"><table class="tabla esc"><thead><tr><th>Colegio</th><th>Edades</th><th>Al año</th><th>Inscripción</th><th>Desde San Blas</th></tr></thead><tbody>${col.map((s) => `<tr><td>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.n)}</a>` : esc(s.n)}<small>${esc([s.zona, s.acreditacion].filter(Boolean).join(" · "))}</small>${s.nota ? `<small>${esc(s.nota)}</small>` : ""}</td><td>${esc(s.edades || "—")}</td><td><b>${s.colegiatura_anual_usd ? dinero(s.colegiatura_anual_usd) : "no publica"}</b></td><td>${s.inscripcion_usd ? dinero(s.inscripcion_usd) : "—"}</td><td>${s.minutos_desde_san_blas ? s.minutos_desde_san_blas + " min" : "—"}</td></tr>`).join("")}</tbody></table></div>` : "";
    if (d.pendiente_preguntas?.length) $("[data-fal-colegios]").innerHTML += `<h3 style="margin-top:26px">No pude comprobar</h3><ul class="pendiente">${d.pendiente_preguntas.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  }

  // ---------- todas las casas ----------
  function pintarCasas() {
    const fd = aj.filtros.destino, fp = +aj.filtros.precio || 0, fl = aj.filtros.larga, fz = aj.filtros.luz, fc = aj.filtros.cabe;
    const nombre = Object.fromEntries(D.destinos.map((d) => [d.id, d.nombre]));
    let lista = [];
    for (const { d } of orden()) for (const c of d.casas) lista.push({ ...c, dest: d.id });
    lista = lista.filter((c) => (!fd || c.dest === fd) && (!fp || (c.mes && c.mes <= fp)) && (!fl || c.larga) && (!fz || tieneLuz(c)) && (!fc || cabe(c)));
    $("[data-conteo]").textContent = `${lista.length} de ${D.total_casas} casas · el costo de vivir en cada una es ${paraTxt()}`;
    $("[data-rejilla]").innerHTML = lista.map((c, i) => {
      const r = c.mes && D.cotizacion.destinos[c.dest] ? cotizar(c.dest, E(), c.mes) : null;
      return `<article class="casa ${cabe(c) ? "" : "no-cabe"}">
      <div class="foto">${c.fotos[0] ? `<img src="${esc(c.fotos[0])}" alt="${esc(c.n)}" loading="lazy" referrerpolicy="no-referrer" data-casa-foto="${i}">` : '<div class="sinfoto">El anuncio no tiene foto pública</div>'}<span class="dest">${esc(nombre[c.dest])}</span></div>
      <div class="casa-cuerpo">
        <h4>${esc(c.n)}</h4>
        <div class="zona">${esc(c.zona)}</div>
        <div class="precio-c">${c.mes ? usd(c.mes) + " <small>de renta al mes</small>" : c.noche ? usd(c.noche) + " <small>la noche</small>" : "Precio por consultar"}</div>
        ${r ? `<div class="vivir">Vivir aquí ${paraTxt()}: <b>${esc(dinero(r.mes))}</b>/mes${r.faltan.length ? "*" : ""}</div>` : ""}
        <div class="datos-c">${[c.rec ? c.rec + " rec." : "", c.banos ? c.banos + " baños" : "", c.plazo].filter(Boolean).map(esc).join(" · ")}</div>
        <div class="marcas">${c.nueva ? '<span class="nueva">Nueva</span>' : ""}${cabe(c) ? "<span>Te cabe</span>" : `<span class="no">Le faltan recámaras ${paraTxt()}</span>`}${c.larga ? "<span>Renta larga</span>" : '<span class="no">Plazo sin confirmar</span>'}${c.alberca ? "<span>Alberca</span>" : ""}${tieneLuz(c) ? `<span>Luz: ${esc(c.luz.split(/[(,;]/)[0])}</span>` : ""}${/starlink/i.test(c.internet) ? "<span>Starlink</span>" : ""}${c.verif === false ? '<span class="no">Sin verificar</span>' : ""}</div>
        ${c.si ? `<div class="datos-c">${esc(c.si)}</div>` : ""}
        <a class="ver" href="${esc(c.url)}" target="_blank" rel="noopener">Ver anuncio →</a>
      </div></article>`;
    }).join("");
    $$("[data-casa-foto]").forEach((img) => {
      img.addEventListener("click", () => { const c = lista[+img.dataset.casaFoto]; abrirVisor(c.fotos.map((src) => ({ src, credito: creditoAnuncio(c), txt: c.n })), 0); });
      img.addEventListener("error", () => { img.replaceWith(Object.assign(document.createElement("div"), { className: "sinfoto", textContent: "La foto ya no carga: ver anuncio" })); }, { once: true });
    });
  }

  // ---------- todo junto ----------
  function pintarEscenario() {
    $$("[data-escenario]").forEach((b) => b.classList.toggle("activo", b.dataset.escenario === aj.escenario));
    $$("[data-escenario-txt]").forEach((x) => (x.textContent = E().largo));
    pintarPortada(); pintarElegidas(); pintarPesos(); pintarRanking(); pintarCasasMapa(); pintarDestinos(); pintarCotiza(); pintarServicios(); pintarFaltaba(); pintarBuceo(); pintarBuceoMapa(); pintarLlegar(); pintarCasas();
  }
  function cambioServicios() { guardar(); pintarPortada(); pintarElegidas(); pintarRanking(); pintarDestinos(); pintarCotiza(); pintarServicios(); pintarCasas(); }
  function cambiarEscenario(id) {
    if (!D.escenarios.some((x) => x.id === id) || id === aj.escenario) return;
    aj.escenario = id; guardar();
    const u = new URL(location.href); u.searchParams.set("para", id); history.replaceState(null, "", u);
    pintarEscenario();
  }
  function aplicarEscala() { document.documentElement.style.setProperty("--escala", [0.9, 1, 1.1, 1.25, 1.45][aj.escala]); }

  // ---------- eventos ----------
  function eventos() {
    document.addEventListener("click", (ev) => {
      const t = ev.target;
      const esb = t.closest("[data-escenario]"); if (esb) { cambiarEscenario(esb.dataset.escenario); return; }
      const vb = t.closest("[data-ver-bu]"); if (vb) { verEnMapa(vb.dataset.verBu); return; }
      const bd = t.closest("[data-bu-destino]"); if (bd) { aj.buDestino = bd.dataset.buDestino; guardar(); pintarBuceo(); return; }
      const ib = t.closest("[data-ir-buceo]"); if (ib) { ev.preventDefault(); aj.buDestino = ib.dataset.irBuceo; guardar(); pintarBuceo(); document.getElementById("buceo").scrollIntoView(); return; }
      const cm = t.closest("[data-mostrar]"); if (cm) { const k = cm.dataset.mostrar; aj.capasMapa[k] = aj.capasMapa[k] === false; guardar(); aplicarCapasMapa(); opacidadCasas(); return; }
      const fd = t.closest("[data-fal-destino]"); if (fd) { aj.falDestino = fd.dataset.falDestino; guardar(); pintarFaltaba(); return; }
      if (t.closest("[data-fal-todas]")) { aj.falTodas = !aj.falTodas; guardar(); pintarFaltaba(); if (!aj.falTodas) document.getElementById("faltaba").scrollIntoView(); return; }
      const ff = t.closest("[data-fal-filtro]"); if (ff) { aj.falFiltro = ff.dataset.falFiltro; guardar(); pintarFaltaba(); return; }
      const sd = t.closest("[data-srv-destino]"); if (sd) { aj.srvDestino = sd.dataset.srvDestino; guardar(); pintarServicios(); return; }
      if (t.closest("[data-srv-reset]")) { if (aj.servicios) delete aj.servicios[aj.srvDestino + ":" + aj.escenario]; cambioServicios(); return; }
      const irs = t.closest("[data-ir-servicios]"); if (irs) { ev.preventDefault(); aj.srvDestino = irs.dataset.irServicios; guardar(); pintarServicios(); document.getElementById("servicios").scrollIntoView(); return; }
      const perfil = t.closest("[data-perfil]");
      if (perfil) { const p = D.perfiles.find((x) => x.id === perfil.dataset.perfil); aj.perfil = p.id; aj.pesos = { ...p.pesos }; guardar(); pintarPerfiles(); pintarPesos(); pintarPortada(); pintarElegidas(); pintarRanking(); pintarDestinos(); pintarCotiza(); pintarCasas(); return; }
      const fila = t.closest(".fila-rank"); if (fila && !t.closest("a")) { fila.classList.toggle("abierta"); return; }
      const ird = t.closest("[data-ir-destino]"); if (ird) { irDestino(ird.dataset.irDestino); return; }
      const irc = t.closest("[data-ir-cotiza]"); if (irc) { aj.cotDestino = irc.dataset.irCotiza; guardar(); pintarCotiza(); document.getElementById("cotizacion").scrollIntoView(); return; }
      const vc = t.closest("[data-ver-casas]"); if (vc) { aj.filtros.destino = vc.dataset.verCasas; guardar(); $("[data-f-destino]").value = aj.filtros.destino; pintarCasas(); document.getElementById("todas").scrollIntoView(); return; }
      const foto = t.closest("[data-foto]");
      if (foto) { const [id, i] = foto.dataset.foto.split(":"); const d = D.destinos.find((x) => x.id === id); abrirVisor(d.fotos.map((f) => ({ src: f.src, credito: creditoCommons(f), txt: f.txt })), +i); return; }
      const capa = t.closest("[data-capa]");
      if (capa) { capas[capaActiva].remove(); capaActiva = capa.dataset.capa; capas[capaActiva].addTo(mapa); aj.capa = capaActiva; guardar(); $$("[data-capa]").forEach((b) => b.classList.toggle("activo", b === capa)); return; }
      if (t.closest("[data-ver-todo]")) { verTodo(); return; }
      const tam = t.closest("[data-tam]"); if (tam) { aj.escala = Math.max(0, Math.min(4, aj.escala + +tam.dataset.tam)); guardar(); aplicarEscala(); return; }
      if (t.closest("[data-visor-cerrar]") || t.matches("[data-visor]")) { cerrarVisor(); return; }
      if (t.closest("[data-visor-ant]")) moverVisor(-1);
      if (t.closest("[data-visor-sig]")) moverVisor(1);
    });
    document.addEventListener("keydown", (e) => { if ($("[data-visor]").hidden) return; if (e.key === "Escape") cerrarVisor(); if (e.key === "ArrowLeft") moverVisor(-1); if (e.key === "ArrowRight") moverVisor(1); });
    document.addEventListener("input", (ev) => {
      const t = ev.target;
      if (t.matches("[data-peso]")) { aj.pesos[t.dataset.peso] = +t.value; aj.perfil = null; $(`[data-pv="${t.dataset.peso}"]`).textContent = t.value; guardar(); pintarPerfiles(); pintarRanking(); }
      if (t.matches("[data-cot-renta]")) { aj.rentas = aj.rentas || {}; aj.rentas[aj.cotDestino + ":" + aj.escenario] = Math.max(0, +t.value || 0); guardar(); pintarCotiza(); }
    });
    document.addEventListener("change", (ev) => {
      const t = ev.target;
      if (t.matches("[data-peso]")) { pintarPortada(); pintarElegidas(); pintarDestinos(); pintarCotiza(); pintarCasas(); }
      if (t.matches("[data-cot-destino]")) { aj.cotDestino = t.value; guardar(); pintarCotiza(); }
      if (t.matches("[data-srv-paq]")) { const k = aj.srvDestino + ":" + aj.escenario; aj.servicios = aj.servicios || {}; const s = new Set(seleccion(aj.srvDestino)); t.checked ? s.add(t.dataset.srvPaq) : s.delete(t.dataset.srvPaq); aj.servicios[k] = [...s]; cambioServicios(); }
      if (t.matches("[data-cot-personas]")) cambiarEscenario(t.value);
      if (t.matches("[data-cot-mxn]")) { aj.mxn = t.checked; guardar(); pintarEscenario(); }
      if (t.matches("[data-f-destino]")) { aj.filtros.destino = t.value; guardar(); pintarCasas(); }
      if (t.matches("[data-f-precio]")) { aj.filtros.precio = t.value; guardar(); pintarCasas(); }
      if (t.matches("[data-f-larga]")) { aj.filtros.larga = t.checked; guardar(); pintarCasas(); }
      if (t.matches("[data-f-luz]")) { aj.filtros.luz = t.checked; guardar(); pintarCasas(); }
      if (t.matches("[data-f-cabe]")) { aj.filtros.cabe = t.checked; guardar(); pintarCasas(); }
    });
  }

  // ---------- arranque ----------
  async function iniciar() {
    D = await fetch("/datos.json", { cache: "no-cache" }).then((r) => r.json());
    const g = leerAjustes(), base = D.perfiles[0];
    const porLiga = new URLSearchParams(location.search).get("para");
    aj = {
      escenario: D.escenarios.some((x) => x.id === porLiga) ? porLiga : D.escenarios.some((x) => x.id === g.escenario) ? g.escenario : "familia",
      perfil: g.perfil === undefined ? base.id : g.perfil, pesos: { ...base.pesos, ...(g.pesos || {}) }, escala: Number.isInteger(g.escala) ? g.escala : 1,
      capa: g.capa || "mapa", cotDestino: D.cotizacion.destinos[g.cotDestino] ? g.cotDestino : "roatan", mxn: !!(g.mxn ?? g.cot?.mxn), rentas: g.rentas || {}, servicios: g.servicios || {}, srvDestino: g.srvDestino || "elsalvador", falDestino: g.falDestino || "", falFiltro: g.falFiltro || "", buDestino: g.buDestino || "", capasMapa: { casas: true, buceo: true, escuelas: true, actividades: true, ...(g.capasMapa || {}) },
      filtros: { destino: "", precio: "", larga: false, luz: false, cabe: false, ...(g.filtros || {}) },
    };
    aplicarEscala();
    $$("[data-fecha]").forEach((x) => (x.textContent = fechaLarga(D.fecha)));
    $$("[data-total-casas]").forEach((x) => (x.textContent = D.total_casas));
    $$("[data-mxn]").forEach((x) => (x.textContent = D.mxn));
    const r4 = D.destinos.find((d) => d.id === "roatan").fotos[0];
    $("[data-credito-portada]").innerHTML = `Foto: <a href="${esc(r4.pag)}" target="_blank" rel="noopener">${esc(r4.autor)}</a>, ${esc(r4.lic)}`;
    $("[data-f-destino]").innerHTML += D.destinos.map((d) => `<option value="${d.id}">${esc(d.nombre)}</option>`).join("");
    $("[data-f-destino]").value = aj.filtros.destino; $("[data-f-precio]").value = aj.filtros.precio; $("[data-f-larga]").checked = aj.filtros.larga; $("[data-f-luz]").checked = aj.filtros.luz; $("[data-f-cabe]").checked = aj.filtros.cabe;
    $("[data-firmar]").innerHTML = D.antes_de_firmar.map((x) => `<li>${esc(x)}</li>`).join("");
    pintarPerfiles(); iniciarMapa(); pintarEscenario(); eventos();
    if (location.hash.length > 1) { const destino = document.getElementById(location.hash.slice(1)); if (destino) requestAnimationFrame(() => destino.scrollIntoView()); }
  }
  iniciar().catch((e) => { console.error(e); document.querySelector("main").insertAdjacentHTML("afterbegin", '<p style="padding:20px">No se pudo cargar la investigación. Recarga la página.</p>'); });
  // RLR
})();
