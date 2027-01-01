import assert from 'node:assert';
import {createGame,step,canPlace,placeBuilding,demolishAt,serialize,deserialize,population,BUILDINGS,wearLevel,findPath,T,idx} from '../src/sim.js';
let n=0; const ok=(c,m)=>{assert.ok(c,m);n++;};

// Semilla viva
let s=createGame(42);
ok(s.buildings.some(b=>b.type==='warehouse'&&b.built),'almacén inicial');
ok(s.buildings.some(b=>b.type==='house'&&b.built),'casa inicial');
ok(population(s)>=4,'aldeanos iniciales');
ok([...s.wear].some(v=>v>8),'sendero inicial');
ok(s.agents.every(a=>a.name&&a.age!==undefined&&a.state),'agentes con campos');

// Colocación y tiers
ok(!canPlace(s,'inn',s.center.x+8,s.center.y).ok,'tier2 bloqueado con 5 aldeanos');
let placed=false;
outer:for(let y=5;y<90;y++)for(let x=5;x<90;x++) if(canPlace(s,'house',x,y).ok){ok(placeBuilding(s,'house',x,y).ok,'colocar casa');placed=true;break outer;}
ok(placed,'se pudo colocar casa en algún sitio');
ok(!canPlace(s,'house',-1,-1).ok,'fuera del mapa rechazado');
const before=s.buildings.length;
ok(demolishAt(s,s.buildings[s.buildings.length-1].x,s.buildings[s.buildings.length-1].y).ok,'demoler');
ok(s.buildings.length===before-1,'demolición efectiva');

// Pathfinding rodea agua
const p=findPath(s,s.center.x,s.center.y,s.center.x+15,s.center.y+10);
ok(p&&p.length>5,'pathfinding encuentra ruta');
ok(p.every(([x,y])=>s.terrain[idx(x,y)]!==T.WATER),'ruta sin agua');

// Caminos emergentes
ok(wearLevel(0)===0&&wearLevel(10)===1&&wearLevel(30)===2&&wearLevel(70)===3,'niveles de wear');

// Simulación larga sin bloqueos: 80 días a pasos
s=createGame(7);
// Jugador razonable: granja y leñador si caben
for(const type of ['farm','lumber','dock','house','farm']){
  let done=false;
  for(let r=4;r<30&&!done;r++)for(let y=s.center.y-r;y<s.center.y+r&&!done;y++)for(let x=s.center.x-r;x<s.center.x+r;x++)
    if(canPlace(s,type,x,y).ok){placeBuilding(s,type,x,y);done=true;break;}
}
for(let i=0;i<80*10;i++) step(s,0.05);
ok(Number.isFinite(s.resources.food)&&Number.isFinite(s.resources.wood),'recursos finitos tras 80 días');
ok(population(s)>0,'la aldea no colapsa en 80 días con gestión básica: pob='+population(s));
ok(s.log.length>5,'log con eventos');
console.log('80 días → población',population(s),'comida',Math.round(s.resources.food),'madera',Math.round(s.resources.wood),'edificios',s.buildings.length,'muertes',s.stats.deaths,'nacimientos',s.stats.births,'inmigrantes',s.stats.immigrants);

// Guardar/cargar
const json=serialize(s); const s2=deserialize(json);
ok(population(s2)===population(s),'guardar/cargar población');
ok(Math.floor(s2.day)===Math.floor(s.day),'guardar/cargar día');
step(s2,0.1); ok(true,'la partida cargada sigue simulando');

// Mercado y políticas no rompen
s=createGame(99); s.policies.welcome=true; s.policies.ration=true;
for(let i=0;i<30*20;i++)step(s,0.05);
ok(population(s)>0,'políticas activas sin colapso inmediato');
// Iteración Kenney: ritmos propios, burbujas sin parpadeo, puesto y molino
s=createGame(5);
ok(new Set(s.agents.map(a=>a.speedFactor.toFixed(3))).size>1,'velocidades distintas por aldeano');
ok(BUILDINGS.mill&&BUILDINGS.mill.tier===2,'molino construible en Tier 2');
ok(BUILDINGS.house.w>=3&&BUILDINGS.farm.w>=4,'edificios más grandes');
for(let i=0;i<3*20;i++)step(s,0.05);
const bubbling=s.agents.filter(a=>a.bubble).length;
ok(bubbling<=s.agents.length,'burbujas acotadas: '+bubbling);
ok(s.agents.every(a=>a.bubbleCooldown>=0),'enfriamiento de burbuja presente');
console.log(`OK ${n} comprobaciones`);
// Los aldeanos no construyen por su cuenta: solo lo que coloca el jugador
// (las tiendas de inmigrantes no son edificios).
s=createGame(123); const seedBuildings=s.buildings.length;
for(let i=0;i<40*20;i++)step(s,0.05);
ok(s.buildings.length===seedBuildings,'sin edificios autónomos en 40 días: '+s.buildings.length);
console.log(`OK extra: edificios estables sin jugador (${seedBuildings})`);

// Obra colocada por el jugador: los aldeanos acuden y la terminan
for(const seed of [1,42,777,12345,2027]){
  s=createGame(seed); s.resources.wood=500; s.resources.stone=500;
  let placed=null;
  outer:for(let dy=-6;dy<=6&&!placed;dy++)for(let dx=-6;dx<=6;dx++){
    const r=placeBuilding(s,'house',Math.round(s.center.x)+dx,Math.round(s.center.y)+dy);
    if(r.ok){placed=r.building;break outer;}
  }
  ok(!!placed,'casa colocable seed '+seed);
  let days=0;
  while(!placed.built&&days<12){ for(let i=0;i<60;i++)step(s,1/60); days++; }
  ok(placed.built,'casa terminada en '+days+' días (seed '+seed+', progreso '+placed.progress.toFixed(2)+')');
}
console.log('OK extra: la obra del jugador se termina');
