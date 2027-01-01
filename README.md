# Medieval Godsim 🏰

Prototipo jugable de estrategia y simulación de aldea medieval en navegador. *Sandbox* puro: no hay victoria, solo una aldea que prospera o colapsa según tu urbanismo, tus políticas y lo que aproveches los días de mercado.

**Jugar:** https://elthamare.github.io/medieval-godsim/

## Cómo se juega

- **Control indirecto:** no controlas aldeanos. Colocas edificios, eliges políticas y decides en el mercado; ellos comen, duermen, trabajan, enferman, se defienden y mueren por su cuenta.
- Arrastra para moverte por el mapa (100×100), rueda del ratón o pellizca para zoom, WASD/flechas también. Elige un edificio en la barra inferior: se tiñe de verde suave donde cabe, toca el sitio exacto y valida para construirlo ahí; los aldeanos lo levantarán.
- Sin casas, los inmigrantes montan tiendas de campaña. Sin comida, hambre. Los caminos aparecen solos donde la gente camina (hierba → sendero → grava → calzada).
- Edificios por *tiers*: Tier 2 con 10 aldeanos, Tier 2 incluye el molino, que mejora las granjas cercanas; Tier 3 (defensa) con 20 o tras la primera incursión. Cada 10 días hay **día de mercado** con construcciones temporales e intercambios.
- Cinco políticas con pros y contras, eventos (sequía, plaga, cosecha arruinada, incursiones, fiestas), registro cronológico, guardar/cargar en `localStorage`.
- Pausa / 1× / 2× / 4×, con día, estación y año. Música medieval sintetizada con Web Audio (sin archivos), con mute y volumen.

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

- `src/sim.js` — simulación pura sin DOM (terreno procedural, agentes autónomos, A* acotado, caminos por desgaste, eventos, mercado, políticas, guardar/cargar). Testeable en Node.
- `src/main.js` — render Canvas pixel art con sprites Kenney, caminos con desgaste y bordes emborronados, colocación en dos pasos (elegir sitio en verde suave y validar), UI y audio Web Audio sintetizado.
- `src/atlas.js` — atlas de sprites incrustado en base64 (el snapshot de GitHub solo admite UTF-8); la copia PNG está en `assets/atlas.png` y se regenera con `tools/make_atlas.py` desde los packs descargados.
- Música y efectos sintetizados por código, sin archivos de audio.

## Créditos de arte

Sprites de **Kenney** (https://kenney.nl), licencia **CC0 1.0** (dominio público; crédito no obligatorio, pero se da): packs *Medieval RTS*, *Tiny Town*, *Tiny Farm*, *Roguelike Characters* y *Roguelike/RPG pack*, descargados de kenney.nl y verificados CC0 en la página de cada pack y en su `License.txt`. Algunos tejados llevan variantes de color y los campos, pozos, muelles y empalizadas se componen con esos sprites.
