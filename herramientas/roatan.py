# RLR · arma publico/index.html: Roatán al frente (Ricardo López Reyero)
# Lee datos/roatan/pagina.json (lo curado a mano) y publico/datos.json (las casas investigadas).
import json, math, re, html
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
P = json.loads((RAIZ / "datos" / "roatan" / "pagina.json").read_text())
D = json.loads((RAIZ / "publico" / "datos.json").read_text())
R = next(d for d in D["destinos"] if d["id"] == "roatan")
CASAS = {c["url"]: c for c in R["casas"]}
C = P["contactos"]
e = lambda s: html.escape(str(s if s is not None else ""), quote=True)


def km(a, b):
    r = math.pi / 180
    h = math.sin((b[0] - a[0]) * r / 2) ** 2 + math.cos(a[0] * r) * math.cos(b[0] * r) * math.sin((b[1] - a[1]) * r / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))


def kmtxt(x):
    return f"{round(x * 1000 / 50) * 50:.0f} m" if x < 1 else f"{x:.1f} km"


def digitos(n):
    return re.sub(r"\D", "", n)


def botones(c, grande=False):
    """Botones de un clic para un contacto: WhatsApp, llamar, correo, web, mapa, redes."""
    g = " grande" if grande else ""
    out = []
    for t in c.get("tels", []):
        if t.get("wa"):
            out.append(f'<a class="b wa{g}" href="https://wa.me/{digitos(t["num"])}" target="_blank" rel="noopener">WhatsApp <small>{e(t.get("et", ""))}</small></a>')
    for t in c.get("tels", []):
        mas = "+" if t["num"].startswith("+") else ""
        out.append(f'<a class="b tel{g}" href="tel:{mas}{digitos(t["num"])}">Llamar <small>{e(t.get("et") or t["num"])}</small></a>')
    for m in c.get("correos", []):
        out.append(f'<a class="b{g}" href="mailto:{e(m)}">{e(m)}</a>')
    if c.get("web"):
        out.append(f'<a class="b{g}" href="{e(c["web"])}" target="_blank" rel="noopener">Página</a>')
    if c.get("maps"):
        out.append(f'<a class="b{g}" href="{e(c["maps"])}" target="_blank" rel="noopener">Cómo llegar</a>')
    if c.get("fb"):
        out.append(f'<a class="b{g}" href="{e(c["fb"])}" target="_blank" rel="noopener">Facebook</a>')
    if c.get("ig"):
        out.append(f'<a class="b{g}" href="{e(c["ig"])}" target="_blank" rel="noopener">Instagram</a>')
    return f'<div class="btns">{"".join(out)}</div>'


def quien(c):
    partes = [c.get("persona"), c.get("horario")]
    partes = [p for p in partes if p]
    return f'<span class="quien">{e(" · ".join(partes))}</span>' if partes else ""


# ---------- casas ----------
FAV = P["casas"][0]
fav_c = CASAS[FAV["url"]]
CASA_LL = (fav_c["lat"], fav_c["lng"])
LUGARES = P["lugares"]  # colegio, hospital, súper, aeropuerto…
BIIS = next(l for l in LUGARES if l["id"] == "biis")


