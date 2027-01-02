// Tests de la simulación: node test/sim.test.js
import assert from 'node:assert';
import {
  W, H, T, SEASONS, DAYS_PER_SEASON, BUILDINGS, VILLAGE_POLICIES, REGION_POLICIES,
  REPLACEMENT_POLICIES, rng, idx, inMap, createGame, step, dateOf, seasonOf, population,
  villagePop, avgMorale, serialize, deserialize, wearLevel, WEAR_NAMES, findPath,
  queueBuilding, cancelQueue, moveQueue, markDemolish, unlockedBuildings,
  buildingUnlockInfo, choosePolicy, replaceRuler, orderExpedition, renameVillage,
  setTradePolicy, policyMods, villageById,
} from '../src/sim.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const run = (s, days) => { for (let i = 0; i < days * 10; i++) step(s, 0.1); return s; };
const builtCount = (s, v, type) => s.buildings.filter(b =>
  b.villageId === v.id && b.built && (!type || b.type === type)).length;

// ---- Contrato: constantes, edificios y políticas
ok(W >= 128 && H >= 128, 'mapa mayor que el antiguo 100x100');
ok(DAYS_PER_SEASON === 10 && SEASONS.length === 4, 'estaciones de 10 días');
const EXPECTED = ['house', 'granary', 'well', 'lumber', 'dock', 'farm', 'orchard', 'corral',
  'hunter', 'quarry', 'mill', 'oven', 'forge', 'carpentry', 'tavern', 'hall', 'chapel',
  'cemetery', 'botica', 'plaza', 'lonja', 'bigstore', 'weaver', 'tannery', 'pottery',
  'brewery', 'stable', 'bridge', 'barley', 'townhall', 'palisade', 'tower', 'barracks',
  'wall', 'castle'];
assert.deepStrictEqual(Object.keys(BUILDINGS).sort(), [...EXPECTED].sort(), 'tipos exactos de edificio'); n++;
for (const [type, d] of Object.entries(BUILDINGS)) {
  ok(d.name && d.icon && d.w > 0 && d.h > 0 && d.desc && d.group, `${type} con nombre/icono/tamaño/desc/grupo`);
  ok(['wood', 'stone', 'gold'].every(r => Number.isFinite(d.cost[r])), `${type} coste completo`);
  ok(Number.isFinite(d.jobs), `${type} puestos`);
  ok([null, 'fertile', 'water-edge', 'forest-edge', 'rock-edge'].includes(d.terrain), `${type} terreno válido`);
}
ok(VILLAGE_POLICIES.length === 10, '10 políticas de pueblo');
ok(REGION_POLICIES.length === 7, '7 políticas de región');
ok(REPLACEMENT_POLICIES.length === 6, '6 políticas de reemplazo (3 pares)');
for (const p of [...VILLAGE_POLICIES, ...REGION_POLICIES, ...REPLACEMENT_POLICIES]) {
  ok(p.id && p.name && p.icon && p.desc && p.mods, `política ${p.id} completa`);
  ok(p.durationDays === null || p.durationDays > 0, `política ${p.id} duración`);
  ok(Object.values(p.mods).every(m => m > 0.8 && m < 1.45), `política ${p.id} mods pequeños`);
}
ok(wearLevel(0) === 0 && wearLevel(5) === 1 && wearLevel(20) === 2 && wearLevel(50) === 3, '4 niveles de camino');
ok(WEAR_NAMES.length === 4, 'nombres de camino');
ok(inMap(0, 0) && !inMap(-1, 0) && idx(3, 2) === 2 * W + 3, 'idx/inMap');
ok(seasonOf(0) === 'Primavera' && seasonOf(35) === 'Invierno', 'seasonOf');
const r1 = rng(5), r2 = rng(5);
ok(r1() === r2() && r1() === r2(), 'rng determinista por semilla');

