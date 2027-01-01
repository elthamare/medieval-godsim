# Medieval Godsim 🏰

Prototipo jugable de estrategia y simulación de aldea medieval en navegador. *Sandbox* puro: no hay victoria, solo una aldea que prospera o colapsa según tu urbanismo, tus políticas y lo que aproveches los días de mercado.

**Jugar:** https://elthamare.github.io/medieval-godsim/

## Cómo se juega

- **Control indirecto:** no controlas aldeanos. Colocas edificios, eliges políticas y decides en el mercado; ellos comen, duermen, trabajan, enferman, se defienden y mueren por su cuenta.
- Arrastra para moverte por el mapa (100×100), rueda del ratón o pellizca para zoom, WASD/flechas también. Elige un edificio en la barra inferior y toca el mapa para construirlo: los aldeanos lo levantarán.
- Sin casas, los inmigrantes montan tiendas de campaña. Sin comida, hambre. Los caminos aparecen solos donde la gente camina (hierba → sendero → grava → calzada).
- Edificios por *tiers*: Tier 2 con 10 aldeanos, Tier 3 (defensa) con 20 o tras la primera incursión. Cada 10 días hay **día de mercado** con construcciones temporales e intercambios.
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
- `src/main.js` — render Canvas pixel art (buffer lógico 8×8 por celda, `imageSmoothingEnabled=false`, personajes 3×4), UI y audio Web Audio sintetizado.
- Sin assets externos: sprites, iconos y música se generan por código.