def tarjeta_casa(i, h):
    c = CASAS[h["url"]]
    fotos = c.get("fotos") or []
    fav = i == 0
    d_col = km((c["lat"], c["lng"]), (BIIS["lat"], BIIS["lng"]))
    d_bu = min(km((c["lat"], c["lng"]), (b["lat"], b["lng"])) for b in P["buceo"])
    chips = [f'{c["rec"]} recámaras', f'{c["banos"]:g} baños' if c.get("banos") else None,
             "planta de luz" if "planta" in (c.get("luz") or "") else None, "alberca" if c.get("alberca") else None,
             f"colegio a {kmtxt(d_col)}", f"buceo a {kmtxt(d_bu)}"]
    chips = "".join(f"<li>{e(x)}</li>" for x in chips if x)
    chips += "".join(f'<li class="no">{e(x)}</li>' for x in h.get("ojo", []))
    pros = "".join(f"<li>{e(x)}</li>" for x in h["pros"]) + "".join(f'<li class="contra">{e(x)}</li>' for x in h.get("contras", []))
    ct = C[h["contacto"]]
    preg = "".join(f"<li>{e(x)}</li>" for x in h.get("preguntar", []))
    galeria = ""
    if fotos:
        galeria = (f'<img src="{e(fotos[0])}" alt="Foto de {e(h["corto"])}" loading="{"eager" if fav else "lazy"}" decoding="async" data-fotos=\'{e(json.dumps(fotos))}\'>'
                   + (f'<button class="fl prev" data-mover="-1" aria-label="Foto anterior">‹</button><button class="fl next" data-mover="1" aria-label="Foto siguiente">›</button><span class="cnt">1 / {len(fotos)}</span>' if len(fotos) > 1 else ""))
    return f'''<article class="casa{" fav" if fav else ""}" id="casa-{i + 1}">
  <div class="fotos"><span class="num">{"★ La favorita" if fav else i + 1}</span>{galeria}</div>
  <div class="cuerpo">
    <h3>{e(h["corto"])}</h3>
    <div class="precio">{e(h["precio"])} <small>· {e(h["zona"])}</small></div>
    <ul class="chips">{chips}</ul>
    <ul class="pros">{pros}</ul>
    {f'<details class="preg"><summary>Qué preguntar antes de firmar</summary><ol>{preg}</ol></details>' if preg else ""}
    <div class="contacto">{quien(ct)}{botones(ct, fav)}<div class="btns"><a class="b" href="{e(c["url"])}" target="_blank" rel="noopener">Ver anuncio y fotos</a>{f'<a class="b" href="{e(h["venta"])}" target="_blank" rel="noopener">Anuncio de venta</a>' if h.get("venta") else ""}<a class="b" href="https://www.google.com/maps/search/?api=1&amp;query={c["lat"]},{c["lng"]}" target="_blank" rel="noopener">Ubicación{" aproximada" if c.get("aprox") else ""}</a></div></div>
  </div>
</article>'''


casas_html = "".join(tarjeta_casa(i, h) for i, h in enumerate(P["casas"]))

# ---------- más opciones (tarjetas chicas) ----------
MAS = P.get("mas")
mas_html = ""
if MAS:
    def tarjeta_mas(i, m):
        foto = f'<img src="/fotos/roatan-mas-{e(m["f"])}.jpg" alt="Foto de {e(m["n"])}" loading="lazy" decoding="async">' if m.get("f") else ""
        if len(m.get("fotos", [])) > 1:  # varias fotos: se deslizan de lado
            foto = (f'<div class="tira" tabindex="0" role="group" aria-label="{len(m["fotos"])} fotos de {e(m["n"])}">'
                    + "".join(f'<img src="/fotos/roatan-mas-{e(x)}.jpg" alt="{e(m["n"])}, foto {k} de {len(m["fotos"])}" loading="lazy" decoding="async">' for k, x in enumerate(m["fotos"], 1))
                    + f'</div><small class="tira-n">{len(m["fotos"])} fotos · desliza</small>')
        anuncio = f'<div class="btns"><a class="b" href="{e(m["u"])}" target="_blank" rel="noopener">Ver anuncio</a></div>' if m.get("u") else ""
        return (f'<article class="mas" id="casa-{i}">{foto}<div><h4><span class="nm">{i}</span>{e(m["n"])}</h4><span class="por">{e(m["z"])}</span><b class="pm">{e(m["p"])}</b>'
                f'<p>{e(m["d"])}</p><p class="ojo">Ojo: {e(m["ojo"])}</p>{botones(C[m["c"]])}{anuncio}</div></article>')
    mas_html = f'<div class="ancho" id="mas"><p class="ceja">{e(MAS["ceja"])}</p><h3 class="mas-t">{e(MAS["titulo"])}</h3><div class="mas-rej">{"".join(tarjeta_mas(i, m) for i, m in enumerate(MAS["casas"], len(P["casas"]) + 1))}</div></div>'

