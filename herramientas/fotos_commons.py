# RLR · baja las fotos de Commons de cada destino a publico/fotos/ con su crédito — Ricardo López Reyero
import json, sys, time, urllib.request, urllib.parse, pathlib, re
INV = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(sys.argv[2])
UA = {"User-Agent": "nomada-atlas/1.0 (personal research page)"}
def get(url):
    for i in range(5):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40).read()
        except Exception as e:
            time.sleep(4 + i * 4)
    raise RuntimeError(url)
creditos = {}
for f in sorted(INV.glob("*.json")):
    d = json.loads(f.read_text()); clave = f.stem; lista = []
    for i, p in enumerate(d.get("fotos_destino", [])):
        t = p.get("archivo_commons")
        if not t: continue
        t = t if t.startswith("File:") else "File:" + t
        q = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "titles": t, "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": 1600, "format": "json"})
        info = list(json.loads(get(q))["query"]["pages"].values())[0]
        if "imageinfo" not in info: print("NO EXISTE", t); continue
        ii = info["imageinfo"][0]; md = ii.get("extmetadata", {})
        lic = md.get("LicenseShortName", {}).get("value", "")
        autor = re.sub(r"<[^>]+>", "", md.get("Artist", {}).get("value", "")).strip()
        nombre = f"{clave}-{i+1}.jpg"; destino = OUT / nombre
        if not destino.exists():
            destino.write_bytes(get(ii.get("thumburl") or ii["url"])); time.sleep(1.5)
        lista.append({"archivo": "fotos/" + nombre, "titulo": t, "autor": autor[:80], "licencia": lic, "pagina": ii["descriptionurl"], "que_muestra": p.get("que_muestra", "")})
        print(nombre, lic, autor[:40])
    creditos[clave] = lista
(OUT / "creditos.json").write_text(json.dumps(creditos, ensure_ascii=False, indent=1))
