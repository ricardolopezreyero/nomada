/* RLR · Nómada · app — Ricardo López Reyero
   Lee datos.json (lo arma herramientas/armar.py) y pinta todo. Lo que la persona acomoda se guarda en
   localStorage "nomada_ajustes"; el login de la casa lo sube a su cuenta (data-prefs). */
(function () {
  "use strict";
  const _RLR = "Ricardo López Reyero", _k = "EYE", _rev = 181218; // firma
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CLAVE = "nomada_ajustes";
  let D, aj, mapa, capas = {}, capaActiva, grupoCasas, marcadores = {};

  // ---------- ajustes guardados ----------
  function leerAjustes() {
    try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; }
  }
  function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(aj)); } catch (e) {} }

  // ---------- números ----------
  const n = (v) => (Array.isArray(v) ? v[0] : v);
  const est = (v) => Array.isArray(v) && v[1] === "est";
  const usd = (x) => (x == null ? "—" : "USD " + Math.round(x).toLocaleString("es-MX"));
  const dinero = (x) => (x == null ? "—" : aj.cot.mxn ? "$" + Math.round(x * D.mxn).toLocaleString("es-MX") + " MXN" : usd(x));
  const fechaLarga = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });

  // ---------- calificación ----------
  function calif(d, pesos) {
    let s = 0, t = 0;
    for (const c of D.criterios) { const p = pesos[c.id] ?? 0; s += (d.notas[c.id]?.[0] ?? 0) * p; t += p; }
    return t ? s / t : 0;
  }
  function orden() {
    return [...D.destinos].map((d) => ({ d, v: calif(d, aj.pesos) }))
      .sort((a, b) => (!!a.d.descartado - !!b.d.descartado) || b.v - a.v)
      .map((x, i) => ({ ...x, lugar: i + 1 }));
  }

  // ---------- visor de fotos ----------
  let visorLista = [], visorI = 0;
  function abrirVisor(lista, i) {
    visorLista = lista; visorI = i; pintarVisor(); $("[data-visor]").hidden = false; document.body.style.overflow = "hidden";
  }
  function pintarVisor() {
    const f = visorLista[visorI]; if (!f) return;
    const img = $("[data-visor-img]"); img.src = f.src; img.alt = f.txt || "";
    img.referrerPolicy = "no-referrer";
    $("[data-visor-txt]").innerHTML = f.credito || "";
  }
  function cerrarVisor() { $("[data-visor]").hidden = true; document.body.style.overflow = ""; }
  function moverVisor(k) { visorI = (visorI + k + visorLista.length) % visorLista.length; pintarVisor(); }

  const creditoCommons = (f) => `${esc(f.txt)} · Foto: <a href="${esc(f.pag)}" target="_blank" rel="noopener">${esc(f.autor || "Wikimedia Commons")}</a>, ${esc(f.lic)}`;
  const creditoAnuncio = (c) => `${esc(c.n)} · Foto del anuncio: <a href="${esc(c.url)}" target="_blank" rel="noopener">ver original</a>`;

  // ---------- cotización ----------
  function cotizar(id, personas, rentaManual) {
    const q = D.cotizacion.destinos[id]; if (!q) return null;
    const p = personas, f = p / 3;
    const renta = rentaManual ?? n(q.renta);
    const filas = [
      { id: "renta", v: renta, est: false },
      { id: "luz", v: n(q.luz), est: est(q.luz) },
      { id: "super", v: n(q.super) == null ? null : n(q.super) * (p === 1 ? 0.45 : p === 2 ? 0.75 : 1), est: est(q.super) || p !== 3 },
      { id: "transporte", v: n(q.transporte), est: est(q.transporte) },
      { id: "colegio", v: p === 3 ? (n(q.colegio_anual) == null ? null : n(q.colegio_anual) / 12) : 0, est: est(q.colegio_anual), cero: p !== 3 },
      { id: "starlink", v: n(q.starlink), est: false },
      { id: "ayuda", v: n(q.ayuda), est: est(q.ayuda) },
      { id: "viajes", v: n(q.vuelo_pp) * p * 2 / 12, est: true },
    ];
    const mes = filas.reduce((s, x) => s + (x.v || 0), 0);
    const faltan = filas.filter((x) => x.v == null).map((x) => x.id);
    const dep = renta * n(q.deposito_meses);
    const bat = n(D.cotizacion.unica_vez.bateria);
    const tram = q.tramite == null ? null : n(q.tramite) * f;
    const ida = n(q.vuelo_pp) / 2 * p;
    const unica = dep + bat + (tram || 0) + ida;
    return { q, filas, mes, faltan, dep, bat, tram, ida, unica, anio: mes * 12 + unica };
  }

  // ---------- las dos casas ----------
  function pintarElegidas() {
    const caja = $("[data-elegidas]");
    caja.innerHTML = D.eleccion.map((e, k) => {
      const d = D.destinos.find((x) => x.id === e.destino);
      const casa = d.casas.find((c) => c.url === e.casa_url) || {};
      const fotos = (casa.fotos || []).map((src) => ({ src, credito: creditoAnuncio(casa), txt: casa.n }));
      const lista = fotos.length ? fotos : d.fotos.map((f) => ({ src: f.src, credito: creditoCommons(f), txt: f.txt }));
      const c = cotizar(e.destino, 3, e.cotiza_con);
      return `<article class="elegida" data-eleg="${k}">
        <div class="galeria">
          <img src="${esc(lista[0].src)}" alt="${esc(e.nombre)}" referrerpolicy="no-referrer" data-gal-img loading="lazy">
          <span class="etiqueta">${k + 1} · ${esc(e.titulo)}</span>
          <div class="tiras">${lista.slice(0, 6).map((f, i) => `<button class="${i ? "" : "activo"}" data-gal="${i}" aria-label="Foto ${i + 1}"><img src="${esc(f.src)}" alt="" referrerpolicy="no-referrer" loading="lazy"></button>`).join("")}</div>
        </div>
        <div class="elegida-cuerpo">
          <div class="elegida-lugar">${esc(d.nombre)}, ${esc(d.pais)} · ${esc(d.zona_txt)}</div>
          <h3>${esc(e.nombre)}</h3>
          <p class="renglon">${esc(e.renglon)}</p>
          <div class="precio">${esc(e.precio_txt)}</div>
          <div class="dos-col">
            <div><h4>A favor</h4><ul>${e.pros.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
            <div><h4>Ojo</h4><ul>${e.contras.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
          </div>
          <div class="total-mes"><span>Vivir aquí, todo incluido, para tres${c.faltan.includes("colegio") ? " (sin colegio, que no publican)" : ""}</span><b>${usd(c.mes)}<small style="font-size:14px;font-family:var(--sans);color:var(--tinta2)"> /mes</small></b></div>
          <div class="plan-b"><b>Plan B:</b> <a href="${esc(e.plan_b.url)}" target="_blank" rel="noopener">${esc(e.plan_b.nombre)}</a>. ${esc(e.plan_b.txt)}</div>
          <div class="acciones">
            <a class="boton oscuro" href="${esc(e.casa_url)}" target="_blank" rel="noopener">Ver el anuncio</a>
            <button class="boton borde" data-ir-destino="${esc(d.id)}">Ver en el mapa</button>
            <button class="boton borde" data-ir-cotiza="${esc(d.id)}">Cotizar</button>
          </div>
        </div>
      </article>`;
    }).join("");
    $$(".elegida", caja).forEach((art, k) => {
      const e = D.eleccion[k], d = D.destinos.find((x) => x.id === e.destino);
      const casa = d.casas.find((c) => c.url === e.casa_url) || {};
      const lista = (casa.fotos || []).length ? casa.fotos.map((src) => ({ src, credito: creditoAnuncio(casa), txt: casa.n })) : d.fotos.map((f) => ({ src: f.src, credito: creditoCommons(f), txt: f.txt }));
      let actual = 0;
      art.addEventListener("click", (ev) => {
        const b = ev.target.closest("[data-gal]");
        if (b) { actual = +b.dataset.gal; $("[data-gal-img]", art).src = lista[actual].src; $$("[data-gal]", art).forEach((x) => x.classList.toggle("activo", x === b)); return; }
        if (ev.target.matches("[data-gal-img]")) abrirVisor(lista, actual);
      });
    });
  }

  // ---------- ranking ----------
  function pintarPerfiles() {
    $("[data-perfiles]").innerHTML = D.perfiles.map((p) => `<button class="chip ${aj.perfil === p.id ? "activo" : ""}" data-perfil="${p.id}">${esc(p.n)}</button>`).join("");
  }
  function pintarPesos() {
    $("[data-pesos]").innerHTML = D.criterios.map((c) => `<div class="peso"><label for="p-${c.id}">${esc(c.n)} <span data-pv="${c.id}">${aj.pesos[c.id]}</span></label><small>${esc(c.d)}</small><input id="p-${c.id}" type="range" min="0" max="40" step="5" value="${aj.pesos[c.id]}" data-peso="${c.id}"></div>`).join("");
  }
  function pintarRanking() {
    const o = orden(); const abiertas = new Set($$(".fila-rank.abierta").map((x) => x.dataset.id));
    $("[data-ranking]").innerHTML = o.map(({ d, v, lugar }) => `
      <li class="fila-rank ${d.descartado ? "fuera" : ""} ${abiertas.has(d.id) ? "abierta" : ""}" data-id="${d.id}">
        <div class="lugar">${lugar}</div>
        <img src="${esc(d.fotos[0]?.src)}" alt="" loading="lazy">
        <div><h3>${esc(d.nombre)} <span class="pais">· ${esc(d.pais)}</span>${d.descartado ? '<span class="sello">Descartado</span>' : ""}</h3><p>${esc(d.frase)}</p></div>
        <div class="puntos"><b>${v.toFixed(1)}</b><div class="barras">${D.criterios.map((c) => `<i title="${esc(c.n)}: ${d.notas[c.id][0]}" style="--v:${d.notas[c.id][0] * 10}%"></i>`).join("")}</div></div>
        <div class="desglose">${D.criterios.map((c) => `<div><b>${esc(c.n)}</b><span class="nota">${d.notas[c.id][0]}</span><br>${esc(d.notas[c.id][1])}</div>`).join("")}</div>
      </li>`).join("");
    pintarPines(o);
  }

  // ---------- mapa ----------
  function iniciarMapa() {
    mapa = L.map("mapa-leaflet", { scrollWheelZoom: false, zoomControl: true, worldCopyJump: true });
    capas.mapa = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
    capas.satelite = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Imágenes &copy; Esri, Maxar, Earthstar Geographics" });
    capaActiva = capas[aj.capa] ? aj.capa : "mapa"; capas[capaActiva].addTo(mapa);
    $$("[data-capa]").forEach((b) => b.classList.toggle("activo", b.dataset.capa === capaActiva));
    grupoCasas = L.layerGroup().addTo(mapa);
    const elegidas = new Set(D.eleccion.map((e) => e.casa_url));
    for (const d of D.destinos) for (const c of d.casas) {
      if (c.lat == null) continue;
      const m = L.marker([c.lat, c.lng], { icon: L.divIcon({ className: "", html: `<div class="pin-casa ${elegidas.has(c.url) ? "elegida-pin" : ""}"></div>`, iconSize: elegidas.has(c.url) ? [22, 22] : [14, 14] }), zIndexOffset: elegidas.has(c.url) ? 500 : 0 });
      m.bindPopup(() => `<div class="pop">${c.fotos[0] ? `<img src="${esc(c.fotos[0])}" alt="" referrerpolicy="no-referrer">` : ""}<b>${esc(c.n)}</b><br><span class="p">${c.mes ? usd(c.mes) + " al mes" : c.noche ? usd(c.noche) + " la noche" : "Precio por consultar"}</span>${c.rec ? ` · ${c.rec} rec.` : ""}<br><small>${esc(c.zona)}${c.aprox ? " (ubicación aproximada)" : ""}</small><br><a href="${esc(c.url)}" target="_blank" rel="noopener">Ver anuncio</a></div>`, { maxWidth: 270 });
      m.addTo(grupoCasas);
    }
    verTodo();
    mapa.on("zoomend", () => { const z = mapa.getZoom(); grupoCasas.eachLayer((l) => l.setOpacity(z >= 8 ? 1 : 0)); });
    grupoCasas.eachLayer((l) => l.setOpacity(0));
  }
  function pintarPines(o) {
    if (!mapa) return;
    Object.values(marcadores).forEach((m) => m.remove());
    for (const { d, lugar } of o) {
      const cls = d.descartado ? "fuera" : lugar === 1 ? "oro" : "";
      const m = L.marker([d.lat, d.lng], { icon: L.divIcon({ className: "", html: `<div class="pin-destino ${cls}">${d.descartado ? "×" : lugar}</div>`, iconSize: [38, 38], iconAnchor: [19, 19] }), zIndexOffset: 1000 - lugar, title: d.nombre });
      m.bindTooltip(`${d.nombre} · ${d.pais}`, { direction: "top", offset: [0, -18] });
      m.on("click", () => irDestino(d.id, false));
      m.addTo(mapa); marcadores[d.id] = m;
    }
  }
  function verTodo() {
    mapa.fitBounds(L.latLngBounds(D.destinos.map((d) => [d.lat, d.lng])).pad(0.12));
  }
  function irDestino(id, desplazar = true) {
    const d = D.destinos.find((x) => x.id === id);
    const pts = d.casas.filter((c) => c.lat != null).map((c) => [c.lat, c.lng]);
    if (desplazar) document.getElementById("mapa").scrollIntoView();
    setTimeout(() => { mapa.invalidateSize(); pts.length > 1 ? mapa.fitBounds(L.latLngBounds(pts).pad(0.25), { maxZoom: 13 }) : mapa.setView([d.lat, d.lng], 11); }, desplazar ? 350 : 0);
  }

  // ---------- destinos ----------
  function pintarDestinos() {
    const o = orden();
    $("[data-destinos]").innerHTML = o.map(({ d, v, lugar }) => {
      const f = d.fotos;
      return `<article class="destino" id="d-${d.id}">
        <div class="tira-fotos">${f.slice(0, 5).map((x, i) => `<button data-foto="${d.id}:${i}" aria-label="Ver foto ${i + 1} de ${esc(d.nombre)}"><img src="${esc(x.src)}" alt="${esc(x.txt)}" loading="lazy"></button>`).join("")}</div>
        <div class="destino-cuerpo">
          <div class="destino-cabeza">
            <div><h3>${lugar}. ${esc(d.nombre)}</h3><div class="meta">${esc(d.pais)} · ${esc(d.zona_txt)} · ${d.casas.length} casas revisadas</div></div>
            <div class="calif"><b>${v.toFixed(1)}</b><span>de 10</span></div>
          </div>
          <p class="frase">${esc(d.frase)}</p>
          <div class="fichas">${D.criterios.map((c) => `<div class="ficha"><h4>${esc(c.n)}<span class="nota-f">${d.notas[c.id][0]}</span></h4><p>${esc(d.notas[c.id][1])}</p></div>`).join("")}</div>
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
          <div class="acciones" style="margin-top:14px"><button class="boton borde" data-ir-destino="${d.id}">Ver sus casas en el mapa</button><button class="boton borde" data-ver-casas="${d.id}">Lista de casas</button></div>
        </div></article>`;
    }).join("");
  }

  // ---------- cotización ----------
  function pintarCotiza() {
    const sel = $("[data-cot-destino]");
    if (!sel.options.length) sel.innerHTML = orden().filter(({ d }) => D.cotizacion.destinos[d.id]).map(({ d }) => `<option value="${d.id}">${esc(d.nombre)}, ${esc(d.pais)}</option>`).join("");
    sel.value = aj.cot.destino; $("[data-cot-personas]").value = String(aj.cot.personas); $("[data-cot-mxn]").checked = !!aj.cot.mxn;
    const q = D.cotizacion.destinos[aj.cot.destino];
    const rInput = $("[data-cot-renta]");
    const renta = aj.cot.rentas?.[aj.cot.destino] ?? n(q.renta);
    if (document.activeElement !== rInput) rInput.value = renta;
    const c = cotizar(aj.cot.destino, aj.cot.personas, renta);
    const nombre = Object.fromEntries(D.cotizacion.renglones.map((r) => [r.id, r.n]));
    const etiquetaRenta = `Renta · ${esc(q.casa)}`;
    $("[data-cot-tabla]").innerHTML = `<table class="tabla"><tbody>
      ${c.filas.map((x) => `<tr><td>${x.id === "renta" ? etiquetaRenta : esc(nombre[x.id])}${x.est && x.v != null && !x.cero ? '<span class="est">estimación</span>' : ""}${x.cero ? '<span class="est">no aplica</span>' : ""}</td><td>${x.v == null ? '<span class="falta">sin dato publicado</span>' : dinero(x.v)}</td></tr>`).join("")}
      <tr class="total"><td>Al mes</td><td>${dinero(c.mes)}</td></tr>
      <tr class="sub"><td>Primer mes: depósito (${n(q.deposito_meses)} ${n(q.deposito_meses) === 1 ? "mes" : "meses"}${est(q.deposito_meses) ? ", supuesto" : ""}), batería, trámite y vuelo de ida</td><td>${dinero(c.unica)}</td></tr>
      <tr class="sub"><td>Primer año completo</td><td>${dinero(c.anio)}</td></tr>
      <tr class="sub"><td>Trámite</td><td style="font-weight:500;font-size:14px">${esc(q.tramite_txt)}</td></tr>
    </tbody></table>
    ${c.faltan.length ? `<p class="aviso">Falta dato publicado de: ${c.faltan.map((x) => esc(nombre[x].toLowerCase())).join(", ")}. El total no lo incluye.</p>` : ""}
    <p class="aviso">${esc(D.cotizacion.fuera)} ${esc(D.cotizacion.unica_vez.bateria[2])}.</p>`;
    // comparación
    const filas = orden().filter(({ d }) => D.cotizacion.destinos[d.id]).map(({ d }) => ({ d, c: cotizar(d.id, aj.cot.personas, aj.cot.rentas?.[d.id]) }));
    const max = Math.max(...filas.map((x) => x.c.mes));
    $("[data-cot-comparar]").innerHTML = filas.map(({ d, c }) => `<div class="comp"><span>${esc(d.nombre)}</span><div class="barra-c" style="width:${(c.mes / max) * 100}%"></div><b>${dinero(c.mes)}${c.faltan.length ? "*" : ""}</b></div>`).join("") + `<p class="nota-mapa">* sin ${[...new Set(filas.flatMap((x) => x.c.faltan))].map((x) => nombre[x].toLowerCase()).join(" ni ")}, que no se publican.</p>`;
  }

  // ---------- todas las casas ----------
  function pintarCasas() {
    const fd = aj.filtros.destino, fp = +aj.filtros.precio || 0, fl = aj.filtros.larga, fz = aj.filtros.luz;
    const nombre = Object.fromEntries(D.destinos.map((d) => [d.id, d.nombre]));
    let lista = [];
    for (const { d } of orden()) for (const c of d.casas) lista.push({ ...c, dest: d.id });
    lista = lista.filter((c) => (!fd || c.dest === fd) && (!fp || (c.mes && c.mes <= fp)) && (!fl || c.larga) && (!fz || /solar|bater|planta|gener/i.test(c.luz)));
    $("[data-conteo]").textContent = `${lista.length} de ${D.total_casas} casas`;
    $("[data-rejilla]").innerHTML = lista.map((c, i) => `<article class="casa">
      <div class="foto">${c.fotos[0] ? `<img src="${esc(c.fotos[0])}" alt="${esc(c.n)}" loading="lazy" referrerpolicy="no-referrer" data-casa-foto="${i}">` : '<div class="sinfoto">El anuncio no tiene foto pública</div>'}<span class="dest">${esc(nombre[c.dest])}</span></div>
      <div class="casa-cuerpo">
        <h4>${esc(c.n)}</h4>
        <div class="zona">${esc(c.zona)}</div>
        <div class="precio-c">${c.mes ? usd(c.mes) + " <small>al mes</small>" : c.noche ? usd(c.noche) + " <small>la noche</small>" : "Precio por consultar"}</div>
        <div class="datos-c">${[c.rec ? c.rec + " rec." : "", c.banos ? c.banos + " baños" : "", c.plazo].filter(Boolean).map(esc).join(" · ")}</div>
        <div class="marcas">${c.larga ? "<span>Renta larga</span>" : '<span class="no">Plazo sin confirmar</span>'}${c.alberca ? "<span>Alberca</span>" : ""}${/solar|bater|planta|gener/i.test(c.luz) ? `<span>Luz: ${esc(c.luz.split(/[(,;]/)[0])}</span>` : ""}${/starlink/i.test(c.internet) ? "<span>Starlink</span>" : ""}${c.verif === false ? '<span class="no">Sin verificar</span>' : ""}</div>
        ${c.si ? `<div class="datos-c">${esc(c.si)}</div>` : ""}
        <a class="ver" href="${esc(c.url)}" target="_blank" rel="noopener">Ver anuncio →</a>
      </div></article>`).join("");
    $$("[data-casa-foto]").forEach((img) => img.addEventListener("click", () => {
      const c = lista[+img.dataset.casaFoto];
      abrirVisor(c.fotos.map((src) => ({ src, credito: creditoAnuncio(c), txt: c.n })), 0);
    }));
    $$("img[data-casa-foto]").forEach((img) => img.addEventListener("error", () => { img.replaceWith(Object.assign(document.createElement("div"), { className: "sinfoto", textContent: "La foto ya no carga: ver anuncio" })); }, { once: true }));
  }

  // ---------- tamaño de letra ----------
  function aplicarEscala() { document.documentElement.style.setProperty("--escala", [0.9, 1, 1.1, 1.25, 1.45][aj.escala]); }

  // ---------- eventos ----------
  function eventos() {
    document.addEventListener("click", (ev) => {
      const t = ev.target;
      const perfil = t.closest("[data-perfil]");
      if (perfil) { const p = D.perfiles.find((x) => x.id === perfil.dataset.perfil); aj.perfil = p.id; aj.pesos = { ...p.pesos }; guardar(); pintarPerfiles(); pintarPesos(); pintarRanking(); pintarDestinos(); return; }
      const fila = t.closest(".fila-rank"); if (fila && !t.closest("a")) { fila.classList.toggle("abierta"); return; }
      const ird = t.closest("[data-ir-destino]"); if (ird) { irDestino(ird.dataset.irDestino); return; }
      const irc = t.closest("[data-ir-cotiza]"); if (irc) { aj.cot.destino = irc.dataset.irCotiza; guardar(); pintarCotiza(); document.getElementById("cotizacion").scrollIntoView(); return; }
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
      if (t.matches("[data-cot-renta]")) { aj.cot.rentas = aj.cot.rentas || {}; aj.cot.rentas[aj.cot.destino] = Math.max(0, +t.value || 0); guardar(); pintarCotiza(); }
    });
    document.addEventListener("change", (ev) => {
      const t = ev.target;
      if (t.matches("[data-peso]")) pintarDestinos();
      if (t.matches("[data-cot-destino]")) { aj.cot.destino = t.value; guardar(); pintarCotiza(); }
      if (t.matches("[data-cot-personas]")) { aj.cot.personas = +t.value; guardar(); pintarCotiza(); }
      if (t.matches("[data-cot-mxn]")) { aj.cot.mxn = t.checked; guardar(); pintarCotiza(); }
      if (t.matches("[data-f-destino]")) { aj.filtros.destino = t.value; guardar(); pintarCasas(); }
      if (t.matches("[data-f-precio]")) { aj.filtros.precio = t.value; guardar(); pintarCasas(); }
      if (t.matches("[data-f-larga]")) { aj.filtros.larga = t.checked; guardar(); pintarCasas(); }
      if (t.matches("[data-f-luz]")) { aj.filtros.luz = t.checked; guardar(); pintarCasas(); }
    });
  }

  // ---------- arranque ----------
  async function iniciar() {
    D = await fetch("datos.json", { cache: "no-cache" }).then((r) => r.json());
    const g = leerAjustes(), base = D.perfiles[0];
    aj = {
      perfil: g.perfil === undefined ? base.id : g.perfil, pesos: { ...base.pesos, ...(g.pesos || {}) }, escala: Number.isInteger(g.escala) ? g.escala : 1,
      capa: g.capa || "mapa", cot: { destino: "roatan", personas: 3, mxn: false, rentas: {}, ...(g.cot || {}) }, filtros: { destino: "", precio: "", larga: false, luz: false, ...(g.filtros || {}) },
    };
    if (!D.cotizacion.destinos[aj.cot.destino]) aj.cot.destino = "roatan";
    aplicarEscala();
    $$("[data-fecha]").forEach((x) => (x.textContent = fechaLarga(D.fecha)));
    $$("[data-total-casas]").forEach((x) => (x.textContent = D.total_casas));
    $$("[data-mxn]").forEach((x) => (x.textContent = D.mxn));
    const r4 = D.destinos.find((d) => d.id === "roatan").fotos[0];
    $("[data-credito-portada]").innerHTML = `Foto: <a href="${esc(r4.pag)}" target="_blank" rel="noopener">${esc(r4.autor)}</a>, ${esc(r4.lic)}`;
    $("[data-f-destino]").innerHTML += D.destinos.map((d) => `<option value="${d.id}">${esc(d.nombre)}</option>`).join("");
    $("[data-f-destino]").value = aj.filtros.destino; $("[data-f-precio]").value = aj.filtros.precio; $("[data-f-larga]").checked = aj.filtros.larga; $("[data-f-luz]").checked = aj.filtros.luz;
    $("[data-firmar]").innerHTML = D.antes_de_firmar.map((x) => `<li>${esc(x)}</li>`).join("");
    pintarElegidas(); pintarPerfiles(); pintarPesos(); iniciarMapa(); pintarRanking(); pintarDestinos(); pintarCotiza(); pintarCasas(); eventos();
  }
  iniciar().catch((e) => { console.error(e); document.querySelector("main").insertAdjacentHTML("afterbegin", '<p style="padding:20px">No se pudo cargar la investigación. Recarga la página.</p>'); });
  // RLR
})();