# ---------- precios pedidos (los llena la tarea de seguimiento) ----------
PR = P.get("precios")
precios_html = ""
if PR:
    filas = "".join(
        f'<tr><td><b>{e(f["casa"])}</b><br><small>publicado: {e(f["publicado"])}</small></td>'
        + "".join(f'<td>{e(f[k]) if f.get(k) else "<span class=espera>—</span>"}</td>' for k in ("semana", "mes", "anio"))
        + f'<td><small>{e(f["estado"])}</small></td></tr>' for f in PR["filas"])
    precios_html = f'''<div class="ancho precios" id="precios"><h3>{e(PR["titulo"])}</h3><div class="tabla-x"><table><thead><tr><th>Casa</th><th>Semana</th><th>Mes</th><th>Año, pagado al mes</th><th>Estado</th></tr></thead><tbody>{filas}</tbody></table></div><p class="nota">{e(PR["nota"])}</p></div>'''

# ---------- buceo ----------
def tarjeta_buceo(b):
    ct = C[b["contacto"]]
    d = km(CASA_LL, (b["lat"], b["lng"]))
    precios = "".join(f"<li><span>{e(k)}</span><b>{e(v)}</b></li>" for k, v in b["precios"])
    return f'''<article class="tarjeta"><span class="et">{e(b["et"])} · a {kmtxt(d)} de la casa</span><h3>{e(b["n"])}</h3><p>{e(b["por_que"])}</p>
<ul class="lista-p">{precios}</ul><p><b>Para la niña:</b> {e(b["nina"])}</p><p><b>Sitios cerca:</b> {e(b["sitios"])}</p>{quien(ct)}{botones(ct)}</article>'''


buceo_html = "".join(tarjeta_buceo(b) for b in P["buceo"])

# ---------- directorio ----------
def item(it):
    datos = it.get("contacto") or {}
    por = f'<span class="por">{e(it["por"])}</span>' if it.get("por") else ""
    return f'<div class="item"><b>{e(it["n"])}</b>{por}{quien(datos)}{botones(datos)}</div>'


def categoria(cat):
    filas = []
    for x in cat.get("datos", []):
        liga = f' <a href="{e(x["fuente"])}" target="_blank" rel="noopener">fuente</a>' if x.get("fuente") else ""
        filas.append(f"<li>{e(x['t'])}{liga}</li>")
    datos = f'<ul class="datos">{"".join(filas)}</ul>' if filas else ""
    items = "".join(item(i) for i in cat["items"])
    return f'<section class="cat" id="dir-{e(cat["id"])}"><h3><span aria-hidden="true">{cat["ico"]}</span>{e(cat["titulo"])}</h3>{items}{datos}</section>'


dir_html = "".join(categoria(c) for c in P["directorio"])

# ---------- pasos ----------
def paso(p):
    fuera = lambda u: ' target="_blank" rel="noopener"' if u.startswith("http") else ""
    bts = "".join(f'<a class="b{" wa" if "wa.me" in u else ""}" href="{e(u)}"{fuera(u)}>{e(t)}</a>' for t, u in p.get("ligas", []))
    return f'<li><b>{e(p["t"])}</b> {e(p.get("d", ""))}{f"<div class=btns>{bts}</div>" if bts else ""}</li>'


pasos_html = "".join(paso(p) for p in P["pasos"])
falta_html = "".join(f"<li>{e(x)}</li>" for x in P["falta"])

# ---------- mapa (puntos en línea, Leaflet se carga al llegar) ----------
pts = []
for i, h in enumerate(P["casas"]):
    c = CASAS[h["url"]]
    pts.append({"t": "casa", "i": i + 1, "n": h["corto"], "lat": c["lat"], "lng": c["lng"], "p": h["precio"], "f": (c.get("fotos") or [""])[0], "u": f"#casa-{i + 1}", "aprox": c.get("aprox")})
