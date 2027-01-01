// Medieval Godsim — simulación pura (sin DOM). Testeable en Node y navegador.
export const W = 100, H = 100;
export const T = { GRASS:0, WATER:1, FOREST:2, FERTILE:3, ROCK:4 };
export const SEASONS = ['Primavera','Verano','Otoño','Invierno'];
export const DAYS_PER_SEASON = 10;

export const BUILDINGS = {
  house:    {name:'Casa', icon:'🏠', tier:1, w:3,h:3, cost:{wood:20}, cap:4, desc:'Aloja hasta 4 aldeanos y permite nacimientos.'},
  warehouse:{name:'Almacén', icon:'📦', tier:1, w:4,h:3, cost:{wood:30,stone:10}, storage:400, desc:'+400 de capacidad y centraliza entregas.'},
  lumber:   {name:'Cabaña de leñador', icon:'🪓', tier:1, w:3,h:3, cost:{wood:15}, jobs:2, near:'forest', desc:'Junto a bosque. Produce madera.'},
  dock:     {name:'Muelle de pesca', icon:'🎣', tier:1, w:3,h:2, cost:{wood:15}, jobs:2, near:'water', desc:'Junto a agua. Produce comida.'},
  farm:     {name:'Granja de trigo', icon:'🌾', tier:1, w:4,h:4, cost:{wood:10}, jobs:3, desc:'Comida en pradera. Vulnerable a sequía.'},
  hunter:   {name:'Cabaña de cazador', icon:'🏹', tier:2, w:3,h:3, cost:{wood:20}, jobs:2, near:'forest', desc:'Comida y pieles junto a bosque.'},
  well:     {name:'Pozo', icon:'🕳️', tier:2, w:2,h:2, cost:{stone:15,wood:5}, desc:'Mitiga sequía y enfermedad en su radio.'},
  inn:      {name:'Posada', icon:'🍺', tier:2, w:4,h:3, cost:{wood:40,stone:10}, jobs:1, desc:'Moral, recuperación e ingresos.'},
  hall:     {name:'Salón comunal', icon:'🏛️', tier:2, w:4,h:4, cost:{wood:50,stone:20}, desc:'Celebraciones y comunidad.'},
  healer:   {name:'Botica', icon:'🌿', tier:2, w:3,h:3, cost:{wood:25,stone:5}, jobs:1, desc:'Cura enfermedades.'},
  mill:     {name:'Molino', icon:'🌬️', tier:2, w:3,h:3, cost:{wood:45,stone:15}, jobs:1, desc:'Muele el grano: +40% comida de granjas, cebada y huertos cercanos.'},
  wall:     {name:'Empalizada', icon:'🧱', tier:3, w:1,h:1, cost:{wood:5}, hp:120, desc:'Frena incursiones.'},
  tower:    {name:'Torre de guardia', icon:'🗼', tier:3, w:2,h:2, cost:{wood:20,stone:20}, hp:160, desc:'Dispara a invasores y avisa.'},
  barracks: {name:'Cuartel', icon:'⚔️', tier:3, w:4,h:3, cost:{wood:40,stone:20}, jobs:3, desc:'Milicianos que patrullan y defienden.'},
  corral:   {name:'Corral de ganado', icon:'🐑', tier:0, market:true, w:4,h:4, cost:{wood:25,gold:10}, jobs:2, desc:'Comida estable y lana. (Mercado)'},
  barley:   {name:'Cultivo de cebada', icon:'🍞', tier:0, market:true, w:4,h:4, cost:{wood:10,gold:5}, jobs:3, desc:'Resiste mejor la sequía. (Mercado)'},
  orchard:  {name:'Huerto', icon:'🍎', tier:0, market:true, w:3,h:3, cost:{wood:8,gold:5}, jobs:2, desc:'Comida rápida en poco espacio. (Mercado)'},
  quarry:   {name:'Cantera pequeña', icon:'⛏️', tier:0, market:true, w:3,h:3, cost:{wood:15,gold:10}, jobs:2, desc:'Extrae piedra deprisa. (Mercado)'},
};
export const POLICIES = {
  levy:    {name:'Levas obligatorias', pro:'+50% fuerza de defensa', con:'−20% producción'},
  ration:  {name:'Racionamiento estricto', pro:'−30% consumo de comida', con:'−15 moral, más enfermedad'},
  taxes:   {name:'Impuestos altos', pro:'+50% oro', con:'−20 moral, menos inmigrantes'},
  longday: {name:'Jornadas extendidas', pro:'+25% producción', con:'peor descanso, agotamiento'},
  welcome: {name:'Acogida abierta', pro:'2× inmigrantes', con:'más tiendas y presión de comida'},
};
const NAMES = ['Aldo','Berta','Cedric','Duna','Elías','Fina','Gonzalo','Hilda','Ivo','Jimena','Lope','Marta','Nuño','Olga','Pelayo','Rosa','Sancho','Teresa','Urbano','Vera','Ximena','Yago','Zoraida','Alba','Bruno','Carmen','Diego','Elena','Fermín','Gala'];
const ROLES = {child:'#e8c39e',idle:'#b8a888',lumber:'#7a4a21',dock:'#2e6f8e',farm:'#c9a227',hunter:'#4a6b2f',inn:'#8e3b5e',healer:'#3f9e6b',barracks:'#8a2f2f',mill:'#a98a5f',builder:'#d97b29',corral:'#a67c52',barley:'#b5a642',orchard:'#5e9e3f',quarry:'#777777',warehouse:'#6b5b8e'};