// ---- Tres pueblos semilla vivos
let s = createGame(42);
ok(s.villages.length === 3, '3 pueblos iniciales');
ok(new Set(s.villages.map(v => v.name)).size === 3, 'nombres distintos');
ok(new Set(s.villages.map(v => v.color)).size === 3, 'estandartes: colores distintos');
ok(new Set(s.villages.map(v => v.symbol)).size === 3, 'estandartes: símbolos distintos');
for (const v of s.villages) {
  ok(['agricola', 'pesquero', 'bosque', 'comercial', 'devoto'].includes(v.character), `${v.name} con carácter`);
  ok(builtCount(s, v, 'granary') === 1, `${v.name} con granero`);
  ok(builtCount(s, v, 'house') === 2, `${v.name} con 2 casas`);
  ok(builtCount(s, v) >= 4, `${v.name} con edificio de carácter`);
  const pop = villagePop(s, v);
  ok(pop >= 7 && pop <= 9, `${v.name} con 7-9 aldeanos (${pop})`);
  ok(s.agents.some(a => a.villageId === v.id && a.isRuler && a.name === v.ruler.name), `${v.name} gobernante visible`);
  ok(['foresight', 'order', 'ambition', 'hardness', 'trade', 'faith', 'openness']
    .every(k => v.ruler.traits[k] >= 0 && v.ruler.traits[k] <= 1), `${v.name} rasgos del gobernante`);
  ok(['wood', 'stone', 'food', 'hides', 'gold'].every(k => Number.isFinite(v.res[k]) && v.res[k] > 0),
    `${v.name} recursos propios`);
  ok(Array.isArray(v.queue) && Array.isArray(v.policies) && v.stats, `${v.name} cola/políticas/stats`);
}
ok(population(s) === s.agents.length && population(s, s.villages[0].id) === villagePop(s, s.villages[0]),
  'population total y por pueblo');
ok(avgMorale(s) > 0 && avgMorale(s, s.villages[0].id) > 0, 'avgMorale');
ok([...s.wear].some(w => wearLevel(w) >= 2), 'senderos iniciales entre pueblos');
for (const t of [T.WATER, T.FOREST, T.FERTILE, T.ROCK])
  ok([...s.terrain].includes(t), `terreno tipo ${t} presente`);
ok(s.agents.every(a => a.name && a.state && a.bubbleCooldown !== undefined &&
  Number.isFinite(a.x) && Number.isFinite(a.speedFactor) && Number.isFinite(a.decisionDelay)),
  'agentes con campos completos');
const d0 = dateOf(s);
ok(d0.year === 1 && d0.season === 'Primavera' && d0.day === 1, 'dateOf inicial');
const path = findPath(s, s.villages[0].cx, s.villages[0].cy, s.villages[1].cx, s.villages[1].cy);
ok(path && path.length > 10, 'ruta entre pueblos por los caminos');
ok(path.every(([x, y]) => s.terrain[idx(x, y)] !== T.WATER), 'la ruta no cruza agua sin puente');

// ---- Cola indirecta: encargar, mover, cancelar y que el pueblo construya
s = createGame(42);
{
  const v = s.villages[0];
  v.queue = [];
  const locked = queueBuilding(s, v.id, 'castle');
  ok(!locked.ok && /castillo|muralla|aldeanos/i.test(locked.reason), 'castillo bloqueado con motivo');
  ok(queueBuilding(s, v.id, 'house').ok, 'encargar casa en cola');
  ok(queueBuilding(s, v.id, 'well').ok, 'encargar pozo en cola');
  ok(v.queue.length === 2 && v.queue[0].by === 'jugador', 'cola con autor');
  ok(moveQueue(s, v.id, 1, -1) && v.queue[0].type === 'well', 'mover en la cola');
  ok(cancelQueue(s, v.id, 0) && v.queue.length === 1 && v.queue[0].type === 'house', 'cancelar de la cola');
  const housesBefore = builtCount(s, v, 'house');
  run(s, 25);
  ok(builtCount(s, v, 'house') > housesBefore, 'el pueblo elige sitio y construye la casa encargada');
  ok(s.log.some(l => l.villageId === v.id && /Casa/.test(l.msg)), 'la obra queda en el registro');
}

// ---- Los habitantes encolan necesidades (hambre)
s = createGame(7);
{
  const v = s.villages[0];
  v.queue = [];
  v.res.food = 4;
  v.needTimer = 0.01;
  for (const x of s.villages) x.rulerTimer = 999; // aislar: que pidan ellos, no el gobernante
  run(s, 4);
  ok(s.log.some(l => l.villageId === v.id && /habitantes de .* piden/.test(l.msg)),
    'los habitantes piden un edificio de comida al pasar hambre');
}

// ---- Demolición indirecta con recuperación
s = createGame(42);
{
  const v = s.villages[0];
  const house = s.buildings.find(b => b.villageId === v.id && b.type === 'house' && b.built);
  v.queue = []; v.needTimer = 999; v.rulerTimer = 999; // sin obras nuevas que gasten madera
  const woodBefore = v.res.wood;
  ok(markDemolish(s, house.id), 'marcar demolición');
  run(s, 8);
  ok(!s.buildings.some(b => b.id === house.id), 'los aldeanos desmontan el edificio');
  ok(v.res.wood >= woodBefore + Math.floor(BUILDINGS.house.cost.wood * 0.4) - 1,
    'se recupera parte del material al desmontar');
}