for i, m in enumerate(P["mas"]["casas"], len(P["casas"]) + 1):
    if m.get("lat"):
        pts.append({"t": "casa", "i": i, "n": m["n"], "lat": m["lat"], "lng": m["lng"], "p": m["p"], "f": f'/fotos/roatan-mas-{m["f"]}.jpg' if m.get("f") else "", "u": f"#casa-{i}", "aprox": True})
for x in P["playas"]:
    pts.append({"t": "playa", "n": x["n"], "lat": x["lat"], "lng": x["lng"], "p": x["p"], "ico": "🏖️"})
for x in P["supers"]["lista"]:
    pts.append({"t": "super", "n": x["n"], "lat": x["lat"], "lng": x["lng"], "p": x["et"] + " · " + x["dir"], "f": f'/fotos/roatan-super-{x["id"]}.jpg', "ico": "🛒", "u": "#super"})
for x in R["buceo"]["sitios"]:
    if x.get("lat"):
        pts.append({"t": "sitio", "n": x["n"], "lat": x["lat"], "lng": x["lng"], "p": "Sitio de buceo" + (f' · {x["nivel"]}' if x.get("nivel") else ""), "aprox": x.get("coords_aprox"), "u": "/roatan/"})
for b in P["buceo"]:
    pts.append({"t": "bu", "n": b["n"], "lat": b["lat"], "lng": b["lng"], "p": b["et"], "u": "#buceo"})
for l in LUGARES:
    pts.append({"t": "lugar", "n": l["n"], "lat": l["lat"], "lng": l["lng"], "p": l.get("p", ""), "ico": l["ico"], "u": l.get("u", "")})

L = P["llegar"]
def tarjeta_vuelo(o):
    filas = "".join(f'<li><span>{e(k)}</span><b>{e(v)}</b></li>' for k, v in o["filas"])
    return f'<article class="tarjeta"><span class="et">{e(o["et"])}</span><h3>{e(o["titulo"])}</h3><p>{e(o["txt"])}</p><ul class="lista-p">{filas}</ul></article>'
llegar_html = "".join(tarjeta_vuelo(o) for o in [L] + L.get("mas", []))

# ---------- súper ----------
S = P["supers"]
def tarjeta_super(x):
    maps = f'https://www.google.com/maps/search/?api=1&query={x["n"].replace(" · ", " ").replace(" ", "+")}+Roatan'
    ct = {"tels": [{"num": x["tel"], "et": ""}] if x.get("tel") else [], "web": x.get("web"), "maps": maps}
    return (f'<article class="mas"><img src="/fotos/roatan-super-{x["id"]}.jpg" alt="Foto de {e(x["n"])}" loading="lazy" decoding="async"><div>'
            f'<span class="et">{e(x["et"])} · a {kmtxt(km(CASA_LL, (x["lat"], x["lng"])))}</span><h4>{e(x["n"])}</h4><p>{e(x["por"])}</p><p><b>Dirección:</b> {e(x["dir"])}</p>{botones(ct)}</div></article>')
super_html = "".join(tarjeta_super(x) for x in S["lista"])

# ---------- en carro ----------
K = P["carro"]
dias_html = "".join(f"<li><i>{e(a)}</i><span>{e(b)}</span><b>{e(c)}</b></li>" for a, b, c in K["dias"])
FUERA = ' target="_blank" rel="noopener"'
carro_ligas = "".join(f'<a class="b" href="{e(u)}"{"" if u.startswith("tel:") else FUERA}>{e(t)}</a>' for t, u in K["ligas"])
carro_notas = "".join(f"<li>{e(x)}</li>" for x in K["notas"])

H = P["portada"]
cifras = "".join(f"<li><b>{e(v)}</b>{e(k)}</li>" for k, v in H["cifras"])
fav_ct = C[FAV["contacto"]]
wa_fav = next((t for t in fav_ct["tels"] if t.get("wa")), fav_ct["tels"][0])

