# RLR · arma publico/datos.json con la investigación (datos/investigacion) y la decisión (datos/decision.json)
# Ricardo López Reyero · _k="EYE" · rev 181218
# Uso: python3 -I herramientas/armar.py   (desde la raíz del repo)
import json, pathlib, re

RAIZ = pathlib.Path(__file__).resolve().parent.parent
INV = RAIZ / "datos" / "investigacion"
dec = json.loads((RAIZ / "datos" / "decision.json").read_text())
creditos = json.loads((RAIZ / "publico" / "fotos" / "creditos.json").read_text())

# Coordenadas aproximadas por zona, para casas que no publican la suya (se marcan como aprox.)
ZONAS = [
    ("west bay", 16.2745, -86.5965), ("west end", 16.3015, -86.5925), ("top ridge", 16.3270, -86.5640),
    ("gibson", 16.3195, -86.5808), ("sandy bay", 16.3360, -86.5560), ("dixon", 16.3440, -86.5230),
    ("lomas de san blas", 16.0, 0), ("san blas", 13.4905, -89.3555), ("guadalajara", 13.4900, -89.3570),
    ("el tunco", 13.4930, -89.3830), ("xanad", 13.4950, -89.4150), ("el zonte", 13.4950, -89.4390),
    ("mizata", 13.5150, -89.6000), ("sihuapilapa", 13.5150, -89.6000), ("barra de santiago", 13.7030, -90.0190),
    ("san diego", 13.4745, -89.2490), ("santorini", 11.2600, -85.8620), ("las brisas", 11.2560, -85.8650),
    ("coco", 11.1360, -85.7930), ("marsella", 11.2990, -85.8720), ("bosques del mar", 11.3050, -85.8740),
    ("playa de san juan", 11.2530, -85.8730), ("big creek", 9.3300, -82.2520), ("arrecife frente", 9.3450, -82.2350),
    ("vía a minca", 11.1350, -74.1200),
]
ZONAS = [z for z in ZONAS if z[2] != 0]

def num(v):
    return v[0] if isinstance(v, list) else v

def coord(c, d):
    if c.get("lat") and c.get("lng"):
        return c["lat"], c["lng"], False
    z = (c.get("zona") or "").lower() + " " + (c.get("nombre") or "").lower()
    for k, la, ln in ZONAS:
        if k in z:
            return la, ln, True
    return d["lat"], d["lng"], True

def limpio(s, n=600):
    if not s: return ""
    s = re.sub(r"\s+", " ", str(s)).strip()
    return s if len(s) <= n else s[: n - 1].rsplit(" ", 1)[0] + "…"

salida = {"fecha": dec["fecha"], "mxn": dec["tipo_cambio_mxn"], "criterios": dec["criterios"], "perfiles": dec["perfiles"],
          "eleccion": dec["eleccion"], "cotizacion": dec["cotizacion"], "escenarios": dec["escenarios"], "factores": dec["factores"], "antes_de_firmar": dec["antes_de_firmar"], "destinos": []}