// ---- Gobernante bueno frente a malo: diferencia visible
{
  const outcome = kind => {
    const g = createGame(99);
    const v = g.villages[0];
    for (const k of Object.keys(v.ruler.traits)) v.ruler.traits[k] = kind === 'good' ? 0.95 : 0.05;
    v.ruler.traits.hardness = kind === 'good' ? 0.05 : 0.95;
    v.ruler.quality = kind === 'good' ? 0.95 : 0.08;
    run(g, 80); // 2 años
    return { built: builtCount(g, v), pop: villagePop(g, v), morale: avgMorale(g, v.id) };
  };
  const good = outcome('good'), bad = outcome('bad');
  ok(good.built >= bad.built + 4, `buen gobernante construye mucho más (${good.built} vs ${bad.built})`);
  ok(good.pop > bad.pop, `buen gobernante atrae más población (${good.pop} vs ${bad.pop})`);
  ok(good.morale > bad.morale, `buen gobernante, mejor moral (${good.morale} vs ${bad.morale})`);
}

// ---- Elecciones: pueblo se autorresuelve, región espera y choosePolicy aplica
s = createGame(42);
run(s, 95);
ok(s.villages.every(v => v.policies.length >= 1), 'cada pueblo aprobó políticas (gobernante si se ignoró)');
ok(!s.pendingElections.some(e => e.level === 'village'), 'ninguna elección de pueblo queda colgada');
const regionElection = s.pendingElections.find(e => e.level === 'region');
ok(regionElection, 'la elección regional queda pendiente esperando decisión');
ok(regionElection.options.length === 2, 'elección entre 2 opciones');
const chosen = regionElection.options[0];
ok(choosePolicy(s, regionElection.id, chosen), 'choosePolicy aplica');
ok(s.regionPolicies.some(p => p.id === chosen), 'política regional activa');
ok(!s.pendingElections.some(e => e.id === regionElection.id), 'elección regional resuelta');
ok(!choosePolicy(s, 999999, chosen), 'choosePolicy rechaza elección inexistente');
{
  const mods = policyMods(s, s.villages[0]);
  ok(['production', 'morale', 'trade', 'immigration', 'build', 'defense', 'food', 'health', 'birth', 'gold']
    .every(k => Number.isFinite(mods[k]) && mods[k] > 0.5 && mods[k] < 1.8), 'policyMods completo y acotado');
}

// ---- Reemplazo de gobernante: transición y elección entre dos problemáticas
s = createGame(42);
{
  const v = s.villages[0];
  const oldRuler = v.ruler.name;
  ok(replaceRuler(s, v.id).ok, 'replaceRuler aceptado');
  ok(!replaceRuler(s, v.id).ok, 'no se puede reemplazar dos veces seguidas');
  run(s, 42); // un año de transición + elección
  const e = s.pendingElections.find(x => x.level === 'replacement' && x.villageId === v.id);
  ok(e, 'tras la transición hay elección de reemplazo');
  ok(e.options.every(id => REPLACEMENT_POLICIES.some(p => p.id === id)), 'opciones de reemplazo problemáticas');
  ok(choosePolicy(s, e.id, e.options[1]), 'elegir sustituto');
  ok(v.ruler.name !== oldRuler || v.policies.some(p => p.id === e.options[1]), 'hay sustituto con su política');
  ok(!v.pendingReplacement, 'transición cerrada');
}

// ---- Comercio entre pueblos: se mueven bienes y oro
s = createGame(2027);
{
  const goldBefore = s.villages.map(v => v.res.gold);
  run(s, 90);
  ok(s.stats.trades > 0, `hay comercio (${s.stats.trades} tratos)`);
  ok(s.villages.some((v, i) => Math.abs(v.res.gold - goldBefore[i]) > 3), 'el oro se mueve entre pueblos');
  ok(s.log.some(l => /Trato cerrado|caravana|porteador/i.test(l.msg)), 'el comercio se registra');
  const v = s.villages[0];
  ok(setTradePolicy(s, v.id, 'comprar-comida') && v.tradePolicy === 'comprar-comida', 'política comercial');
  ok(!setTradePolicy(s, v.id, 'inventada'), 'política comercial inválida rechazada');
  ok(renameVillage(s, v.id, 'Villa Prueba') && villageById(s, v.id).name === 'Villa Prueba', 'renombrar pueblo');
}

