// Medieval Godsim — simulación pura (sin DOM). Testeable en Node y navegador.
// Rediseño: varios pueblos autónomos con gobernante, cola indirecta de obras,
// comercio entre pueblos, políticas por elección y desbloqueo orgánico.
// El jugador no coloca edificios: encarga en la cola de cada pueblo y el
// pueblo elige el sitio, reserva el coste y manda constructores.

export const W = 160, H = 160;
export const T = { GRASS: 0, WATER: 1, FOREST: 2, FERTILE: 3, ROCK: 4 };
export const SEASONS = ['Primavera', 'Verano', 'Otoño', 'Invierno'];
export const DAYS_PER_SEASON = 10;
export const DAYS_PER_YEAR = DAYS_PER_SEASON * 4;

// ---------------------------------------------------------------- edificios
// terrain: requisito de emplazamiento que el pueblo busca al elegir sitio.
//   'fertile' huella sobre tierra fértil · 'water-edge' pegada al agua
//   'forest-edge' pegada al bosque · 'rock-edge' pegada a roca · null pradera
export const BUILDINGS = {
  house:     { name: 'Casa',              icon: '🏠', w: 3, h: 3, cost: { wood: 24, stone: 0,  gold: 0 },  jobs: 0, cap: 5,   terrain: null,          group: 'vivienda',   desc: 'Aloja hasta 5 aldeanos. Sin techo no hay nacimientos ni inmigrantes contentos.' },
  granary:   { name: 'Granero',           icon: '🌾', w: 4, h: 3, cost: { wood: 34, stone: 6,  gold: 0 },  jobs: 0, cap: 350, terrain: null,          group: 'comida',     desc: 'Guarda la cosecha: +350 de almacén y menos comida echada a perder.' },
  well:      { name: 'Pozo',              icon: '🕳️', w: 2, h: 2, cost: { wood: 8,  stone: 14, gold: 0 },  jobs: 0,           terrain: null,          group: 'comunidad',  desc: 'Agua limpia: menos enfermedad y la sequía duele menos.' },
  lumber:    { name: 'Cabaña de leñador', icon: '🪓', w: 3, h: 3, cost: { wood: 16, stone: 0,  gold: 0 },  jobs: 2,           terrain: 'forest-edge', group: 'recursos',   desc: 'Junto al bosque. Produce madera.' },
  dock:      { name: 'Muelle de pesca',   icon: '🎣', w: 3, h: 2, cost: { wood: 18, stone: 0,  gold: 0 },  jobs: 2,           terrain: 'water-edge',  group: 'comida',     desc: 'Junto al agua. Pescado todo el año, menos en invierno.' },
  farm:      { name: 'Granja de trigo',   icon: '🌻', w: 4, h: 4, cost: { wood: 14, stone: 0,  gold: 0 },  jobs: 3,           terrain: 'fertile',     group: 'comida',     desc: 'Trigo en tierra fértil. Gran cosecha en otoño, casi nada en invierno.' },
  orchard:   { name: 'Huerto',            icon: '🍎', w: 3, h: 3, cost: { wood: 12, stone: 0,  gold: 4 },  jobs: 2,           terrain: 'fertile',     group: 'comida',     desc: 'Fruta y verdura en poco espacio, cosecha más repartida.' },
  corral:    { name: 'Corral de ganado',  icon: '🐑', w: 4, h: 4, cost: { wood: 26, stone: 0,  gold: 6 },  jobs: 2,           terrain: null,          group: 'comida',     desc: 'Leche, carne y pieles con ritmo estable todo el año.' },
  hunter:    { name: 'Cabaña de cazador', icon: '🏹', w: 3, h: 3, cost: { wood: 18, stone: 0,  gold: 0 },  jobs: 2,           terrain: 'forest-edge', group: 'comida',     desc: 'Caza junto al bosque: comida y pieles para comerciar.' },
  quarry:    { name: 'Cantera',           icon: '⛏️', w: 3, h: 3, cost: { wood: 16, stone: 0,  gold: 6 },  jobs: 2,           terrain: 'rock-edge',   group: 'recursos',   desc: 'Junto a la roca. Produce piedra para obras serias.' },
  mill:      { name: 'Molino',            icon: '🌬️', w: 3, h: 3, cost: { wood: 42, stone: 16, gold: 0 },  jobs: 1,           terrain: null,          group: 'comida',     desc: 'Muele el grano: granjas, cebada y huertos rinden mucho más.' },
  oven:      { name: 'Horno comunal',     icon: '🍞', w: 3, h: 3, cost: { wood: 20, stone: 22, gold: 0 },  jobs: 1,           terrain: null,          group: 'comida',     desc: 'Pan para todos: la comida cunde más y sube la moral.' },
  forge:     { name: 'Fragua',            icon: '🔨', w: 3, h: 3, cost: { wood: 26, stone: 30, gold: 10 }, jobs: 2,           terrain: null,          group: 'industria',  desc: 'Herramientas y herrajes: todo el pueblo produce mejor y vende metal.' },
  carpentry: { name: 'Carpintería',       icon: '🪚', w: 3, h: 3, cost: { wood: 30, stone: 6,  gold: 0 },  jobs: 2,           terrain: null,          group: 'industria',  desc: 'Vigas y muebles: las obras van más rápido y la madera rinde más.' },
  tavern:    { name: 'Taberna',           icon: '🍺', w: 4, h: 3, cost: { wood: 38, stone: 10, gold: 8 },  jobs: 1,           terrain: null,          group: 'comunidad',  desc: 'Cerveza y noticias: moral, viajeros y algo de oro.' },
  hall:      { name: 'Salón comunal',     icon: '🏛️', w: 4, h: 4, cost: { wood: 52, stone: 22, gold: 0 },  jobs: 1,           terrain: null,          group: 'comunidad',  desc: 'Asambleas y celebraciones: comunidad fuerte, atrae inmigrantes.' },
  chapel:    { name: 'Capilla',           icon: '⛪', w: 3, h: 4, cost: { wood: 30, stone: 34, gold: 12 }, jobs: 1,           terrain: null,          group: 'comunidad',  desc: 'Fe y consuelo: moral, peregrinos y limosnas.' },
  cemetery:  { name: 'Cementerio',        icon: '🪦', w: 4, h: 3, cost: { wood: 12, stone: 18, gold: 0 },  jobs: 0,           terrain: null,          group: 'comunidad',  desc: 'Enterrar a los muertos como es debido: moral y salud.' },
  botica:    { name: 'Botica',            icon: '🌿', w: 3, h: 3, cost: { wood: 28, stone: 8,  gold: 8 },  jobs: 1,           terrain: null,          group: 'comunidad',  desc: 'Hierbas y ungüentos: cura enfermedades y frena plagas.' },
  plaza:     { name: 'Plaza del mercado', icon: '⛲', w: 5, h: 5, cost: { wood: 30, stone: 36, gold: 14 }, jobs: 1,           terrain: null,          group: 'comercio',   desc: 'El corazón del pueblo: moral, comercio y parada de caravanas.' },
  lonja:     { name: 'Lonja',             icon: '⚖️', w: 4, h: 3, cost: { wood: 40, stone: 20, gold: 20 }, jobs: 2,           terrain: null,          group: 'comercio',   desc: 'Pesos y medidas justos: mejores precios al comerciar.' },
  bigstore:  { name: 'Almacén mayor',     icon: '📦', w: 5, h: 4, cost: { wood: 56, stone: 26, gold: 16 }, jobs: 1, cap: 800, terrain: null,          group: 'comercio',   desc: '+800 de almacén y excedentes listos para vender.' },
  weaver:    { name: 'Tejeduría',         icon: '🧶', w: 3, h: 3, cost: { wood: 30, stone: 8,  gold: 10 }, jobs: 2,           terrain: null,          group: 'industria',  desc: 'Lana y lino tejidos: convierte pieles en oro.' },
  tannery:   { name: 'Curtiduría',        icon: '👞', w: 3, h: 3, cost: { wood: 26, stone: 10, gold: 8 },  jobs: 2,           terrain: null,          group: 'industria',  desc: 'Cuero curtido: las pieles valen mucho más.' },
  pottery:   { name: 'Alfarería',         icon: '🏺', w: 3, h: 3, cost: { wood: 24, stone: 16, gold: 8 },  jobs: 2,           terrain: null,          group: 'industria',  desc: 'Cacharros de barro y piedra: oro constante.' },
  brewery:   { name: 'Cervecería',        icon: '🍻', w: 4, h: 3, cost: { wood: 36, stone: 14, gold: 12 }, jobs: 2,           terrain: null,          group: 'industria',  desc: 'Cerveza de cebada: oro y alegría, si hay grano.' },
  stable:    { name: 'Posta y establos',  icon: '🐴', w: 4, h: 3, cost: { wood: 42, stone: 12, gold: 18 }, jobs: 1,           terrain: null,          group: 'comercio',   desc: 'Caballos de refresco: porteadores más rápidos y seguros.' },
  bridge:    { name: 'Puente',            icon: '🌉', w: 3, h: 2, cost: { wood: 36, stone: 30, gold: 0 },  jobs: 0,           terrain: 'water-edge',  group: 'comercio',   desc: 'Cruzar el río sin mojarse: comercio más rápido y seguro.' },
  barley:    { name: 'Campo de cebada',   icon: '🌾', w: 4, h: 4, cost: { wood: 12, stone: 0,  gold: 4 },  jobs: 3,           terrain: 'fertile',     group: 'comida',     desc: 'Cebada rústica: aguanta mejor la sequía y alimenta la cervecería.' },
  townhall:  { name: 'Casa consistorial', icon: '🏰', w: 5, h: 4, cost: { wood: 60, stone: 70, gold: 40 }, jobs: 2,           terrain: null,          group: 'comunidad',  desc: 'Gobierno de verdad: impuestos, orden y producción cuidada.' },
  palisade:  { name: 'Empalizada',        icon: '🪵', w: 3, h: 3, cost: { wood: 46, stone: 0,  gold: 0 },  jobs: 0,           terrain: null,          group: 'defensa',    desc: 'Troncos afilados alrededor del pueblo: los bandidos se lo piensan.' },
  tower:     { name: 'Torre de guardia',  icon: '🗼', w: 2, h: 2, cost: { wood: 24, stone: 34, gold: 0 },  jobs: 1,           terrain: null,          group: 'defensa',    desc: 'Vigía y ballesta: defensa y aviso temprano de incursiones.' },
  barracks:  { name: 'Cuartel',           icon: '⚔️', w: 4, h: 3, cost: { wood: 48, stone: 30, gold: 16 }, jobs: 3,           terrain: null,          group: 'defensa',    desc: 'Milicia entrenada que patrulla y defiende el pueblo.' },
  wall:      { name: 'Muralla',           icon: '🧱', w: 4, h: 2, cost: { wood: 20, stone: 80, gold: 10 }, jobs: 0,           terrain: null,          group: 'defensa',    desc: 'Piedra de verdad: las incursiones casi nunca prosperan.' },
  castle:    { name: 'Castillo',          icon: '🏯', w: 6, h: 6, cost: { wood: 90, stone: 160, gold: 90 }, jobs: 3,          terrain: null,          group: 'defensa',    desc: 'La fortaleza del señor: defensa, prestigio e impuestos.' },
};
const UNIQUE = new Set(['granary', 'well', 'mill', 'oven', 'tavern', 'hall', 'chapel', 'cemetery',
  'botica', 'plaza', 'lonja', 'bigstore', 'stable', 'bridge', 'townhall', 'palisade', 'tower',
  'barracks', 'wall', 'castle']);
// Producción por trabajador y día mientras trabaja (antes de modificadores).
const PROD = {
  lumber: { wood: 7.4 }, dock: { food: 8.2 }, farm: { food: 9.4 }, orchard: { food: 7.2 },
  corral: { food: 5.4, hides: 0.8 }, hunter: { food: 5.8, hides: 1.4 }, quarry: { stone: 6.6 },
  barley: { food: 7.8 }, mill: { gold: 0.5 }, oven: { gold: 0.4 }, forge: { gold: 1.7 },
  carpentry: { gold: 1.2 }, tavern: { gold: 1.4 }, hall: { gold: 0.4 }, chapel: { gold: 0.7 },
  botica: { gold: 0.8 }, plaza: { gold: 1.1 }, lonja: { gold: 1.6 }, bigstore: { gold: 0.7 },
  weaver: { gold: 2.2, use: { hides: 0.55 } }, tannery: { gold: 2.4, use: { hides: 0.7 } },
  pottery: { gold: 2.0, use: { stone: 0.5 } }, brewery: { gold: 2.3, use: { food: 0.8 } },
  stable: { gold: 0.9 }, townhall: { gold: 1.8 }, tower: { gold: 0.2 }, barracks: { gold: 0.2 },
  castle: { gold: 2.4 },
};
const DEFENSE = { palisade: 3, tower: 3, barracks: 5, wall: 6, castle: 10, townhall: 1, stable: 1 };
const MORALE_B = { tavern: 6, plaza: 6, chapel: 5, hall: 5, oven: 3, cemetery: 3, townhall: 4, castle: 5, brewery: 3, well: 2 };

// ---------------------------------------------------------------- políticas
// mods: multiplicadores ~0.9-1.1 acumulables. Claves: production, morale,
// trade, immigration, build, defense, food (consumo), health, birth, gold.
export const VILLAGE_POLICIES = [
  { id: 'diezmo',        name: 'Diezmo a la capilla',   icon: '⛪', durationDays: null, mods: { gold: 0.94, morale: 1.05, immigration: 1.05 }, desc: 'Una parte de la cosecha para la fe. Abre la capilla y consuela al pueblo.' },
  { id: 'racionamiento', name: 'Racionamiento',         icon: '🍞', durationDays: 40,   mods: { food: 0.86, morale: 0.93, health: 0.96 },     desc: 'La comida cunde mucho más, pero nadie está contento.' },
  { id: 'jornadas',      name: 'Jornadas largas',       icon: '🌅', durationDays: 40,   mods: { production: 1.09, build: 1.08, morale: 0.94, health: 0.96 }, desc: 'De sol a sol: más producción, más cansancio.' },
  { id: 'acogida',       name: 'Acogida abierta',       icon: '🤲', durationDays: null, mods: { immigration: 1.35, morale: 1.03, food: 1.04 }, desc: 'Puertas abiertas a quien llegue: muchos inmigrantes, más bocas.' },
  { id: 'mercado-libre', name: 'Mercado libre',         icon: '⚖️', durationDays: null, mods: { trade: 1.10, gold: 1.06, morale: 0.98 },       desc: 'Sin trabas para comerciar: mejores precios, algo de desigualdad.' },
  { id: 'acaparar',      name: 'Acaparar grano',        icon: '🔒', durationDays: 40,   mods: { trade: 0.90, food: 0.95, morale: 0.97 },       desc: 'Guardar el excedente en casa: seguridad, pero el comercio se resiente.' },
  { id: 'leva',          name: 'Leva de milicia',       icon: '⚔️', durationDays: 40,   mods: { defense: 1.25, production: 0.95, morale: 0.96 }, desc: 'Todos a entrenar: defensa seria a costa de trabajo.' },
  { id: 'fiesta',        name: 'Fiesta mayor',          icon: '🎉', durationDays: 20,   mods: { morale: 1.12, production: 0.95, immigration: 1.10 }, desc: 'Música, cerveza y baile: la moral por las nubes unos días.' },
  { id: 'gremio',        name: 'Gremio de artesanos',   icon: '🔨', durationDays: null, mods: { production: 1.05, gold: 1.08, build: 0.96 },   desc: 'Oficios organizados: talleres mejores, obras algo más lentas.' },
  { id: 'mano-dura',     name: 'Mano dura',             icon: '✊', durationDays: 40,   mods: { production: 1.05, defense: 1.10, morale: 0.91, immigration: 0.85 }, desc: 'Orden a palos: se trabaja más y se sonríe menos.' },
];
export const REGION_POLICIES = [
  { id: 'camino-real',       name: 'Camino real',        icon: '🛣️', durationDays: null, mods: { trade: 1.08, immigration: 1.06 },                 desc: 'Un camino cuidado entre los pueblos: comercio e inmigrantes.' },
  { id: 'feria',             name: 'Feria regional',     icon: '🎪', durationDays: 40,   mods: { trade: 1.12, gold: 1.08, morale: 1.04 },          desc: 'Feria de temporada: todo el mundo compra y vende.' },
  { id: 'impuesto-regional', name: 'Impuesto regional',  icon: '💰', durationDays: 80,   mods: { gold: 0.93, build: 1.07, defense: 1.06 },         desc: 'Todos pagan un poco; las obras y la defensa mejoran.' },
  { id: 'granero-comun',     name: 'Granero común',      icon: '🌾', durationDays: null, mods: { food: 0.94, morale: 1.03, trade: 0.97 },          desc: 'Reserva compartida contra el hambre: seguridad para todos.' },
  { id: 'paz-caminos',       name: 'Paz de los caminos', icon: '🕊️', durationDays: null, mods: { trade: 1.06, defense: 1.08 },                     desc: 'Patrullas en los caminos: menos asaltos a porteadores.' },
  { id: 'peregrinacion',     name: 'Ruta de peregrinos', icon: '🙏', durationDays: 80,   mods: { immigration: 1.15, gold: 1.05, morale: 1.03 },    desc: 'Peregrinos de paso: limosnas, noticias y nuevos vecinos.' },
  { id: 'veda',              name: 'Veda de caza y tala', icon: '🌲', durationDays: 40,  mods: { production: 0.96, health: 1.05, morale: 1.02 },   desc: 'Dejar descansar bosque y caza: menos producción, más salud.' },
];
export const REPLACEMENT_POLICIES = [
  { id: 'impuesto-extra',   name: 'Impuesto extraordinario', icon: '💸', durationDays: 40,   mods: { gold: 0.90, build: 1.08, morale: 0.94 },          desc: 'El sustituto cobra por adelantado: obras rápidas, pueblo furioso.' },
  { id: 'sin-ley',          name: 'Sin ley ni orden',        icon: '🏴', durationDays: 40,   mods: { morale: 1.06, production: 0.94, defense: 0.90 },  desc: 'Nadie manda de verdad: libertad y desorden a partes iguales.' },
  { id: 'destierro',        name: 'Destierro de los viejos', icon: '🚪', durationDays: null, mods: { immigration: 0.88, production: 1.04, morale: 0.95 }, desc: 'Fuera la vieja guardia: savia nueva, resentimiento viejo.' },
  { id: 'perdon',           name: 'Perdón general',          icon: '🕊️', durationDays: null, mods: { morale: 1.07, gold: 0.95, defense: 0.96 },        desc: 'Borrón y cuenta nueva: buen ambiente, arcas vacías.' },
  { id: 'juramento-pueblo', name: 'Juramento al pueblo',     icon: '🤝', durationDays: null, mods: { morale: 1.05, production: 1.03, trade: 0.96 },    desc: 'El sustituto jura servir al pueblo antes que a la región.' },
  { id: 'juramento-region', name: 'Juramento a la región',   icon: '👑', durationDays: null, mods: { trade: 1.07, gold: 1.04, morale: 0.96 },          desc: 'El sustituto jura lealtad regional: comercio sí, cercanía no.' },
];
const REPLACEMENT_PAIRS = [['impuesto-extra', 'sin-ley'], ['destierro', 'perdon'], ['juramento-pueblo', 'juramento-region']];
const ALL_POLICIES = [...VILLAGE_POLICIES, ...REGION_POLICIES, ...REPLACEMENT_POLICIES];
const policyById = id => ALL_POLICIES.find(p => p.id === id);
const MOD_KEYS = ['production', 'morale', 'trade', 'immigration', 'build', 'defense', 'food', 'health', 'birth', 'gold'];