export function rng(seed){ let a = seed>>>0 || 1; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const idx=(x,y)=>y*W+x;
export const inMap=(x,y)=>x>=0&&y>=0&&x<W&&y<H;

function noiseGrid(rand,cells){
  const g=[]; for(let i=0;i<(cells+1)*(cells+1);i++) g.push(rand());
  return (x,y)=>{ const fx=x/W*cells, fy=y/H*cells, ix=Math.floor(fx), iy=Math.floor(fy);
    const tx=fx-ix, ty=fy-iy, sx=tx*tx*(3-2*tx), sy=ty*ty*(3-2*ty);
    const a=g[iy*(cells+1)+ix],b=g[iy*(cells+1)+ix+1],c=g[(iy+1)*(cells+1)+ix],d=g[(iy+1)*(cells+1)+ix+1];
    return a+(b-a)*sx+(c-a)*sy+(a-b-c+d)*sx*sy; };
}

export function generateTerrain(rand){
  const terrain=new Uint8Array(W*H), variant=new Uint8Array(W*H);
  const n1=noiseGrid(rand,8), n2=noiseGrid(rand,20), n3=noiseGrid(rand,6);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=idx(x,y); variant[i]=Math.floor(rand()*4);
    const moist=n1(x,y)*0.7+n2(x,y)*0.3, forest=n3(x,y)*0.65+n2(x,y)*0.35;
    if(moist>0.78) terrain[i]=T.WATER;
    else if(forest>0.62) terrain[i]=T.FOREST;
    else if(moist>0.58) terrain[i]=T.FERTILE;
    else terrain[i]=T.GRASS;
  }
  // Río serpenteante de norte a sur
  let rx=18+Math.floor(rand()*20);
  for(let y=0;y<H;y++){ rx=clamp(rx+Math.floor(rand()*3)-1,4,W-5);
    for(let dx=-1;dx<=1;dx++){ if(inMap(rx+dx,y)) terrain[idx(rx+dx,y)]=T.WATER; }
    if(rand()<0.5&&inMap(rx+2,y)) terrain[idx(rx+2,y)]=T.FERTILE;
    if(rand()<0.5&&inMap(rx-2,y)) terrain[idx(rx-2,y)]=T.FERTILE;
  }
  // Lago
  const lx=62+Math.floor(rand()*24), ly=18+Math.floor(rand()*24), lr=5+rand()*4;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){ const d=Math.hypot(x-lx,y-ly); if(d<lr*(0.75+n2(x,y)*0.5)) terrain[idx(x,y)]=T.WATER; else if(d<lr+2&&terrain[idx(x,y)]===T.GRASS) terrain[idx(x,y)]=T.FERTILE; }
  // Bosques en grupos y afloramientos de piedra
  for(let k=0;k<26;k++){ const cx=Math.floor(rand()*W), cy=Math.floor(rand()*H), r=2+rand()*5;
    for(let y=Math.max(0,cy-7);y<Math.min(H,cy+7);y++)for(let x=Math.max(0,cx-7);x<Math.min(W,cx+7);x++)
      if(Math.hypot(x-cx,y-cy)<r*(0.6+n2(x,y)*0.7)&&terrain[idx(x,y)]!==T.WATER) terrain[idx(x,y)]=T.FOREST; }
  for(let k=0;k<10;k++){ const cx=Math.floor(rand()*W), cy=Math.floor(rand()*H);
    for(let y=cy;y<Math.min(H,cy+3);y++)for(let x=cx;x<Math.min(W,cx+3);x++)
      if(rand()<0.75&&terrain[idx(x,y)]!==T.WATER) terrain[idx(x,y)]=T.ROCK; }
  return {terrain,variant};
}