pagina = f'''<!DOCTYPE html>
<!-- RLR · Nómada · Roatán al frente — Ricardo López Reyero -->
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Roatán · la casa, el buceo y los contactos · Nómada</title>
<meta name="description" content="{e(H["og"])}">
<meta name="author" content="Ricardo López Reyero">
<meta name="rev" content="181218">
<meta property="og:type" content="website">
<meta property="og:url" content="https://nomada.capitaltorreon.com/">
<meta property="og:title" content="Roatán · la casa, el buceo y los contactos">
<meta property="og:description" content="{e(H["og"])}">
<meta property="og:image" content="https://nomada.capitaltorreon.com/og-roatan.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#06303a">
<link rel="icon" href="/icono.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icono-180.png">
<link rel="preload" as="image" href="/fotos/roatan-portada-900.jpg" imagesrcset="/fotos/roatan-portada-900.jpg 900w, /fotos/roatan-portada-1600.jpg 1600w" imagesizes="100vw">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/inicio.css?v={P["v"]}">
<script>try{{var g=JSON.parse(localStorage.getItem("nomada_ajustes"))||{{}};document.documentElement.style.setProperty("--escala",[0.9,1,1.1,1.25,1.45][g.escala==null?1:g.escala])}}catch(_){{}}</script>
</head>
<body>
<!-- RLR -->
<header class="barra">
  <a class="marca" href="/" aria-label="Nómada · Roatán"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 3.5 14.2 12 12 20.5 9.8 12z" fill="currentColor"/></svg>Roatán</a>
  <nav class="menu" aria-label="Secciones"><a href="#casas">Casas</a><a href="#mapa-sec">Mapa</a><a href="#super">Súper</a><a href="#buceo">Buceo</a><a href="#contactos">Contactos</a><a href="#pasos">Pasos</a><a href="#llegar">Llegar</a><a href="/archivo/">Archivo</a></nav>
  <div class="herr"><button class="tam" data-tam="-1" aria-label="Letra más chica">A−</button><button class="tam" data-tam="1" aria-label="Letra más grande">A+</button><div class="cuenta" data-login-ct></div></div>
</header>
<main>
<section class="portada">
  <picture><source media="(min-width:901px)" srcset="/fotos/roatan-portada-1600.jpg"><img src="/fotos/roatan-portada-900.jpg" alt="El arrecife y la laguna turquesa de Roatán vistos desde el aire" fetchpriority="high" width="1600" height="900"></picture>
  <div class="portada-txt">
    <p class="ceja">{e(H["ceja"])}</p>
    <h1>{e(H["titulo"])}</h1>
    <p class="baja">{e(H["baja"])}</p>
    <ul class="cifras">{cifras}</ul>
    <div class="btns"><a class="b wa grande" href="https://wa.me/{digitos(wa_fav["num"])}" target="_blank" rel="noopener">Escribirle a la casa por WhatsApp</a><a class="b claro grande" href="#mapa-sec">Ver el mapa</a></div>
  </div>
  <p class="credito">Foto: <a href="https://commons.wikimedia.org/wiki/File:Roatan_looking_north_towards_West_End.jpg" target="_blank" rel="noopener">Pi3.124</a>, CC BY-SA 4.0</p>
</section>

<section class="sec" id="casas">
  <div class="enc"><div><p class="ceja">La favorita y tres más</p><h2>Las casas</h2></div></div>
  <div class="ancho casas">{casas_html}</div>
  <p class="ancho nota">{e(P["casas_nota"])}</p>
  {mas_html}
  {precios_html}
</section>

<section class="sec fondo" id="mapa-sec">
  <div class="enc"><div><p class="ceja">Dónde queda todo</p><h2>El mapa</h2></div><a class="b" href="/roatan/">Ver los 30 sitios de buceo →</a></div>
  <div class="ancho"><div class="mapa-caja"><div id="mapa" aria-label="Mapa de Roatán con las casas, el buceo y los lugares de diario"></div></div>
  <div class="filtros" role="group" aria-label="Qué ver en el mapa"><button aria-pressed="true" data-capa="casa">★ Casas</button><button aria-pressed="true" data-capa="lugar">🏥 Hospital y colegio</button><button aria-pressed="true" data-capa="playa">🏖️ Playas</button><button aria-pressed="true" data-capa="super">🛒 Súper</button><button aria-pressed="true" data-capa="bu">🤿 Buceo</button></div>
  <p class="nota">Toca un punto para ver qué es. La estrella es Casa Seaclusion y los números son las otras casas; los puntos azules, sitios de buceo. El departamento de USD 700 no publica su ubicación.</p></div>
  <script type="application/json" id="puntos">{json.dumps(pts, ensure_ascii=False)}</script>
</section>

<section class="sec" id="super">
  <div class="enc"><div><p class="ceja">{e(S["ceja"])}</p><h2>{e(S["titulo"])}</h2></div></div>
  <div class="ancho mas-rej">{super_html}</div>
  <p class="ancho nota">{e(S["nota"])}</p>
</section>

<section class="sec" id="buceo">
  <div class="enc"><div><p class="ceja">Dos opciones, las mejores</p><h2>Buceo</h2></div></div>
  <div class="ancho dos">{buceo_html}</div>
</section>

<section class="sec fondo" id="contactos">
  <div class="enc"><div><p class="ceja">Todo a un clic</p><h2>Contactos</h2></div></div>
  <div class="ancho dir">{dir_html}</div>
</section>

<section class="sec" id="pasos">
  <div class="enc"><div><p class="ceja">En orden</p><h2>Los pasos</h2></div></div>
  <div class="ancho"><ol class="pasos">{pasos_html}</ol>
  <p class="ceja" style="margin-top:22px">Lo que todavía no está confirmado</p><ul class="falta">{falta_html}</ul></div>
</section>

<section class="sec fondo" id="llegar">
  <div class="enc"><div><p class="ceja">Desde Torreón o Monterrey</p><h2>Cómo llegar</h2></div><a class="b" href="/archivo/#llegar">Horarios, precios y puntos →</a></div>
  <div class="ancho dos">{llegar_html}</div>
  <p class="ancho nota">{e(L.get("nota", ""))}</p>
  <div class="ancho carro" id="carro"><div class="mapa-caja"><div id="mapa-carro" aria-label="Ruta en carro de Torreón a Roatán"></div></div>
  <article class="tarjeta"><span class="et">{e(K["et"])}</span><h3>{e(K["titulo"])}</h3><p>{e(K["txt"])}</p><ol class="dias">{dias_html}</ol><ul class="pros">{carro_notas}</ul><div class="btns">{carro_ligas}</div></article></div>
  <script type="application/json" id="ruta">{json.dumps({"linea": K["linea"], "paradas": K["paradas"]}, ensure_ascii=False)}</script>
</section>
</main>
<footer class="pie"><div class="ancho"><span>Nómada · Roatán. Revisado el {e(P["fecha"])}.</span><nav><a href="/archivo/">Archivo: los siete destinos</a><a href="/archivo/#cotizacion">Cotización</a><a href="/archivo/#servicios">Servicios</a><a href="/archivo/#faltaba">Las 52 preguntas</a><a href="/roatan/">Mapa de buceo</a></nav></div></footer>
<script src="/inicio.js?v={P["v"]}" defer></script>
<script src="https://login.capitaltorreon.com/login.js" data-prefs="nomada_ajustes" defer></script>
<!-- Ricardo López Reyero · RLR · EYE -->
</body>
</html>
'''
(RAIZ / "publico" / "index.html").write_text(pagina)
(RAIZ / "publico" / "roatan" / "elegidas.json").write_text(json.dumps([h["url"] for h in P["casas"]]))
print("index.html", len(pagina.encode()), "bytes ·", len(P["casas"]), "casas ·", sum(len(c["items"]) for c in P["directorio"]), "contactos del directorio")