// ---------------------------------------------------------------- utilidades
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const idx = (x, y) => y * W + x;
export const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export function seasonOf(day) { return SEASONS[Math.floor(Math.max(0, day) / DAYS_PER_SEASON) % 4]; }
export function dateOf(s) {
  const d = Math.floor(s.day);
  return { day: d % DAYS_PER_SEASON + 1, season: seasonOf(d), year: Math.floor(d / DAYS_PER_YEAR) + 1, total: d };
}
export function wearLevel(v) { return v >= 35 ? 3 : v >= 12 ? 2 : v >= 3 ? 1 : 0; }
export const WEAR_NAMES = ['Hierba', 'Sendero', 'Camino', 'Camino empedrado'];
export function villageById(s, id) { return s.villages.find(v => v.id === id) || null; }
export function villagePop(s, v) {
  const id = typeof v === 'object' && v !== null ? v.id : v;
  let n = 0; for (const a of s.agents) if (a.villageId === id) n++;
  return n;
}
export function population(s, villageId) {
  if (villageId === undefined || villageId === null) return s.agents.length;
  return villagePop(s, villageId);
}
export function avgMorale(s, villageId) {
  const list = (villageId === undefined || villageId === null)
    ? s.agents : s.agents.filter(a => a.villageId === villageId);
  return list.length ? Math.round(list.reduce((t, a) => t + a.morale, 0) / list.length) : 0;
}
function log(s, msg, villageId) {
  s.log.push({ day: Math.floor(s.day), msg, ...(villageId !== undefined ? { villageId } : {}) });
  if (s.log.length > 400) s.log.splice(0, s.log.length - 400);
}
const RES_NAME = { wood: 'madera', stone: 'piedra', food: 'comida', hides: 'pieles', gold: 'oro' };

// ---------------------------------------------------------------- nombres
const FIRST = ['Aldo', 'Berta', 'Cedric', 'Duna', 'Elías', 'Fina', 'Gonzalo', 'Hilda', 'Ivo', 'Jimena',
  'Lope', 'Marta', 'Nuño', 'Olga', 'Pelayo', 'Rosa', 'Sancho', 'Teresa', 'Urbano', 'Vera', 'Ximena',
  'Yago', 'Zoraida', 'Alba', 'Bruno', 'Carmen', 'Diego', 'Elena', 'Fermín', 'Gala', 'Hugo', 'Inés',
  'Jaime', 'Lucía', 'Mateo', 'Nuria', 'Ordoño', 'Pilar', 'Rodrigo', 'Sabela', 'Tomás', 'Urraca'];
const VILLAGE_A = ['Val', 'Monte', 'Torre', 'Villa', 'Puerto', 'Fuente', 'Roca', 'Bosque', 'Campo', 'Puente', 'Alto', 'Bajo'];
const VILLAGE_B = ['claro', 'verde', 'del Río', 'de la Sierra', 'frío', 'nuevo', 'viejo', 'de Piedra', 'del Roble', 'de Oro', 'sereno', 'del Viento'];
const COLORS = ['#c0392b', '#2471a3', '#229954', '#b7950b', '#7d3c98', '#ca6f1e', '#148f77', '#884ea0', '#935116', '#1a5276'];
const SYMBOLS = ['🦁', '🌾', '🐟', '🌲', '⚖️', '⛪', '🐗', '🦅', '🍇', '🔨', '🌙', '⭐'];
const CHARACTERS = {
  agricola:  { label: 'agrícola',  seed: 'farm',   bias: { foresight: 0.18, order: 0.08 } },
  pesquero:  { label: 'pesquero',  seed: 'dock',   bias: { trade: 0.15, openness: 0.12 } },
  bosque:    { label: 'del bosque', seed: 'lumber', bias: { order: 0.10, faith: 0.08, hardness: 0.08 } },
  comercial: { label: 'comercial', seed: 'lonja',  bias: { trade: 0.22, ambition: 0.15, openness: 0.10 } },
  devoto:    { label: 'devoto',    seed: 'chapel', bias: { faith: 0.25, order: 0.12 } },
};
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
function shuffled(r, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function makeRand(s) {
  return () => {
    let a = s.randState | 0;
    a = a + 0x6D2B79F5 | 0; s.randState = a;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const nid = s => s.nextId++;
function makeTraits(r, bias = {}, base = null) {
  const t = {};
  for (const k of ['foresight', 'order', 'ambition', 'hardness', 'trade', 'faith', 'openness']) {
    const b = base !== null ? base : 0.28 + r() * 0.47;
    t[k] = clamp(b + (bias[k] || 0) + (r() - 0.5) * 0.14, 0.03, 0.97);
  }
  return t;
}
function qualityOf(traits) {
  return clamp((traits.foresight + traits.order + traits.ambition * 0.7 + traits.trade +
    traits.openness * 0.7 + traits.faith * 0.5 + (1 - traits.hardness) * 0.6) / 5.0, 0, 1);
}
function makeRuler(r, character, biasExtra = {}) {
  const bias = { ...(CHARACTERS[character]?.bias || {}), ...biasExtra };
  const traits = makeTraits(r, bias);
  return { name: pick(r, FIRST), age: 30 + Math.floor(r() * 26), traits, quality: qualityOf(traits) };
}
function villageName(r, taken) {
  for (let i = 0; i < 40; i++) {
    const pa = pick(r, VILLAGE_A), pb = pick(r, VILLAGE_B);
    const n = pa + (/^(de|del) /.test(pb) || pa === 'Alto' || pa === 'Bajo' ? ' ' : '') + pb;
    if (!taken.has(n)) return n;
  }
  return 'Villa' + Math.floor(r() * 900 + 100);
}

// ---------------------------------------------------------------- terreno
function makeNoise(r, cell) {
  const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2;
  const g = new Float32Array(gw * gh);
  for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => {
    const fx = x / cell, fy = y / cell;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    let tx = fx - x0, ty = fy - y0;
    tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
    const a = g[y0 * gw + x0], b = g[y0 * gw + x0 + 1], c = g[(y0 + 1) * gw + x0], d = g[(y0 + 1) * gw + x0 + 1];
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };
}
function genTerrain(r) {
  const terrain = new Uint8Array(W * H);
  const moist = makeNoise(r, 22), elev = makeNoise(r, 26), fert = makeNoise(r, 18);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const m = moist(x, y), e = elev(x, y), f = fert(x, y);
    let t = T.GRASS;
    if (f > 0.64 && m > 0.35) t = T.FERTILE;
    if (m > 0.60 && e < 0.72) t = T.FOREST;
    if (e > 0.79) t = T.ROCK;
    terrain[idx(x, y)] = t;
  }
  // Río serpenteante de norte a sur.
  let rx = 30 + r() * (W - 60);
  const phase = r() * 6.28;
  const fords = [0.12, 0.3, 0.47, 0.64, 0.82].map(f => Math.floor(H * f + (r() - 0.5) * 12));
  for (let y = 0; y < H; y++) {
    if (fords.some(fy => Math.abs(fy - y) <= 1)) { rx += Math.sin(y * 0.045 + phase) * 0.55; continue; } // vado
    rx += Math.sin(y * 0.045 + phase) * 0.55 + (r() - 0.5) * 1.1;
    rx = clamp(rx, 8, W - 9);
    const wdt = 2 + (r() < 0.4 ? 1 : 0);
    for (let dx = -wdt; dx <= wdt; dx++) {
      const x = Math.round(rx) + dx;
      if (inMap(x, y) && Math.abs(dx) <= wdt - (r() < 0.3 ? 1 : 0)) terrain[idx(x, y)] = T.WATER;
    }
  }
  // Lago.
  const lx = 25 + r() * (W - 50), ly = 25 + r() * (H - 50), lr = 7 + r() * 6;
  for (let y = Math.floor(ly - lr); y <= ly + lr; y++) for (let x = Math.floor(lx - lr * 1.4); x <= lx + lr * 1.4; x++) {
    if (!inMap(x, y)) continue;
    const d = ((x - lx) / (lr * 1.4)) ** 2 + ((y - ly) / lr) ** 2;
    if (d < 1 && r() > d * 0.25) terrain[idx(x, y)] = T.WATER;
  }
  // Tierra fértil junto al agua.
  const copy = Uint8Array.from(terrain);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (copy[idx(x, y)] === T.WATER || copy[idx(x, y)] === T.ROCK) continue;
    let nearWater = false;
    for (let dy = -2; dy <= 2 && !nearWater; dy++) for (let dx = -2; dx <= 2; dx++)
      if (copy[idx(x + dx, y + dy)] === T.WATER) { nearWater = true; break; }
    if (nearWater && r() < 0.72) terrain[idx(x, y)] = T.FERTILE;
  }
  return terrain;
}
function stamp(s, cx, cy, rad, t, prob = 1) {
  for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
    if (!inMap(x, y)) continue;
    const d = Math.hypot(x - cx, y - cy);
    if (d <= rad && (prob >= 1 || s.rand() < prob * (1 - d / (rad + 1)))) s.terrain[idx(x, y)] = t;
  }
}
function countNear(s, cx, cy, rad, t) {
  let n = 0;
  for (let y = cy - rad; y <= cy + rad; y++) for (let x = cx - rad; x <= cx + rad; x++)
    if (inMap(x, y) && s.terrain[idx(x, y)] === t) n++;
  return n;
}
function sculptVillageGround(s, cx, cy, character) {
  const r = s.rand;
  stamp(s, cx, cy, 7, T.GRASS);                       // claro para las primeras casas
  const ang = r() * 6.28, dx = Math.cos(ang), dy = Math.sin(ang);
  // Recursos garantizados según carácter + un poco de todo para poder crecer.
  if (character === 'agricola') {
    stamp(s, cx + dx * 10, cy + dy * 10, 6.5, T.FERTILE, 0.95);
    stamp(s, cx - dx * 11, cy - dy * 11, 4.5, T.FOREST, 0.9);
  } else if (character === 'pesquero') {
    stamp(s, cx + dx * 11, cy + dy * 11, 5, T.WATER, 0.98);
    stamp(s, cx + dx * 11, cy + dy * 11, 7.5, T.FERTILE, 0.35);
    stamp(s, cx, cy, 6, T.GRASS);
    stamp(s, cx - dx * 11, cy - dy * 11, 4, T.FOREST, 0.85);
  } else if (character === 'bosque') {
    stamp(s, cx + dx * 10, cy + dy * 10, 7, T.FOREST, 0.95);
    stamp(s, cx - dx * 10, cy - dy * 10, 4.5, T.FERTILE, 0.9);
  } else if (character === 'comercial') {
    stamp(s, cx + dx * 11, cy + dy * 11, 4, T.WATER, 0.95);
    stamp(s, cx - dx * 10, cy - dy * 10, 5, T.FERTILE, 0.9);
    stamp(s, cx, cy, 6, T.GRASS);
    stamp(s, cx + dy * 11, cy - dx * 11, 4, T.FOREST, 0.85);
  } else { // devoto
    stamp(s, cx + dx * 10, cy + dy * 10, 5.5, T.FERTILE, 0.92);
    stamp(s, cx - dx * 11, cy - dy * 11, 4.5, T.FOREST, 0.88);
  }
  // Afloramiento rocoso cercano para la futura cantera.
  const ra = ang + 2.2 + r();
  stamp(s, cx + Math.cos(ra) * 13, cy + Math.sin(ra) * 13, 3.2, T.ROCK, 0.92);
  stamp(s, cx, cy, 5.5, T.GRASS);
}