let NEXT_ID=1;
export function createGame(seed=12345){
  const rand=rng(seed);
  const {terrain,variant}=generateTerrain(rand);
  const s={
    version:1, seed, randState:seed, day:0, time:0.35, speed:1,
    terrain, variant, wear:new Float32Array(W*H),
    resources:{wood:120,stone:60,food:90,pelts:0,gold:40},
    buildings:[], agents:[], bandits:[], log:[], policies:{levy:false,ration:false,taxes:false,longday:false,welcome:false},
    market:null, marketUnlocked:{}, events:{drought:0,plague:0,raidWarned:false},
    stats:{births:0,deaths:0,immigrants:0,raids:0}, nextId:1, firstRaidDone:false, festivalCooldown:0,
    _rand:rand,
  };
  // Centro de aldea: busca pradera cerca del centro
  let cx=50,cy=52,best=1e9;
  for(let y=34;y<68;y++)for(let x=34;x<68;x++){ let score=Math.hypot(x-50,y-52)*2;
    for(let dy=0;dy<8;dy++)for(let dx=0;dx<10;dx++){ const t=terrain[idx(x+dx,y+dy)]; if(t===T.WATER)score+=30; if(t===T.FOREST)score+=2; if(t===T.ROCK)score+=8; }
    if(score<best){best=score;cx=x;cy=y;} }
  for(let y=cy;y<cy+9;y++)for(let x=cx;x<cx+13;x++) if(terrain[idx(x,y)]!==T.WATER) terrain[idx(x,y)]=T.GRASS;
  addBuilding(s,'warehouse',cx+1,cy+1,true);
  addBuilding(s,'house',cx+7,cy+1,true);
  // Sendero inicial
  for(let x=cx-8;x<cx+16;x++) if(inMap(x,cy+6)&&terrain[idx(x,cy+5)]!==T.WATER) s.wear[idx(x,cy+6)]=14;
  for(let y=cy-4;y<cy+11;y++) if(inMap(cx+5,y)&&terrain[idx(cx+4,y)]!==T.WATER) s.wear[idx(cx+5,y)]=10;
  const ages=[28,24,35,19,42];
  for(let i=0;i<5;i++) spawnAgent(s,cx+4+rand()*5,cy+5+rand()*3,{age:ages[i],immigrant:false});
  assignHomes(s);
  log(s,'🌱 Nace la aldea: un almacén, una casa y cinco almas. El resto depende de ti, dios menor.');
  s.center={x:cx+6,y:cy+5};
  return s;
}
export function log(s,msg){ s.log.push({day:Math.floor(s.day),msg}); if(s.log.length>400)s.log.splice(0,s.log.length-400); }
export function seasonOf(day){ return SEASONS[Math.floor(day/DAYS_PER_SEASON)%4]; }
export function dateOf(s){ const d=Math.floor(s.day); return {day:d%DAYS_PER_SEASON+1,season:seasonOf(d),year:Math.floor(d/(DAYS_PER_SEASON*4))+1,total:d}; }
export function storageCap(s){ return 250 + s.buildings.filter(b=>b.type==='warehouse'&&b.built).length*400; }
export function population(s){ return s.agents.length; }
export function avgMorale(s){ return s.agents.length? Math.round(s.agents.reduce((a,v)=>a+v.morale,0)/s.agents.length):0; }
export function tierUnlocked(s,tier){
  if(tier<=1)return true;
  if(tier===2)return population(s)>=10;
  if(tier===3)return population(s)>=20||s.firstRaidDone;
  return false;
}
function buildingAt(s,x,y){ return s.buildings.find(b=>x>=b.x&&x<b.x+BUILDINGS[b.type].w&&y>=b.y&&y<b.y+BUILDINGS[b.type].h); }
export function canPlace(s,type,x,y){
  const def=BUILDINGS[type]; if(!def)return{ok:false,why:'Edificio desconocido'};
  if(def.market&&!s.marketUnlocked[type])return{ok:false,why:'Solo cuando lo trae la caravana'};
  if(!def.market&&!tierUnlocked(s,def.tier))return{ok:false,why:def.tier===2?'Necesitas 10 aldeanos':'Necesitas 20 aldeanos o sufrir una incursión'};
  for(const [r,c] of Object.entries(def.cost)) if((s.resources[r]||0)<c)return{ok:false,why:`Falta ${r==='wood'?'madera':r==='stone'?'piedra':r==='gold'?'oro':r}`};
  let nearForest=false,nearWater=false;
  for(let dy=-2;dy<def.h+2;dy++)for(let dx=-2;dx<def.w+2;dx++){ const gx=x+dx,gy=y+dy; if(!inMap(gx,gy))continue;
    if(s.terrain[idx(gx,gy)]===T.FOREST)nearForest=true; if(s.terrain[idx(gx,gy)]===T.WATER)nearWater=true; }
  if(def.near==='forest'&&!nearForest)return{ok:false,why:'Necesita bosque cerca'};
  if(def.near==='water'&&!nearWater)return{ok:false,why:'Necesita agua cerca'};
  for(let dy=0;dy<def.h;dy++)for(let dx=0;dx<def.w;dx++){ const gx=x+dx,gy=y+dy;
    if(!inMap(gx,gy))return{ok:false,why:'Fuera del mapa'};
    if(s.terrain[idx(gx,gy)]===T.WATER)return{ok:false,why:'Hay agua'};
    if(buildingAt(s,gx,gy))return{ok:false,why:'Ocupado'};
  }
  return {ok:true};
}
export function addBuilding(s,type,x,y,instant=false){
  const def=BUILDINGS[type];
  const b={id:s.nextId++,type,x,y,built:instant,progress:instant?1:0,hp:def.hp||100,workers:[],stock:0};
  s.buildings.push(b); return b;
}
export function placeBuilding(s,type,x,y){
  const chk=canPlace(s,type,x,y); if(!chk.ok)return chk;
  const def=BUILDINGS[type];
  for(const [r,c] of Object.entries(def.cost)) s.resources[r]-=c;
  const b=addBuilding(s,type,x,y,false);
  log(s,`🏗️ Se empieza a construir: ${def.name}.`);
  return {ok:true,building:b};
}
export function demolishAt(s,x,y){
  const b=buildingAt(s,x,y); if(!b)return{ok:false,why:'Nada que demoler'};
  const def=BUILDINGS[b.type];
  s.resources.wood+=Math.floor((def.cost.wood||0)/3);
  s.buildings=s.buildings.filter(o=>o!==b);
  for(const a of s.agents){ if(a.home===b.id)a.home=null; if(a.job===b.id){a.job=null;a.state='idle';} }
  log(s,`🧨 Demolido: ${def.name}. Se recupera algo de madera.`);
  return {ok:true};
}
function spawnAgent(s,x,y,opts={}){
  const rand=s._rand;
  const a={id:s.nextId++,name:NAMES[Math.floor(rand()*NAMES.length)],age:opts.age??(18+rand()*25),
    health:85+rand()*15,hunger:20+rand()*30,energy:70+rand()*30,morale:55+rand()*25,
    role:'idle',home:null,job:null,state:'idle',x,y,tx:x,ty:y,path:null,pathI:0,timer:0,
    sick:0,bubble:null,bubbleT:0,bubbleKey:null,bubbleCooldown:0,carry:null,tent:false,
    phase:rand()*6.28,color:ROLES.idle,
    speedFactor:0.82+rand()*0.36,          // cada uno anda a su ritmo
    think:rand()*0.05,                     // retardo inicial escalonado
    sprite:Math.floor(rand()*12),          // variante Kenney
    workX:null,workY:null,workBuilding:null,workTimer:0,atWork:false,
    idleMode:null,idleTimer:0,face:1};
  s.agents.push(a); return a;
}
function houses(s){ return s.buildings.filter(b=>b.type==='house'&&b.built); }
function homeSlots(s){ return houses(s).reduce((n,b)=>n+BUILDINGS.house.cap,0); }
function assignHomes(s){
  for(const a of s.agents){ if(a.home&&s.buildings.some(b=>b.id===a.home))continue; a.home=null;
    for(const h of houses(s)){ const occ=s.agents.filter(o=>o.home===h.id).length;
      if(occ<BUILDINGS.house.cap){a.home=h.id;a.tent=false;break;} }
    if(!a.home)a.tent=true;
  }
}
function perimeterPoint(s,b,slot=0){
  const def=BUILDINGS[b.type],pts=[];
  for(let y=b.y-1;y<=b.y+def.h;y++)for(let x=b.x-1;x<=b.x+def.w;x++){
    if(x>=b.x&&x<b.x+def.w&&y>=b.y&&y<b.y+def.h)continue;
    if(passable(s,x,y))pts.push([x+0.5,y+0.5]);
  }
  if(!pts.length)return [b.x+def.w/2,b.y+def.h+0.6];
  if(!slot){pts.sort((p,q)=>Math.hypot(p[0]-s.center.x,p[1]-s.center.y)-Math.hypot(q[0]-s.center.x,q[1]-s.center.y));return pts[0];}
  const cx=b.x+def.w/2,cy=b.y+def.h/2;
  pts.sort((p,q)=>Math.atan2(p[1]-cy,p[0]-cx)-Math.atan2(q[1]-cy,q[0]-cx));
  return pts[Math.floor(slot*pts.length/3)%pts.length];
}
function distToBuilding(a,b){const def=BUILDINGS[b.type];
  const dx=Math.max(b.x-a.x,0,a.x-(b.x+def.w)),dy=Math.max(b.y-a.y,0,a.y-(b.y+def.h));
  return Math.hypot(dx,dy);}
function nearestBuilding(s,type,x,y){ let best=null,bd=1e9;
  for(const b of s.buildings){ if(b.type!==type||!b.built)continue; const d=Math.hypot(b.x+BUILDINGS[b.type].w/2-x,b.y+BUILDINGS[b.type].h/2-y); if(d<bd){bd=d;best=b;} }
  return best; }