// ---- Desbloqueo orgánico con motivo
s = createGame(42);
{
  const v = s.villages[0];
  const castle = buildingUnlockInfo(s, v, 'castle');
  ok(!castle.unlocked && castle.reason.length > 10, `castillo bloqueado con motivo: ${castle.reason}`);
  ok(buildingUnlockInfo(s, v, 'house').unlocked, 'casa desbloqueada desde el inicio');
  ok(unlockedBuildings(s, v).includes('farm'), 'granja en desbloqueados');
  ok(!unlockedBuildings(s, v).includes('castle'), 'castillo no desbloqueado al inicio');
  run(s, 120);
  const grown = s.villages.map(x => unlockedBuildings(s, x).length);
  ok(Math.max(...grown) > 12, `los pueblos desbloquean edificios al crecer (${grown.join('/')})`);
  ok(s.log.some(l => /ya puede levantar/.test(l.msg)), 'los desbloqueos se anuncian en el registro');
}

// ---- Expedición pagada funda un pueblo nuevo
s = createGame(42);
run(s, 40);
{
  const v = s.villages.reduce((a, b) => villagePop(s, a) > villagePop(s, b) ? a : b);
  ok(villagePop(s, v) >= 10, 'pueblo madre con población para colonos');
  v.res.food += 300; v.res.wood += 300; v.res.gold += 300;
  const before = s.villages.length;
  const r = orderExpedition(s, v.id);
  ok(r.ok, `expedición aceptada (${r.reason || 'ok'})`);
  run(s, 45);
  ok(s.villages.length === before + 1, 'la expedición funda un pueblo nuevo');
  const founded = s.villages[s.villages.length - 1];
  ok(villagePop(s, founded) >= 4, 'el pueblo nuevo tiene colonos');
  ok(founded.ruler && founded.name && founded.symbol, 'el pueblo nuevo tiene nombre, estandarte y gobernante');
  ok(s.stats.founded >= 1, 'stats.founded cuenta la fundación');
  ok(!orderExpedition(s, 999999).ok, 'expedición a pueblo inexistente rechazada');
}

// ---- Guardar / cargar
s = createGame(123);
run(s, 30);
{
  const json = serialize(s);
  ok(typeof json === 'string' && json.length > 1000, 'serialize produce JSON');
  const loaded = deserialize(json);
  ok(loaded.villages.length === s.villages.length, 'cargar: pueblos');
  ok(loaded.agents.length === s.agents.length, 'cargar: agentes');
  ok(Math.abs(loaded.day - s.day) < 0.001, 'cargar: día');
  ok(loaded.terrain instanceof Uint8Array && loaded.wear instanceof Float32Array, 'cargar: arrays tipados');
  ok(typeof loaded.rand === 'function', 'cargar: rand reconstruido');
  run(loaded, 20);
  ok(Number.isFinite(population(loaded)) && population(loaded) > 0, 'la partida cargada sigue simulando');
  ok(loaded.villages.every(v => ['wood', 'stone', 'food', 'hides', 'gold']
    .every(k => Number.isFinite(v.res[k]))), 'sin NaN tras cargar y simular');
}

// ---- Tres años sin colapso total ni NaN (varias semillas)
for (const seed of [42, 7, 123, 2027, 555]) {
  const g = createGame(seed);
  run(g, 120); // 3 años
  ok(population(g) >= 18, `semilla ${seed}: población viva tras 3 años (${population(g)})`);
  ok(g.villages.filter(v => !v.abandoned).length >= 2, `semilla ${seed}: pueblos no abandonados`);
  ok(g.agents.every(a => [a.x, a.y, a.health, a.hunger, a.energy, a.morale, a.age].every(Number.isFinite)),
    `semilla ${seed}: agentes sin NaN`);
  ok(g.villages.every(v => ['wood', 'stone', 'food', 'hides', 'gold']
    .every(k => Number.isFinite(v.res[k]) && v.res[k] >= 0)), `semilla ${seed}: recursos sanos`);
  ok(g.buildings.every(b => Number.isFinite(b.progress)), `semilla ${seed}: obras sin NaN`);
  ok(g.stats.trades > 0, `semilla ${seed}: hubo comercio (${g.stats.trades})`);
}

console.log(`OK — ${n} aserciones superadas`);