// ---------------------------------------------------------------- creación
function addBuilding(s, villageId, type, x, y, built = true) {
  const b = { id: nid(s), villageId, type, x, y, built, progress: built ? 1 : 0, variant: Math.floor(s.rand() * 4) };
  s.buildings.push(b);
  s._occDirty = true;
  return b;
}
function addAgent(s, v, opts = {}) {
  const a = {
    id: nid(s), villageId: v.id,
    name: opts.name || pick(s.rand, FIRST),
    age: opts.age ?? (18 + Math.floor(s.rand() * 34)),
    health: opts.health ?? (78 + s.rand() * 22),
    hunger: 15 + s.rand() * 25, energy: 65 + s.rand() * 35,
    morale: 52 + s.rand() * 22,
    role: opts.role || 'idle', homeId: null, jobId: null,
    state: 'idle', x: opts.x ?? (v.cx + (s.rand() - 0.5) * 6), y: opts.y ?? (v.cy + (s.rand() - 0.5) * 6),
    path: null, pathI: 0,
    speedFactor: 0.82 + s.rand() * 0.45,
    decisionDelay: s.rand() * 0.4,
    bubble: null, bubbleCooldown: 0,
    sprite: Math.floor(s.rand() * 12),
    sick: false, timer: 0, targetId: null, moraleOffset: (s.rand() - 0.5) * 14,
    ...(opts.isRuler ? { isRuler: true } : {}),
  };
  s.agents.push(a);
  return a;
}
const START_RES = {
  agricola:  { wood: 85,  stone: 24, food: 225, hides: 8,  gold: 55 },
  pesquero:  { wood: 75,  stone: 20, food: 185, hides: 6,  gold: 70 },
  bosque:    { wood: 185, stone: 26, food: 118,  hides: 26, gold: 48 },
  comercial: { wood: 95,  stone: 30, food: 140, hides: 14, gold: 130 },
  devoto:    { wood: 88,  stone: 36, food: 175, hides: 8,  gold: 62 },
};
function createVillage(s, { cx, cy, character, name, res, pop = 8, seedBuildings = true, rulerBias = {} }) {
  const takenNames = new Set(s.villages.map(v => v.name));
  const takenColors = new Set(s.villages.map(v => v.color));
  const takenSymbols = new Set(s.villages.map(v => v.symbol));
  const v = {
    id: nid(s), name: name || villageName(s.rand, takenNames),
    color: COLORS.find(c => !takenColors.has(c)) || pick(s.rand, COLORS),
    symbol: SYMBOLS.find(c => !takenSymbols.has(c)) || pick(s.rand, SYMBOLS),
    character, cx, cy,
    res: { ...(res || START_RES[character] || START_RES.agricola) },
    queue: [], policies: [],
    ruler: makeRuler(s.rand, character, rulerBias),
    tradePolicy: character === 'comercial' ? 'vender' : 'acaparar',
    abandoned: false, announcedUnlocks: [],
    stats: { trades: 0, built: 0 },
    nextElection: s.day + 16 + s.villages.length * 13 + s.rand() * 4,
    foundedDay: Math.floor(s.day), droughtUntil: 0, plagueUntil: 0, raids: 0,
    lastEventDay: -99, lastFoundDay: -999, transitionUntil: 0, pendingReplacement: false,
    needTimer: s.rand(), rulerTimer: 1 + s.rand() * 2, tradeTimer: 1 + s.rand() * 2,
  };
  s.villages.push(v);
  if (seedBuildings) {
    const seedType = CHARACTERS[character].seed;
    for (const type of ['granary', 'house', 'house', seedType]) {
      const site = findSite(s, v, type, { maxR: 15, noise: 2 });
      if (site) { addBuilding(s, v.id, type, site.x, site.y, true); v.stats.built++; }
    }
  }
  // Gobernante visible paseando + aldeanos.
  addAgent(s, v, { name: v.ruler.name, age: v.ruler.age, role: 'ruler', isRuler: true, x: cx, y: cy });
  for (let i = 1; i < pop; i++) {
    const age = i === pop - 1 && s.rand() < 0.6 ? 6 + Math.floor(s.rand() * 8)
      : i === pop - 2 && s.rand() < 0.4 ? 58 + Math.floor(s.rand() * 14)
      : 17 + Math.floor(s.rand() * 38);
    addAgent(s, v, { age });
  }
  assignHomes(s, v);
  assignJobs(s, v);
  v.announcedUnlocks = unlockedBuildings(s, v);
  return v;
}
function stampPath(s, x0, y0, x1, y1, amount, carve = false) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.ceil(dist * 4);
  const px = -(y1 - y0) / (dist || 1), py = (x1 - x0) / (dist || 1);
  const phase = s.rand() * 6.28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const wob = Math.sin(t * 9 + phase) * 2.2 * Math.sin(t * Math.PI);
    const x = Math.round(x0 + (x1 - x0) * t + px * wob);
    const y = Math.round(y0 + (y1 - y0) * t + py * wob);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!inMap(x + dx, y + dy)) continue;
      const k = idx(x + dx, y + dy);
      if (carve && dx >= 0 && dy >= 0 && dx + dy <= 1 && (s.terrain[k] === T.WATER || s.terrain[k] === T.ROCK))
        s.terrain[k] = T.FERTILE; // vado o paso entre rocas: el sendero se puede andar
      if (s.terrain[k] === T.WATER) continue;
      s.wear[k] = Math.min(60, s.wear[k] + amount * (dx === 0 && dy === 0 ? 1 : 0.45));
    }
  }
}
export function createGame(seed) {
  const sd = (seed === undefined || seed === null ? Math.floor(Date.now() % 2147483647) : seed) >>> 0;
  const r = rng(sd);
  const s = {
    seed: sd, day: 0,
    terrain: genTerrain(r), wear: new Float32Array(W * H),
    villages: [], agents: [], buildings: [], log: [],
    regionPolicies: [], pendingElections: [],
    stats: { births: 0, deaths: 0, immigrants: 0, trades: 0, founded: 0 },
    nextId: 1, randState: (sd ^ 0x9E3779B9) >>> 0,
    nextRegionElection: DAYS_PER_YEAR * 2, nextCaravan: 15 + r() * 10,
    replacementPair: 0, timers: { daily: 0, unlock: 0 },
    _occ: null, _occDirty: true,
  };
  s.rand = makeRand(s);
  const characters = shuffled(s.rand, Object.keys(CHARACTERS)).slice(0, 3);
  const baseAng = s.rand() * 6.28;
  const centers = [];
  characters.forEach((character, i) => {
    let best = null, bestScore = -Infinity;
    for (let k = 0; k < 60; k++) {
      const ang = baseAng + i * (Math.PI * 2 / 3) + (s.rand() - 0.5) * 0.9;
      const rad = 33 + s.rand() * 14;
      const cx = Math.round(clamp(W / 2 + Math.cos(ang) * rad, 20, W - 21));
      const cy = Math.round(clamp(H / 2 + Math.sin(ang) * rad, 20, H - 21));
      if (centers.some(c => Math.hypot(c.x - cx, c.y - cy) < 46)) continue;
      let score = s.rand() * 30;
      if (character === 'agricola') score += countNear(s, cx, cy, 13, T.FERTILE) * 1.4;
      if (character === 'pesquero' || character === 'comercial') score += countNear(s, cx, cy, 13, T.WATER) * 1.6;
      if (character === 'bosque') score += countNear(s, cx, cy, 13, T.FOREST) * 1.3;
      if (character === 'devoto') score += countNear(s, cx, cy, 13, T.FERTILE);
      score -= countNear(s, cx, cy, 6, T.WATER) * 3 + countNear(s, cx, cy, 6, T.ROCK) * 2;
      if (score > bestScore) { bestScore = score; best = { x: cx, y: cy }; }
    }
    if (!best) best = { x: 30 + i * 50, y: 40 + (i % 2) * 70 };
    centers.push(best);
    sculptVillageGround(s, best.x, best.y, character);
  });
  characters.forEach((character, i) => {
    const v = createVillage(s, {
      cx: centers[i].x, cy: centers[i].y, character,
      pop: 8 + (s.rand() < 0.55 ? 1 : 0),
    });
    log(s, `${v.symbol} ${v.name}, pueblo ${CHARACTERS[character].label}, despierta bajo el gobierno de ${v.ruler.name}.`, v.id);
  });
  for (let i = 0; i < s.villages.length; i++)
    for (let j = i + 1; j < s.villages.length; j++)
      stampPath(s, s.villages[i].cx, s.villages[i].cy, s.villages[j].cx, s.villages[j].cy, 16, true);
  return s;
}

// ---------------------------------------------------------------- mapa y rutas
function ensureOcc(s) {
  if (!s._occ) { s._occ = new Uint8Array(W * H); s._occDirty = true; }
  if (!s._occDirty) return s._occ;
  s._occ.fill(0);
  for (const b of s.buildings) {
    const d = BUILDINGS[b.type];
    const val = b.type === 'bridge' && b.built ? 2 : 1; // 2 = puente, se puede cruzar
    for (let y = b.y; y < b.y + d.h; y++) for (let x = b.x; x < b.x + d.w; x++)
      if (inMap(x, y)) s._occ[idx(x, y)] = val;
  }
  s._occDirty = false;
  s._occGen = (s._occGen || 0) + 1;
  return s._occ;
}
function passable(s, x, y) {
  if (!inMap(x, y)) return false;
  const k = idx(x, y), t = s.terrain[k], occ = ensureOcc(s)[k];
  if (occ === 1 || t === T.ROCK) return false;
  if (t === T.WATER) return occ === 2; // solo por puente
  return true;
}
function nearestPassable(s, x, y, maxR = 7) {
  x = clamp(Math.round(x), 0, W - 1); y = clamp(Math.round(y), 0, H - 1);
  if (passable(s, x, y)) return [x, y];
  let best = null, bd = Infinity;
  for (let r = 1; r <= maxR; r++)
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const nx = x + dx, ny = y + dy;
      if (!passable(s, nx, ny)) continue;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = [nx, ny]; }
    }
  return best;
}
// A* acotado con arrays reutilizables (sin asignaciones por búsqueda).
const _g = new Float32Array(W * H), _f = new Float32Array(W * H);
const _from = new Int32Array(W * H), _stamp = new Int32Array(W * H), _closed = new Int32Array(W * H);
let _stampGen = 0;
export function findPath(s, sx, sy, tx, ty) {
  const start = nearestPassable(s, sx, sy);
  const goal = nearestPassable(s, tx, ty);
  if (!start || !goal) return null;
  const [x0, y0] = start, [x1, y1] = goal;
  if (x0 === x1 && y0 === y1) return [];
  ensureOcc(s);
  if (!s._pathCache || s._pathGen !== s._occGen) {
    s._pathCache = new Map(); s._pathGen = s._occGen;
  }
  const cacheKey = idx(x0, y0) * (W * H) + idx(x1, y1);
  if (s._pathCache.has(cacheKey)) return s._pathCache.get(cacheKey);
  const remember = path => {
    if (s._pathCache.size > 500) s._pathCache.clear();
    s._pathCache.set(cacheKey, path);
    return path;
  };
  // Atajo: si la línea recta está libre, no hace falta A*.
  {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.ceil(dist * 2);
    let clear = true;
    for (let i = 1; i < steps; i++) {
      const x = Math.round(x0 + (x1 - x0) * i / steps), y = Math.round(y0 + (y1 - y0) * i / steps);
      if (!passable(s, x, y)) { clear = false; break; }
    }
    if (clear) return remember([[x1, y1]]);
  }
  const gen = ++_stampGen;
  const occ = ensureOcc(s), terrain = s.terrain;
  const startK = idx(x0, y0), goalK = idx(x1, y1);
  const heap = [startK];
  _stamp[startK] = gen; _g[startK] = 0; _from[startK] = -1;
  _f[startK] = Math.hypot(x1 - x0, y1 - y0) * 1.45;
  const push = k => {
    heap.push(k);
    let i = heap.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (_f[heap[p]] <= _f[heap[i]]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        let m = i; const l = i * 2 + 1, rr = l + 1;
        if (l < heap.length && _f[heap[l]] < _f[heap[m]]) m = l;
        if (rr < heap.length && _f[heap[rr]] < _f[heap[m]]) m = rr;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
      }
    }
    return top;
  };
  let expansions = 0;
  const maxExp = Math.min(30000, Math.max(3000, Math.floor((x1 - x0) ** 2 + (y1 - y0) ** 2) * 10 + 1000));
  while (heap.length) {
    const cur = pop();
    if (_closed[cur] === gen) continue;
    _closed[cur] = gen;
    if (cur === goalK) {
      const path = [];
      let k = cur;
      while (k !== -1 && k !== startK) { path.push([k % W, Math.floor(k / W)]); k = _from[k]; }
      return remember(path.reverse());
    }
    if (++expansions > maxExp) return remember(null);
    const cx = cur % W, cy = Math.floor(cur / W);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const nk0 = ny * W + nx, nt = terrain[nk0], nocc = occ[nk0];
      if (nocc === 1 || nt === T.ROCK || (nt === T.WATER && nocc !== 2)) continue;
      if (dx && dy) {
        const kA = cy * W + nx, kB = ny * W + cx;
        const bad = k => occ[k] === 1 || terrain[k] === T.ROCK || (terrain[k] === T.WATER && occ[k] !== 2);
        if (bad(kA) || bad(kB)) continue;
      }
      const nk = idx(nx, ny);
      const t = s.terrain[nk];
      let cost = (dx && dy ? 1.414 : 1) * (t === T.FOREST ? 1.55 : t === T.FERTILE ? 1.05 : 1);
      cost /= 1 + wearLevel(s.wear[nk]) * 0.22; // los caminos atraen y aceleran
      const ng = _g[cur] + cost;
      if (_stamp[nk] === gen && ng >= _g[nk]) continue;
      _stamp[nk] = gen; _g[nk] = ng; _from[nk] = cur;
      _f[nk] = ng + Math.hypot(x1 - nx, y1 - ny) * 1.45; // heurística pesada: rutas rápidas, casi óptimas
      push(nk);
    }
  }
  return remember(null);
}

// ---------------------------------------------------------------- pueblo: consultas
const asVillage = (s, v) => (typeof v === 'object' && v !== null ? v : villageById(s, v));
function villageBuildings(s, v, builtOnly = true) {
  return s.buildings.filter(b => b.villageId === v.id && (!builtOnly || b.built) && !b.demolish);
}
function countType(s, v, type, builtOnly = true) {
  let n = 0;
  for (const b of s.buildings) if (b.villageId === v.id && b.type === type && (!builtOnly || b.built)) n++;
  return n;
}
const hasType = (s, v, type) => countType(s, v, type) > 0;
const hasPolicy = (v, id) => v.policies.some(p => p.id === id);
function housingCap(s, v) {
  let cap = 0;
  for (const b of villageBuildings(s, v)) if (b.type === 'house') cap += BUILDINGS.house.cap;
  return cap;
}
function storageCap(s, v) {
  let cap = 260;
  for (const b of villageBuildings(s, v)) if (b.type === 'granary' || b.type === 'bigstore') cap += BUILDINGS[b.type].cap;
  return cap;
}
function effectiveQuality(s, v) {
  let q = v.ruler.quality;
  if (v.transitionUntil && s.day < v.transitionUntil) q *= 0.72; // transición: nadie manda del todo
  return q;
}
export function policyMods(s, v) {
  const village = asVillage(s, v);
  const mods = {};
  for (const k of MOD_KEYS) mods[k] = 1;
  const active = [...s.regionPolicies, ...(village ? village.policies : [])]
    .filter(p => p.until === null || p.until === undefined || s.day < p.until);
  for (const p of active) {
    const def = policyById(p.id);
    if (!def) continue;
    for (const [k, val] of Object.entries(def.mods)) if (mods[k] !== undefined) mods[k] *= val;
  }
  // Un mal gobernante tuerce las políticas: amplifica lo malo, diluye lo bueno.
  if (village && effectiveQuality(s, village) < 0.42) {
    for (const k of MOD_KEYS) {
      const bad = k === 'food' ? mods[k] > 1 : mods[k] < 1;
      const dev = mods[k] - 1;
      mods[k] = 1 + dev * (bad ? 1.55 : 0.65);
    }
  }
  return mods;
}
function villageMods(s, v) {
  if (s._modsCache && s._modsCache.has(v.id)) return s._modsCache.get(v.id);
  const counts = {};
  for (const b of villageBuildings(s, v)) counts[b.type] = (counts[b.type] || 0) + 1;
  const pm = policyMods(s, v);
  const q = effectiveQuality(s, v);
  let defense = 0, moraleBonus = 0;
  for (const [t, n] of Object.entries(counts)) {
    defense += (DEFENSE[t] || 0) * n;
    moraleBonus += (MORALE_B[t] || 0) * Math.min(n, 2);
  }
  const result = {
    counts, pm, quality: q,
    housing: housingCap(s, v), storage: storageCap(s, v),
    defense: defense * pm.defense,
    moraleBonus: Math.min(moraleBonus, 26),
    prod: pm.production * (0.86 + q * 0.28) * (counts.forge ? 1.08 : 1) * (counts.townhall ? 1.06 : 1),
    build: pm.build * (0.85 + q * 0.3) * (counts.carpentry ? 1.22 : 1),
    trade: pm.trade * (counts.lonja ? 1.14 : 1) * (counts.plaza ? 1.07 : 1) *
      (counts.stable ? 1.06 : 1) * (counts.bridge ? 1.05 : 1) * (v.character === 'comercial' ? 1.1 : 1),
    health: pm.health * (counts.well ? 1.1 : 1) * (counts.botica ? 1.18 : 1) * (counts.cemetery ? 1.04 : 1),
    immigration: pm.immigration * (counts.hall ? 1.18 : 1) * (counts.chapel ? 1.12 : 1) *
      (counts.tavern ? 1.1 : 1) * (counts.plaza ? 1.08 : 1),
    foodEff: (counts.oven ? 0.9 : 1) * (counts.granary ? 0.96 : 1),
    farmBoost: (counts.mill ? 1.38 : 1),
    droughtShield: counts.well ? 0.55 : 1,
  };
  if (s._modsCache) s._modsCache.set(v.id, result);
  return result;
}