function passable(s,x,y,forBandit=false){
  if(!inMap(x,y))return false; if(s.terrain[idx(x,y)]===T.WATER)return false;
  const b=buildingAt(s,x,y); if(b&&(b.type==='wall'||b.type==='tower'))return false;
  return true;
}
// A* acotado
export function findPath(s,sx,sy,tx,ty){
  sx=Math.floor(sx);sy=Math.floor(sy);tx=Math.floor(tx);ty=Math.floor(ty);
  if(!inMap(tx,ty))return null;
  if(!passable(s,tx,ty)){ let found=null;
    outer:for(let r=1;r<5;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)
      if(passable(s,tx+dx,ty+dy)){found=[tx+dx,ty+dy];break outer;}
    if(!found)return null; [tx,ty]=found; }
  const came=new Map(), gs=new Map();
  const key=(x,y)=>y*W+x, start=key(sx,sy), goal=key(tx,ty);
  gs.set(start,0);
  const heap=[[Math.abs(tx-sx)+Math.abs(ty-sy),start]];
  const push=(f,k)=>{heap.push([f,k]);let i=heap.length-1;while(i>0){const par=(i-1)>>1;if(heap[par][0]<=heap[i][0])break;[heap[par],heap[i]]=[heap[i],heap[par]];i=par;}};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;for(;;){let l=2*i+1,r=l+1,m=i;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m;}}return top;};
  let iter=0;
  while(heap.length&&iter++<3000){
    const cur=pop()[1];
    if(cur===goal){ const path=[]; let k=cur;
      while(k!==undefined){path.push([k%W,Math.floor(k/W)]);k=came.get(k);} return path.reverse(); }
    const cx=cur%W, cy=Math.floor(cur/W), cg=gs.get(cur);
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx=cx+dx,ny=cy+dy;
      if(!passable(s,nx,ny))continue;
      const wear=s.wear[idx(nx,ny)]; const cost=1-(wear>60?0.35:wear>25?0.22:wear>8?0.12:0)+(s.terrain[idx(nx,ny)]===T.FOREST?0.7:0);
      const nk=key(nx,ny), ng=cg+cost;
      if(ng<(gs.get(nk)??1e18)){gs.set(nk,ng);came.set(nk,cur);push(ng+Math.abs(tx-nx)+Math.abs(ty-ny),nk);}
    }
  }
  return null;
}
function goTo(s,a,x,y){
  if(a.destX!==undefined&&Math.hypot(a.destX-x,a.destY-y)<1.2){a.tx=x;a.ty=y;return;}
  if(a.lastPathDay!==undefined&&s.day-a.lastPathDay<0.04&&a.path&&a.pathI<a.path.length){
    a.tx=x;a.ty=y;a.destX=x;a.destY=y;return; // objetivo móvil: replanifica como mucho cada ~0.7 s
  }
  a.tx=x;a.ty=y;a.destX=x;a.destY=y;a.lastPathDay=s.day;
  a.path=findPath(s,a.x,a.y,x,y); a.pathI=0;
}
function arrivedAt(a){
  if(Math.hypot(a.tx-a.x,a.ty-a.y)<0.9)return true;
  if(a.path&&a.pathI>=a.path.length)return true;
  return false;
}
function moveAgent(s,a,dtDays,speedCellsPerDay){
  let target=null;
  if(a.path&&a.pathI<a.path.length) target=[a.path[a.pathI][0]+0.5,a.path[a.pathI][1]+0.5];
  else target=[a.tx,a.ty];
  const dx=target[0]-a.x, dy=target[1]-a.y, d=Math.hypot(dx,dy);
  const cx=clamp(Math.floor(a.x),0,W-1), cy=clamp(Math.floor(a.y),0,H-1);
  const wear=s.wear[idx(cx,cy)];
  const bonus=wear>60?1.35:wear>25?1.22:wear>8?1.12:1;
  const step=speedCellsPerDay*2.3*bonus*(a.speedFactor||1)*dtDays;
  if(d<0.08){ if(a.path&&a.pathI<a.path.length)a.pathI++; return arrivedAt(a); }
  const m=Math.min(step,d);
  const nx=a.x+dx/d*m, ny=a.y+dy/d*m;
  if(dx!==0)a.face=dx>0?1:-1;
  if(passable(s,Math.floor(nx),Math.floor(ny))||s.terrain[idx(clamp(Math.floor(nx),0,W-1),clamp(Math.floor(ny),0,H-1))]!==T.WATER){a.x=nx;a.y=ny;}
  else { a.path=findPath(s,a.x,a.y,a.tx,a.ty); a.pathI=0; }
  s.wear[idx(cx,cy)]=Math.min(120,s.wear[idx(cx,cy)]+dtDays*2.2);
  a.phase+=dtDays*40;
  return arrivedAt(a);
}
function bubble(a,icon){
  // Solo al empezar una acción distinta y con enfriamiento: nada de parpadeo.
  if(a.bubbleKey===icon||a.bubbleCooldown>0)return;
  a.bubbleKey=icon; a.bubble=icon; a.bubbleT=2.4; a.bubbleCooldown=0.45; // días
}
function addRes(s,r,amt){ const cap=storageCap(s);
  if(r==='gold'||r==='pelts'){s.resources[r]+=amt;return;}
  s.resources[r]=clamp(s.resources[r]+amt,0,cap); }

