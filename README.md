# Nómada

**Ver en vivo: [nomada.capitaltorreon.com](https://nomada.capitaltorreon.com)**

<!-- RLR · Ricardo López Reyero -->
Dónde vivir 2 a 3 años trabajando por videollamada, con Starlink, colegio cerca y buena vista. La investigación se hizo el 12 de diciembre de 2026 y cubre 7 destinos y 84 casas, con mapa, fotos, ranking ajustable y cotización.

Arriba hay un selector, **Solo · Pareja · Familia**, que recalcula toda la página: la portada, las dos casas, el ranking (sin niños el colegio no cuenta), el mapa, los destinos, la cotización y el costo de vivir en cada una de las 84 casas. Liga directa a cada escenario: `?para=solo`, `?para=pareja` o `?para=familia`. Las casas y los supuestos de cada escenario están en `escenarios`, `factores` y `cotizacion.destinos[*].casas` de `datos/decision.json`.

| Lugar | Destino | Calificación (perfil equilibrado) |
|---|---|---|
| 1 | El Tunco · San Blas, El Salvador | 7.3 |
| 2 | Roatán, Honduras | 6.8 |
| 3 | Lago de Atitlán, Guatemala | 6.3 |
| 4 | Minca · Santa Marta, Colombia | 6.3 |
| 5 | Bocas del Toro, Panamá | 5.9 |
| 6 | Palomino, Colombia | 4.6 |
| — | San Juan del Sur · Popoyo, Nicaragua | descartado: la aduana decomisa el Starlink |

Si manda el paraíso, gana Roatán (7.5).

## Cómo está hecho

```
datos/investigacion/*.json   lo que se encontró por destino (casas, colegios, luz, seguridad, salud, visa)
datos/decision.json          las calificaciones con su porqué, las dos casas elegidas y la cotización (se edita a mano)
herramientas/armar.py        junta las dos cosas en publico/datos.json
herramientas/fotos_commons.py baja las fotos de Wikimedia Commons con autor y licencia
publico/                     la página (index.html, app.js, estilo.css, Leaflet)
```

Para cambiar una calificación o un precio, edita `datos/decision.json` y luego:

```bash
python3 -I herramientas/armar.py && env -u CLOUDFLARE_API_TOKEN -u CLOUDFLARE_ACCOUNT_ID npx wrangler deploy
```

Login: el widget de [login.capitaltorreon.com](https://login.capitaltorreon.com) va arriba a la derecha, y lo que acomodas (pesos del ranking, cotización, filtros) se guarda en `nomada_ajustes`. La página no se indexa: lleva `noindex` y `robots.txt`.