// ---------------------------------------------------------------- desbloqueo orgánico
export function buildingUnlockInfo(s, v, type) {
  const village = asVillage(s, v);
  const def = BUILDINGS[type];
  if (!def || !village) return { unlocked: false, reason: 'Edificio o pueblo desconocido.' };
  const pop = villagePop(s, village);
  const counts = {};
  for (const b of s.buildings) if (b.villageId === village.id && b.built) counts[b.type] = (counts[b.type] || 0) + 1;
  const has = t => (counts[t] || 0) > 0;
  const ok = reason => ({ unlocked: true, reason });
  const no = reason => ({ unlocked: false, reason });
  const base = ['house', 'granary', 'well', 'lumber', 'dock', 'farm', 'orchard', 'corral', 'hunter', 'quarry'];
  if (base.includes(type)) return ok('Edificio básico: cualquier pueblo sabe levantarlo.');
  switch (type) {
    case 'barley': return has('farm') ? ok('Ya hay granja: la cebada entra en la rotación.') : no('Necesita una granja de trigo antes.');
    case 'mill': return (has('farm') || has('barley') || has('orchard')) ? ok('Hay grano que moler.') : no('Necesita granja, cebada o huerto que muela.');
    case 'oven': return (has('mill') || pop >= 13) ? ok('El pueblo ya hornea en serio.') : no('Necesita un molino o 13 aldeanos.');
    case 'carpentry': return (has('lumber') && pop >= 11) ? ok('Leñadores con oficio y manos suficientes.') : no('Necesita cabaña de leñador y 11 aldeanos.');
    case 'forge': return (has('quarry') && pop >= 13) ? ok('Piedra y población para sostener una fragua.') : no('Necesita cantera y 13 aldeanos.');
    case 'tavern': return pop >= 13 ? ok('Ya hay parroquia para una taberna.') : no('Necesita 13 aldeanos que la llenen.');
    case 'hall': return pop >= 15 ? ok('Comunidad bastante grande para asambleas.') : no('Necesita 15 aldeanos.');
    case 'chapel': return (pop >= 13 || hasPolicy(village, 'diezmo') || village.character === 'devoto')
      ? ok('La fe del pueblo pide capilla.') : no('Necesita 13 aldeanos, el diezmo o ser pueblo devoto.');
    case 'cemetery': return (has('chapel') || pop >= 17 || s.stats.deaths > 0)
      ? ok('Los muertos merecen su rincón.') : no('Necesita capilla, 17 aldeanos o haber enterrado a alguien.');
    case 'botica': return (pop >= 15 || village.plagueUntil > s.day)
      ? ok('Hay enfermos y quien sepa de hierbas.') : no('Necesita 15 aldeanos o una plaga que lo enseñe a la mala.');
    case 'plaza': return pop >= 17 ? ok('El pueblo ya es pueblo: pide plaza.') : no('Necesita 17 aldeanos.');
    case 'lonja': return (village.stats.trades >= 2 || village.character === 'comercial' || has('plaza'))
      ? ok('El comercio ya mueve bastante para una lonja.') : no('Necesita comerciar 2 veces, tener plaza o ser pueblo comercial.');
    case 'bigstore': return (has('granary') && pop >= 21) ? ok('El granero se queda pequeño.') : no('Necesita granero y 21 aldeanos.');
    case 'weaver': return ((has('corral') || has('hunter')) && (has('plaza') || has('lonja') || hasPolicy(village, 'gremio')))
      ? ok('Pieles y lana con mercado donde vender tejido.') : no('Necesita corral o cazador, y plaza, lonja o gremio.');
    case 'tannery': return ((has('hunter') || has('corral')) && pop >= 16)
      ? ok('Pieles de sobra para curtir en serio.') : no('Necesita cazador o corral y 16 aldeanos.');
    case 'pottery': return (has('quarry') && (has('lonja') || has('plaza')))
      ? ok('Barro, piedra y mercado: a hacer cacharros.') : no('Necesita cantera y lonja o plaza.');
    case 'brewery': return (has('barley') && has('tavern')) ? ok('Cebada y taberna: la cerveza se hace sola.') : no('Necesita campo de cebada y taberna.');
    case 'stable': return (has('lonja') && pop >= 22) ? ok('El comercio pide caballos de refresco.') : no('Necesita lonja y 22 aldeanos.');
    case 'bridge': return pop >= 16 ? ok('Ya hay manos y motivo para cruzar el río.') : no('Necesita 16 aldeanos.');
    case 'townhall': return (has('hall') && pop >= 28) ? ok('El pueblo ya se gobierna como villa.') : no('Necesita salón comunal y 28 aldeanos.');
    case 'palisade': return (pop >= 15 || village.raids > 0 || village.res.gold >= 220)
      ? ok('Hay algo que proteger de los bandidos.') : no('Necesita 15 aldeanos, riqueza o sufrir una incursión.');
    case 'tower': return has('palisade') ? ok('Sobre la empalizada, una torre vigía.') : no('Necesita empalizada antes.');
    case 'barracks': return ((has('tower') || has('palisade')) && (pop >= 22 || hasPolicy(village, 'leva')))
      ? ok('Milicia con cuartel propio.') : no('Necesita empalizada o torre, y 22 aldeanos o leva.');
    case 'wall': return (has('palisade') && has('quarry') && pop >= 28)
      ? ok('Piedra y población para una muralla de verdad.') : no('Necesita empalizada, cantera y 28 aldeanos.');
    case 'castle': return (has('townhall') && has('wall') && pop >= 42 && village.res.gold >= 180)
      ? ok('Una villa rica y amurallada merece castillo.') : no('Necesita casa consistorial, muralla, 42 aldeanos y 180 de oro.');
    default: return no('Sin camino conocido para desbloquearlo.');
  }
}
export function unlockedBuildings(s, v) {
  const village = asVillage(s, v);
  if (!village) return [];
  return Object.keys(BUILDINGS).filter(t => buildingUnlockInfo(s, village, t).unlocked);
}

// ---------------------------------------------------------------- elección de sitio
function footprintInfo(s, type, x, y) {
  const d = BUILDINGS[type];
  if (x < 1 || y < 1 || x + d.w >= W - 1 || y + d.h >= H - 1) return null;
  const occ = ensureOcc(s);
  const c = { water: 0, rock: 0, forest: 0, fertile: 0, grass: 0, adjWater: 0, adjForest: 0, adjRock: 0, adjBuilt: 0 };
  for (let yy = y; yy < y + d.h; yy++) for (let xx = x; xx < x + d.w; xx++) {
    if (occ[idx(xx, yy)]) return null;
    const t = s.terrain[idx(xx, yy)];
    if (t === T.WATER) c.water++; else if (t === T.ROCK) c.rock++;
    else if (t === T.FOREST) c.forest++; else if (t === T.FERTILE) c.fertile++; else c.grass++;
  }
  for (let yy = y - 1; yy <= y + d.h; yy++) for (let xx = x - 1; xx <= x + d.w; xx++) {
    if (!inMap(xx, yy)) continue;
    if (xx >= x && xx < x + d.w && yy >= y && yy < y + d.h) continue;
    const t = s.terrain[idx(xx, yy)];
    if (t === T.WATER) c.adjWater++; else if (t === T.FOREST) c.adjForest++; else if (t === T.ROCK) c.adjRock++;
    if (occ[idx(xx, yy)]) c.adjBuilt++;
  }
  return c;
}
function siteValid(type, c) {
  const d = BUILDINGS[type], area = d.w * d.h;
  if (type === 'bridge') return c.rock === 0 && c.forest === 0 && (c.water >= 1 || c.adjWater >= 2) && (c.grass + c.fertile) >= 2;
  if (c.water > 0 || c.rock > 0 || c.forest > 0) return false;
  switch (d.terrain) {
    case 'fertile': return c.fertile >= Math.max(2, Math.ceil(area * 0.2));
    case 'water-edge': return c.adjWater >= 2;
    case 'forest-edge': return c.adjForest >= 3;
    case 'rock-edge': return c.adjRock >= 2;
    default: return true;
  }
}
function findSite(s, v, type, opts = {}) {
  const d = BUILDINGS[type];
  const maxR = opts.maxR ?? 27;
  const order = v.ruler ? v.ruler.traits.order : 0.6;
  const noiseAmp = opts.noise ?? (1 - order) * 30; // mal gobernante: sitios peores y más lejos
  let best = null, bestScore = -Infinity;
  for (let y = v.cy - maxR; y <= v.cy + maxR; y++) for (let x = v.cx - maxR; x <= v.cx + maxR; x++) {
    const ccx = x + d.w / 2, ccy = y + d.h / 2;
    const dist = Math.hypot(ccx - v.cx, ccy - v.cy);
    if (dist > maxR || dist < 2.2) continue;
    if (v.cx >= x && v.cx < x + d.w && v.cy >= y && v.cy < y + d.h) continue; // centro libre
    const c = footprintInfo(s, type, x, y);
    if (!c || !siteValid(type, c)) continue;
    let score = -dist * (0.95 + order * 1.15) + Math.min(c.adjBuilt, 4) * 3.4 - Math.max(0, c.adjBuilt - 6) * 4; // cerca sí, pegados no: los sprites se tapan
    if (order < 0.35) score += dist * 0.8; // el desordenado construye donde cae
    if (d.terrain === 'fertile') score += c.fertile * 2.2;
    if (d.terrain === 'water-edge') score += Math.min(c.adjWater, 6) * 2.4;
    if (d.terrain === 'forest-edge') score += Math.min(c.adjForest, 8) * 1.45;
    if (d.terrain === 'rock-edge') score += Math.min(c.adjRock, 6) * 2.4;
    if (type === 'house') score += Math.min(c.adjBuilt, 3) * 2; // las casas se agrupan sin apilarse
    score += s.rand() * noiseAmp;
    if (score > bestScore) { bestScore = score; best = { x, y }; }
  }
  return best;
}

// ---------------------------------------------------------------- cola de obras (API)
function enqueue(s, v, type, by, urgent = false) {
  if (!BUILDINGS[type] || v.abandoned) return false;
  if (UNIQUE.has(type) && (countType(s, v, type, false) > 0 || v.queue.some(q => q.type === type))) return false;
  if (v.queue.filter(q => q.type === type).length >= 3) return false;
  if (v.queue.length >= 12) return false;
  const item = { type, by, urgent: !!urgent };
  if (urgent) {
    const i = v.queue.findIndex(q => !q.urgent);
    if (i === -1) v.queue.push(item); else v.queue.splice(i, 0, item);
  } else v.queue.push(item);
  return true;
}
export function queueBuilding(s, villageId, type, by = 'jugador') {
  const v = villageById(s, villageId);
  if (!v) return { ok: false, reason: 'Pueblo desconocido.' };
  if (v.abandoned) return { ok: false, reason: `${v.name} está abandonado.` };
  if (!BUILDINGS[type]) return { ok: false, reason: 'Edificio desconocido.' };
  const info = buildingUnlockInfo(s, v, type);
  if (!info.unlocked) return { ok: false, reason: info.reason };
  if (UNIQUE.has(type) && countType(s, v, type, false) > 0)
    return { ok: false, reason: `${v.name} ya tiene ${BUILDINGS[type].name}.` };
  if (!enqueue(s, v, type, by, false))
    return { ok: false, reason: 'La cola está llena o ya hay demasiados encargos iguales.' };
  log(s, `📋 ${v.name} encarga en cola: ${BUILDINGS[type].icon} ${BUILDINGS[type].name}. El pueblo elegirá el sitio.`, v.id);
  return { ok: true };
}
export function cancelQueue(s, villageId, index) {
  const v = villageById(s, villageId);
  if (!v || index < 0 || index >= v.queue.length) return false;
  v.queue.splice(index, 1);
  return true;
}
export function moveQueue(s, villageId, index, dir) {
  const v = villageById(s, villageId);
  if (!v) return false;
  const j = index + (dir < 0 ? -1 : 1);
  if (index < 0 || index >= v.queue.length || j < 0 || j >= v.queue.length) return false;
  [v.queue[index], v.queue[j]] = [v.queue[j], v.queue[index]];
  return true;
}
export function markDemolish(s, buildingId) {
  const b = s.buildings.find(x => x.id === buildingId);
  if (!b || b.demolish) return false;
  b.demolish = true;
  b.demolishProgress = 0;
  const v = villageById(s, b.villageId);
  log(s, `🧨 ${v ? v.name : 'Un pueblo'} desmontará ${BUILDINGS[b.type].icon} ${BUILDINGS[b.type].name} y recuperará parte del material.`, b.villageId);
  return true;
}
export function renameVillage(s, villageId, name) {
  const v = villageById(s, villageId);
  const clean = String(name || '').trim().slice(0, 32);
  if (!v || !clean) return false;
  log(s, `✏️ ${v.name} pasa a llamarse ${clean}.`, v.id);
  v.name = clean;
  return true;
}
export function setTradePolicy(s, villageId, policy) {
  const v = villageById(s, villageId);
  if (!v || !['vender', 'acaparar', 'comprar-comida'].includes(policy)) return false;
  v.tradePolicy = policy;
  return true;
}
export function replaceRuler(s, villageId) {
  const v = villageById(s, villageId);
  if (!v) return { ok: false, reason: 'Pueblo desconocido.' };
  if (v.abandoned) return { ok: false, reason: `${v.name} está abandonado.` };
  if (v.pendingReplacement) return { ok: false, reason: `${v.name} ya está en transición de gobierno.` };
  v.pendingReplacement = true;
  v.transitionUntil = s.day + DAYS_PER_YEAR;
  v.nextElection = s.day + DAYS_PER_YEAR; // la siguiente elección será la de reemplazo
  log(s, `👑 ${v.ruler.name} dejará el gobierno de ${v.name}. Transición de un año: el pueblo elegirá entre dos salidas problemáticas.`, v.id);
  return { ok: true };
}

// ---------------------------------------------------------------- elecciones y políticas
const POLICY_TRAITS = {
  diezmo: ['faith'], racionamiento: ['order', 'hardness'], jornadas: ['hardness', 'ambition'],
  acogida: ['openness'], 'mercado-libre': ['trade'], acaparar: ['foresight', 'hardness'],
  leva: ['hardness', 'ambition'], fiesta: ['openness'], gremio: ['order', 'trade'],
  'mano-dura': ['hardness'], 'impuesto-extra': ['ambition', 'hardness'], 'sin-ley': ['openness'],
  destierro: ['hardness', 'ambition'], perdon: ['faith', 'openness'],
  'juramento-pueblo': ['order', 'faith'], 'juramento-region': ['trade', 'ambition'],
};
function applyPolicy(s, election, policyId) {
  const def = policyById(policyId);
  const until = def.durationDays === null ? null : s.day + def.durationDays;
  if (election.level === 'region') {
    s.regionPolicies = s.regionPolicies.filter(p => p.id !== policyId);
    s.regionPolicies.push({ id: policyId, until });
    log(s, `📜 Política regional aprobada: ${def.icon} ${def.name}.`);
    return;
  }
  const v = villageById(s, election.villageId);
  if (!v) return;
  v.policies = v.policies.filter(p => p.id !== policyId);
  v.policies.push({ id: policyId, until });
  if (policyId === 'acaparar') v.tradePolicy = 'acaparar';
  if (policyId === 'mercado-libre') v.tradePolicy = 'vender';
  if (election.level === 'replacement') {
    const bias = {
      'impuesto-extra': { ambition: 0.25, hardness: 0.2, trade: 0.1 },
      'sin-ley': { order: -0.3, openness: 0.25, hardness: -0.15 },
      destierro: { hardness: 0.25, ambition: 0.15, openness: -0.15 },
      perdon: { openness: 0.25, faith: 0.15, hardness: -0.2 },
      'juramento-pueblo': { order: 0.2, faith: 0.1, foresight: 0.12 },
      'juramento-region': { trade: 0.22, ambition: 0.15, order: 0.08 },
    }[policyId] || {};
    const old = v.ruler;
    v.ruler = makeRuler(s.rand, v.character, bias);
    v.transitionUntil = 0;
    v.pendingReplacement = false;
    const agent = s.agents.find(a => a.villageId === v.id && a.isRuler);
    if (agent) { agent.name = v.ruler.name; agent.age = v.ruler.age; }
    else addAgent(s, v, { name: v.ruler.name, age: v.ruler.age, role: 'ruler', isRuler: true });
    log(s, `👑 ${v.ruler.name} sustituye a ${old.name} en ${v.name} tras aprobar «${def.name}».`, v.id);
  } else {
    log(s, `📜 ${v.name} aprueba: ${def.icon} ${def.name}.`, v.id);
  }
}
export function choosePolicy(s, electionId, policyId) {
  const i = s.pendingElections.findIndex(e => e.id === electionId);
  if (i === -1) return false;
  const election = s.pendingElections[i];
  if (!election.options.includes(policyId)) return false;
  s.pendingElections.splice(i, 1);
  applyPolicy(s, election, policyId);
  return true;
}
function rulerChoosePolicy(s, election) {
  const v = villageById(s, election.villageId);
  const traits = v ? v.ruler.traits : {};
  let best = election.options[0], bestScore = -Infinity;
  for (const id of election.options) {
    let score = s.rand() * 0.35;
    for (const t of POLICY_TRAITS[id] || []) score += traits[t] || 0.4;
    if (v && effectiveQuality(s, v) < 0.42 && ['mano-dura', 'jornadas', 'impuesto-extra', 'destierro'].includes(id)) score += 0.45;
    if (score > bestScore) { bestScore = score; best = id; }
  }
  const def = policyById(best);
  log(s, `🗳️ Nadie decidió en ${v ? v.name : 'el pueblo'}: ${v ? v.ruler.name : 'el gobernante'} impone «${def.name}» según su carácter.`, election.villageId);
  applyPolicy(s, election, best);
}
function makeVillageElection(s, v) {
  if (s.pendingElections.some(e => e.villageId === v.id)) return;
  let options, level = 'village';
  if (v.pendingReplacement) {
    level = 'replacement';
    options = [...REPLACEMENT_PAIRS[s.replacementPair % REPLACEMENT_PAIRS.length]];
    s.replacementPair++;
  } else {
    const active = new Set(v.policies.map(p => p.id));
    const pool = shuffled(s.rand, VILLAGE_POLICIES.map(p => p.id).filter(id => !active.has(id)));
    options = pool.slice(0, 2);
  }
  s.pendingElections.push({ id: nid(s), level, villageId: v.id, options, deadlineDay: s.day + 5 });
  while (v.nextElection <= s.day) v.nextElection += DAYS_PER_YEAR;
  const names = options.map(id => policyById(id).name).join(' o ');
  log(s, level === 'replacement'
    ? `🗳️ ${v.name} debe elegir sustituto: ${names}.`
    : `🗳️ Elección anual en ${v.name}: ${names}. Si nadie decide en 5 días, elegirá ${v.ruler.name}.`, v.id);
}
function makeRegionElection(s) {
  if (s.pendingElections.some(e => e.level === 'region')) return;
  const active = new Set(s.regionPolicies.map(p => p.id));
  const pool = shuffled(s.rand, REGION_POLICIES.map(p => p.id).filter(id => !active.has(id)));
  s.pendingElections.push({ id: nid(s), level: 'region', options: pool.slice(0, 2), deadlineDay: s.day + 30 });
  while (s.nextRegionElection <= s.day) s.nextRegionElection += DAYS_PER_YEAR * 2;
  log(s, `🗳️ Elección regional: ${pool.slice(0, 2).map(id => policyById(id).name).join(' o ')}. La región espera tu decisión.`);
}