function policyMods(s){
  const p=s.policies;
  return {
    production:(p.levy?0.8:1)*(p.longday?1.25:1),
    defense:p.levy?1.5:1,
    foodUse:p.ration?0.7:1,
    gold:p.taxes?1.5:1,
    immigrants:(p.welcome?2:1)*(p.taxes?0.55:1),
    rest:p.longday?0.75:1,
    morale:(p.ration?-15:0)+(p.taxes?-20:0),
    disease:(p.ration?1.6:1),
  };
}
function jobBuildings(s){ return s.buildings.filter(b=>b.built&&BUILDINGS[b.type].jobs); }
function assignJobs(s){
  for(const b of s.buildings)b.workers=[];
  for(const a of s.agents){ if(a.job){ const b=s.buildings.find(o=>o.id===a.job);
    if(b&&b.built&&BUILDINGS[b.type].jobs&&a.age>=14&&a.age<70)b.workers.push(a.id); else a.job=null; } }
  for(const a of s.agents){
    if(a.age<14||a.age>=70||a.sick>0)continue;
    if(a.job)continue;
    let best=null,bd=1e9;
    for(const b of jobBuildings(s)){ if(b.workers.length>=BUILDINGS[b.type].jobs)continue;
      const d=Math.hypot(b.x-a.x,b.y-a.y); if(d<bd){bd=d;best=b;} }
    if(best){a.job=best.id;best.workers.push(a.id);}
  }
  for(const a of s.agents){ a.role=a.age<14?'child':(a.job?(s.buildings.find(b=>b.id===a.job)?.type||'idle'):'idle');
    a.color=ROLES[a.role]||ROLES.idle; }
}
function produce(s,a,b,dt){
  const mods=policyMods(s); let rate=mods.production;
  const season=seasonOf(s.day);
  if(season==='Invierno'&&(b.type==='farm'||b.type==='barley'||b.type==='orchard'))rate*=0.25;
  if(s.events.drought>0&&(b.type==='farm')){ const well=nearestBuilding(s,'well',b.x,b.y);
    rate*=well&&Math.hypot(well.x-b.x,well.y-b.y)<14?0.65:0.3; }
  if(s.events.drought>0&&b.type==='barley')rate*=0.7;
  const fertile=s.terrain[idx(clamp(b.x+1,0,W-1),clamp(b.y+1,0,H-1))]===T.FERTILE?1.35:1;
  if(b.type==='farm'||b.type==='barley'||b.type==='orchard'){
    const mill=nearestBuilding(s,'mill',b.x,b.y);
    if(mill&&mill.workers.length&&Math.hypot(mill.x-b.x,mill.y-b.y)<17)rate*=1.4;
  }
  switch(b.type){
    case 'lumber': addRes(s,'wood',11*rate*dt); break;
    case 'dock': addRes(s,'food',10*rate*dt); break;
    case 'farm': addRes(s,'food',12.5*rate*fertile*dt); break;
    case 'barley': addRes(s,'food',11*rate*fertile*dt); break;
    case 'orchard': addRes(s,'food',13*rate*dt); break;
    case 'hunter': addRes(s,'food',8.5*rate*dt); addRes(s,'pelts',1.2*rate*dt); break;
    case 'corral': addRes(s,'food',10*rate*dt); addRes(s,'pelts',1.5*rate*dt); break;
    case 'quarry': addRes(s,'stone',9.5*rate*dt); break;
    case 'inn': addRes(s,'gold',2.2*rate*mods.gold*dt); a.morale=clamp(a.morale+dt*4,0,100); break;
    case 'mill': break;
    case 'healer': break;
    case 'barracks': break;
  }
}
function killAgent(s,a,cause){
  s.agents=s.agents.filter(o=>o!==a); s.stats.deaths++;
  const icons={vejez:'🕊️',enfermedad:'🤒',inanición:'🍞',combate:'⚔️',agotamiento:'😴'};
  log(s,`${icons[cause]||'💀'} ${a.name} ha muerto (${cause}, ${Math.floor(a.age)} años).`);
  for(const o of s.agents) if(Math.hypot(o.x-a.x,o.y-a.y)<8)o.morale=clamp(o.morale-6,0,100);
}

// Puesto concreto de cada trabajador: va allí y trabaja allí, sin deambular.
function workSpot(s,a,b){
  const rand=s._rand, def=BUILDINGS[b.type];
  a.workTimer-=0.01;
  if(a.workBuilding===b.id&&a.workX!==null&&a.workTimer>0)return [a.workX,a.workY];
  a.workBuilding=b.id; a.workTimer=0.7+rand()*0.9; // cambia de rincón de vez en cuando
  const slot=Math.max(0,b.workers.indexOf(a.id));
  let spot=null;
  if(b.type==='lumber'||b.type==='hunter'){
    const cells=[];
    for(let y=b.y-7;y<b.y+def.h+7;y++)for(let x=b.x-7;x<b.x+def.w+7;x++)
      if(inMap(x,y)&&s.terrain[idx(x,y)]===T.FOREST)cells.push([x,y]);
    if(cells.length){ const c=cells[Math.floor(rand()*cells.length)]; spot=[c[0]+0.5,c[1]+0.85]; }
  } else if(b.type==='dock'){
    // Orilla transitable pegada al agua, un sitio por pescador
    const cells=[];
    for(let y=b.y-3;y<b.y+def.h+3;y++)for(let x=b.x-3;x<b.x+def.w+3;x++){
      if(!passable(s,x,y))continue;
      const nearWater=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>inMap(x+dx,y+dy)&&s.terrain[idx(x+dx,y+dy)]===T.WATER);
      if(nearWater)cells.push([x,y]);
    }
    if(cells.length){ const c=cells[(slot*2+Math.floor(rand()*2))%cells.length]; spot=[c[0]+0.5,c[1]+0.5]; }
  } else if(b.type==='farm'||b.type==='barley'||b.type==='orchard'||b.type==='corral'||b.type==='quarry'){
    // Dentro del propio recinto, en su surco/zona
    spot=[b.x+0.7+rand()*(def.w-1.4), b.y+0.9+rand()*(def.h-1.6)];
  } else if(b.type==='barracks'){
    const ang=(a.id*2.4+s.day*0.7)%(Math.PI*2);
    spot=[clamp(s.center.x+Math.cos(ang)*(8+slot*2),2,W-3), clamp(s.center.y+Math.sin(ang)*(8+slot*2),2,H-3)];
  }
  if(!spot){ const pp=perimeterPoint(s,b); spot=[pp[0]+(slot%2?0.7:-0.7),pp[1]+(slot>1?0.6:0)]; }
  a.workX=spot[0]; a.workY=spot[1];
  return spot;
}