total_casas = 0
for clave, ed in dec["destinos"].items():
    d = json.loads((INV / f"{clave}.json").read_text())
    # segunda vuelta (más casas y servicios de la casa), si existe
    ex_p = INV / "segunda_vuelta" / f"{clave}.json"
    ex = json.loads(ex_p.read_text()) if ex_p.exists() else {}
    # lo que no había preguntado (dinero, papeles, riesgos, salud, colegio...), si existe
    pq_p = INV / "preguntas" / f"{clave}.json"
    pq = json.loads(pq_p.read_text()) if pq_p.exists() else {}
    # buceo y qué hacer (sitios, escuelas, actividades con coordenadas), si existe
    bu_p = INV / "buceo" / f"{clave}.json"
    bu = json.loads(bu_p.read_text()) if bu_p.exists() else None
    ll_p = INV / "vuelos" / f"{clave}.json"
    llegar = json.loads(ll_p.read_text()) if ll_p.exists() else None
    vistas = {c.get("url") for c in d.get("casas", [])}
    nuevas = [dict(c, _nueva=True) for c in ex.get("casas", []) if c.get("url") and c.get("url") not in vistas]
    d["casas"] = d.get("casas", []) + nuevas
    fotos = []
    cr = creditos.get(clave, [])
    for i in ed["fotos"]:
        if 0 < i <= len(cr):
            f = cr[i - 1]
            fotos.append({"src": f["archivo"], "autor": f["autor"], "lic": f["licencia"], "pag": f["pagina"], "txt": limpio(f["que_muestra"], 120)})
    casas = []
    for c in d.get("casas", []):
        la, ln, aprox = coord(c, d)
        casas.append({
            "n": limpio(c.get("nombre"), 90), "zona": limpio(c.get("zona"), 120), "lat": la, "lng": ln, "aprox": aprox,
            "tipo": c.get("tipo"), "rec": c.get("recamaras"), "banos": c.get("banos"),
            "mes": c.get("renta_mensual_usd"), "noche": c.get("precio_noche_usd"), "larga": bool(c.get("es_renta_larga_confirmada")),
            "plazo": limpio(c.get("plazo"), 160), "vista": limpio(c.get("vista"), 160), "alberca": c.get("alberca"),
            "luz": limpio(c.get("respaldo_electrico"), 90), "internet": limpio(c.get("internet"), 120),
            "colegio": limpio(c.get("distancia_colegio"), 140), "url": c.get("url"), "fotos": (c.get("fotos") or [])[:6],
            "disp": limpio(c.get("disponible_o_fecha"), 140), "si": limpio(c.get("por_que_si"), 260), "no": limpio(c.get("por_que_no"), 260),
            "verif": c.get("verificado", True), "nueva": bool(c.get("_nueva")),
        })
    total_casas += len(casas)
    colegios = [{"n": s.get("nombre"), "zona": limpio(s.get("zona"), 80), "edades": limpio(s.get("edades"), 80), "idioma": limpio(s.get("idioma"), 80),
                 "acred": limpio(s.get("acreditacion"), 160), "anual": s.get("colegiatura_usd_anual"), "dist": limpio(s.get("distancia_a_zona_recomendada"), 160),
                 "bonito": limpio(s.get("que_lo_hace_bonito"), 240), "url": s.get("url")} for s in d.get("colegios", [])[:4]]
    L, S, Sg, Sa, V, Ll = d["luz"], d["starlink"], d["seguridad"], d["salud"], d["visa"], d["llegar_desde_torreon"]
    salida["destinos"].append({
        "id": clave, "nombre": ed["nombre"], "pais": ed["pais"], "lat": d["lat"], "lng": d["lng"], "dif": ed["dif"], "zona_txt": ed["zona_txt"],
        "frase": ed["frase"], "descartado": ed.get("descartado"), "notas": ed["notas"], "fotos": fotos,
        "resumen": limpio(d["resumen"], 700), "veredicto": limpio(d["veredicto"], 700),
        "datos": [
            ["Luz", limpio(f'{L.get("que_tan_seguido_se_va","")} {L.get("duracion_tipica","")}', 420), limpio(L.get("apagones_largos_recientes"), 320)],
            ["Starlink", ("Legal" if S.get("legal_y_con_servicio") else "No autorizado") + (f' · unos USD {S["precio_mensual_usd"]} al mes' if S.get("precio_mensual_usd") else ""), limpio(S.get("nota_roaming_o_residencial"), 320)],
            ["Seguridad", limpio(Sg.get("nivel_alerta_EEUU"), 160), limpio(Sg.get("resumen"), 420)],
            ["Salud", limpio(f'{Sa.get("hospital_mas_cercano_serio","")} · {Sa.get("tiempo","")}', 300), limpio(Sa.get("pediatria_y_especialistas"), 380)],
            ["Residencia", limpio(V.get("programa"), 220), limpio(f'{V.get("duracion","")} {V.get("impuestos_sobre_ingreso_extranjero","")}', 420)],
            ["Llegar", limpio(Ll.get("ruta"), 300), limpio(str(Ll.get("horas_aprox") or "") + " h aprox." if Ll.get("horas_aprox") else "", 120)],
            ["Clima", limpio(d.get("clima_y_riesgos"), 380), ""],
        ],
        "actividades": [limpio(a, 220) for a in d.get("actividades", [])][:7],
        "colegios": colegios,
        "agencias": [{"n": limpio(a.get("nombre"), 90), "url": a.get("url")} for a in d.get("agencias_de_renta_larga", [])][:6],
        "casas": casas,
        "pendiente": [limpio(x, 260) for x in (d.get("lo_que_no_pude_comprobar") or [])][:8],
        "servicios": [{"tipo": s.get("tipo"), "n": limpio(s.get("nombre"), 90), "zona": limpio(s.get("zona"), 90), "que": limpio(s.get("que_hace"), 220),
                       "precio": limpio(s.get("precio_txt"), 180), "usd": s.get("precio_usd"), "unidad": s.get("unidad"), "url": s.get("url"),
                       "contacto": limpio(s.get("contacto_publico"), 140), "verif": bool(s.get("verificado")), "fuente": s.get("fuente"), "nota": limpio(s.get("nota"), 220)}
                      for s in ex.get("servicios", [])],
        "sueldos": [{"c": limpio(x.get("concepto"), 140), "usd": x.get("usd"), "unidad": x.get("unidad"), "fuente": x.get("fuente"), "nota": limpio(x.get("nota"), 200)} for x in ex.get("sueldos", [])],
        "preguntas": pq.get("preguntas", []), "colegios_fondo": pq.get("colegios", []), "pendiente_preguntas": [limpio(x, 260) for x in (pq.get("lo_que_no_pude_comprobar") or [])][:10],
        "buceo": ({k: bu.get(k) for k in ("sitios", "escuelas", "actividades", "seleccion", "temporada", "cuota_parque", "comparacion_caribe")} | {"pendiente": [limpio(x, 260) for x in (bu.get("lo_que_no_pude_comprobar") or [])][:8]}) if bu else None,
        "llegar": llegar,
        "pendiente_servicios": [limpio(x, 260) for x in (ex.get("lo_que_no_pude_comprobar") or [])][:8],
    })

salida["total_casas"] = total_casas
def absolutas(o):  # las fotos propias con ruta absoluta, para que sirvan desde /archivo/ y desde la raíz
    if isinstance(o, dict): return {k: absolutas(v) for k, v in o.items()}
    if isinstance(o, list): return [absolutas(v) for v in o]
    if isinstance(o, str) and o.startswith("fotos/"): return "/" + o
    return o
salida = absolutas(salida)
(RAIZ / "publico" / "datos.json").write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")))
print("destinos", len(salida["destinos"]), "casas", total_casas, "bytes", (RAIZ / "publico" / "datos.json").stat().st_size)

# Roatán al frente: la portada se arma después de datos.json
import runpy
runpy.run_path(str(RAIZ / "herramientas" / "roatan.py"))