// ---------------------------------------------------------------- fundación de pueblos
function foundingCandidates(s, fromV) {
  const candidates = [];
  for (let y = 16; y < H - 16; y += 3) for (let x = 16; x < W - 16; x += 3) {
    const t = s.terrain[idx(x, y)];
    if (t === T.WATER || t === T.ROCK) continue;
    const nearest = Math.min(...s.villages.filter(v => !v.abandoned).map(v => Math.hypot(v.cx - x, v.cy - y)));
    if (nearest < 34 || nearest > 82) continue;
    const fromDist = Math.hypot(fromV.cx - x, fromV.cy - y);
    if (fromDist > 88) continue;
    const score = countNear(s, x, y, 11, T.FERTILE) * 1.2 + countNear(s, x, y, 11, T.FOREST) * 0.8 +
      countNear(s, x, y, 11, T.WATER) * 1.1 + countNear(s, x, y, 11, T.ROCK) * 0.7 -
      Math.abs(nearest - 52) * 0.7 - Math.max(0, fromDist - 58) * 1.6 + s.rand() * 60;
    candidates.push({ x, y, score });
  }
  return candidates.sort((a, b) => b.score - a.score).slice(0, 40);
}
function characterAt(s, x, y) {
  const scores = {
    agricola: countNear(s, x, y, 12, T.FERTILE) * 1.3,
    pesquero: countNear(s, x, y, 12, T.WATER) * 1.7,
    bosque: countNear(s, x, y, 12, T.FOREST) * 1.2,
    comercial: countNear(s, x, y, 12, T.WATER) + countNear(s, x, y, 12, T.FERTILE) * 0.6 + 14,
    devoto: 18 + s.rand() * 30,
  };
  return Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
}
function dispatchExpedition(s, v, paid) {
  const site = foundingCandidates(s, v).find(c => findPath(s, v.cx, v.cy, c.x, c.y));
  if (!site) return { ok: false, reason: 'No queda buen sitio alcanzable para fundar otro pueblo.' };
  const party = s.agents
    .filter(a => a.villageId === v.id && !a.isRuler && a.age >= 16 && a.age <= 60 && !a.sick &&
      !['travel', 'colonize', 'migrate'].includes(a.state))
    .sort((a, b) => b.health - a.health).slice(0, 4);
  if (party.length < 4) return { ok: false, reason: 'No hay 4 colonos adultos disponibles.' };
  const exp = {
    id: nid(s), fromId: v.id, x: site.x, y: site.y, party: party.map(a => a.id),
    res: paid ? { wood: 55, stone: 12, food: 85, hides: 8, gold: 45 } : { wood: 40, stone: 8, food: 70, hides: 6, gold: 30 },
  };
  s.expeditions = s.expeditions || [];
  s.expeditions.push(exp);
  party.forEach((a, i) => {
    a.jobId = null; a.role = 'colonist'; a.targetId = exp.id;
    a.carrying = i === 0 ? { expeditionId: exp.id } : null;
    const tx = site.x + (i % 2) * 2 - 1, ty = site.y + Math.floor(i / 2) * 2 - 1;
    goTo(s, a, tx, ty, 'colonize');
    a.state = 'colonize'; a.tx = tx; a.ty = ty; // si la ruta falla, reintentará en vez de desertar
    setBubble(s, a, '🧭');
  });
  log(s, `🧭 ${party.length} colonos salen de ${v.name} a fundar un pueblo nuevo.`, v.id);
  return { ok: true };
}
export function orderExpedition(s, villageId) {
  const v = villageById(s, villageId);
  if (!v) return { ok: false, reason: 'Pueblo desconocido.' };
  if (v.abandoned) return { ok: false, reason: `${v.name} está abandonado.` };
  if (s.villages.filter(x => !x.abandoned).length >= 12)
    return { ok: false, reason: 'La región ya está llena de pueblos.' };
  if (villagePop(s, v) < 10) return { ok: false, reason: `${v.name} necesita al menos 10 aldeanos para mandar colonos.` };
  const cost = { food: 80, wood: 60, gold: 40 };
  for (const [res, amt] of Object.entries(cost))
    if (v.res[res] < amt) return { ok: false, reason: `Falta ${RES_NAME[res]}: la expedición cuesta 80 de comida, 60 de madera y 40 de oro.` };
  if ((s.expeditions || []).some(e => e.fromId === v.id))
    return { ok: false, reason: `Ya hay una expedición en marcha desde ${v.name}.` };
  for (const [res, amt] of Object.entries(cost)) v.res[res] -= amt;
  const r = dispatchExpedition(s, v, true);
  if (!r.ok) for (const [res, amt] of Object.entries(cost)) v.res[res] += amt;
  return r;
}
function foundVillage(s, exp) {
  const character = characterAt(s, exp.x, exp.y);
  sculptVillageGround(s, exp.x, exp.y, character);
  const party = exp.party.map(id => s.agents.find(a => a.id === id)).filter(Boolean);
  const leader = party[0];
  const takenNames = new Set(s.villages.map(v => v.name));
  const takenColors = new Set(s.villages.map(v => v.color));
  const takenSymbols = new Set(s.villages.map(v => v.symbol));
  const v = {
    id: nid(s), name: villageName(s.rand, takenNames),
    color: COLORS.find(c => !takenColors.has(c)) || pick(s.rand, COLORS),
    symbol: SYMBOLS.find(c => !takenSymbols.has(c)) || pick(s.rand, SYMBOLS),
    character, cx: exp.x, cy: exp.y, res: { ...exp.res },
    queue: [], policies: [], ruler: makeRuler(s.rand, character),
    tradePolicy: 'acaparar', abandoned: false, announcedUnlocks: [],
    stats: { trades: 0, built: 0 },
    nextElection: s.day + 24 + s.rand() * 10, foundedDay: Math.floor(s.day),
    droughtUntil: 0, plagueUntil: 0, raids: 0, lastEventDay: -99, lastFoundDay: -999,
    transitionUntil: 0, pendingReplacement: false,
    needTimer: 0.5, rulerTimer: 2, tradeTimer: 2,
  };
  if (leader) { v.ruler.name = leader.name; v.ruler.age = Math.round(leader.age); }
  s.villages.push(v);
  const houseSite = findSite(s, v, 'house', { maxR: 10, noise: 2 });
  if (houseSite) { addBuilding(s, v.id, 'house', houseSite.x, houseSite.y, true); v.stats.built++; }
  enqueue(s, v, 'granary', 'habitantes', true);
  enqueue(s, v, CHARACTERS[character].seed === 'lonja' || CHARACTERS[character].seed === 'chapel'
    ? 'farm' : CHARACTERS[character].seed, 'habitantes', true);
  enqueue(s, v, 'house', 'habitantes', false);
  for (const a of party) {
    a.villageId = v.id; a.homeId = null; a.jobId = null; a.carrying = null; a.targetId = null;
    a.state = 'idle'; a.role = a === leader ? 'ruler' : 'idle';
    if (a === leader) a.isRuler = true; else delete a.isRuler;
    a.decisionDelay = s.rand() * 0.3;
  }
  const from = villageById(s, exp.fromId);
  if (from) stampPath(s, from.cx, from.cy, v.cx, v.cy, 10, true);
  assignHomes(s, v); assignJobs(s, v);
  v.announcedUnlocks = unlockedBuildings(s, v);
  s.stats.founded++;
  log(s, `🏕️ ¡Nuevo pueblo! ${v.symbol} ${v.name} (${CHARACTERS[character].label}) nace de los colonos${from ? ' de ' + from.name : ''}, con ${v.ruler.name} al frente.`, v.id);
  return v;
}

// ---------------------------------------------------------------- agentes: utilidades
function setBubble(s, a, icon) {
  if (s.day < a.bubbleCooldown) return;
  a.bubble = { icon, until: s.day + 0.22 };
  a.bubbleCooldown = s.day + 0.8 + s.rand() * 1.4;
}
function goTo(s, a, tx, ty, state) {
  const path = findPath(s, a.x, a.y, tx, ty);
  if (!path) { a.path = null; a.decisionDelay = Math.max(a.decisionDelay, 0.25); return false; }
  a.path = path; a.pathI = 0; a.tx = tx; a.ty = ty;
  if (state) a.state = state;
  return true;
}
const buildingCenter = b => [b.x + BUILDINGS[b.type].w / 2, b.y + BUILDINGS[b.type].h / 2];
function adjacentTile(s, b, near) {
  const d = BUILDINGS[b.type];
  const tiles = [];
  for (let y = b.y - 1; y <= b.y + d.h; y++) for (let x = b.x - 1; x <= b.x + d.w; x++) {
    if (x >= b.x && x < b.x + d.w && y >= b.y && y < b.y + d.h) continue;
    if (passable(s, x, y)) tiles.push([x, y]);
  }
  if (!tiles.length) return [b.x, b.y];
  if (near) tiles.sort((p, q) => Math.hypot(p[0] - near.x, p[1] - near.y) - Math.hypot(q[0] - near.x, q[1] - near.y));
  return tiles[Math.floor(s.rand() * Math.min(3, tiles.length))];
}
const isAdultWorker = a => !a.isRuler && a.age >= 14 && a.age <= 68 && !(a.sick && a.health < 45);
function assignHomes(s, v) {
  const houses = villageBuildings(s, v).filter(b => b.type === 'house');
  const houseIds = new Set(houses.map(b => b.id));
  const occ = new Map(houses.map(b => [b.id, 0]));
  for (const a of s.agents) {
    if (a.villageId !== v.id) continue;
    if (a.homeId && !houseIds.has(a.homeId)) a.homeId = null;
    if (a.homeId) occ.set(a.homeId, occ.get(a.homeId) + 1);
  }
  for (const a of s.agents) {
    if (a.villageId !== v.id || a.homeId) continue;
    const h = houses.find(b => occ.get(b.id) < BUILDINGS.house.cap);
    if (h) { a.homeId = h.id; occ.set(h.id, occ.get(h.id) + 1); }
  }
}
function assignJobs(s, v) {
  const buildings = villageBuildings(s, v).filter(b => BUILDINGS[b.type].jobs > 0);
  const busyStates = ['travel', 'colonize', 'migrate', 'toBuild', 'build', 'toDemolish', 'demolish'];
  const pop = Math.max(1, villagePop(s, v));
  const foodPerCap = v.res.food / pop;
  const sick = s.agents.filter(a => a.villageId === v.id && a.sick).length;
  const priority = b => {
    let p = 5;
    if (['farm', 'dock', 'orchard', 'corral', 'hunter', 'barley'].includes(b.type))
      p = foodPerCap < 9 ? 42 : foodPerCap < 16 ? 24 : 10;
    else if (b.type === 'lumber') p = v.res.wood < 70 ? 28 : v.res.wood < 170 ? 11 : 2;
    else if (b.type === 'quarry') p = v.res.stone < 40 ? 26 : v.res.stone < 110 ? 11 : 3;
    else if (b.type === 'botica') p = sick > 0 ? 34 : 6;
    else if (['mill', 'oven'].includes(b.type)) p = 10;
    else if (PROD[b.type]?.gold) p = v.res.gold < 80 ? 13 : 7;
    if (b.type === CHARACTERS[v.character].seed) p += 6;
    return p;
  };
  const vacancies = buildings.sort((a, b) => priority(b) - priority(a) || a.id - b.id);
  const workers = s.agents
    .filter(a => a.villageId === v.id && isAdultWorker(a) && !busyStates.includes(a.state) &&
      !['colonist', 'trader', 'migrant'].includes(a.role))
    .sort((a, b) => a.id - b.id);
  // Reparto deseado por prioridad; solo se interrumpe a quien cambia de oficio.
  const desired = new Map();
  const pool = [...workers];
  for (const b of vacancies) {
    // Quien ya trabaja aquí se queda si el puesto sigue entre los prioritarios.
    const incumbents = pool.filter(a => a.jobId === b.id).slice(0, BUILDINGS[b.type].jobs);
    for (const a of incumbents) { desired.set(a.id, b); pool.splice(pool.indexOf(a), 1); }
    for (let slot = incumbents.length; slot < BUILDINGS[b.type].jobs && pool.length; slot++) {
      const a = pool.shift();
      desired.set(a.id, b);
    }
    if (!pool.length && incumbents.length === 0) {
      // sin manos: los puestos restantes quedan vacantes
      if (vacancies.indexOf(b) > workers.length) break;
    }
  }
  for (const a of workers) {
    const b = desired.get(a.id) || null;
    const newJobId = b ? b.id : null;
    if (a.jobId === newJobId) { if (b) a.role = b.type; continue; }
    a.jobId = newJobId;
    a.role = b ? b.type : 'idle';
    if (a.state === 'work' || a.state === 'toWork') {
      a.state = 'idle'; a.path = null; a.decisionDelay = Math.min(a.decisionDelay, 0.06);
    }
  }
}