function updateAgent(s,a,dt){
  const rand=s._rand, mods=policyMods(s);
  const prevState=a.state;
  a.bubbleT-=dt*18; if(a.bubbleT<=0)a.bubble=null; a.bubbleCooldown=Math.max(0,(a.bubbleCooldown||0)-dt);
  a.age+=dt/40;
  a.hunger=clamp(a.hunger+dt*(a.age<14?18:22)*mods.foodUse,0,100);
  const night=s.time>0.78||s.time<0.22;
  if(a.state!=='resting')a.energy=clamp(a.energy-dt*(night?20:14),0,100);
  // Salud
  if(a.hunger>=98)a.health-=dt*9;
  if(a.sick>0){ a.sick-=dt; a.health-=dt*5; bubble(a,'🤒');
    const healer=nearestBuilding(s,'healer',a.x,a.y);
    if(healer&&healer.workers.length){a.sick-=dt*3;a.health=clamp(a.health+dt*8,0,100);}
    if(rand()<dt*0.25*mods.disease){ const near=s.agents.filter(o=>o!==a&&o.sick<=0&&Math.hypot(o.x-a.x,o.y-a.y)<3);
      if(near.length){const v=near[Math.floor(rand()*near.length)]; const well=nearestBuilding(s,'well',v.x,v.y);
        if(!(well&&Math.hypot(well.x-v.x,well.y-v.y)<12&&rand()<0.6)){v.sick=2+rand()*3;log(s,`🤒 ${v.name} ha enfermado.`);}} }
    if(a.sick<=0&&a.health>0)log(s,`💚 ${a.name} se ha recuperado.`);
  } else if(a.hunger<80&&a.energy>25)a.health=clamp(a.health+dt*3,0,100);
  if(a.age>62&&rand()<dt*(a.age-62)*0.012){killAgent(s,a,'vejez');return;}
  if(a.health<=0){killAgent(s,a,a.sick>0?'enfermedad':a.hunger>=98?'inanición':'agotamiento');return;}
  const moraleTarget=clamp(62+mods.morale+(s.buildings.some(b=>b.type==='inn'&&b.built)?8:0)+(s.buildings.some(b=>b.type==='hall'&&b.built)?6:0)-(a.tent?14:0)-(s.resources.food<10?18:0),5,98);
  a.morale=clamp(a.morale+(moraleTarget-a.morale)*dt*0.25,0,100);

  // Retardo individual: nadie arranca a la vez que los demás.
  if(a.think>0){ a.think-=dt; a.atWork=false; return; }
  // Combate / huida
  const threat=s.bandits.find(b=>Math.hypot(b.x-a.x,b.y-a.y)<9);
  if(threat){
    const militia=a.role==='barracks'||s.policies.levy&&a.age>=16&&a.age<60;
    if(militia&&a.age>=14){ a.state='fighting'; bubble(a,'⚔️'); goTo(s,a,threat.x,threat.y);
      if(moveAgent(s,a,dt,26)&&rand()<dt*14*mods.defense){threat.hp-=14+rand()*16;
        if(threat.hp<=0){s.bandits=s.bandits.filter(o=>o!==threat);log(s,`⚔️ ${a.name} ha abatido a un bandido.`);}}
      if(rand()<dt*2.2)a.health-=6+rand()*10;
      return;
    } else { a.state='fleeing'; bubble(a,'💀');
      const home=s.buildings.find(b=>b.id===a.home);
      goTo(s,a,home?home.x+1:s.center.x,home?home.y+1:s.center.y); moveAgent(s,a,dt,30); return; }
  }
  // Enfermo: a la botica o a descansar
  if(a.sick>0){ const healer=nearestBuilding(s,'healer',a.x,a.y);
    const home=s.buildings.find(b=>b.id===a.home);
    const dest=healer||home; a.state='sick';
    if(dest){goTo(s,a,dest.x+1,dest.y+1); if(moveAgent(s,a,dt,16))a.energy=clamp(a.energy+dt*30*mods.rest,0,100);}
    return; }
  // Construir: constructores asignados a la obra (los 3 adultos sanos más
  // cercanos), con prioridad sobre la rutina. Solo lo crítico lo interrumpe.
  const site=s.buildings.find(b=>!b.built);
  if(site){
    site.builders=(site.builders||[]).filter(id=>s.agents.some(o=>o.id===id&&o.age>=14&&o.sick<=0));
    if(site.builders.length<3){
      const cand=s.agents.filter(o=>o.age>=14&&o.sick<=0&&!site.builders.includes(o.id))
        .sort((p,q)=>distToBuilding(p,site)-distToBuilding(q,site));
      for(const o of cand){ if(site.builders.length>=3)break; site.builders.push(o.id); }
    }
    if(site.builders.includes(a.id)&&a.hunger<92&&a.energy>10&&!(night&&a.energy<35)){
      a.state='building'; bubble(a,'🔨'); a.atWork=distToBuilding(a,site)<1.7;
      const pp=perimeterPoint(s,site,site.builders.indexOf(a.id)+1);
      goTo(s,a,pp[0],pp[1]); moveAgent(s,a,dt,26);
      if(distToBuilding(a,site)<1.9){
        site.progress+=dt*1.7*(s.policies.longday?1.25:1);
        if(site.progress>=1){site.built=true;site.progress=1;site.builders=[];
          log(s,`✅ Construido: ${BUILDINGS[site.type].name}.`);assignHomes(s);assignJobs(s);}
      }
      return;
    }
  }
  // Comer
  if(a.hunger>68){ a.state='eating'; bubble(a,'🍞');
    const wh=nearestBuilding(s,'warehouse',a.x,a.y)||s.buildings.find(b=>b.id===a.home);
    if(wh){goTo(s,a,wh.x+1,wh.y+1);
      if(moveAgent(s,a,dt,24)){ if(s.resources.food>=1){s.resources.food-=1;a.hunger=clamp(a.hunger-55,0,100);a.think=0.01+rand()*0.05;a.bubbleKey=null;} else a.hunger=clamp(a.hunger-4,0,100); }}
    return; }
  // Dormir
  if(night||a.energy<22){ a.state='resting'; bubble(a,'💤');
    const home=s.buildings.find(b=>b.id===a.home);
    if(home){goTo(s,a,home.x+1,home.y+1); if(moveAgent(s,a,dt,22))a.energy=clamp(a.energy+dt*55*mods.rest,0,100);}
    else a.energy=clamp(a.energy+dt*34*mods.rest,0,100);
    return; }
  // Trabajar: a su puesto concreto y a producir allí
  if(a.job){ const b=s.buildings.find(o=>o.id===a.job);
    if(b){ a.state='working';
      bubble(a,b.type==='lumber'?'🪓':b.type==='dock'?'🎣':b.type==='farm'||b.type==='barley'?'🌾':b.type==='hunter'?'🏹':b.type==='healer'?'🌿':b.type==='barracks'?'⚔️':b.type==='mill'?'🌬️':'🔨');
      const [wx,wy]=workSpot(s,a,b);
      goTo(s,a,wx,wy);
      a.atWork=moveAgent(s,a,dt,24);
      if(a.atWork){ produce(s,a,b,dt);
        if(b.type==='healer'){ const sick=s.agents.find(o=>o.sick>0&&Math.hypot(o.x-a.x,o.y-a.y)>2.5);
          if(sick)goTo(s,a,sick.x,sick.y); }
      }
      return; } }
  // Sin trabajo: ocio legible y poco frecuente. Una decisión cada rato,
  // no un cambio de idea por tick: pasear, charlar en la posada o recoger piedra.
  a.atWork=false;
  a.idleTimer-=dt;
  if(a.idleTimer<=0||!a.idleMode){
    a.idleTimer=0.15+rand()*0.3;
    const social=s.buildings.find(b=>(b.type==='inn'||b.type==='hall')&&b.built);
    const roll=rand();
    if(a.age>=14&&s.resources.stone<110&&roll<0.35)a.idleMode='stone';
    else if(social&&roll<0.75)a.idleMode='social';
    else a.idleMode='stroll';
    a.idleTarget=null;
  }
  if(a.idleMode==='stone'){
    if(!s._rocks){s._rocks=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(s.terrain[idx(x,y)]===T.ROCK)s._rocks.push([x,y]);}
    let best=null,bd=1e9;
    for(const [x,y] of s._rocks){const d=Math.hypot(x-a.x,y-a.y);if(d<bd){bd=d;best=[x,y];}}
    if(best){ a.state='working'; bubble(a,'⛏️');
      goTo(s,a,best[0]+0.5,best[1]+1.4);
      a.atWork=moveAgent(s,a,dt,20);
      if(a.atWork)addRes(s,'stone',3.5*dt*mods.production);
      return; }
    a.idleMode='stroll';
  }
  const social=s.buildings.find(b=>(b.type==='inn'||b.type==='hall')&&b.built);
  a.state='social';
  if(!a.idleTarget){
    if(a.idleMode==='social'&&social)
      a.idleTarget=[social.x+0.8+rand()*(BUILDINGS[social.type].w-1.6),
                    social.y+BUILDINGS[social.type].h+0.7+rand()*0.8];
    else
      a.idleTarget=[clamp(s.center.x+(rand()-0.5)*16,2,W-3),
                    clamp(s.center.y+(rand()-0.5)*16,2,H-3)];
  }
  goTo(s,a,a.idleTarget[0],a.idleTarget[1]);
  if(moveAgent(s,a,dt,13)){ // paseo lento, se lee como ocio
    bubble(a,a.idleMode==='social'?'🍺':'💬');
    a.morale=clamp(a.morale+dt*3,0,100);
    if(rand()<dt*2){a.idleTarget=null;a.think=0.02+rand()*0.06;} // pausa antes de otro paseo
  }
}
function updateBandits(s,dt){
  const rand=s._rand;
  for(const b of [...s.bandits]){
    const tower=s.buildings.find(t=>t.type==='tower'&&t.built&&Math.hypot(t.x-b.x,t.y-b.y)<13);
    if(tower&&rand()<dt*10){b.hp-=16+rand()*14; if(b.hp<=0){s.bandits=s.bandits.filter(o=>o!==b);log(s,'🗼 La torre ha abatido a un bandido.');continue;}}
    // Objetivo: almacén o edificio cercano; muros frenan
    const target=nearestBuilding(s,'warehouse',b.x,b.y)||s.buildings.find(o=>o.built);
    if(!target){s.bandits=s.bandits.filter(o=>o!==b);continue;}
    const wall=s.buildings.find(o=>o.type==='wall'&&o.built&&Math.hypot(o.x-b.x,o.y-b.y)<1.6);
    if(wall){ wall.hp-=dt*26; if(wall.hp<=0){s.buildings=s.buildings.filter(o=>o!==wall);log(s,'🧱 ¡Han derribado un tramo de empalizada!');} continue; }
    b.tx=target.x+1;b.ty=target.y+1;
    const arrived=moveAgent(s,b,dt,20);
    if(arrived){ b.loot=(b.loot||0)+dt;
      if(b.loot>0.16){ const stolen=Math.min(s.resources.food,8+rand()*14), gold=Math.min(s.resources.gold,rand()*10);
        s.resources.food-=stolen;s.resources.gold-=gold;
        log(s,`🏴‍☠️ Los bandidos saquean ${Math.round(stolen)} de comida y ${Math.round(gold)} de oro y huyen.`);
        s.bandits=s.bandits.filter(o=>o!==b); } }
    if(rand()<dt*0.5&&s.agents.length){ const v=s.agents[Math.floor(rand()*s.agents.length)];
      if(Math.hypot(v.x-b.x,v.y-b.y)<2&&rand()<0.4)v.health-=8; }
  }
  if(s.bandits.length===0&&s.events.raidActive){s.events.raidActive=false;log(s,'🕊️ La incursión ha terminado. La aldea respira.');}
}
function dailyEvents(s){
  const rand=s._rand, mods=policyMods(s), d=Math.floor(s.day);
  assignHomes(s); assignJobs(s);
  // Desgaste de caminos
  for(let i=0;i<W*H;i++) if(s.wear[i]>0)s.wear[i]=Math.max(0,s.wear[i]-0.25);
  // Inmigrantes
  const attract=clamp((avgMorale(s)-35)/60,0,1.2)*(s.resources.food>25?1:0.35)*mods.immigrants;
  if(rand()<0.22*attract+0.03){ const n=1+Math.floor(rand()*2);
    for(let i=0;i<n;i++){ const edge=Math.floor(rand()*4);
      const x=edge===0?1:edge===1?W-2:rand()*W, y=edge===2?1:edge===3?H-2:rand()*H;
      const a=spawnAgent(s,clamp(x,1,W-2),clamp(y,1,H-2),{});
      a.tx=s.center.x;a.ty=s.center.y; s.stats.immigrants++;
      log(s,`🚶 Llega ${a.name} buscando un hogar${homeSlots(s)>population(s)?'':' (sin casa: montará una tienda)'}.`); }
    assignHomes(s);
  }
  // Nacimientos
  if(homeSlots(s)>population(s)&&s.resources.food>35&&population(s)>=4&&rand()<0.16){
    const parent=s.agents.find(a=>a.age>18&&a.age<42&&a.home);
    if(parent){ const baby=spawnAgent(s,parent.x,parent.y,{age:0}); baby.home=parent.home;baby.tent=false;
      s.stats.births++; log(s,`👶 Ha nacido ${baby.name}.`); bubble(parent,'❤️'); }
  }
  // Mercado cada 10 días
  if(d>0&&d%10===0&&(!s.market||s.market.day!==d)){
    const pool=['corral','barley','orchard','quarry'].sort(()=>rand()-0.5).slice(0,2+Math.floor(rand()*2));
    s.market={day:d,offers:pool}; for(const o of pool)s.marketUnlocked[o]=true;
    log(s,`🛒 ¡Día de mercado! La caravana trae: ${pool.map(o=>BUILDINGS[o].name).join(', ')}.`);
  }
  if(s.market&&d>s.market.day+1){ for(const o of s.market.offers)delete s.marketUnlocked[o]; s.market=null; log(s,'🛒 La caravana se marcha.'); }
  // Eventos
  if(s.events.drought>0)s.events.drought--;
  else if(seasonOf(d)==='Verano'&&rand()<0.05){s.events.drought=4+Math.floor(rand()*4);log(s,'☀️ ¡Sequía! Los cultivos sufren; los pozos ayudan.');}
  if(rand()<0.035*mods.disease&&s.agents.length>4){ const v=s.agents[Math.floor(rand()*s.agents.length)];
    if(v.sick<=0){v.sick=2+rand()*3;log(s,`🤒 ${v.name} ha enfermado. La botica puede contenerlo.`);} }
  if(rand()<0.025&&s.resources.food>40){ const lost=Math.min(s.resources.food,15+rand()*30);s.resources.food-=lost;
    log(s,`🌧️ Cosecha arruinada: se pierden ${Math.round(lost)} de comida.`); }
  if(d>7&&rand()<0.045+population(s)*0.0006&&!s.events.raidActive){
    const n=2+Math.floor(population(s)/9)+Math.floor(rand()*3);
    s.events.raidActive=true;s.firstRaidDone=true;s.stats.raids++;
    const edge=Math.floor(rand()*4);
    for(let i=0;i<n;i++){ const x=edge===0?1:edge===1?W-2:20+rand()*60, y=edge===2?1:edge===3?H-2:20+rand()*60;
      s.bandits.push({id:s.nextId++,x:clamp(x,1,W-2),y:clamp(y,1,H-2),tx:s.center.x,ty:s.center.y,path:null,pathI:0,hp:55+rand()*35,phase:rand()*6,loot:0,bubble:'⚔️',bubbleT:3}); }
    log(s,`🏴‍☠️ ¡Incursión! ${n} bandidos se acercan desde el borde del mapa.`);
  }
  const social=s.buildings.find(b=>(b.type==='hall'||b.type==='inn')&&b.built);
  if(social&&s.festivalCooldown<=0&&rand()<0.07){ s.festivalCooldown=14;
    for(const a of s.agents){a.morale=clamp(a.morale+14,0,100);bubble(a,'🎉');}
    log(s,'🎉 ¡Fiesta en la aldea! Música, baile y moral por las nubes.'); }
  if(s.festivalCooldown>0)s.festivalCooldown--;
  // Impuestos / ingresos pasivos suaves
  if(s.policies.taxes)addRes(s,'gold',population(s)*0.12*mods.gold);
}
export function step(s,dtDays){
  if(dtDays<=0)return;
  if(dtDays>0.012){ const n=Math.ceil(dtDays/0.012); for(let i=0;i<n;i++)step(s,dtDays/n); return; }
  const prevDay=Math.floor(s.day);
  s.day+=dtDays; s.time=(s.time+dtDays)%1;
  if(Math.floor(s.day)!==prevDay)dailyEvents(s);
  s._jobTimer=(s._jobTimer||0)-dtDays; if(s._jobTimer<=0){s._jobTimer=0.2;assignJobs(s);}
  for(const a of [...s.agents])updateAgent(s,a,dtDays);
  updateBandits(s,dtDays);
  // Hambre general si no hay comida
  if(s.resources.food<=0)for(const a of s.agents)a.morale=clamp(a.morale-dtDays*4,0,100);
}
export function trade(s,kind){
  const mods=policyMods(s);
  if(kind==='wood'&&s.resources.wood>=40){s.resources.wood-=40;addRes(s,'gold',26*mods.gold);log(s,'🪙 Vendes 40 de madera en el mercado.');return{ok:true};}
  if(kind==='food'&&s.resources.food>=40){s.resources.food-=40;addRes(s,'gold',30*mods.gold);log(s,'🪙 Vendes 40 de comida en el mercado.');return{ok:true};}
  if(kind==='pelts'&&s.resources.pelts>=10){s.resources.pelts-=10;addRes(s,'gold',34*mods.gold);log(s,'🪙 Vendes 10 pieles/lana en el mercado.');return{ok:true};}
  if(kind==='buyfood'&&s.resources.gold>=30){s.resources.gold-=30;addRes(s,'food',45);log(s,'🪙 Compras comida a la caravana.');return{ok:true};}
  return {ok:false,why:'No tienes suficiente para ese trato'};
}
export function serialize(s){
  const { _rand, ...rest }=s;
  return JSON.stringify({...rest,terrain:[...s.terrain],variant:[...s.variant],
    wear:[...s.wear].map(v=>Math.round(v*10)/10),
    agents:s.agents.map(({path,...a})=>a),bandits:s.bandits.map(({path,...b})=>b)});
}
export function deserialize(json){
  const o=JSON.parse(json);
  o.terrain=Uint8Array.from(o.terrain);o.variant=Uint8Array.from(o.variant);
  o.wear=Float32Array.from(o.wear);o._rand=rng((o.seed^Math.floor(o.day*997))>>>0);
  for(const a of o.agents){a.path=null;a.pathI=0;}
  for(const b of o.bandits){b.path=null;b.pathI=0;}
  return o;
}
export function wearLevel(v){ return v>60?3:v>25?2:v>8?1:0; }
export const WEAR_NAMES=['Hierba','Sendero de tierra','Camino de grava','Calzada de piedra'];
