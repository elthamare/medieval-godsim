# Medieval Godsim 🏰

Estrategia y simulación de pueblos medievales en navegador. *Sandbox* puro: no hay victoria. Tres pueblos con carácter propio nacen en un mapa grande, cada uno con su gobernante, sus recursos y su cola de construcción; tú encargas y priorizas, ellos deciden dónde y cómo. Comercian entre sí, reciben caravanas de fuera, migran, fundan pueblos nuevos y eligen políticas obligatorias que se acumulan en capas.

**Jugar:** https://elthamare.github.io/medieval-godsim/

## Cómo se juega

- **No colocas edificios:** tocas un pueblo y se abre su pergamino. Añades edificios a su cola y los ordenas; el pueblo elige el sitio, reúne materiales y manda constructores. Los habitantes también añaden lo que necesitan, y una urgencia puede adelantarse a tu encargo.
- **El gobernante manda mucho:** previsión, orden, ambición, mano dura o blanda, comercio, fe y apertura. Uno bueno hace evolucionar el pueblo entero solo; uno malo lo deja en supervivencia precaria. Puedes sustituirlo, pero es un proceso: año de transición y elección entre dos políticas problemáticas.
- **Recursos propios por pueblo.** Lo que se mueve entre pueblos viaja con porteadores por los caminos, con riesgo de asalto. Precios por escasez real; la caravana extranjera paga fijo y trae ofertas.
- **Políticas obligatorias:** cada año cada pueblo elige entre dos; cada dos años, la región entera (esa pausa el juego). Efectos pequeños que se acumulan, temporales o perpetuos. Si ignoras la de un pueblo, decide su gobernante.
- **Desbloqueo orgánico:** nada se investiga. Los edificios aparecen cuando el pueblo ya vive de forma que los sostiene (población, excedente, mercado usado, oficios, peligro), y el pergamino dice el motivo. De la casa y el granero a la lonja, la muralla y el castillo pequeño.
- Caminos por desgaste también entre pueblos (hierba → sendero → grava → calzada), eventos locales (sequía, plaga, incursión, fiesta), registro cronológico, guardar/cargar en `localStorage`, pausa/1×/2×/4× y música medieval sintetizada con Web Audio.

## Ejecutar en local

Sin dependencias ni build. Sirve la carpeta con cualquier servidor estático:

```bash
python3 -m http.server 8000
# abre http://localhost:8000
```

Tests de simulación (Node ≥ 18):

```bash
node test/sim.test.js
```

## Publicar en GitHub Pages

El repo es estático tal cual: en GitHub, *Settings → Pages → Build and deployment → Deploy from a branch*, rama `main`, carpeta `/ (root)`. La web queda en `https://elthamare.github.io/medieval-godsim/`.

## Arquitectura

- `src/sim.js` — simulación pura sin DOM: terreno procedural 160×160, pueblos con gobernante y cola autónoma, agentes con puestos reales, comercio con porteadores, políticas en dos niveles, desbloqueo orgánico, eventos, guardar/cargar. Testeable en Node.
- `src/main.js` — render Canvas con sprites Kenney, interfaz ligera de iconos y pergaminos pop-up, cámara de región a pueblo, audio Web Audio sintetizado.
- `src/atlas.js` — atlas de sprites incrustado en base64 (el snapshot de GitHub solo admite UTF-8); la copia PNG está en `assets/atlas.png` y se regenera con `tools/make_atlas.py` desde los packs descargados.

## Créditos de arte

Sprites de **Kenney** (https://kenney.nl), licencia **CC0 1.0** (dominio público; crédito no obligatorio, pero se da): packs *Medieval RTS*, *Tiny Town*, *Tiny Farm*, *Roguelike Characters* y *Roguelike/RPG pack*, descargados de kenney.nl y verificados CC0 en la página de cada pack y en su `License.txt`. Algunos tejados llevan variantes de color por pueblo y los campos, pozos, muelles y empalizadas se componen con esos sprites.