// ---------------------------------------------------------------- autonomía: necesidades y gobernante
function queuedOrBuilding(s, v, type) {
  return v.queue.some(q => q.type === type) ||
    s.buildings.some(b => b.villageId === v.id && b.type === type && !b.built && !b.demolish);
}
function needLog(s, v, type, why) {
  log(s, `🙋 Los habitantes de ${v.name} piden ${BUILDINGS[type].icon} ${BUILDINGS[type].name}: ${why}.`, v.id);
}
function needsCheck(s, v) {
  if (v.abandoned) return;
  const pop = villagePop(s, v);
  if (!pop) return;
  const f = v.ruler.traits.foresight;
  const housing = housingCap(s, v);
  const homeless = Math.max(0, pop - housing);
  // Vivienda: tiendas si no hay casa; previsión si el gobernante la tiene.
  if (!queuedOrBuilding(s, v, 'house') && (homeless > 0 || housing - pop <= 1 + f * 3)) {
    if (enqueue(s, v, 'house', 'habitantes', homeless >= 2))
      needLog(s, v, 'house', homeless > 0 ? `${homeless} duermen en tiendas` : 'las casas se quedan pequeñas');
  }
  // Comida.
  const foodPerCap = v.res.food / pop;
  const foodQueued = ['farm', 'dock', 'orchard', 'corral', 'hunter', 'barley'].some(t => queuedOrBuilding(s, v, t));
  if (!foodQueued && foodPerCap < 7 + f * 9) {
    const prefs = {
      agricola: ['farm', 'orchard', 'barley', 'corral'], pesquero: ['dock', 'farm', 'orchard'],
      bosque: ['hunter', 'farm', 'corral'], comercial: ['orchard', 'corral', 'farm'],
      devoto: ['farm', 'orchard', 'corral'],
    }[v.character] || ['farm'];
    const terrainScore = t => t === 'dock' ? countNear(s, v.cx, v.cy, 16, T.WATER) * 2
      : t === 'hunter' ? countNear(s, v.cx, v.cy, 16, T.FOREST)
      : t === 'corral' ? 60 : countNear(s, v.cx, v.cy, 16, T.FERTILE) * 1.4;
    const type = prefs.filter(t => countType(s, v, t, false) < 3)
      .sort((a, b) => (terrainScore(b) + (prefs.indexOf(a) - prefs.indexOf(b)) * 18) -
                      (terrainScore(a) + (prefs.indexOf(b) - prefs.indexOf(a)) * 18))[0] || 'corral';
    if (enqueue(s, v, type, 'habitantes', foodPerCap < 3.5))
      needLog(s, v, type, foodPerCap < 3.5 ? 'hay hambre de verdad' : 'la despensa baja');
  }
  // Madera y piedra básicas.
  if (v.res.wood < 40 + f * 55 && !queuedOrBuilding(s, v, 'lumber') && countType(s, v, 'lumber', false) < 2) {
    if (enqueue(s, v, 'lumber', 'habitantes', v.res.wood < 18)) needLog(s, v, 'lumber', 'falta madera para construir');
  }
  if (pop >= 11 && v.res.stone < 22 && countType(s, v, 'quarry', false) === 0 && !queuedOrBuilding(s, v, 'quarry')) {
    if (enqueue(s, v, 'quarry', 'habitantes', false)) needLog(s, v, 'quarry', 'sin piedra no hay obras serias');
  }
  // Salud.
  const sick = s.agents.filter(a => a.villageId === v.id && a.sick).length;
  if (sick >= 2 && !hasType(s, v, 'botica') && buildingUnlockInfo(s, v, 'botica').unlocked && !queuedOrBuilding(s, v, 'botica')) {
    if (enqueue(s, v, 'botica', 'habitantes', true)) needLog(s, v, 'botica', `${sick} enfermos en cama`);
  } else if (sick >= 1 && !hasType(s, v, 'well') && !queuedOrBuilding(s, v, 'well')) {
    if (enqueue(s, v, 'well', 'habitantes', false)) needLog(s, v, 'well', 'el agua de beber no es de fiar');
  }
  // Moral por los suelos.
  if (avgMorale(s, v.id) < 42) {
    const type = ['tavern', 'plaza', 'chapel'].find(t =>
      buildingUnlockInfo(s, v, t).unlocked && !hasType(s, v, t) && !queuedOrBuilding(s, v, t));
    if (type && enqueue(s, v, type, 'habitantes', false)) needLog(s, v, type, 'el ánimo está por los suelos');
  }
  // Almacén desbordado.
  if (v.res.food > storageCap(s, v) * 0.88 && !queuedOrBuilding(s, v, 'granary') && !hasType(s, v, 'bigstore')) {
    if (enqueue(s, v, 'granary', 'habitantes', false)) needLog(s, v, 'granary', 'la cosecha no cabe');
  }
}
function rulerCheck(s, v) {
  if (v.abandoned) return;
  const q = effectiveQuality(s, v);
  const pop = villagePop(s, v);
  // Mal gobernante: casi nunca planifica; a veces encarga un capricho.
  if (q < 0.45) {
    if (s.rand() < 0.22) {
      const capricho = ['tavern', 'plaza', 'tower', 'chapel'].find(t =>
        buildingUnlockInfo(s, v, t).unlocked && !hasType(s, v, t) && !queuedOrBuilding(s, v, t));
      if (capricho && enqueue(s, v, capricho, 'gobernante', false))
        log(s, `👑 ${v.ruler.name} encarga ${BUILDINGS[capricho].icon} ${BUILDINGS[capricho].name} en ${v.name}, haya o no despensa.`, v.id);
    }
    return;
  }
  if (q < 0.58 && s.rand() < 0.5) return; // mediocre: planifica a ratos
  const flavor = {
    agricola: ['mill', 'barley', 'oven', 'orchard'], pesquero: ['dock', 'lonja', 'stable', 'plaza'],
    bosque: ['hunter', 'carpentry', 'tannery', 'lumber'], comercial: ['lonja', 'plaza', 'stable', 'bigstore'],
    devoto: ['chapel', 'cemetery', 'hall', 'botica'],
  }[v.character] || [];
  const wishlist = [...new Set([...flavor,
    'well', 'orchard', 'corral', 'mill', 'carpentry', 'tavern', 'chapel', 'plaza', 'quarry',
    'forge', 'botica', 'hall', 'lonja', 'oven', 'cemetery', 'palisade', 'barley',
    'weaver', 'tannery', 'pottery', 'brewery', 'bigstore', 'stable', 'tower', 'barracks',
    'bridge', 'townhall', 'wall', 'castle', 'farm', 'house', 'lumber', 'dock', 'hunter'])];
  const desired = { farm: 3, barley: 2, orchard: 2, corral: 2, dock: 2, hunter: 2, lumber: 2, quarry: 2,
    forge: 2, carpentry: 2, weaver: 2, tannery: 2, pottery: 2, brewery: 2,
    house: Math.ceil((pop + 6) / BUILDINGS.house.cap) };
  const maxQueue = q >= 0.72 ? 4 : 3;
  let added = 0;
  for (const type of wishlist) {
    if (v.queue.length >= maxQueue || added >= (v.ruler.traits.ambition > 0.72 ? 2 : 1)) break;
    if (queuedOrBuilding(s, v, type) && UNIQUE.has(type)) continue;
    if (countType(s, v, type, false) + v.queue.filter(x => x.type === type).length >= (desired[type] ?? 1)) continue;
    if (!buildingUnlockInfo(s, v, type).unlocked) continue;
    const cost = BUILDINGS[type].cost;
    const slack = q >= 0.58 ? { wood: 42, stone: 24, gold: 18 } : { wood: 0, stone: 0, gold: 0 };
    if (cost.wood > v.res.wood + slack.wood || cost.stone > v.res.stone + slack.stone ||
        cost.gold > v.res.gold + slack.gold) continue;
    // No endeudar la despensa: si hay hambre, solo comida y casas.
    if (v.res.food / Math.max(1, pop) < 4 && !['farm', 'dock', 'orchard', 'corral', 'hunter', 'barley', 'house'].includes(type)) continue;
    if (enqueue(s, v, type, 'gobernante', false)) {
      added++;
      log(s, `👑 ${v.ruler.name} planifica ${BUILDINGS[type].icon} ${BUILDINGS[type].name} para ${v.name}.`, v.id);
    }
  }
}

// ---------------------------------------------------------------- construcción y demolición
function canAfford(v, cost) {
  return v.res.wood >= cost.wood && v.res.stone >= cost.stone && v.res.gold >= cost.gold;
}
function assignCrew(s, v, building, maxCrew, kind) {
  const stateTo = kind === 'build' ? 'toBuild' : 'toDemolish';
  const stateAt = kind === 'build' ? 'build' : 'demolish';
  let crew = s.agents.filter(a => a.villageId === v.id && a.targetId === building.id &&
    (a.state === stateTo || a.state === stateAt));
  for (const a of [...crew]) {
    if (a.energy < 14 || a.hunger > 88 || (a.sick && a.health < 50)) {
      a.targetId = null; a.role = 'idle'; a.state = 'idle'; a.decisionDelay = 0.1;
      crew = crew.filter(x => x !== a);
    }
  }
  const tried = new Set();
  while (crew.length < maxCrew && tried.size < 8) {
    const a = s.agents
      .filter(x => x.villageId === v.id && isAdultWorker(x) && !tried.has(x.id) &&
        !['travel', 'colonize', 'migrate', 'toBuild', 'build', 'toDemolish', 'demolish'].includes(x.state) &&
        x.energy > 30 && x.hunger < 80)
      .sort((x, y) => (x.jobId ? 1 : 0) - (y.jobId ? 1 : 0))[0];
    if (!a) break;
    tried.add(a.id);
    const prevJob = a.jobId, prevRole = a.role;
    let reached = false;
    for (let k = 0; k < 4 && !reached; k++) {
      const [tx, ty] = adjacentTile(s, building, a);
      reached = goTo(s, a, tx, ty, stateTo);
    }
    if (!reached) { a.jobId = prevJob; a.role = prevRole; a.state = 'idle'; a.decisionDelay = 0.3; continue; }
    a.jobId = null; a.role = 'builder'; a.targetId = building.id;
    setBubble(s, a, kind === 'build' ? '🔨' : '🧨');
    crew.push(a);
  }
  return crew;
}
function releaseCrew(s, building) {
  for (const a of s.agents) {
    if (a.targetId === building.id && ['toBuild', 'build', 'toDemolish', 'demolish'].includes(a.state)) {
      a.targetId = null; a.role = 'idle'; a.state = 'idle'; a.decisionDelay = s.rand() * 0.3;
    }
  }
}
function constructionStep(s, v, dt) {
  if (v.abandoned) return;
  const mods = villageMods(s, v);
  // Demoliciones primero: liberan sitio y material.
  for (const b of s.buildings.filter(b => b.villageId === v.id && b.demolish)) {
    const crew = assignCrew(s, v, b, 2, 'demolish');
    const present = crew.filter(a => a.state === 'demolish');
    b.demolishProgress = (b.demolishProgress || 0) + present.length * dt * 0.45 * mods.build;
    if (b.demolishProgress >= 1) {
      const cost = BUILDINGS[b.type].cost;
      v.res.wood += Math.floor(cost.wood * 0.4);
      v.res.stone += Math.floor(cost.stone * 0.4);
      releaseCrew(s, b);
      s.buildings = s.buildings.filter(x => x.id !== b.id);
      s._occDirty = true;
      for (const a of s.agents) {
        if (a.homeId === b.id) a.homeId = null;
        if (a.jobId === b.id) { a.jobId = null; a.role = 'idle'; }
      }
      log(s, `🧨 ${BUILDINGS[b.type].name} desmontado en ${v.name}; se recupera parte del material.`, v.id);
      assignHomes(s, v);
    }
  }
  let active = s.buildings.find(b => b.villageId === v.id && !b.built && !b.demolish);
  if (!active && v.queue.length && s.day >= (v.siteFailUntil || 0)) {
    for (let i = 0; i < v.queue.length; i++) {
      const item = v.queue[i];
      const cost = BUILDINGS[item.type].cost;
      if (!canAfford(v, cost)) {
        if (item.waitSince === undefined) item.waitSince = s.day;
        if (i === 0 && s.day - item.waitSince < 6) break; // la cabeza espera un poco
        continue;
      }
      const site = findSite(s, v, item.type) || findSite(s, v, item.type, { maxR: 39 });
      if (!site) {
        item.siteFails = (item.siteFails || 0) + 1;
        if (item.siteFails >= 4) {
          v.queue.splice(i, 1); i--;
          log(s, `🚧 ${v.name} no encuentra sitio para ${BUILDINGS[item.type].name} y abandona el encargo.`, v.id);
        }
        continue;
      }
      v.res.wood -= cost.wood; v.res.stone -= cost.stone; v.res.gold -= cost.gold; // reserva al empezar
      v.queue.splice(i, 1);
      active = addBuilding(s, v.id, item.type, site.x, site.y, false);
      active.startedDay = s.day; active.lastProgressDay = s.day;
      log(s, `🏗️ Empieza la obra de ${BUILDINGS[item.type].icon} ${BUILDINGS[item.type].name} en ${v.name} (encargo de ${item.by}).`, v.id);
      break;
    }
    if (!active) v.siteFailUntil = s.day + 0.7;
  }
  if (active) {
    const crew = assignCrew(s, v, active, villagePop(s, v) >= 16 ? 3 : 2, 'build');
    const present = crew.filter(a => a.state === 'build');
    const d = BUILDINGS[active.type];
    const buildDays = 1.15 + (d.cost.wood + d.cost.stone + d.cost.gold) / 46 + (d.w * d.h) / 18;
    if (present.length) {
      active.progress = Math.min(1, active.progress + present.length * dt * mods.build / buildDays);
      active.lastProgressDay = s.day;
    }
    if (active.progress < 1 && s.day - (active.lastProgressDay ?? active.startedDay ?? s.day) > 14) {
      // Sitio inaccesible o pueblo sin manos: se abandona y se recupera material.
      v.res.wood += Math.floor(d.cost.wood * 0.7);
      v.res.stone += Math.floor(d.cost.stone * 0.7);
      v.res.gold += Math.floor(d.cost.gold * 0.7);
      releaseCrew(s, active);
      s.buildings = s.buildings.filter(x => x.id !== active.id);
      s._occDirty = true;
      log(s, `🚧 La obra de ${BUILDINGS[active.type].name} en ${v.name} no avanzaba y se abandona recuperando material.`, v.id);
      active = null;
    }
    if (active && active.progress >= 1) {
      active.built = true;
      v.stats.built++;
      releaseCrew(s, active);
      log(s, `✅ ${BUILDINGS[active.type].icon} ${BUILDINGS[active.type].name} terminado en ${v.name}.`, v.id);
      assignHomes(s, v); assignJobs(s, v);
    }
  }
}

// ---------------------------------------------------------------- producción y consumo
function seasonFactor(s, type) {
  const season = seasonOf(s.day);
  const table = {
    farm: [0.75, 1.05, 1.35, 0.22], barley: [0.8, 1.0, 1.2, 0.45], orchard: [0.7, 1.15, 1.25, 0.3],
    dock: [0.95, 1.05, 0.95, 0.6], hunter: [1, 1, 1.1, 0.85], lumber: [1, 1, 1, 0.9],
  };
  return table[type] ? table[type][SEASONS.indexOf(season)] : 1;
}
function characterFactor(v, type) {
  if (v.character === 'agricola' && ['farm', 'orchard', 'barley'].includes(type)) return 1.16;
  if (v.character === 'pesquero' && type === 'dock') return 1.2;
  if (v.character === 'bosque' && ['lumber', 'hunter'].includes(type)) return 1.18;
  if (v.character === 'devoto' && type === 'chapel') return 1.5;
  if (v.character === 'comercial' && ['lonja', 'plaza', 'stable'].includes(type)) return 1.25;
  return 1;
}
function productionStep(s, v, dt) {
  if (v.abandoned) return;
  const mods = villageMods(s, v);
  const cap = mods.storage;
  const drought = s.day < v.droughtUntil;
  const buildingById = new Map(s.buildings.map(b => [b.id, b]));
  for (const a of s.agents) {
    if (a.villageId !== v.id || a.state !== 'work' || !a.jobId) continue;
    const b = buildingById.get(a.jobId);
    if (!b || !b.built) continue;
    const prod = PROD[b.type];
    if (!prod) continue;
    let mult = mods.prod * seasonFactor(s, b.type) * characterFactor(v, b.type) *
      (0.75 + a.health / 200) * (a.sick ? 0.55 : 1);
    if (['farm', 'orchard', 'barley'].includes(b.type)) {
      mult *= mods.farmBoost;
      if (drought) mult *= 1 - 0.55 * mods.droughtShield;
    }
    if (prod.use) {
      let okInput = true;
      for (const [res, amt] of Object.entries(prod.use)) {
        if (v.res[res] >= amt * dt) v.res[res] -= amt * dt; else okInput = false;
      }
      if (!okInput) mult *= 0.3;
    }
    for (const [res, amt] of Object.entries(prod)) {
      if (res === 'use') continue;
      const gain = amt * dt * mult * (res === 'gold' ? mods.pm.gold : 1);
      v.res[res] = res === 'gold' ? v.res[res] + gain : Math.min(cap, v.res[res] + gain);
    }
  }
  // Consumo de comida.
  const agents = s.agents.filter(a => a.villageId === v.id);
  const weighted = agents.reduce((t, a) => t + (a.age < 14 ? 0.55 : a.age > 68 ? 0.8 : 1), 0);
  const eaten = weighted * 0.54 * dt * mods.pm.food * mods.foodEff;
  v.res.food -= eaten;
  v.starving = v.res.food <= 0;
  if (v.res.food < 0) v.res.food = 0;
  // Merma si sobra comida sin guardar bien.
  if (v.res.food > cap * 0.72)
    v.res.food -= (v.res.food - cap * 0.72) * dt * 0.012 * (mods.counts.granary ? 0.4 : 1);
  // Impuestos y tasas menores.
  v.res.gold += agents.length * dt * 0.012 * mods.pm.gold *
    (mods.counts.townhall ? 2.4 : mods.counts.plaza || mods.counts.lonja ? 1.5 : 1) *
    (0.7 + mods.quality * 0.6);
  for (const res of ['wood', 'stone', 'food', 'hides']) v.res[res] = clamp(v.res[res], 0, cap * 1.05);
  v.res.gold = Math.max(0, v.res.gold);
}

// ---------------------------------------------------------------- agentes: paso
function villageContext(s, v) {
  const mods = villageMods(s, v);
  const pop = villagePop(s, v);
  const foodPerCap = v.res.food / Math.max(1, pop);
  const homelessRatio = pop ? Math.max(0, pop - mods.housing) / pop : 0;
  const sickRatio = pop ? s.agents.filter(a => a.villageId === v.id && a.sick).length / pop : 0;
  const moraleTarget = clamp(54 + clamp(foodPerCap - 6, -15, 12) + mods.moraleBonus +
    (mods.pm.morale - 1) * 70 + mods.quality * 9 - v.ruler.traits.hardness * 7 -
    homelessRatio * 24 - sickRatio * 12 - (s.day < v.droughtUntil ? 6 : 0) - (v.starving ? 14 : 0), 4, 97);
  return { v, mods, pop, foodPerCap, moraleTarget };
}
function onArrive(s, a) {
  const v = villageById(s, a.villageId);
  switch (a.state) {
    case 'toWork': {
      a.state = 'work'; a.timer = 0.9 + s.rand() * 0.55;
      const b = s.buildings.find(x => x.id === a.jobId);
      if (b) setBubble(s, a, BUILDINGS[b.type].icon);
      break;
    }
    case 'toHome': a.state = 'rest'; setBubble(s, a, '💤'); break;
    case 'toBuild': a.state = 'build'; setBubble(s, a, '🔨'); break;
    case 'toDemolish': a.state = 'demolish'; setBubble(s, a, '🧨'); break;
    case 'travel': tradeArrival(s, a); break;
    case 'migrate': {
      const target = villageById(s, a.migrateTo);
      if (target && !target.abandoned) {
        a.villageId = target.id;
        log(s, `🚶 ${a.name} se instala en ${target.name}.`, target.id);
        assignHomes(s, target); assignJobs(s, target);
      }
      a.migrateTo = null; a.role = 'idle'; a.state = 'idle'; a.decisionDelay = 0.1;
      break;
    }
    case 'colonize': {
      const exp = (s.expeditions || []).find(e => e.id === a.targetId);
      if (exp && a.carrying?.expeditionId === exp.id) {
        s.expeditions = s.expeditions.filter(e => e.id !== exp.id);
        foundVillage(s, exp);
      } else { a.state = 'idle'; a.decisionDelay = 0.4; }
      break;
    }
    default:
      a.state = 'idle';
      a.decisionDelay = 0.35 + s.rand() * 0.9;
      if (v && a.isRuler) setBubble(s, a, '👑');
  }
}
function decide(s, a, ctx) {
  const v = ctx.v;
  const home = a.homeId ? s.buildings.find(b => b.id === a.homeId) : null;
  const goHome = () => {
    if (home) { const [tx, ty] = adjacentTile(s, home, a); if (goTo(s, a, tx, ty, 'toHome')) return; }
    a.state = 'rest'; // tienda o rincón del pueblo
  };
  if (a.sick && a.health < 58) { setBubble(s, a, '🤒'); goHome(); return; }
  if (a.energy < 24 || (a.hunger > 80 && !v.starving)) { goHome(); return; }
  if (a.isRuler) {
    const spots = villageBuildings(s, v);
    if (spots.length && s.rand() < 0.75) {
      const b = pick(s.rand, spots);
      const [tx, ty] = adjacentTile(s, b, a);
      goTo(s, a, tx, ty, 'wander');
    } else goTo(s, a, v.cx + (s.rand() - 0.5) * 10, v.cy + (s.rand() - 0.5) * 10, 'wander');
    return;
  }
  if (a.age < 14 || a.age > 68) {
    const [hx, hy] = home ? buildingCenter(home) : [v.cx, v.cy];
    goTo(s, a, hx + (s.rand() - 0.5) * 9, hy + (s.rand() - 0.5) * 9, 'wander');
    return;
  }
  if (a.jobId) {
    const b = s.buildings.find(x => x.id === a.jobId && x.built);
    if (b) {
      const [bx, by] = buildingCenter(b);
      if (Math.hypot(a.x - bx, a.y - by) < Math.max(BUILDINGS[b.type].w, BUILDINGS[b.type].h) / 2 + 1.6) {
        a.state = 'work'; a.timer = 0.9 + s.rand() * 0.55; setBubble(s, a, BUILDINGS[b.type].icon); return;
      }
      for (let k = 0; k < 3; k++) {
        const [tx, ty] = adjacentTile(s, b, a);
        if (goTo(s, a, tx, ty, 'toWork')) return;
      }
      a.state = 'idle'; a.decisionDelay = 0.4; return;
    }
    a.jobId = null; a.role = 'idle';
  }
  goTo(s, a, v.cx + (s.rand() - 0.5) * 14, v.cy + (s.rand() - 0.5) * 14, 'wander');
}
function agentStep(s, a, dt, ctx) {
  const v = ctx.v;
  a.age += dt / DAYS_PER_YEAR;
  if (a.bubble && s.day > a.bubble.until) a.bubble = null;
  a.decisionDelay -= dt;
  // Necesidades.
  if (v.starving) a.hunger = clamp(a.hunger + dt * 24, 0, 100);
  else a.hunger = clamp(a.hunger + (24 - a.hunger) * dt * 0.75 + dt * 3, 0, 100);
  const drain = { work: 31, build: 34, demolish: 32, travel: 26, colonize: 26, migrate: 26 }[a.state] ?? 11;
  if (a.state === 'rest') a.energy = clamp(a.energy + dt * 118, 0, 100);
  else if (a.state === 'idle') a.energy = clamp(a.energy + dt * 16, 0, 100);
  else a.energy = clamp(a.energy - dt * drain * (a.sick ? 1.3 : 1), 0, 100);
  if (a.sick) {
    a.health -= dt * 4.5 / ctx.mods.health;
    const cureP = dt * 0.16 * ctx.mods.health * (a.state === 'rest' ? 1.6 : 1);
    if (s.rand() < cureP) { a.sick = false; setBubble(s, a, '💚'); }
  } else if (a.hunger > 78) a.health -= dt * 3.4;
  else a.health = Math.min(a.age > 70 ? 72 : 97, a.health + dt * 4.5 * ctx.mods.health);
  a.health = clamp(a.health, 1, 100);
  a.morale = clamp(a.morale + (ctx.moraleTarget + a.moraleOffset - a.morale) * dt * 0.55, 0, 100);
  // Riesgo de asalto en ruta.
  if (a.state === 'travel' && a.carrying && s.day > (a.assaultCooldown || 0)) {
    let risk = 0.02 * dt;
    if (s.regionPolicies.some(p => p.id === 'paz-caminos')) risk *= 0.35;
    if (hasType(s, v, 'stable') || hasType(s, v, 'bridge')) risk *= 0.6;
    if (s.rand() < risk) {
      a.assaultCooldown = s.day + 6;
      a.health = clamp(a.health - 16, 1, 100);
      if (a.carrying.amount) a.carrying.amount *= 0.5;
      if (a.carrying.gold) a.carrying.gold *= 0.5;
      setBubble(s, a, '⚔️');
      log(s, `⚔️ ¡Asalto en el camino! ${a.name}, porteador de ${v.name}, pierde media carga.`, v.id);
    }
  }
  // Movimiento por la ruta.
  if (a.path && a.pathI < a.path.length) {
    const [wx, wy] = a.path[a.pathI];
    const dx = wx - a.x, dy = wy - a.y;
    const dist = Math.hypot(dx, dy);
    const wearBonus = 1 + wearLevel(s.wear[idx(clamp(Math.round(a.x), 0, W - 1), clamp(Math.round(a.y), 0, H - 1))]) * 0.13;
    let speed = 19 * a.speedFactor * wearBonus;
    if (a.energy < 20) speed *= 0.75;
    if (a.sick) speed *= 0.65;
    if (a.age < 14) speed *= 0.85; else if (a.age > 68) speed *= 0.72;
    if (a.role === 'trader' && hasType(s, v, 'stable')) speed *= 1.18;
    const stepLen = speed * dt;
    const oldTile = idx(clamp(Math.round(a.x), 0, W - 1), clamp(Math.round(a.y), 0, H - 1));
    if (dist <= stepLen) { a.x = wx; a.y = wy; a.pathI++; }
    else { a.x += dx / dist * stepLen; a.y += dy / dist * stepLen; }
    const newTile = idx(clamp(Math.round(a.x), 0, W - 1), clamp(Math.round(a.y), 0, H - 1));
    if (newTile !== oldTile && s.terrain[newTile] !== T.WATER)
      s.wear[newTile] = Math.min(70, s.wear[newTile] + (a.role === 'trader' || a.role === 'colonist' ? 0.95 : 0.5));
    if (a.pathI >= a.path.length) { a.path = null; onArrive(s, a); }
    return;
  }
  // Sin ruta: estados con temporizador o decisión.
  if (a.state === 'work') {
    a.timer -= dt;
    if (a.timer <= 0 || a.energy < 22 || (a.hunger > 84 && !v.starving)) { a.state = 'idle'; a.decisionDelay = 0.03 + s.rand() * 0.14; }
    return;
  }
  if (a.state === 'rest') {
    if ((a.energy > 86 && (a.hunger < 72 || v.starving) && !(a.sick && a.health < 62)) || a.energy >= 100) {
      a.state = 'idle'; a.decisionDelay = 0.03 + s.rand() * 0.14;
    }
    return;
  }
  if (a.state === 'build' || a.state === 'demolish') {
    const b = s.buildings.find(x => x.id === a.targetId);
    if (!b || a.energy < 14 || a.hunger > 88) {
      a.targetId = null; a.role = 'idle'; a.state = 'idle'; a.decisionDelay = 0.08;
    }
    return;
  }
  if (['travel', 'migrate', 'colonize', 'toWork', 'toHome', 'toBuild', 'toDemolish'].includes(a.state)) {
    // La ruta falló o se perdió: reintentar hacia el destino guardado.
    if (a.decisionDelay <= 0) {
      const state = a.state;
      if (!goTo(s, a, a.tx ?? v.cx, a.ty ?? v.cy, state)) {
        a.pathFails = (a.pathFails || 0) + 1;
        a.decisionDelay = 0.5;
        if (a.pathFails > 8) { // rendirse y volver a la vida del pueblo
          a.pathFails = 0; a.carrying = null; a.targetId = null; a.migrateTo = null;
          a.role = a.isRuler ? 'ruler' : 'idle'; a.state = 'idle'; a.decisionDelay = 0.2;
        }
      } else a.pathFails = 0;
    }
    return;
  }
  if (a.decisionDelay <= 0) decide(s, a, ctx);
}

// ---------------------------------------------------------------- comercio
const BASE_PRICE = { food: 0.36, wood: 0.26, stone: 0.42, hides: 0.85 };
function dispatchTrader(s, v, carrying, destVillage) {
  const traders = s.agents.filter(a => a.villageId === v.id && a.role === 'trader' && a.state === 'travel').length;
  if (traders >= 2) return false;
  const a = s.agents
    .filter(x => x.villageId === v.id && isAdultWorker(x) &&
      !['travel', 'colonize', 'migrate', 'toBuild', 'build', 'toDemolish', 'demolish'].includes(x.state) &&
      x.energy > 35)
    .sort((x, y) => (x.jobId ? 1 : 0) - (y.jobId ? 1 : 0))[0];
  if (!a) return false;
  a.jobId = null; a.role = 'trader'; a.carrying = carrying;
  if (!goTo(s, a, destVillage.cx, destVillage.cy, 'travel')) {
    a.role = 'idle'; a.carrying = null; return false;
  }
  setBubble(s, a, '🐴');
  return true;
}
function tradeCheck(s, v) {
  if (v.abandoned || villagePop(s, v) < 5) return;
  const others = s.villages.filter(x => x.id !== v.id && !x.abandoned && villagePop(s, x) > 0);
  if (!others.length) return;
  const pop = villagePop(s, v);
  const mods = villageMods(s, v);
  // Comprar comida si esa es la política y aprieta el hambre.
  if (v.tradePolicy === 'comprar-comida' && v.res.food / pop < 6.5 && v.res.gold >= 30) {
    const seller = others.filter(x => x.res.food > villagePop(s, x) * 12)
      .sort((a, b) => b.res.food - a.res.food)[0];
    if (seller) {
      const gold = Math.min(42, v.res.gold * 0.6);
      const price = BASE_PRICE.food * 1.25 / Math.max(0.6, mods.trade);
      if (dispatchTrader(s, v, { mode: 'buy', res: 'food', gold, price, fromId: v.id, toId: seller.id }, seller)) {
        v.res.gold -= gold;
        log(s, `🐴 ${v.name} manda un porteador con oro a comprar comida en ${seller.name}.`, v.id);
        return;
      }
    }
  }
  // Vender excedente a quien lo necesita.
  const factor = v.tradePolicy === 'vender' ? 0.65 : v.tradePolicy === 'acaparar' ? 1.45 : 1.05;
  const surplus = {
    food: v.res.food - Math.max(80, pop * 9.5) * factor,
    wood: v.res.wood - 88 * factor,
    stone: v.res.stone - 64 * factor,
    hides: v.res.hides - 18 * factor,
  };
  const candidates = Object.entries(surplus)
    .filter(([, excess]) => excess >= 14)
    .sort((a, b) => b[1] / (BASE_PRICE[b[0]] * 40) - a[1] / (BASE_PRICE[a[0]] * 40));
  for (const [resource, excess] of candidates) {
    const needOf = x => {
      const p = villagePop(s, x);
      if (resource === 'food') {
        const sellerPerCap = v.res.food / pop, buyerPerCap = x.res.food / p;
        const target = x.tradePolicy === 'comprar-comida' ? 12 : sellerPerCap > buyerPerCap + 6 ? 11 : 8.5;
        return Math.max(0, p * target - x.res.food);
      }
      if (resource === 'wood') return Math.max(0, 85 - x.res.wood);
      if (resource === 'stone') return p >= 12 ? Math.max(0, 45 - x.res.stone) : 0;
      return (hasType(s, x, 'weaver') || hasType(s, x, 'tannery')) ? Math.max(0, 18 - x.res.hides) : Math.max(0, 10 - x.res.hides);
    };
    const buyer = others.filter(x => needOf(x) > 8 && x.res.gold >= 5 && (x.tradePolicy !== 'acaparar' || resource === 'food'))
      .sort((a, b) => needOf(b) - needOf(a))[0];
    if (!buyer) continue;
    const amount = Math.min(excess, needOf(buyer) + 18, resource === 'hides' ? 26 : 62);
    if (amount < 10) continue;
    const scarcity = 1 + clamp(needOf(buyer) / 90, 0, 0.85);
    const price = BASE_PRICE[resource] * scarcity * mods.trade *
      (0.8 + effectiveQuality(s, v) * 0.34) * (1.08 - buyer.ruler.traits.trade * 0.18);
    if (dispatchTrader(s, v, { mode: 'sell', res: resource, amount, price, fromId: v.id, toId: buyer.id }, buyer)) {
      v.res[resource] -= amount;
      log(s, `🐴 Un porteador de ${v.name} lleva ${Math.round(amount)} de ${RES_NAME[resource]} a ${buyer.name}.`, v.id);
      return;
    }
  }
}
function tradeArrival(s, a) {
  const c = a.carrying;
  const home = villageById(s, a.villageId);
  const finish = () => {
    a.carrying = null;
    if (home && Math.hypot(a.x - home.cx, a.y - home.cy) > 3) {
      if (!goTo(s, a, home.cx, home.cy, 'travel')) { a.state = 'idle'; a.role = 'idle'; }
    } else { a.state = 'idle'; a.role = 'idle'; a.decisionDelay = 0.15; }
  };
  if (!c) { a.state = 'idle'; a.role = 'idle'; a.decisionDelay = 0.15; return; }
  if (c.mode === 'sell') {
    const buyer = villageById(s, c.toId), seller = villageById(s, c.fromId);
    if (buyer && seller && !buyer.abandoned) {
      const total = c.amount * c.price;
      const pay = Math.min(total, buyer.res.gold);
      const delivered = total > 0 ? c.amount * Math.max(0.6, pay / total) : c.amount; // el resto, en trueque
      buyer.res[c.res] = Math.min(storageCap(s, buyer) * 1.05, buyer.res[c.res] + delivered);
      buyer.res.gold -= pay; seller.res.gold += pay;
      s.stats.trades++; seller.stats.trades++; buyer.stats.trades++;
      setBubble(s, a, '💰');
      log(s, `💰 Trato cerrado: ${seller.name} vende ${Math.round(delivered)} de ${RES_NAME[c.res]} a ${buyer.name} por ${Math.round(pay)} de oro.`, seller.id);
      // Carga de retorno: si el comprador tiene excedente que el vendedor necesita.
      if (!c.backhaul) {
        for (const res2 of ['food', 'wood', 'stone', 'hides']) {
          if (res2 === c.res) continue;
          const keep = res2 === 'food' ? villagePop(s, buyer) * 10 : res2 === 'wood' ? 90 : res2 === 'stone' ? 65 : 20;
          const need = res2 === 'food' ? Math.max(0, villagePop(s, seller) * 10 - seller.res.food)
            : res2 === 'wood' ? Math.max(0, 80 - seller.res.wood)
            : res2 === 'stone' ? Math.max(0, 42 - seller.res.stone) : Math.max(0, 12 - seller.res.hides);
          const amt = Math.min(buyer.res[res2] - keep, need + 10, 48);
          if (amt >= 12) {
            buyer.res[res2] -= amt;
            a.carrying = { mode: 'sell', res: res2, amount: amt, price: BASE_PRICE[res2] * 1.05, fromId: buyer.id, toId: seller.id, backhaul: true };
            log(s, `🐴 El porteador vuelve a ${seller.name} cargado con ${Math.round(amt)} de ${RES_NAME[res2]} de ${buyer.name}.`, buyer.id);
            if (home && goTo(s, a, home.cx, home.cy, 'travel')) return;
            break;
          }
        }
      }
    }
    finish();
  } else if (c.mode === 'buy') {
    const seller = villageById(s, c.toId), buyer = villageById(s, c.fromId);
    let amount = 0;
    if (seller && buyer && !seller.abandoned) {
      const reserve = villagePop(s, seller) * 8;
      amount = Math.min(c.gold / c.price, Math.max(0, seller.res.food - reserve), 85);
      const pay = amount * c.price;
      seller.res.food -= amount; seller.res.gold += pay;
      buyer.res.gold += Math.max(0, c.gold - pay); // devuelve el oro sobrante al llegar... se abona ya por simplicidad contable
      if (amount > 4) {
        s.stats.trades++; seller.stats.trades++; buyer.stats.trades++;
        log(s, `💰 ${buyer.name} compra ${Math.round(amount)} de comida en ${seller.name} por ${Math.round(pay)} de oro.`, buyer.id);
      }
    }
    a.carrying = { mode: 'return-buy', res: 'food', amount, fromId: c.toId, toId: c.fromId };
    setBubble(s, a, '🌾');
    if (home && !goTo(s, a, home.cx, home.cy, 'travel')) { a.state = 'idle'; a.role = 'idle'; }
  } else if (c.mode === 'return-buy') {
    if (home && c.amount > 0)
      home.res.food = Math.min(storageCap(s, home) * 1.05, home.res.food + c.amount);
    finish();
  } else finish();
}
function caravanVisit(s) {
  const candidates = s.villages.filter(v => !v.abandoned && villagePop(s, v) > 0);
  if (!candidates.length) return;
  const withPlaza = candidates.filter(v => hasType(s, v, 'plaza'));
  const v = pick(s.rand, withPlaza.length ? withPlaza : candidates);
  const pop = villagePop(s, v);
  const deals = [];
  const sellTo = (res, keep, price, maxAmt) => {
    const amt = Math.min(maxAmt, Math.max(0, v.res[res] - keep));
    if (amt >= 12) { v.res[res] -= amt; v.res.gold += amt * price; deals.push(`compra ${Math.round(amt)} de ${RES_NAME[res]}`); }
  };
  sellTo('food', Math.max(120, pop * 13), 0.30, 70);
  sellTo('wood', 150, 0.22, 70);
  sellTo('hides', 30, 0.9, 30);
  if (v.res.food < pop * 7 && v.res.gold >= 22) {
    const amt = Math.min(55, v.res.gold / 0.45);
    v.res.food += amt; v.res.gold -= amt * 0.45;
    deals.push(`vende ${Math.round(amt)} de comida`);
  }
  if (v.res.wood < 45 && v.res.gold >= 16) {
    const amt = Math.min(45, v.res.gold / 0.35);
    v.res.wood += amt; v.res.gold -= amt * 0.35;
    deals.push(`vende ${Math.round(amt)} de madera`);
  }
  if (deals.length) {
    s.stats.trades++; v.stats.trades++;
    log(s, `🐪 La caravana extranjera para en ${v.name}${hasType(s, v, 'plaza') ? ' (su plaza)' : ''}: ${deals.join(' y ')}. Precios fijos, sin regateo.`, v.id);
  } else {
    log(s, `🐪 La caravana extranjera pasa por ${v.name}, pero no hay excedente que le interese.`, v.id);
  }
  s.nextCaravan = s.day + 22 + s.rand() * 14;
}

// ---------------------------------------------------------------- eventos locales
function villageEvent(s, v) {
  if (v.abandoned || villagePop(s, v) < 5 || s.day - v.lastEventDay < 7) return;
  const season = seasonOf(s.day);
  const roll = s.rand();
  const wealth = v.res.gold + v.res.food * 0.4;
  if (roll < 0.013 && season !== 'Invierno' && s.day >= v.droughtUntil) {
    v.droughtUntil = s.day + 10;
    v.lastEventDay = s.day;
    log(s, `☀️ Sequía en ${v.name}: los campos sufren${hasType(s, v, 'well') ? ', el pozo ayuda' : ' y no hay pozo'}.`, v.id);
  } else if (roll < 0.021 && s.day >= v.plagueUntil) {
    v.plagueUntil = s.day + 12;
    v.lastEventDay = s.day;
    const victims = shuffled(s.rand, s.agents.filter(a => a.villageId === v.id && !a.isRuler)).slice(0, 2);
    for (const a of victims) { a.sick = true; a.health = clamp(a.health - 18, 5, 100); }
    log(s, `🤒 Plaga en ${v.name}: ${victims.map(a => a.name).join(' y ')} caen enfermos.`, v.id);
  } else if (roll < 0.032 && (season === 'Otoño' || season === 'Primavera')) {
    const loss = v.res.food * (0.14 + s.rand() * 0.14);
    v.res.food -= loss;
    v.lastEventDay = s.day;
    log(s, `🌧️ Cosecha arruinada en ${v.name}: se pierden ${Math.round(loss)} de comida.`, v.id);
  } else if (roll < 0.032 + 0.008 + Math.min(0.01, wealth / 60000)) {
    v.lastEventDay = s.day;
    v.raids++;
    const mods = villageMods(s, v);
    const staffed = s.agents.filter(a => a.villageId === v.id && a.jobId &&
      ['barracks', 'tower', 'castle'].includes(s.buildings.find(b => b.id === a.jobId)?.type)).length;
    const defense = mods.defense + staffed * 1.4 + villagePop(s, v) * 0.12;
    const attack = 2.5 + s.rand() * 7 + Math.min(4, wealth / 220);
    if (defense >= attack) {
      for (const a of s.agents) if (a.villageId === v.id) a.morale = clamp(a.morale + 5, 0, 100);
      log(s, `🛡️ Bandidos repelidos en ${v.name}: la defensa aguantó y el pueblo lo celebra.`, v.id);
    } else {
      const foodLoss = v.res.food * 0.22, goldLoss = v.res.gold * 0.25;
      v.res.food -= foodLoss; v.res.gold -= goldLoss;
      let deaths = 0;
      if (defense < attack * 0.45 && s.rand() < 0.55) {
        const victim = pick(s.rand, s.agents.filter(a => a.villageId === v.id && !a.isRuler && a.age >= 14));
        if (victim) { victim.health = 1; victim.sick = true; deaths = 1; }
      }
      for (const a of s.agents) if (a.villageId === v.id) a.morale = clamp(a.morale - 9, 0, 100);
      log(s, `⚔️ Incursión de bandidos en ${v.name}: roban ${Math.round(foodLoss)} de comida y ${Math.round(goldLoss)} de oro${deaths ? ' y dejan un herido grave' : ''}. Una empalizada ayudaría.`, v.id);
    }
  } else if (roll < 0.058 && v.res.food > villagePop(s, v) * 8) {
    v.lastEventDay = s.day;
    v.res.food -= villagePop(s, v) * 1.1;
    for (const a of s.agents) if (a.villageId === v.id) {
      a.morale = clamp(a.morale + 11, 0, 100);
      if (s.rand() < 0.3) setBubble(s, a, '🎉');
    }
    log(s, `🎉 Fiesta espontánea en ${v.name}: música, pan y cerveza hasta tarde.`, v.id);
  }
}

// ---------------------------------------------------------------- ciclo de vida diario
function succession(s, v) {
  const old = v.ruler;
  v.ruler = makeRuler(s.rand, v.character);
  const heir = s.agents.filter(a => a.villageId === v.id && !a.isRuler && a.age >= 18 && a.age <= 62)
    .sort((a, b) => b.morale - a.morale)[0];
  if (heir) {
    heir.isRuler = true; heir.role = 'ruler'; heir.jobId = null;
    v.ruler.name = heir.name; v.ruler.age = Math.round(heir.age);
    heir.state = 'idle'; heir.decisionDelay = 0.1;
  } else {
    addAgent(s, v, { name: v.ruler.name, age: v.ruler.age, role: 'ruler', isRuler: true });
  }
  log(s, `👑 ${old.name} ha muerto. ${v.ruler.name} gobierna ahora ${v.name}.`, v.id);
}
function dailyStep(s) {
  // Elecciones.
  for (const v of s.villages) if (!v.abandoned && s.day >= v.nextElection) makeVillageElection(s, v);
  if (s.day >= s.nextRegionElection) makeRegionElection(s);
  for (const e of [...s.pendingElections]) {
    if (e.level !== 'region' && s.day > e.deadlineDay) {
      s.pendingElections = s.pendingElections.filter(x => x.id !== e.id);
      rulerChoosePolicy(s, e);
    }
  }
  // Políticas caducadas fuera de la lista visible.
  s.regionPolicies = s.regionPolicies.filter(p => p.until === null || s.day < p.until);
  for (const v of s.villages) v.policies = v.policies.filter(p => p.until === null || s.day < p.until);
  // Desbloqueos anunciados una vez.
  for (const v of s.villages) {
    if (v.abandoned) continue;
    for (const type of unlockedBuildings(s, v)) {
      if (!v.announcedUnlocks.includes(type)) {
        v.announcedUnlocks.push(type);
        log(s, `🔓 ${v.name} ya puede levantar ${BUILDINGS[type].icon} ${BUILDINGS[type].name}: ${buildingUnlockInfo(s, v, type).reason}`, v.id);
      }
    }
  }
  // Contagio de plaga.
  for (const v of s.villages) {
    if (s.day >= v.plagueUntil) continue;
    const sick = s.agents.filter(a => a.villageId === v.id && a.sick);
    const shield = (hasType(s, v, 'botica') ? 0.35 : 1) * (hasType(s, v, 'well') ? 0.7 : 1);
    for (const a of s.agents) {
      if (a.villageId !== v.id || a.sick || a.isRuler) continue;
      if (sick.some(x => Math.hypot(x.x - a.x, x.y - a.y) < 3.2) && s.rand() < 0.16 * shield) {
        a.sick = true; a.health = clamp(a.health - 14, 5, 100);
      }
    }
  }
  // Muertes.
  for (const a of [...s.agents]) {
    let p = 0;
    if (a.age > 64) p += (a.age - 64) * 0.00045;
    if (a.health < 26) p += 0.011;
    if (a.sick && a.health < 42) p += 0.006;
    if (a.hunger > 92) p += 0.009;
    if (s.rand() >= p) continue;
    const v = villageById(s, a.villageId);
    s.agents = s.agents.filter(x => x.id !== a.id);
    s.stats.deaths++;
    if (v) {
      if (a.isRuler) { log(s, `⚰️ Muere ${a.name}, gobernante de ${v.name}, a los ${Math.floor(a.age)} años.`, v.id); succession(s, v); }
      else if (a.age >= 14) log(s, `⚰️ Muere ${a.name} en ${v.name} a los ${Math.floor(a.age)} años.`, v.id);
      if (hasType(s, v, 'cemetery')) for (const x of s.agents) if (x.villageId === v.id) x.morale = clamp(x.morale + 1, 0, 100);
    }
    // Expedición sin líder: otro colono toma el mando.
    for (const exp of s.expeditions || []) {
      if (exp.party.includes(a.id)) {
        exp.party = exp.party.filter(id => id !== a.id);
        const next = exp.party.map(id => s.agents.find(x => x.id === id)).find(Boolean);
        if (next && !next.carrying?.expeditionId) next.carrying = { expeditionId: exp.id };
      }
    }
  }
  for (const v of s.villages) {
    if (v.abandoned) continue;
    const pop = villagePop(s, v);
    if (pop === 0) {
      v.abandoned = true; v.queue = [];
      log(s, `🏚️ ${v.name} queda abandonado.`, v.id);
      continue;
    }
    const ctx = villageContext(s, v);
    villageEvent(s, v);
    // Inmigración.
    const housingSpare = ctx.mods.housing - pop;
    let pImm = 0.055 * ctx.mods.immigration * (housingSpare > 0 ? 1 : 0.28) *
      (ctx.foodPerCap > 7 ? 1.15 : ctx.foodPerCap < 3 ? 0.12 : 0.6) *
      (avgMorale(s, v.id) > 55 ? 1.12 : avgMorale(s, v.id) < 35 ? 0.4 : 0.8) *
      (0.68 + ctx.mods.quality * 0.62);
    if (pop < 48 && pop < ctx.mods.housing + 7 && s.rand() < pImm) {
      const ang = s.rand() * 6.28;
      const sx = clamp(v.cx + Math.cos(ang) * 27, 3, W - 4);
      const sy = clamp(v.cy + Math.sin(ang) * 27, 3, H - 4);
      const a = addAgent(s, v, { x: sx, y: sy, role: 'migrant' });
      a.state = 'migrate'; a.migrateTo = v.id;
      goTo(s, a, v.cx, v.cy, 'migrate');
      s.stats.immigrants++;
      log(s, `🚶 Un inmigrante llega a ${v.name} buscando casa y trabajo.`, v.id);
    }
    // Nacimientos.
    const adults = s.agents.filter(a => a.villageId === v.id && a.age >= 18 && a.age <= 45).length;
    if (housingSpare > 0 && ctx.foodPerCap > 8 && adults >= 4 &&
        s.rand() < pop * 0.0017 * ctx.mods.pm.birth) {
      const parent = pick(s.rand, s.agents.filter(a => a.villageId === v.id && a.age >= 18 && a.age <= 45));
      const baby = addAgent(s, v, { age: 0, x: parent.x, y: parent.y, role: 'child' });
      baby.homeId = parent.homeId;
      s.stats.births++;
      log(s, `👶 Nace ${baby.name} en ${v.name}.`, v.id);
    }
    // Migración hacia pueblos mejores.
    if (s.villages.length > 1 && (avgMorale(s, v.id) < 34 || v.starving)) {
      const unhappy = s.agents.filter(a => a.villageId === v.id && !a.isRuler && a.age >= 16 && a.age <= 60 &&
        a.morale < 34 && !['travel', 'colonize', 'migrate'].includes(a.state));
      for (const a of unhappy) {
        if (s.rand() >= 0.02) continue;
        const target = s.villages.filter(x => x.id !== v.id && !x.abandoned)
          .map(x => ({ x, score: x.res.food / Math.max(1, villagePop(s, x)) + avgMorale(s, x.id) * 0.12 + effectiveQuality(s, x) * 9 }))
          .sort((p, q) => q.score - p.score)[0];
        if (target && target.score > ctx.foodPerCap + 6) {
          a.jobId = null; a.homeId = null; a.role = 'migrant'; a.migrateTo = target.x.id;
          goTo(s, a, target.x.cx, target.x.cy, 'migrate');
          log(s, `🚶 ${a.name} deja ${v.name} buscando una vida mejor en ${target.x.name}.`, v.id);
        }
      }
    }
    // Fundación autónoma de colonos.
    if (pop >= 25 && ctx.foodPerCap > 9 && avgMorale(s, v.id) > 50 &&
        s.villages.filter(x => !x.abandoned).length < 9 &&
        s.day - v.lastFoundDay > 130 && !(s.expeditions || []).some(e => e.fromId === v.id) &&
        s.rand() < 0.04) {
      v.res.food -= 70; v.res.wood -= 40;
      const r = dispatchExpedition(s, v, false);
      if (!r.ok) { v.res.food += 70; v.res.wood += 40; v.lastFoundDay = s.day - 100; }
      else { v.lastFoundDay = s.day; log(s, `🏕️ ${v.name} está próspero: sus colonos parten por iniciativa propia.`, v.id); }
    }
    assignHomes(s, v);
    assignJobs(s, v);
  }
  // Caminos: desgaste lento; el camino real los mantiene.
  const caminoReal = s.regionPolicies.some(p => p.id === 'camino-real');
  for (let i = 0; i < s.wear.length; i++) if (s.wear[i] > 0) s.wear[i] *= caminoReal ? 0.9993 : 0.9984;
  if (caminoReal) {
    const vs = s.villages.filter(v => !v.abandoned);
    for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++)
      stampPath(s, vs[i].cx, vs[i].cy, vs[j].cx, vs[j].cy, 0.25);
  }
}

// ---------------------------------------------------------------- paso principal
export function step(s, dtDays) {
  if (!s.rand) s.rand = makeRand(s);
  let remaining = clamp(dtDays || 0, 0, 2);
  while (remaining > 0) {
    const dt = Math.min(0.1, remaining);
    remaining -= dt;
    s.day += dt;
    s._modsCache = new Map();
    for (const v of s.villages) {
      if (v.abandoned) continue;
      v.needTimer -= dt; v.rulerTimer -= dt; v.tradeTimer -= dt;
      if (v.needTimer <= 0) { v.needTimer = 0.9 + s.rand() * 0.4; needsCheck(s, v); }
      if (v.rulerTimer <= 0) {
        const q = effectiveQuality(s, v);
        v.rulerTimer = q >= 0.58 ? 1.4 + s.rand() : q >= 0.45 ? 2.6 + s.rand() * 1.5 : 4 + s.rand() * 2;
        rulerCheck(s, v);
      }
      if (v.tradeTimer <= 0) { v.tradeTimer = 1.1 + s.rand() * 0.7; tradeCheck(s, v); }
      constructionStep(s, v, dt);
      productionStep(s, v, dt);
    }
    const contexts = new Map(s.villages.map(v => [v.id, villageContext(s, v)]));
    for (const a of [...s.agents]) {
      const ctx = contexts.get(a.villageId);
      if (ctx) agentStep(s, a, dt, ctx);
    }
    if (s.day >= s.nextCaravan) caravanVisit(s);
    s.timers = s.timers || { daily: 0 };
    s.timers.daily += dt;
    while (s.timers.daily >= 1) { s.timers.daily -= 1; dailyStep(s); }
    // Saneamiento numérico.
    for (const v of s.villages)
      for (const res of ['wood', 'stone', 'food', 'hides', 'gold'])
        if (!Number.isFinite(v.res[res]) || v.res[res] < 0) v.res[res] = 0;
  }
  return s;
}

// ---------------------------------------------------------------- guardar / cargar
export function serialize(s) {
  const { rand, _occ, _occDirty, _occGen, _pathCache, _pathGen, _modsCache, ...rest } = s;
  return JSON.stringify({
    ...rest,
    terrain: [...s.terrain],
    wear: [...s.wear].map(v => Math.round(v * 10) / 10),
  });
}
export function deserialize(json) {
  const o = typeof json === 'string' ? JSON.parse(json) : json;
  o.terrain = Uint8Array.from(o.terrain);
  o.wear = Float32Array.from(o.wear);
  o.expeditions = o.expeditions || [];
  o.timers = o.timers || { daily: 0 };
  o._occ = null; o._occDirty = true;
  if (!Number.isFinite(o.randState)) o.randState = ((o.seed || 1) ^ Math.floor((o.day || 0) * 997)) >>> 0;
  o.rand = makeRand(o);
  for (const a of o.agents) { a.path = a.path || null; a.pathI = a.pathI || 0; }
  return o;
}
