// Medieval Godsim v10 — región de pueblos autónomos. Control indirecto:
// encargas obras y políticas; cada pueblo elige dónde y cómo. Sin colocación.
import {W,H,T,SEASONS,BUILDINGS,VILLAGE_POLICIES,REGION_POLICIES,REPLACEMENT_POLICIES,
  createGame,step,dateOf,population,villagePop,avgMorale,serialize,deserialize,wearLevel,
  queueBuilding,cancelQueue,moveQueue,markDemolish,unlockedBuildings,buildingUnlockInfo,
  choosePolicy,replaceRuler,orderExpedition,renameVillage,setTradePolicy,villageById}
  from './sim.js?v=10';
import {ATLAS_META,ATLAS_PNG} from './atlas.js?v=10';

const $=id=>document.getElementById(id);
const canvas=$('game'), ctx=canvas.getContext('2d');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const idx=(x,y)=>y*W+x;
function hash(x,y,k=0){let n=(x*374761393+y*668265263+k*974634211)>>>0;
  n=(n^(n>>13))*1274126177>>>0;return((n^(n>>16))>>>0)/4294967295;}
const CHAR_LABEL={agricola:'agrícola',pesquero:'pesquero',bosque:'de bosque',comercial:'comercial',devoto:'devoto'};
const DAY_SECONDS=16, CELL_PX=8, SAVE_KEY='medieval-godsim-v6-save', PREF_KEY='medieval-godsim-v6-prefs';
const RES=[['wood','🪵','Madera'],['stone','🪨','Piedra'],['food','🌾','Comida'],['hides','🦌','Pieles'],['gold','🪙','Oro']];
const RES_ICON=Object.fromEntries(RES.map(([k,i])=>[k,i])); RES_ICON.pelts='🦌';
const SEASON_ICON={'Primavera':'🌱','Verano':'☀️','Otoño':'🍂','Invierno':'❄️'};
const TRAITS=[['foresight','🔭','Previsión'],['order','⚖️','Orden'],['ambition','🔥','Ambición'],
  ['hardness','🪨','Dureza'],['trade','🪙','Comercio'],['faith','⛪','Fe'],['openness','🤝','Apertura']];
const GROUP_ICON={vivienda:'🏠',housing:'🏠',produccion:'🪓',producción:'🪓',production:'🪓',
  comida:'🌾',food:'🌾',agricultura:'🌾',comercio:'🪙',trade:'🪙',defensa:'⚔️',defense:'⚔️',
  militar:'⚔️',social:'🍺',fe:'⛪',religion:'⛪',religión:'⛪',gobierno:'👑',especial:'⭐',mercado:'🛒',
  comunidad:'🏛️',recursos:'🪓',industria:'🔨'};

// ---------- Estado ----------
let state=null, speed=1, selectedVillageId=null, sheetVillageId=null;
let cam={x:W/2,y:H/2,zoom:6}, camAnim=null;
let terrainCanvas=null,decoCanvas=null,wearCanvas=null,terrainSeason=null,wearTimer=0,bgPattern=null;
let lastLogSeen=0, seenElectionIds=new Set(), regionElectionId=null, modalKind=null;
let prefs={muted:false,volume:60};
try{Object.assign(prefs,JSON.parse(localStorage.getItem(PREF_KEY)||'{}'));}catch(e){/* prefs corruptas: fuera */}
function savePrefs(){try{localStorage.setItem(PREF_KEY,JSON.stringify(prefs));}catch(e){}}

function newGame(){
  state=createGame(Math.floor(Math.random()*1e9));
  afterStateSwap(true);saveGame(true);
}
function afterStateSwap(fitRegion){
  selectedVillageId=null;sheetVillageId=null;regionElectionId=null;
  seenElectionIds=new Set((state.pendingElections||[]).map(e=>e.id));
  lastLogSeen=(state.log||[]).length;
  terrainCanvas=null;terrainSeason=null;wearCanvas=null;
  closeSheet();closeModal(true);
  if(atlasReady)scheduleTerrain();
  if(fitRegion)fitCamera();
  refreshRibbon();refreshBadges();
}
function regionFrame(){
  const vs=(state?.villages||[]).filter(v=>!v.abandoned);
  if(!vs.length)return{x:W/2,y:H/2,zoom:Math.min(viewW()/W,viewH()/H)};
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for(const v of vs){x0=Math.min(x0,v.cx);x1=Math.max(x1,v.cx);y0=Math.min(y0,v.cy);y1=Math.max(y1,v.cy);}
  const pad=9,bw=(x1-x0)+pad*2,bh=(y1-y0)+pad*2;
  // margenes en px: mastil+paño arriba, rotulo abajo, rotulo ancho a los lados
  const zoom=clamp(Math.min((viewW()-170)/bw,(viewH()-235)/bh),minZoom(),26);
  return{x:(x0+x1)/2,y:(y0+y1)/2-38/zoom,zoom};
}
function fitCamera(){
  const f=regionFrame();
  cam={x:f.x,y:f.y,zoom:f.zoom};camAnim=null;clampCam();
}
function villageOf(id){ try{return villageById(state,id)||null;}catch(e){
  return (state.villages||[]).find(v=>v.id===id)||null; } }
function popOf(v){ try{const p=villagePop(state,v.id); if(typeof p==='number')return p;}catch(e){}
  try{const p=villagePop(state,v); if(typeof p==='number')return p;}catch(e){}
  return state.agents.filter(a=>a.villageId===v.id).length; }
function moraleOf(v){ try{const m=avgMorale(state,v.id); if(typeof m==='number'&&m>0)return Math.round(m);}catch(e){}
  const list=state.agents.filter(a=>a.villageId===v.id);
  return list.length?Math.round(list.reduce((s,a)=>s+(a.morale||0),0)/list.length):0; }
function totalPop(){ try{return population(state);}catch(e){return state.agents.length;} }
function totalGold(){ return (state.villages||[]).reduce((s,v)=>s+Math.floor(v.res?.gold||0),0); }
function policyDef(id){
  for(const list of [VILLAGE_POLICIES,REGION_POLICIES,REPLACEMENT_POLICIES]){
    if(!list)continue;
    if(Array.isArray(list)){const p=list.find(p=>p.id===id);if(p)return p;}
    else if(list[id])return{id,...list[id]};
  }
  return{id,name:id,icon:'📜',desc:'',durationDays:null};
}
function activePolicies(raw){ // [{id,until}] | [id] | {id:until}
  if(!raw)return[];
  if(Array.isArray(raw))return raw.map(p=>typeof p==='string'?{id:p,until:null}:p).filter(p=>p&&p.id);
  return Object.entries(raw).filter(([,u])=>u).map(([id,until])=>({id,until:typeof until==='number'?until:null}));
}
function daysLeft(until){ if(until==null)return null;
  const d=Math.ceil(until-state.day); return d>0?d:0; }
// Interpreta el retorno de una acción del sim: string, {ok,msg}, bool o nada.
function actResult(r,okMsg){
  if(typeof r==='string'&&r){toast(r);return true;}
  if(r&&typeof r==='object'){
    const msg=r.msg||r.message||r.error||r.reason;
    if(msg)toast(msg);
    else if(r.ok===false)toast('⚠️ No se ha podido.');
    else if(okMsg)toast(okMsg);
    return r.ok!==false;
  }
  if(r===false){toast('⚠️ No se ha podido.');return false;}
  if(okMsg)toast(okMsg);
  return true;
}
function callSim(fn,okMsg){ try{return actResult(fn(),okMsg);}
  catch(e){console.warn(e);toast('⚠️ No se ha podido.');return false;} }

// ---------- Audio sintetizado suave ----------
const AudioSys={ctx:null,master:null,step:0,nextNote:0,
  init(){ if(this.ctx)return; const AC=window.AudioContext||window.webkitAudioContext; if(!AC)return;
    this.ctx=new AC(); this.master=this.ctx.createGain();
    this.master.gain.value=prefs.muted?0:prefs.volume/100*0.55;
    this.master.connect(this.ctx.destination); this.nextNote=this.ctx.currentTime+0.15; },
  applyPrefs(){ if(this.master)this.master.gain.value=prefs.muted?0:prefs.volume/100*0.55; },
  tone(freq,dur,type='triangle',vol=0.1,when=0){ if(!this.ctx||prefs.muted)return;
    const t=this.ctx.currentTime+when,o=this.ctx.createOscillator(),g=this.ctx.createGain();
    o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(vol,t);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);o.connect(g);g.connect(this.master);
    o.start(t);o.stop(t+dur+0.02); },
  click(){this.tone(660,0.06,'triangle',0.04);},
  place(){this.tone(196,0.14,'sine',0.13);this.tone(392,0.1,'triangle',0.06,0.05);},
  coin(){this.tone(1318,0.09,'square',0.035);this.tone(1760,0.13,'square',0.035,0.07);},
  bell(){this.tone(880,0.7,'sine',0.11);this.tone(1318,0.5,'sine',0.05);},
  policy(){this.tone(523,0.13,'triangle',0.06);this.tone(784,0.17,'triangle',0.06,0.1);},
  music(){ if(!this.ctx||prefs.muted)return;
    const scale=[293.66,329.63,349.23,392,440,493.88,523.25,587.33];
    const pattern=[0,2,4,3,5,4,2,1,0,2,4,7,5,4,3,2];
    while(this.nextNote<this.ctx.currentTime+0.6){
      const when=this.nextNote-this.ctx.currentTime,i=this.step%pattern.length;
      this.tone(scale[pattern[i]],0.6,'triangle',0.032,when);
      if(this.step%4===0)this.tone(scale[0]/2,1.5,'sine',0.04,when);
      this.step++;this.nextNote+=0.46;
    } }
};
addEventListener('pointerdown',()=>{AudioSys.init();AudioSys.ctx?.resume();});

// ---------- Atlas Kenney ----------
const atlasImg=new Image(); let atlasReady=false;
const tintCache=new Map();
atlasImg.onload=()=>{atlasReady=true;tintCache.clear();scheduleTerrain();};
let terrainQueued=false;
function scheduleTerrain(){ if(terrainQueued)return; terrainQueued=true;
  requestAnimationFrame(()=>setTimeout(()=>{terrainQueued=false;renderTerrain();renderWear();},0)); }
atlasImg.src='data:image/png;base64,'+ATLAS_PNG;
function spr(c,name,x,y,w,h){
  const m=ATLAS_META[name]; if(!m||!atlasReady||![x,y,w,h].every(Number.isFinite))return false;
  c.drawImage(atlasImg,m[0],m[1],m[2],m[3],x,y,w,h); return true;
}
function sprFit(c,name,cx,bottomY,maxW,maxH,color){
  const m=ATLAS_META[name]; if(!m||!atlasReady||![cx,bottomY,maxW,maxH].every(Number.isFinite))return false;
  const scale=Math.min(maxW/m[2],maxH/m[3]),w=m[2]*scale,h=m[3]*scale;
  const img=color?tintedSprite(name,color):atlasImg;
  if(img===atlasImg)c.drawImage(atlasImg,m[0],m[1],m[2],m[3],cx-w/2,bottomY-h,w,h);
  else c.drawImage(img,cx-w/2,bottomY-h,w,h);
  return true;
}
// Sprite con el tejado (mitad superior) teñido del color del pueblo, cacheado.
function tintedSprite(name,color){
  const key=name+'|'+color;
  if(tintCache.has(key))return tintCache.get(key);
  const m=ATLAS_META[name]; if(!m)return atlasImg;
  const cv=document.createElement('canvas');cv.width=m[2];cv.height=m[3];
  const c=cv.getContext('2d');
  c.drawImage(atlasImg,m[0],m[1],m[2],m[3],0,0,m[2],m[3]);
  c.globalCompositeOperation='source-atop';
  c.globalAlpha=0.36;c.fillStyle=color;
  c.fillRect(0,0,m[2],m[3]*0.5);
  c.globalAlpha=0.14;c.fillRect(0,m[3]*0.5,m[2],m[3]*0.14);
  tintCache.set(key,cv);return cv;
}
function blob(c,cx,cy,r,color,alpha=1){
  const g=c.createRadialGradient(cx,cy,r*0.2,cx,cy,r);
  g.addColorStop(0,color.replace('A',alpha));g.addColorStop(1,color.replace('A',0));
  c.fillStyle=g;c.beginPath();c.arc(cx,cy,r,0,7);c.fill();
}

// ---------- Terreno prerenderizado (textura suave, sin damero) ----------
const SEASON_PAL={
  'Primavera':{base:'#77ac55',greens:['rgba(96,150,70,A)','rgba(128,178,88,A)','rgba(140,182,96,A)','rgba(104,158,76,A)','rgba(150,186,104,A)'],fertile:'rgba(198,204,106,A)',forest:'rgba(74,116,62,A)'},
  'Verano':{base:'#6fa34c',greens:['rgba(88,142,62,A)','rgba(120,170,78,A)','rgba(132,174,86,A)','rgba(96,150,68,A)','rgba(142,178,94,A)'],fertile:'rgba(210,204,100,A)',forest:'rgba(66,108,54,A)'},
  'Otoño':{base:'#8aa04e',greens:['rgba(140,150,66,A)','rgba(168,152,78,A)','rgba(150,140,70,A)','rgba(120,138,62,A)','rgba(186,158,84,A)'],fertile:'rgba(214,182,92,A)',forest:'rgba(112,110,56,A)'},
  'Invierno':{base:'#b9c4ae',greens:['rgba(168,182,158,A)','rgba(196,206,188,A)','rgba(178,194,170,A)','rgba(204,214,198,A)','rgba(158,176,152,A)'],fertile:'rgba(206,204,172,A)',forest:'rgba(110,130,112,A)'},
};
function renderTerrain(){
  const season=dateOf(state).season, pal=SEASON_PAL[season]||SEASON_PAL['Primavera'];
  terrainSeason=season;
  terrainCanvas=document.createElement('canvas');
  terrainCanvas.width=W*CELL_PX;terrainCanvas.height=H*CELL_PX;
  const c=terrainCanvas.getContext('2d');c.imageSmoothingEnabled=true;
  c.fillStyle=pal.base;c.fillRect(0,0,terrainCanvas.width,terrainCanvas.height);
  for(let gy=0;gy<18;gy++)for(let gx=0;gx<18;gx++){
    const cx=(gx*6+hash(gx,gy,31)*5)*CELL_PX,cy=(gy*6+hash(gy,gx,31)*5)*CELL_PX;
    blob(c,cx,cy,CELL_PX*(3.5+hash(gx,gy,32)*4.5),pal.greens[Math.floor(hash(gx,gy,33)*pal.greens.length)],0.5);
  }
  for(let k=0;k<2600;k++){
    const x=hash(k,7,41)*W*CELL_PX,y=hash(7,k,41)*H*CELL_PX,r=hash(k,k,42);
    c.fillStyle=r<0.72?'rgba(58,108,46,0.38)':r<0.9?'rgba(168,206,120,0.38)':r<0.96?'rgba(242,230,162,0.8)':'rgba(232,139,176,0.75)';
    c.fillRect(x,y,r<0.9?1.6:2.4,r<0.72?3:2.2);
  }
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const t=state.terrain[idx(x,y)],cx=(x+0.5)*CELL_PX,cy=(y+0.5)*CELL_PX;
    if(t===T.FERTILE)blob(c,cx,cy,CELL_PX*1.05,pal.fertile,0.42);
    else if(t===T.FOREST)blob(c,cx,cy,CELL_PX*1.0,pal.forest,0.42);
    else if(t===T.ROCK)blob(c,cx,cy,CELL_PX*0.95,'rgba(156,150,140,A)',0.45);
    else if(t!==T.WATER&&t!==T.GRASS)blob(c,cx,cy,CELL_PX*0.95,'rgba(190,176,130,A)',0.35); // arena/otros
  }
  // Agua continua con orilla de arena fundida
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    if(state.terrain[idx(x,y)]!==T.WATER)continue;
    const px=x*CELL_PX,py=y*CELL_PX;
    c.fillStyle=season==='Invierno'?'#7fb2cc':'#4a92c2';c.fillRect(px-1,py-1,CELL_PX+2,CELL_PX+2);
    blob(c,px+CELL_PX/2,py+CELL_PX/2,CELL_PX*0.95,'rgba(96,168,214,A)',0.55);
    for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy;
      if(nx<0||ny<0||nx>=W||ny>=H||state.terrain[idx(nx,ny)]===T.WATER)continue;
      blob(c,px+CELL_PX/2+dx*CELL_PX*0.62,py+CELL_PX/2+dy*CELL_PX*0.62,CELL_PX*0.62,'rgba(228,210,158,A)',0.8);
    }
    if(hash(x,y,17)<0.35){c.fillStyle='rgba(255,255,255,0.4)';
      c.fillRect(px+3+hash(x,y,18)*9,py+4+hash(y,x,18)*8,4,1.4);}
  }
  // Decoración: bosques de copas anchas e irregulares, rocas, arbustos
  decoCanvas=document.createElement('canvas');
  decoCanvas.width=W*CELL_PX;decoCanvas.height=H*CELL_PX;
  const d=decoCanvas.getContext('2d');d.imageSmoothingEnabled=false;
  const clear=new Set();
  for(const b of state.buildings||[]){
    const def=BUILDINGS[b.type]||{w:3,h:3};
    for(let yy=b.y-3;yy<b.y+(def.h||3)+3;yy++)for(let xx=b.x-3;xx<b.x+(def.w||3)+3;xx++)
      if(xx>=0&&yy>=0&&xx<W&&yy<H)clear.add(yy*W+xx);
  }
  for(const v of state.villages||[])
    for(let yy=Math.floor(v.cy)-4;yy<=v.cy+4;yy++)for(let xx=Math.floor(v.cx)-4;xx<=v.cx+4;xx++)
      if(xx>=0&&yy>=0&&xx<W&&yy<H&&Math.hypot(xx-v.cx,yy-v.cy)<=4.5)clear.add(yy*W+xx);
  if(state.wear)for(let y=0;y<H;y++)for(let x=0;x<W;x++)
    if(wearLevel(state.wear[idx(x,y)])>0)clear.add(y*W+x); // nada de árboles en el camino
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    if(clear.has(y*W+x))continue;
    const t=state.terrain[idx(x,y)],px=x*CELL_PX,py=y*CELL_PX;
    if(t===T.FOREST){
      const density=hash(Math.floor(x/4),Math.floor(y/4),61)*0.6+hash(x,y,62)*0.4;
      if(density<0.2)continue; // claro
      const jx=(hash(x,y,8)-0.5)*CELL_PX*1.15,jy=(hash(y,x,8)-0.5)*CELL_PX*0.85;
      const sc=1.0+hash(x,y,9)*0.85,kind=hash(x,y,11);
      // copa ancha: sombra blanda + árbol grande
      d.fillStyle='rgba(40,70,34,0.35)';d.beginPath();
      d.ellipse(px+CELL_PX/2+jx,py+CELL_PX*0.98+jy,CELL_PX*0.8*sc,CELL_PX*0.34*sc,0,0,7);d.fill();
      if(kind<0.8)sprFit(d,'tree'+Math.floor(hash(x,y,10)*4),px+CELL_PX/2+jx,py+CELL_PX*1.05+jy,CELL_PX*1.6*sc,CELL_PX*1.6*sc);
      else sprFit(d,kind<0.92?'bush':'berrybush',px+CELL_PX/2+jx,py+CELL_PX*0.98+jy,CELL_PX*1.5*sc,CELL_PX*1.5*sc);
      if(hash(x,y,14)<0.35)sprFit(d,'bush',px+CELL_PX*(0.05+hash(x,y,15)*0.9),py+CELL_PX*1.08,CELL_PX*1.0,CELL_PX*1.0);
    }else if(t===T.ROCK){
      const sc=0.9+hash(x,y,12)*0.6;
      sprFit(d,['rock0','rock1','rock2','ore'][Math.floor(hash(x,y,13)*4)],
        px+CELL_PX/2+(hash(x,y,15)-0.5)*7,py+CELL_PX*0.98,CELL_PX*1.45*sc,CELL_PX*1.25*sc);
    }else if(t===T.GRASS&&hash(x,y,71)<0.045){
      sprFit(d,'bush',px+CELL_PX/2+(hash(x,y,72)-0.5)*8,py+CELL_PX,CELL_PX*0.95,CELL_PX*0.95);
    }else if(t===T.FERTILE&&hash(x,y,73)<0.06){
      sprFit(d,'berrybush',px+CELL_PX/2,py+CELL_PX,CELL_PX*0.9,CELL_PX*0.9);
    }
  }
}
// Caminos por desgaste: 4 niveles texturizados que se funden entre celdas.
const WEAR_STYLE=[null,
  {core:'rgba(168,138,88,',speck:['#8a6f42','#c2a468','#6f9c43'],r:0.34},
  {core:'rgba(150,142,128,',speck:['#7d7668','#b5ad9c','#8a6f42'],r:0.44},
  {core:'rgba(192,186,172,',speck:['#98917e','#d8d2c2','#7d7668'],r:0.5}];
function renderWear(){
  if(!wearCanvas){wearCanvas=document.createElement('canvas');
    wearCanvas.width=W*CELL_PX;wearCanvas.height=H*CELL_PX;}
  const c=wearCanvas.getContext('2d');
  c.clearRect(0,0,wearCanvas.width,wearCanvas.height);
  if(!state.wear)return;
  // el camino que emerge tala la decoración que lo invade
  if(decoCanvas){const d=decoCanvas.getContext('2d');
    for(let y=0;y<H;y++)for(let x=0;x<W;x++)
      if(wearLevel(state.wear[idx(x,y)])>0)
        d.clearRect(x*CELL_PX-2,y*CELL_PX-2,CELL_PX+4,CELL_PX+4);}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const v=state.wear[idx(x,y)],lvl=wearLevel(v);
    if(!lvl||state.terrain[idx(x,y)]===T.WATER)continue;
    const st=WEAR_STYLE[clamp(lvl,1,3)],cx=(x+0.5)*CELL_PX,cy=(y+0.5)*CELL_PX;
    const strength=Math.min(1,0.35+v/70);
    const bl=(bx,by,r,alpha)=>{
      const g=c.createRadialGradient(bx,by,r*0.25,bx,by,r);
      g.addColorStop(0,st.core+(alpha*strength)+')');
      g.addColorStop(0.75,st.core+(alpha*strength*0.55)+')');
      g.addColorStop(1,st.core+'0)');
      c.fillStyle=g;c.beginPath();c.arc(bx,by,r,0,7);c.fill();};
    bl(cx+(hash(x,y,21)-0.5)*3,cy+(hash(y,x,21)-0.5)*3,CELL_PX*st.r*1.5,0.95);
    for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy;
      if(nx<0||ny<0||nx>=W||ny>=H)continue;
      if(wearLevel(state.wear[idx(nx,ny)])>0&&state.terrain[idx(nx,ny)]!==T.WATER)
        bl(cx+dx*CELL_PX*0.42,cy+dy*CELL_PX*0.42,CELL_PX*st.r*1.25,0.8);
    }
    const n=3+lvl*3;
    for(let k=0;k<n;k++){
      c.fillStyle=st.speck[Math.floor(hash(x,y,30+k)*st.speck.length)];
      c.fillRect(cx+(hash(x,y,40+k)-0.5)*CELL_PX*0.95,cy+(hash(y,x,40+k)-0.5)*CELL_PX*0.95,
        lvl===3?2.4:1.6,lvl===3?1.8:1.3);
    }
    if(lvl===3){c.strokeStyle='rgba(110,104,92,0.5)';c.lineWidth=1;
      c.beginPath();c.moveTo(cx-CELL_PX*0.32,cy+(hash(x,y,55)-0.5)*4);
      c.lineTo(cx+CELL_PX*0.32,cy+(hash(y,x,55)-0.5)*4);c.stroke();}
  }
}

// ---------- Dibujo de edificios y aldeanos ----------
const BUILD_SPRITE={house:['house0','house1','house2','house3'],warehouse:['warehouse'],
  barn:['barn'],granary:['barn'],bigstore:['warehouse'],hall:['hall'],townhall:['hall'],
  healer:['healer'],botica:['healer'],hunter:['hunter'],inn:['inn'],tavern:['inn'],
  lumber:['lumber'],mill:['mill'],barracks:['barracks'],castle:['castle'],tower:['tower'],
  tent:['tent'],market:['market'],lonja:['warehouse'],shrine:['hall'],chapel:['hall'],
  gate:['gate'],shed:['house2'],oven:['house2'],forge:['house3'],carpentry:['lumber'],
  weaver:['house1'],tannery:['house2'],pottery:['house3'],brewery:['barn'],
  stable:['barn'],plaza:['market']};
const FIELD_TYPES=new Set(['farm','barley','orchard','field','wheat','crop','vineyard','garden']);
function fieldTexture(c,b,sx,sy,z){
  const def=BUILDINGS[b.type]||{w:3,h:3},w=def.w*z,h=def.h*z,kind=b.type;
  c.fillStyle=kind==='orchard'?'#7fae50':kind==='barley'?'#c9b458':'#dcbc4e';
  c.fillRect(sx+2,sy+2,w-4,h-4);
  c.strokeStyle='rgba(120,90,30,0.5)';c.lineWidth=Math.max(1,z*0.07);
  for(let i=1;i<def.h*2;i++){c.beginPath();c.moveTo(sx+3,sy+h*i/(def.h*2));
    c.lineTo(sx+w-3,sy+h*i/(def.h*2));c.stroke();}
  if(z>=7)for(let gy=0;gy<def.h*2;gy++)for(let gx=0;gx<def.w*2;gx++){
    const hx=sx+(gx+0.5)*w/(def.w*2)+(hash(b.x+gx,b.y+gy,3)-0.5)*z*0.3;
    const hy=sy+(gy+0.5)*h/(def.h*2);
    if(kind==='orchard'){if(hash(gx,gy,b.id)>0.45)sprFit(c,'berrybush',hx,hy+z*0.42,z*0.95,z*0.85);}
    else{c.fillStyle=kind==='barley'?'#e8d488':'#f4d878';
      c.fillRect(hx-1,hy-z*0.24,2,z*0.42);
      c.fillRect(hx-2.5,hy-z*0.3,5,2.5);}
  }
  c.strokeStyle='rgba(90,64,32,0.85)';c.lineWidth=Math.max(1.5,z*0.11);
  c.strokeRect(sx+2,sy+2,w-4,h-4);
}
function scaffold(c,sx,sy,w,h,z,progress){
  c.strokeStyle='#8a6238';c.lineCap='round';
  const lw=Math.max(1.5,z*0.13);c.lineWidth=lw;
  const posts=[sx+3,sx+w/2,sx+w-3];
  for(const px of posts){c.beginPath();c.moveTo(px,sy+h-2);c.lineTo(px,sy+2);c.stroke();}
  for(const fy of [0.18,0.52,0.86]){c.beginPath();
    c.moveTo(sx+2,sy+h*fy);c.lineTo(sx+w-2,sy+h*fy);c.stroke();}
  c.lineWidth=Math.max(1,z*0.09);
  c.beginPath();c.moveTo(sx+3,sy+h-2);c.lineTo(sx+w/2,sy+2);
  c.moveTo(sx+w-3,sy+h-2);c.lineTo(sx+w/2,sy+2);c.stroke();
  // tablones y material al pie
  c.fillStyle='#a87c4a';
  c.fillRect(sx+w*0.08,sy+h-z*0.16,w*0.3,Math.max(2,z*0.12));
  c.fillRect(sx+w*0.62,sy+h-z*0.16,w*0.3,Math.max(2,z*0.12));
  sprFit(c,'log',sx+w*0.85,sy+h,z*1.1,z*0.7);
  // barra de obra con martillo
  const bh=Math.max(5,z*0.3),by=sy-bh-3;
  c.fillStyle='rgba(40,26,8,0.75)';c.beginPath();c.roundRect(sx,by,w,bh,bh/2);c.fill();
  c.fillStyle='#93c95e';c.beginPath();
  c.roundRect(sx+1,by+1,Math.max(0,(w-2)*clamp(progress||0,0,1)),bh-2,(bh-2)/2);c.fill();
  if(z>=8){c.font=`${Math.max(11,z*0.62)}px serif`;c.textAlign='left';
    c.fillText('🔨',sx-2,by-2);}
}
function pennant(c,x,y,z,color){
  const ph=Math.max(15,z*1.15);
  c.strokeStyle='#5d4423';c.lineWidth=Math.max(1.2,z*0.07);
  c.beginPath();c.moveTo(x,y);c.lineTo(x,y-ph);c.stroke();
  const wave=Math.sin(performance.now()/320+x)*z*0.06;
  c.fillStyle=color;c.beginPath();
  c.moveTo(x,y-ph);c.lineTo(x+Math.max(11,z*0.85),y-ph+z*0.24+wave);c.lineTo(x,y-ph+Math.max(8,z*0.5));
  c.closePath();c.fill();
}
function drawBuilding(c,b,sx,sy,z,village){
  const def=BUILDINGS[b.type]||{w:3,h:3},w=(def.w||3)*z,h=(def.h||3)*z;
  const color=village?.color||'#8a5a2b';
  c.save();
  if(village?.abandoned)c.globalAlpha=0.8;
  // claro de tierra batida: el edificio se lee sobre hierba y bosque
  c.fillStyle='rgba(216,196,150,0.5)';
  c.beginPath();c.ellipse(sx+w/2,sy+h-z*0.18,w*0.56,Math.max(z*0.5,5),0,0,7);c.fill();
  c.strokeStyle='rgba(120,92,52,0.55)';c.lineWidth=Math.max(1.2,z*0.06);c.stroke();
  c.fillStyle='rgba(0,0,0,0.3)';
  c.beginPath();c.ellipse(sx+w/2,sy+h-z*0.16,w*0.46,z*0.3,0,0,7);c.fill();
  const names=BUILD_SPRITE[b.type]||(ATLAS_META[b.type]?[b.type]:[]);
  const variant=(b.variant!=null?Math.abs(b.variant):Math.abs(b.id||0));
  const drawSprite=alpha=>{
    c.save();c.globalAlpha*=alpha;
    if(FIELD_TYPES.has(b.type))fieldTexture(c,b,sx,sy,z);
    else if(b.type==='corral'){
      c.fillStyle='rgba(169,196,106,0.8)';c.fillRect(sx+2,sy+2,w-4,h-4);
      c.strokeStyle='#7a5c38';c.lineWidth=Math.max(2,z*0.15);c.strokeRect(sx+3,sy+3,w-6,h-6);
      for(let i=0;i<3;i++){const hx=sx+w*(0.25+0.25*i),hy=sy+h*(0.35+0.18*((i+(b.id||0))%3));
        c.fillStyle='#f4f1e6';c.beginPath();c.ellipse(hx,hy,z*0.34,z*0.24,0,0,7);c.fill();
        c.fillStyle='#4a4038';c.fillRect(hx+z*0.26,hy-z*0.1,z*0.16,z*0.18);}
    }
    else if(b.type==='dock'){
      for(let i=0;i<(def.w||3);i++)spr(c,'woodfloor',sx+i*z,sy+z*0.15,z,z*1.5);
      c.fillStyle='#5d4423';
      for(const fx of[0.08,0.5,0.92])c.fillRect(sx+w*fx,sy+h-z*0.3,z*0.16,z*0.34);
      sprFit(c,'log',sx+w*0.68,sy+z*1.05,z*1.1,z*0.8);
    }
    else if(b.type==='well'){
      sprFit(c,'rock1',sx+w/2,sy+h*0.98,w*0.95,h*0.9);
      c.fillStyle='#2e6f9e';c.beginPath();c.ellipse(sx+w/2,sy+h*0.52,w*0.26,h*0.17,0,0,7);c.fill();
      c.strokeStyle='#7a5c38';c.lineWidth=Math.max(2,z*0.13);
      c.beginPath();c.moveTo(sx+w*0.18,sy+h*0.75);c.lineTo(sx+w*0.18,sy+h*0.18);
      c.moveTo(sx+w*0.82,sy+h*0.75);c.lineTo(sx+w*0.82,sy+h*0.18);
      c.moveTo(sx+w*0.1,sy+h*0.16);c.lineTo(sx+w*0.9,sy+h*0.16);c.stroke();
    }
    else if(b.type==='wall'){
      c.fillStyle='#9a948a';c.fillRect(sx+2,sy+h*0.3,w-4,h*0.62);
      c.fillStyle='#7d766c';
      const merlons=Math.max(3,Math.round((def.w||4)*1.6));
      for(let i=0;i<merlons;i++)c.fillRect(sx+3+i*(w-6)/merlons,sy+h*0.12,(w-6)/merlons*0.55,h*0.2);
      c.strokeStyle='rgba(90,84,76,0.7)';c.lineWidth=Math.max(1,z*0.06);
      c.beginPath();c.moveTo(sx+2,sy+h*0.62);c.lineTo(sx+w-2,sy+h*0.62);c.stroke();
      sprFit(c,'gate',sx+w/2,sy+h,z*1.5,z*1.7);
    }
    else if(b.type==='palisade'){
      // anillo de troncos afilados alrededor de la huella
      c.fillStyle='#8a6a42';
      const step=Math.max(5,z*0.34);
      const stake=(px,py)=>{c.fillRect(px-step*0.32,py-z*0.55,step*0.64,z*0.75);
        c.beginPath();c.moveTo(px-step*0.32,py-z*0.55);c.lineTo(px,py-z*0.78);
        c.lineTo(px+step*0.32,py-z*0.55);c.fill();};
      for(let px=sx+step/2;px<sx+w;px+=step){stake(px,sy+z*0.5);stake(px,sy+h);}
      for(let py=sy+z;py<sy+h-z*0.4;py+=step){stake(sx+step/2,py);stake(sx+w-step/2,py);}
      c.strokeStyle='#6e5230';c.lineWidth=Math.max(1.5,z*0.1);
      c.strokeRect(sx+2,sy+z*0.28,w-4,h-z*0.28);
    }
    else if(b.type==='bridge'){
      for(let i=0;i<(def.w||3);i++)spr(c,'woodfloor',sx+i*z,sy+z*0.2,z,z*1.6);
      c.strokeStyle='#7a5c38';c.lineWidth=Math.max(2,z*0.14);
      c.beginPath();c.moveTo(sx,sy+z*0.35);c.lineTo(sx+w,sy+z*0.35);
      c.moveTo(sx,sy+h-z*0.2);c.lineTo(sx+w,sy+h-z*0.2);c.stroke();
      c.fillStyle='#5d4423';
      for(const fx of[0.06,0.5,0.94]){c.fillRect(sx+w*fx,sy+z*0.2,z*0.14,z*0.5);
        c.fillRect(sx+w*fx,sy+h-z*0.55,z*0.14,z*0.5);}
    }
    else if(b.type==='plaza'){
      for(let gy=0;gy<(def.h||5);gy++)for(let gx=0;gx<(def.w||5);gx++)
        spr(c,'stonefloor',sx+gx*z,sy+gy*z,z,z);
      c.fillStyle='rgba(90,64,32,0.25)';c.fillRect(sx,sy,w,h);
      sprFit(c,'market',sx+w*0.3,sy+h*0.62,w*0.34,h*0.4);
      sprFit(c,'market',sx+w*0.72,sy+h*0.62,w*0.34,h*0.4);
      // fuente central
      c.fillStyle='#2e6f9e';c.beginPath();
      c.ellipse(sx+w/2,sy+h*0.78,w*0.16,h*0.09,0,0,7);c.fill();
      c.strokeStyle='#9a948a';c.lineWidth=Math.max(2,z*0.14);c.stroke();
    }
    else if(b.type==='cemetery'){
      c.fillStyle='rgba(110,128,96,0.65)';c.fillRect(sx+2,sy+2,w-4,h-4);
      c.strokeStyle='#7a5c38';c.lineWidth=Math.max(2,z*0.13);c.strokeRect(sx+3,sy+3,w-6,h-6);
      for(let i=0;i<6;i++){
        const gx=sx+w*(0.18+0.32*(i%3)),gy=sy+h*(0.38+0.34*Math.floor(i/3));
        sprFit(c,'rock'+(i%3),gx,gy,z*0.75,z*0.95);
      }
      sprFit(c,'shrine',sx+w/2,sy+h*0.34,z*0.9,z*1.2);
    }
    else if(b.type==='quarry'||b.type==='mine'){
      sprFit(c,'ore',sx+w*0.42,sy+h*0.95,w*0.8,h*0.85);
      sprFit(c,'rock2',sx+w*0.74,sy+h*0.98,w*0.55,h*0.5);
    }
    else if(names.length){
      const name=names[variant%names.length];
      sprFit(c,name,sx+w/2,sy+h-z*0.02,Math.max(w*1.52,33),Math.max(h*1.56,33),village&&!village.abandoned?color:null);
      if(b.type==='chapel'&&b.built){c.font=`${Math.max(13,z*0.95)}px serif`;c.textAlign='center';
        c.fillText('✝️',sx+w/2,sy-h*0.32);}
      if(b.type==='mill'&&b.built){ // aspas girando de verdad
        const bs=Math.max(z*3.4,34),cx=sx+w/2,cy=sy+h*0.02;
        c.save();c.translate(cx,cy);c.rotate(performance.now()/1400+(b.id||0));
        spr(c,'blades'+(variant%3),-bs/2,-bs/2,bs,bs);c.restore();
      }
      if((b.type==='forge'||b.type==='oven'||b.type==='brewery')&&b.built)
        sprFit(c,'fire',sx+w*0.78,sy+h*0.72,z*0.85,z*1.15);
      if((b.type==='inn'||b.type==='tavern'||b.type==='hall')&&b.built){c.fillStyle='#ffe9a8';
        c.fillRect(sx+w*0.24,sy+h*0.52,Math.max(2,z*0.18),Math.max(2,z*0.18));
        c.fillRect(sx+w*0.68,sy+h*0.52,Math.max(2,z*0.18),Math.max(2,z*0.18));}
    }
    else sprFit(c,'house1',sx+w/2,sy+h-z*0.02,Math.max(w*1.52,33),Math.max(h*1.56,33),color);
    c.restore();
  };
  if(b.built){
    drawSprite(1);
    if(z>=11&&village&&!village.abandoned&&!FIELD_TYPES.has(b.type)&&
       (def.w>=3||['hall','castle','tower','market','shrine'].includes(b.type)))
      pennant(c,sx+w*0.5,sy+h*0.14,z,color);
  }else{
    // Obra: cimientos, silueta que crece con el progreso y andamios
    c.fillStyle='rgba(150,140,125,0.55)';c.fillRect(sx+2,sy+h*0.55,w-4,h*0.42);
    c.strokeStyle='rgba(110,100,88,0.8)';c.lineWidth=Math.max(1,z*0.07);
    c.strokeRect(sx+2,sy+h*0.55,w-4,h*0.42);
    drawSprite(0.3+0.55*clamp(b.progress||0,0,1));
    scaffold(c,sx,sy,w,h,z,b.progress||0);
  }
  if(b.demolish){
    c.strokeStyle='rgba(192,57,43,0.95)';c.lineWidth=Math.max(2,z*0.13);
    c.setLineDash([z*0.32,z*0.22]);c.strokeRect(sx+1,sy+1,w-2,h-2);c.setLineDash([]);
    if(z>=8){c.font=`${Math.max(13,z*0.75)}px serif`;c.textAlign='center';
      c.fillText('🧨',sx+w/2,sy-4);}
  }
  c.restore();
}
const agentPrev=new Map();
function drawAgent(c,a,sx,sy,z,village,seenBubbles){
  const color=village?.color||'#b8a888';
  if(z<7){ // zoom región: puntito del color del pueblo, bien visible
    c.fillStyle=color;c.strokeStyle='rgba(255,250,232,0.95)';c.lineWidth=1.6;
    c.beginPath();c.arc(sx,sy,Math.max(3.4,z*0.42),0,7);c.fill();c.stroke();
    if(a.isRuler){c.strokeStyle='#d99a16';c.lineWidth=2.4;
      c.beginPath();c.arc(sx,sy,Math.max(6,z*0.68),0,7);c.stroke();
      c.font='11px serif';c.textAlign='center';c.fillText('👑',sx,sy-7);}
    return;
  }
  const prev=agentPrev.get(a.id);
  const moving=prev&&(Math.abs(prev.x-a.x)+Math.abs(prev.y-a.y))>0.004;
  agentPrev.set(a.id,{x:a.x,y:a.y});
  const bob=moving?Math.abs(Math.sin(performance.now()/130+(a.id||0)))*z*0.08:0;
  // sombra pegada a los pies
  c.fillStyle='rgba(0,0,0,0.42)';
  c.beginPath();c.ellipse(sx,sy+z*0.4,z*0.42,z*0.16,0,0,7);c.fill();
  // porteador: carrito con carga detrás
  const carrying=a.carrying;
  if(carrying){
    const dir=(prev&&a.x<prev.x-0.001)?1:-1, cxp=sx+dir*z*0.85, cyp=sy+z*0.34;
    c.fillStyle='#8a6238';c.fillRect(cxp-z*0.42,cyp-z*0.42,z*0.84,z*0.4);
    c.strokeStyle='#5d4423';c.lineWidth=Math.max(1.2,z*0.07);
    c.strokeRect(cxp-z*0.42,cyp-z*0.42,z*0.84,z*0.4);
    c.beginPath();c.moveTo(cxp-dir*z*0.42,cyp-z*0.2);c.lineTo(sx,cyp-z*0.28);c.stroke();
    c.fillStyle='#4a3419';
    for(const wx of[-0.28,0.28]){c.beginPath();c.arc(cxp+wx*z,cyp,z*0.16,0,7);c.fill();}
    const resKey=typeof carrying==='string'?carrying:(carrying.type||carrying.res||carrying.kind);
    const icon=RES_ICON[resKey]||'📦';
    c.font=`${Math.max(11,z*0.62)}px serif`;c.textAlign='center';
    c.fillText(icon,cxp,cyp-z*0.42);
  }
  const size=Math.max(z*((a.age!=null&&a.age<14)?1.25:1.7),a.isRuler?30:21);
  const role=String(a.role||'');
  const name=role==='bandit'?'bandit':
    (role==='barracks'||role==='militia'||role==='guard'||role==='soldier')?'militia':
    'villager'+(Math.abs(a.id||0)%12);
  const faceLeft=prev&&a.x<prev.x-0.001;
  c.save();
  if(faceLeft){c.translate(sx,0);c.scale(-1,1);c.translate(-sx,0);}
  const ok=sprFit(c,name,sx,sy+z*0.38-bob,size*0.72,size);
  c.restore();
  if(!ok){c.fillStyle=color;c.fillRect(sx-z*0.2,sy-z*0.5,z*0.4,z*0.65);}
  // anillo del pueblo a los pies + estandarte del gobernante
  c.strokeStyle=color;c.lineWidth=Math.max(2.4,z*0.13);
  c.beginPath();c.ellipse(sx,sy+z*0.42,z*0.46,z*0.18,0,0,7);c.stroke();
  if(a.isRuler){
    const px=sx+z*0.62,top=sy-z*1.9;
    c.strokeStyle='#5d4423';c.lineWidth=Math.max(1.6,z*0.09);
    c.beginPath();c.moveTo(px,sy+z*0.42);c.lineTo(px,top);c.stroke();
    const wave=Math.sin(performance.now()/300)*z*0.05;
    c.fillStyle=color;c.beginPath();
    c.moveTo(px,top);c.lineTo(px+z*0.95,top+z*0.16+wave);
    c.lineTo(px+z*0.95,top+z*0.78+wave);c.lineTo(px,top+z*0.92);
    c.closePath();c.fill();
    c.strokeStyle='rgba(255,248,232,0.85)';c.lineWidth=1.2;c.stroke();
    if(village?.symbol){c.font=`${Math.max(10,z*0.55)}px serif`;c.textAlign='center';
      c.fillText(village.symbol,px+z*0.48,top+z*0.68+wave);}
    c.font=`${Math.max(11,z*0.6)}px serif`;c.textAlign='center';
    c.fillText('👑',sx,sy+z*0.38-bob-size-2);
  }
  if(a.bubble){
    const key=a.bubble.icon+'|'+Math.round(a.x/1.6)+'|'+Math.round(a.y/1.6);
    if(seenBubbles){if(seenBubbles.has(key))return;seenBubbles.add(key);}
    const fs=Math.max(10,Math.min(14,z*0.52));
    c.font=`${fs}px serif`;c.textAlign='center';
    const tw=c.measureText(a.bubble.icon).width+8,bh=fs+6;
    const by=sy+z*0.38-bob-size-bh-(a.isRuler?z*0.62:3);
    c.fillStyle='rgba(255,253,242,0.93)';
    c.strokeStyle='rgba(138,90,43,0.7)';c.lineWidth=1;
    c.beginPath();c.roundRect(sx-tw/2,by,tw,bh,6);c.fill();c.stroke();
    c.beginPath();c.moveTo(sx-3,by+bh);c.lineTo(sx+3,by+bh);c.lineTo(sx,by+bh+5);
    c.closePath();c.fill();
    c.fillText(a.bubble.icon,sx,by+bh-4);
  }
}
// Estandarte grande del pueblo (visible desde la región)
function drawBanner(c,v,sx,sy,z,selected){
  const color=v.abandoned?'#8d8271':(v.color||'#8a5a2b');
  const poleH=clamp(z*7.5,118,230), bw=clamp(z*2.7,42,78), bh=bw*1.3;
  const bx=sx+clamp(z*3.4,34,84); // mástil al lado del centro: el paño no tapa las casas
  if(selected){
    c.strokeStyle=color;c.lineWidth=3;c.setLineDash([8,6]);
    c.beginPath();c.ellipse(sx,sy+4,clamp(z*7,50,190),clamp(z*3.4,26,95),0,0,7);c.stroke();
    c.setLineDash([]);
  }
  c.fillStyle='rgba(0,0,0,0.3)';
  c.beginPath();c.ellipse(bx,sy+3,clamp(z*0.7,6,20),clamp(z*0.26,3,8),0,0,7);c.fill();
  c.strokeStyle=color;c.lineWidth=3;
  c.beginPath();c.ellipse(bx,sy+4,clamp(z*2.6,26,80),clamp(z*1.15,12,36),0,0,7);c.stroke();
  c.strokeStyle='#5d4423';c.lineWidth=clamp(z*0.16,2.5,5);c.lineCap='round';
  c.beginPath();c.moveTo(bx,sy);c.lineTo(bx,sy-poleH);c.stroke();
  c.beginPath();c.moveTo(bx-bw*0.62,sy-poleH);c.lineTo(bx+bw*0.62,sy-poleH);c.stroke();
  c.fillStyle='#d99a16';c.beginPath();c.arc(bx,sy-poleH-4,4,0,7);c.fill();
  const wave=Math.sin(performance.now()/420+(v.cx||0))*2.2;
  const x0=bx-bw/2,y0=sy-poleH+2;
  c.fillStyle=color;c.beginPath();
  c.moveTo(x0,y0);c.lineTo(x0+bw,y0+wave*0.4);
  c.lineTo(x0+bw,y0+bh+wave);c.lineTo(bx,y0+bh-bh*0.2+wave*0.6);
  c.lineTo(x0,y0+bh);c.closePath();c.fill();
  c.strokeStyle='rgba(255,248,232,0.9)';c.lineWidth=2;c.stroke();
  if(v.symbol){c.font=`${bw*0.58}px serif`;c.textAlign='center';c.textBaseline='middle';
    c.fillText(v.symbol,bx,y0+bh*0.42+wave*0.5);c.textBaseline='alphabetic';}
  // rótulo pergamino siempre visible
  {
    const label=`${v.name} · 👥${popOf(v)}`;
    c.font='bold 15px Georgia,serif';
    const tw=c.measureText(label).width+16;
    const ly=sy+10;
    c.fillStyle='rgba(247,231,189,0.94)';
    c.strokeStyle=color;c.lineWidth=2;
    c.beginPath();c.roundRect(sx-tw/2,ly,tw,24,11);c.fill();c.stroke();
    c.fillStyle='#4a3419';c.textAlign='center';
    c.fillText(label,sx,ly+17);
  }
}

// ---------- Cámara y lienzo ----------
function resize(){
  const dpr=Math.min(1.5,window.devicePixelRatio||1);
  canvas.width=Math.round(innerWidth*dpr);canvas.height=Math.round(innerHeight*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
}
addEventListener('resize',resize);
const viewW=()=>innerWidth, viewH=()=>innerHeight;
const minZoom=()=>Math.min(viewW()/W,viewH()/H)*0.92;
const MAX_ZOOM=58;
function clampCam(){
  cam.zoom=clamp(cam.zoom,minZoom(),MAX_ZOOM);
  const mx=viewW()/2/cam.zoom,my=viewH()/2/cam.zoom;
  cam.x=clamp(cam.x,18-mx,W-18+mx);
  cam.y=clamp(cam.y,18-my,H-18+my);
}
function flyTo(x,y,zoom){
  camAnim={t:0,from:{...cam},to:{x,y,zoom:clamp(zoom,minZoom(),MAX_ZOOM)}};
}
function screenToWorld(px,py){
  return{x:cam.x+(px-viewW()/2)/cam.zoom,y:cam.y+(py-viewH()/2)/cam.zoom};
}
function draw(){
  const z=cam.zoom,ox=viewW()/2-cam.x*z,oy=viewH()/2-cam.y*z;
  ctx.fillStyle='#6d9a4c';ctx.fillRect(0,0,viewW(),viewH());
  // textura de pradera más allá del mapa: patrón cacheado, cero gradientes por frame
  if(!bgPattern){
    const pc=document.createElement('canvas');pc.width=pc.height=184;
    const p=pc.getContext('2d');p.fillStyle='#6d9a4c';p.fillRect(0,0,184,184);
    for(let gy=0;gy<4;gy++)for(let gx=0;gx<4;gx++)
      blob(p,gx*46+hash(gx,gy,201)*30,gy*46+hash(gy,gx,201)*30,34+hash(gx,gy,202)*30,
        hash(gx,gy,203)<0.5?'rgba(96,150,70,A)':'rgba(128,178,88,A)',0.45);
    bgPattern=ctx.createPattern(pc,'repeat');
  }
  ctx.fillStyle=bgPattern;ctx.fillRect(0,0,viewW(),viewH());
  // solo el subrectángulo visible de cada lienzo prerenderizado
  const vx0=Math.max(0,Math.floor(cam.x-viewW()/2/z)-2),vx1=Math.min(W,Math.ceil(cam.x+viewW()/2/z)+2);
  const vy0=Math.max(0,Math.floor(cam.y-viewH()/2/z)-2),vy1=Math.min(H,Math.ceil(cam.y+viewH()/2/z)+2);
  for(const cv of [terrainCanvas,wearCanvas,decoCanvas])
    if(cv)ctx.drawImage(cv,vx0*CELL_PX,vy0*CELL_PX,(vx1-vx0)*CELL_PX,(vy1-vy0)*CELL_PX,
      ox+vx0*z,oy+vy0*z,(vx1-vx0)*z,(vy1-vy0)*z);
  // brillos de agua animados solo en el viewport
  if(z>=6){
    const x0=Math.max(0,Math.floor(cam.x-viewW()/2/z)),x1=Math.min(W-1,Math.ceil(cam.x+viewW()/2/z));
    const y0=Math.max(0,Math.floor(cam.y-viewH()/2/z)),y1=Math.min(H-1,Math.ceil(cam.y+viewH()/2/z));
    const t=performance.now()/900;
    ctx.fillStyle='rgba(255,255,255,0.5)';
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      if(state.terrain[idx(x,y)]!==T.WATER)continue;
      const ph=hash(x,y,91)*6.28;
      if(Math.sin(t+ph)>0.72)
        ctx.fillRect(ox+(x+0.25+hash(x,y,92)*0.4)*z,oy+(y+0.3+hash(y,x,92)*0.4)*z,z*0.28,Math.max(1.2,z*0.05));
    }
  }
  const inView=(wx,wy,m=6)=>wx>cam.x-viewW()/2/z-m&&wx<cam.x+viewW()/2/z+m&&
    wy>cam.y-viewH()/2/z-m&&wy<cam.y+viewH()/2/z+m;
  const villagesById=new Map((state.villages||[]).map(v=>[v.id,v]));
  // campos y obras planas primero; resto ordenado por base (culling por viewport)
  const entities=[];
  for(const b of state.buildings||[]){
    const def=BUILDINGS[b.type]||{w:3,h:3};
    if(!inView(b.x+(def.w||3)/2,b.y+(def.h||3)/2,8))continue;
    entities.push({baseY:b.y+(def.h||3),b});
  }
  for(const a of state.agents||[]){
    if(!inView(a.x,a.y,4))continue;
    entities.push({baseY:a.y+0.45,a});
  }
  entities.sort((p,q)=>p.baseY-q.baseY);
  const seenBubbles=new Set();
  for(const e of entities){
    if(e.b)drawBuilding(ctx,e.b,ox+e.b.x*z,oy+e.b.y*z,z,villagesById.get(e.b.villageId));
    else drawAgent(ctx,e.a,ox+e.a.x*z,oy+e.a.y*z,z,villagesById.get(e.a.villageId),seenBubbles);
  }
  for(const v of state.villages||[]){
    if(!inView(v.cx,v.cy,10))continue;
    drawBanner(ctx,v,ox+v.cx*z,oy+v.cy*z,z,v.id===selectedVillageId);
  }
  // tinte nocturno si el sim expone hora
  if(typeof state.time==='number'){
    const t=state.time;
    const night=t>0.82||t<0.18?0.34:t>0.7?0.16:t<0.3?0.12:0;
    if(night){ctx.fillStyle=`rgba(18,24,58,${night})`;ctx.fillRect(0,0,viewW(),viewH());}
  }
}

// ---------- Gestos: arrastrar, pellizco, rueda, toque ----------
const pointers=new Map();
let dragStart=null,pinchStart=null,tapCandidate=null;
canvas.addEventListener('pointerdown',e=>{
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  camAnim=null;
  if(pointers.size===1){
    dragStart={x:e.clientX,y:e.clientY,camX:cam.x,camY:cam.y,moved:false};
    tapCandidate={x:e.clientX,y:e.clientY,t:performance.now()};
  }else if(pointers.size===2){
    const [p,q]=[...pointers.values()];
    pinchStart={d:Math.hypot(p.x-q.x,p.y-q.y),zoom:cam.zoom,
      mid:{x:(p.x+q.x)/2,y:(p.y+q.y)/2},camX:cam.x,camY:cam.y};
    tapCandidate=null;dragStart=null;
  }
});
canvas.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2&&pinchStart){
    const [p,q]=[...pointers.values()];
    const d=Math.hypot(p.x-q.x,p.y-q.y);
    const mid={x:(p.x+q.x)/2,y:(p.y+q.y)/2};
    const anchor=screenToWorld(pinchStart.mid.x,pinchStart.mid.y);
    cam.zoom=clamp(pinchStart.zoom*d/Math.max(20,pinchStart.d),minZoom(),MAX_ZOOM);
    cam.x=anchor.x-(mid.x-viewW()/2)/cam.zoom;
    cam.y=anchor.y-(mid.y-viewH()/2)/cam.zoom;
    clampCam();return;
  }
  if(dragStart&&pointers.size===1){
    const dx=e.clientX-dragStart.x,dy=e.clientY-dragStart.y;
    if(Math.hypot(dx,dy)>7)dragStart.moved=true;
    if(dragStart.moved){
      cam.x=dragStart.camX-dx/cam.zoom;
      cam.y=dragStart.camY-dy/cam.zoom;
      clampCam();
    }
  }
});
function endPointer(e){
  const wasTap=tapCandidate&&pointers.size===1&&
    Math.hypot(e.clientX-tapCandidate.x,e.clientY-tapCandidate.y)<9&&
    performance.now()-tapCandidate.t<450;
  pointers.delete(e.pointerId);
  if(pointers.size<2)pinchStart=null;
  if(pointers.size===0){dragStart=null;tapCandidate=null;}
  if(wasTap)handleTap(e.clientX,e.clientY);
}
canvas.addEventListener('pointerup',endPointer);
canvas.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);
  if(pointers.size<2)pinchStart=null;if(!pointers.size){dragStart=null;tapCandidate=null;}});
canvas.addEventListener('wheel',e=>{
  e.preventDefault();camAnim=null;
  const anchor=screenToWorld(e.clientX,e.clientY);
  cam.zoom=clamp(cam.zoom*Math.exp(-e.deltaY*0.0016),minZoom(),MAX_ZOOM);
  cam.x=anchor.x-(e.clientX-viewW()/2)/cam.zoom;
  cam.y=anchor.y-(e.clientY-viewH()/2)/cam.zoom;
  clampCam();
},{passive:false});
function handleTap(px,py){
  const w=screenToWorld(px,py);
  const v=pickVillage(w);
  if(v){AudioSys.click();openVillage(v.id,true);}
  else if(sheetVillageId!=null)closeSheet();
}
function pickVillage(w){
  let best=null,bestD=1e9;
  for(const v of state.villages||[]){
    // centro, estandarte (sobre el centro) o cualquier edificio del pueblo
    const dBanner=Math.min(Math.hypot(w.x-(v.cx+3.4),w.y-(v.cy-4)),Math.hypot(w.x-v.cx,w.y-(v.cy+1.6)));
    const dCenter=Math.hypot(w.x-v.cx,w.y-v.cy);
    let d=Math.min(dCenter,dBanner);
    for(const b of state.buildings||[]){
      if(b.villageId!==v.id)continue;
      const def=BUILDINGS[b.type]||{w:3,h:3};
      if(w.x>=b.x-1.3&&w.x<=b.x+(def.w||3)+1.3&&w.y>=b.y-2.2&&w.y<=b.y+(def.h||3)+1.3)
        d=Math.min(d,Math.hypot(w.x-(b.x+(def.w||3)/2),w.y-(b.y+(def.h||3)/2))*0.6);
    }
    const radius=Math.max(7.5,58/cam.zoom);
    if(d<radius&&d<bestD){best=v;bestD=d;}
  }
  return best;
}
$('btn-zin').onclick=()=>{AudioSys.click();flyTo(cam.x,cam.y,cam.zoom*1.45);};
$('btn-zout').onclick=()=>{AudioSys.click();
  if(cam.zoom>minZoom()*1.6)flyTo(cam.x,cam.y,cam.zoom/1.45);
  else fitCameraAnimated();};
function fitCameraAnimated(){
  const f=regionFrame();flyTo(f.x,f.y,f.zoom);
}
addEventListener('keydown',e=>{
  if(e.target.matches('input,textarea,select'))return;
  if(e.code==='Space'){e.preventDefault();setSpeed(speed===0?1:0);}
  if(e.key==='Escape'){closeSheet();if(!regionElectionId)closeModal();}
});

// ---------- Cinta, toasts, distintivos ----------
function refreshRibbon(){
  const d=dateOf(state);
  $('rib-date').textContent=`${SEASON_ICON[d.season]||'🌱'} ${d.season} · Año ${d.year} · Día ${d.day}`+
    (speed===0?' · ⏸':speed>1?` · ⏩${speed}×`:'');
  $('rib-pop').textContent=`👥 ${totalPop()}`;
  $('rib-gold').textContent=`🪙 ${totalGold()}`;
}
let toastQueue=[],toastBusy=false;
function toast(msg){
  if(!msg)return;
  toastQueue.push(String(msg));
  if(toastQueue.length>3)toastQueue.splice(0,toastQueue.length-3);
  pumpToasts();
}
function pumpToasts(){
  if(toastBusy||!toastQueue.length)return;
  toastBusy=true;
  const el=document.createElement('div');el.className='toast';
  el.textContent=toastQueue.shift();
  $('toasts').appendChild(el);
  setTimeout(()=>{el.classList.add('out');
    setTimeout(()=>{el.remove();toastBusy=false;pumpToasts();},420);},3400);
}
function pendingElections(){return state.pendingElections||[];}
function isRegionElection(e){return e.level==='region'||e.level==='regional';}
function refreshBadges(){
  const pend=pendingElections();
  const local=pend.filter(e=>!isRegionElection(e)).length;
  const bb=$('badge-bell');bb.hidden=local===0;bb.textContent=local;
  $('badge-region').hidden=!pend.some(isRegionElection);
}

// ---------- Pergamino de pueblo ----------
let sheetShowBuildings=false, sheetPointerAt=0;
$('sheet').addEventListener('pointerdown',()=>{sheetPointerAt=performance.now();});
$('sheet-backdrop').addEventListener('click',closeSheet);
function openVillage(id,fly){
  const v=villageOf(id);if(!v)return;
  selectedVillageId=id;sheetVillageId=id;sheetShowBuildings=false;
  if(fly){
    const targetZoom=clamp(Math.min(viewW()/30,viewH()/38),11,30);
    if(cam.zoom<targetZoom*0.92||Math.hypot(cam.x-v.cx,cam.y-v.cy)>16)
      flyTo(v.cx,v.cy+2,Math.max(cam.zoom,targetZoom));
  }
  renderSheet();
  $('sheet-wrap').hidden=false;
  $('sheet-body').scrollTop=0;
}
function closeSheet(){
  sheetVillageId=null;selectedVillageId=null;
  $('sheet-wrap').hidden=true;
}
function norm01(v){ if(typeof v!=='number'||isNaN(v))return 0.5;
  if(v>10)return clamp(v/100,0,1); if(v>1.5)return clamp(v/10,0,1); return clamp(v,0,1); }
function costHTML(def,v){
  const parts=Object.entries(def.cost||{}).filter(([,n])=>n>0)
    .map(([k,n])=>{const have=Math.floor(v.res?.[k]??v.res?.pelts??0);
      return `<span class="${have<n?'lack':''}">${RES_ICON[k]||k}${n}</span>`;});
  return parts.length?parts.join(' '):'gratis';
}
function unlockInfo(v,type){
  try{
    const info=buildingUnlockInfo(state,v.id,type);
    if(info==null)return{unlocked:true,reason:''};
    if(typeof info==='boolean')return{unlocked:info,reason:info?'':'Bloqueado todavía.'};
    if(typeof info==='string')return{unlocked:false,reason:info};
    const unlocked=info.unlocked??info.ok??info.available??!info.locked;
    return{unlocked:!!unlocked,reason:info.reason||info.msg||info.message||info.requirement||''};
  }catch(e){return{unlocked:true,reason:''};}
}
function unlockedSet(v){
  try{
    const u=unlockedBuildings(state,v.id);
    if(!u)return null;
    if(u instanceof Set)return u;
    if(Array.isArray(u))return new Set(u.map(x=>typeof x==='string'?x:x?.type||x?.id).filter(Boolean));
    if(typeof u==='object')return new Set(Object.keys(u).filter(k=>u[k]));
  }catch(e){}
  return null;
}
function renderSheet(preserveScroll){
  const v=villageOf(sheetVillageId);
  if(!v){closeSheet();return;}
  const body=$('sheet-body');
  const scroll=preserveScroll?body.scrollTop:0;
  const color=v.abandoned?'#8d8271':(v.color||'#8a5a2b');
  const ruler=v.ruler||{};
  const quality=norm01(ruler.quality);
  const stars='★'.repeat(Math.round(quality*5))+'☆'.repeat(5-Math.round(quality*5));
  const myElection=pendingElections().find(e=>e.villageId===v.id&&!isRegionElection(e));
  const queue=v.queue||[];
  const underConstruction=(state.buildings||[]).filter(b=>b.villageId===v.id&&!b.built);
  const unlocked=unlockedSet(v);
  // edificios agrupados
  const groups=new Map();
  for(const[type,def]of Object.entries(BUILDINGS)){
    const g=def.group||'otros';
    if(!groups.has(g))groups.set(g,[]);
    groups.get(g).push([type,def]);
  }
  const tradeOptions=[['vender','📤 Vender excedente'],['acaparar','🏦 Acaparar'],['comprar-comida','🍞 Comprar comida']];
  if(v.tradePolicy&&!tradeOptions.some(([id])=>id===v.tradePolicy))
    tradeOptions.unshift([v.tradePolicy,'🧭 '+v.tradePolicy]);
  const myBuildings=(state.buildings||[]).filter(b=>b.villageId===v.id)
    .sort((a,b)=>(BUILDINGS[a.type]?.name||a.type).localeCompare(BUILDINGS[b.type]?.name||b.type));
  body.innerHTML=`
  <div class="v-head" style="--vc:${esc(color)}">
    <div class="v-head-row">
      <div class="v-shield">${esc(v.symbol||'🏰')}</div>
      <input class="v-name" id="v-name" value="${esc(v.name)}" maxlength="28"
        aria-label="Nombre del pueblo" ${v.abandoned?'disabled':''}>
      <button class="v-close" id="v-close" aria-label="Cerrar">✕</button>
    </div>
    <div class="v-sub">
      ${v.character?`<span>🎭 ${esc(CHAR_LABEL[v.character]||v.character)}</span>`:''}
      <span>👥 <b data-live="pop">${popOf(v)}</b></span>
      <span>😊 Moral <b data-live="morale">${moraleOf(v)}</b></span>
      ${v.abandoned?'<span>🏚️ Abandonado</span>':''}
    </div>
  </div>
  ${v.abandoned?'<div class="abandoned-note">🏚️ Las casas están vacías y el estandarte, caído. Solo queda el recuerdo de este pueblo.</div>':''}
  ${myElection?`<button class="alert-strip" id="v-election">🔔 ${myElection.level==='replacement'?'⚠️ Gobernante problemático: hay que decidir su reemplazo':'Elección pendiente en el pueblo'}
    · <span class="countdown" data-countdown="${myElection.deadlineDay}">${countdownText(myElection)}</span> — toca para votar</button>`:''}
  <div class="res-row">
    ${RES.map(([k,ic,lb])=>{const n=Math.floor(v.res?.[k]||0);
      return `<div class="res ${n<10?'low':''}" title="${lb}"><span class="ic">${ic}</span>
        <span class="n" data-res="${k}">${n}</span></div>`;}).join('')}
  </div>
  <div class="sec"><h3>👑 Gobernante</h3>
    <div class="ruler">
      <div class="ruler-top">
        <div class="ruler-face">👑</div>
        <div style="flex:1;min-width:0">
          <div class="ruler-name">${esc(ruler.name||'Sin gobernante')}</div>
          <div class="ruler-meta">${ruler.age!=null?esc(ruler.age)+' años · ':''}<span class="stars" title="Calidad">${stars}</span></div>
        </div>
        ${v.abandoned?'':'<button class="btn danger" id="v-replace">🔄 Sustituir</button>'}
      </div>
      <div class="traits">
        ${TRAITS.map(([k,ic,lb])=>`<div class="trait"><span class="t-ic">${ic}</span>
          <span class="t-lb">${lb}</span>
          <span class="tbar"><i style="width:${Math.round(norm01(ruler.traits?.[k])*100)}%"></i></span></div>`).join('')}
      </div>
    </div>
  </div>
  <div class="sec"><h3>🔨 Cola de construcción <span class="hint">ellos eligen el sitio</span></h3>
    ${queue.length?queue.map((q,i)=>{
      const def=BUILDINGS[q.type]||{name:q.type,icon:'🏗️'};
      const site=underConstruction.find(b=>b.type===q.type);
      const pct=site?Math.round(clamp(site.progress||0,0,1)*100):null;
      const by=q.by==='jugador'?'🖐️ tu encargo':q.by==='habitantes'?'🧑‍🤝‍🧑 lo piden los habitantes':'👑 del gobernante';
      return `<div class="q-item">
        <div class="q-ic">${esc(def.icon||'🏗️')}</div>
        <div class="q-mid">
          <div class="q-name">${esc(def.name)} <span class="q-by">${by}</span>
            ${q.urgent?'<span class="q-by urgent">⚑ urgente</span>':''}</div>
          ${pct!=null?`<div class="qbar"><i data-qbar="${esc(q.type)}" style="width:${pct}%"></i></div>
            <div class="q-wait">🏗️ En obra · <span data-qpct="${esc(q.type)}">${pct}</span>%</div>`
            :'<div class="q-wait">⏳ Esperando materiales y cuadrilla</div>'}
        </div>
        <div class="q-btns">
          <button data-qmove="-1" data-qi="${i}" ${i===0?'disabled':''} title="Subir">↑</button>
          <button data-qmove="1" data-qi="${i}" ${i===queue.length-1?'disabled':''} title="Bajar">↓</button>
          <button data-qcancel="${i}" title="Cancelar">✕</button>
        </div></div>`;}).join('')
      :'<div class="empty">Sin encargos. El gobernante decidirá por su cuenta… o encarga tú algo abajo.</div>'}
  </div>
  ${v.abandoned?'':`<div class="sec"><h3>🏗️ Encargar edificio <span class="hint">sin colocación: el pueblo busca el sitio</span></h3>
    ${[...groups.entries()].map(([g,items])=>`
      <div class="bgroup">${GROUP_ICON[g]||'🏗️'} ${esc(g)}</div>
      <div class="bgrid">${items.map(([type,def])=>{
        const info=unlockInfo(v,type);
        const locked=unlocked?!unlocked.has(type):!info.unlocked;
        return `<button class="btile ${locked?'locked':''}" data-build="${esc(type)}"
            data-locked="${locked?1:0}" data-reason="${esc(info.reason||'Todavía no se puede construir.')}"
            title="${esc(def.desc||'')}">
          ${locked?'<span class="lock">🔒</span>':''}
          <span class="b-ic">${esc(def.icon||'🏠')}</span>
          <span class="b-nm">${esc(def.name||type)}</span>
          <span class="b-cost">${costHTML(def,v)}</span>
        </button>`;}).join('')}</div>`).join('')}
  </div>`}
  <div class="sec"><h3>📜 Políticas del pueblo</h3>
    <div class="chips">${activePolicies(v.policies).length?
      activePolicies(v.policies).map(p=>{const d=policyDef(p.id);const dl=daysLeft(p.until);
        return `<span class="chip" title="${esc(d.desc||'')}">${esc(d.icon||'📜')} ${esc(d.name)}
          ${dl!=null?`<small>${dl} días</small>`:''}</span>`;}).join('')
      :'<span class="empty">Ninguna en vigor. Las elecciones llegan con la campana 🔔.</span>'}</div>
  </div>
  ${v.abandoned?'':`<div class="sec"><h3>🧭 Política comercial</h3>
    <div class="seg" id="v-trade">${tradeOptions.map(([id,lb])=>
      `<button data-trade="${esc(id)}" class="${v.tradePolicy===id?'on':''}">${esc(lb)}</button>`).join('')}</div>
  </div>
  <button class="btn wide" id="v-expedition">🧭 Expedición: fundar un pueblo nuevo</button>`}
  <div class="sec"><h3>🏘️ Edificios (${myBuildings.length})
    <button class="demo-btn" id="v-toggle-buildings">${sheetShowBuildings?'Ocultar':'Ver y demoler'}</button></h3>
    ${sheetShowBuildings?(myBuildings.length?myBuildings.map(b=>{
      const def=BUILDINGS[b.type]||{name:b.type,icon:'🏠'};
      return `<div class="blist-item"><span class="b-ic">${esc(def.icon||'🏠')}</span>
        <span class="grow">${esc(def.name)} <span class="st">${b.built?'':`· en obra ${Math.round(clamp(b.progress||0,0,1)*100)}%`}${b.demolish?' · marcado para demolición':''}</span></span>
        <button class="demo-btn ${b.demolish?'marked':''}" data-demolish="${b.id}">${b.demolish?'↩️ Salvar':'🧨 Demoler'}</button>
      </div>`;}).join(''):'<div class="empty">Aún no hay edificios.</div>'):''}
  </div>`;
  body.scrollTop=scroll;
  // --- eventos del pergamino ---
  $('v-close').onclick=()=>{AudioSys.click();closeSheet();};
  const nameInput=$('v-name');
  nameInput.addEventListener('change',()=>{
    const name=nameInput.value.trim();
    if(name&&name!==v.name)callSim(()=>renameVillage(state,v.id,name),'✒️ Ahora se llama '+name);
    else nameInput.value=v.name;
  });
  nameInput.addEventListener('keydown',e=>{if(e.key==='Enter')nameInput.blur();});
  const elBtn=$('v-election');
  if(elBtn)elBtn.onclick=()=>{AudioSys.bell();openElection(myElection,false);};
  const rep=$('v-replace');
  if(rep)rep.onclick=()=>{
    if(rep.dataset.armed){callSim(()=>replaceRuler(state,v.id),'👑 Se busca nuevo gobernante…');
      AudioSys.policy();setTimeout(()=>renderSheet(true),60);}
    else{rep.dataset.armed='1';rep.classList.add('confirm');rep.textContent='¿Seguro? 🔄';
      setTimeout(()=>{if(rep.isConnected){delete rep.dataset.armed;
        rep.classList.remove('confirm');rep.textContent='🔄 Sustituir';}},3000);}
  };
  body.querySelectorAll('[data-qmove]').forEach(btn=>btn.onclick=()=>{
    AudioSys.click();
    callSim(()=>moveQueue(state,v.id,Number(btn.dataset.qi),Number(btn.dataset.qmove)));
    renderSheet(true);
  });
  body.querySelectorAll('[data-qcancel]').forEach(btn=>btn.onclick=()=>{
    AudioSys.click();
    callSim(()=>cancelQueue(state,v.id,Number(btn.dataset.qcancel)),'✕ Encargo cancelado');
    renderSheet(true);
  });
  body.querySelectorAll('[data-build]').forEach(btn=>btn.onclick=()=>{
    const type=btn.dataset.build,def=BUILDINGS[type]||{};
    if(btn.dataset.locked==='1'){toast('🔒 '+(def.name||type)+': '+btn.dataset.reason);return;}
    if(callSim(()=>queueBuilding(state,v.id,type),
        `${def.icon||'🏗️'} ${def.name||type} encargado a ${v.name}`))AudioSys.place();
    renderSheet(true);
  });
  body.querySelectorAll('[data-trade]').forEach(btn=>btn.onclick=()=>{
    AudioSys.coin();
    callSim(()=>setTradePolicy(state,v.id,btn.dataset.trade));
    renderSheet(true);
  });
  const exp=$('v-expedition');
  if(exp)exp.onclick=()=>{
    if(exp.dataset.armed){callSim(()=>orderExpedition(state,v.id),'🧭 ¡La expedición se pone en marcha!');
      AudioSys.bell();setTimeout(()=>renderSheet(true),60);}
    else{exp.dataset.armed='1';exp.classList.add('confirm');
      exp.textContent='¿Seguro? Saldrán colonos y recursos 🧭';
      setTimeout(()=>{if(exp.isConnected){delete exp.dataset.armed;
        exp.classList.remove('confirm');exp.textContent='🧭 Expedición: fundar un pueblo nuevo';}},3500);}
  };
  $('v-toggle-buildings').onclick=()=>{AudioSys.click();
    sheetShowBuildings=!sheetShowBuildings;renderSheet(true);};
  body.querySelectorAll('[data-demolish]').forEach(btn=>btn.onclick=()=>{
    AudioSys.click();
    callSim(()=>markDemolish(state,Number(btn.dataset.demolish)));
    renderSheet(true);
  });
}
function countdownText(e){
  if(e.deadlineDay==null)return'sin plazo';
  const d=Math.max(0,Math.ceil(e.deadlineDay-state.day));
  return d===0?'decide hoy el gobernante':`quedan ${d} día${d===1?'':'s'}`;
}
// Actualiza números y barras sin reconstruir el pergamino (no roba el scroll)
function tickSheet(){
  if(sheetVillageId==null||$('sheet-wrap').hidden)return;
  const v=villageOf(sheetVillageId);if(!v)return;
  const body=$('sheet-body');
  body.querySelectorAll('[data-res]').forEach(el=>{
    el.textContent=Math.floor(v.res?.[el.dataset.res]||0);});
  const pop=body.querySelector('[data-live="pop"]');if(pop)pop.textContent=popOf(v);
  const mor=body.querySelector('[data-live="morale"]');if(mor)mor.textContent=moraleOf(v);
  body.querySelectorAll('[data-qbar]').forEach(el=>{
    const site=(state.buildings||[]).find(b=>b.villageId===v.id&&!b.built&&b.type===el.dataset.qbar);
    if(site)el.style.width=Math.round(clamp(site.progress||0,0,1)*100)+'%';});
  body.querySelectorAll('[data-qpct]').forEach(el=>{
    const site=(state.buildings||[]).find(b=>b.villageId===v.id&&!b.built&&b.type===el.dataset.qpct);
    if(site)el.textContent=Math.round(clamp(site.progress||0,0,1)*100);});
  body.querySelectorAll('[data-countdown]').forEach(el=>{
    el.textContent=countdownText({deadlineDay:Number(el.dataset.countdown)});});
}

// ---------- Pop-up central ----------
function openModal(html,kind){
  modalKind=kind||null;
  $('modal-body').innerHTML=html;
  $('modal-wrap').hidden=false;
  $('modal-close').style.display=kind==='region-election'?'none':'';
}
function closeModal(force){
  if(regionElectionId&&!force)return; // la elección regional pausa y exige decidir
  $('modal-wrap').hidden=true;modalKind=null;
}
$('modal-close').onclick=()=>{AudioSys.click();closeModal();};
$('modal-backdrop').addEventListener('click',()=>closeModal());

function villageCard(v,extra){
  const color=v.abandoned?'#8d8271':(v.color||'#8a5a2b');
  return `<button class="vcard" data-village="${v.id}" style="--vc:${esc(color)}">
    <span class="v-shield">${esc(v.symbol||'🏰')}</span>
    <span class="grow"><span class="nm">${esc(v.name)}</span><br>
      <span class="meta">${v.abandoned?'🏚️ abandonado':`👑 ${esc(v.ruler?.name||'—')}${v.character?' · '+esc(CHAR_LABEL[v.character]||v.character):''}`}</span></span>
    <span class="nums">${extra}</span></button>`;
}
function bindVillageCards(){
  $('modal-body').querySelectorAll('[data-village]').forEach(el=>el.onclick=()=>{
    AudioSys.click();closeModal();openVillage(Number(el.dataset.village),true);});
}
function openRegion(){
  const region=activePolicies(state.regionPolicies);
  openModal(`<h2>🛡️ La región</h2>
    <div class="sub">${(state.villages||[]).length} pueblos · 👥 ${totalPop()} almas · 🪙 ${totalGold()} de oro en total. Toca un pueblo para volar hasta él.</div>
    ${(state.villages||[]).map(v=>villageCard(v,
      `👥 ${popOf(v)} · 😊 ${moraleOf(v)}<br>🪙 ${Math.floor(v.res?.gold||0)}`)).join('')}
    <div class="sec"><h3>📜 Políticas de la región</h3>
      <div class="chips">${region.length?region.map(p=>{const d=policyDef(p.id);
        const dl=daysLeft(p.until);
        return `<span class="chip" title="${esc(d.desc||'')}">${esc(d.icon||'📜')} ${esc(d.name)}
          ${dl!=null?`<small>${dl} días</small>`:''}</span>`;}).join('')
        :'<span class="empty">Ninguna en vigor. Cuando toque elegir, el tiempo se detendrá.</span>'}</div></div>`,'region');
  bindVillageCards();
}
function openCoin(){
  openModal(`<h2>🪙 Tesoro de la región</h2>
    <div class="sub">Lo que guarda cada pueblo. El comercio entre ellos mueve el oro… y las envidias.</div>
    ${(state.villages||[]).map(v=>villageCard(v,
      RES.map(([k,ic])=>`${ic}${Math.floor(v.res?.[k]||0)}`).join(' '))).join('')}`,'coin');
  bindVillageCards();
}
function openLog(){
  const items=[...(state.log||[])].slice(-90).reverse();
  openModal(`<h2>📜 Registro</h2><div class="sub">Crónica de la región, lo último primero.</div>
    <div class="log-list">${items.length?items.map(e=>{
      const v=e.villageId!=null?villageOf(e.villageId):null;
      const d=dateOf({day:e.day||0});
      return `<div class="log-item"><span class="log-day">A${d.year}·${esc(d.season.slice(0,3))} ${d.day}</span>
        ${v?`<span class="log-dot" style="background:${esc(v.color||'#999')}" title="${esc(v.name)}"></span>`:''}
        <span>${esc(e.msg)}</span></div>`;}).join('')
      :'<div class="empty">Aún no ha pasado nada digno de crónica.</div>'}</div>`,'log');
}
function openBell(){
  const local=pendingElections().filter(e=>!isRegionElection(e));
  openModal(`<h2>🔔 Avisos</h2>
    <div class="sub">${local.length?'Hay decisiones esperando. Si no votas, decidirá el gobernante cuando venza el plazo.':'Sin elecciones pendientes. La región respira tranquila… de momento.'}</div>
    ${local.map(e=>{
      const v=e.villageId!=null?villageOf(e.villageId):null;
      const title=e.level==='replacement'?'⚠️ Reemplazo de gobernante problemático':'🗳️ Elección de política';
      return `<button class="alert-strip" data-election="${e.id}" style="margin-top:0;margin-bottom:9px">
        <span>${title}${v?' en <b>'+esc(v.name)+'</b>':''}<br>
        <span class="countdown">${countdownText(e)}</span> — toca para ver las cartas</span></button>`;
    }).join('')}
    <button class="btn wide" id="bell-log">📜 Ver el registro completo</button>`,'bell');
  $('modal-body').querySelectorAll('[data-election]').forEach(el=>el.onclick=()=>{
    const e=pendingElections().find(x=>String(x.id)===el.dataset.election);
    if(e){AudioSys.bell();openElection(e,false);}});
  $('bell-log').onclick=()=>{AudioSys.click();openLog();};
}
function openSettings(){
  openModal(`<h2>⚙️ Ajustes</h2><div class="sub">Velocidad del tiempo, sonido y partida.</div>
    <div class="sec"><h3>⏳ Velocidad</h3>
      <div class="seg speed-seg" id="set-speed">
        ${[[0,'⏸ Pausa'],[1,'1×'],[2,'2×'],[4,'4×']].map(([s,lb])=>
          `<button data-speed="${s}" class="${speed===s?'on':''}">${lb}</button>`).join('')}
      </div></div>
    <div class="set-row"><span class="grow">🔊 Sonido</span>
      <button class="btn" id="set-mute">${prefs.muted?'🔇 Silenciado':'🔊 Activado'}</button></div>
    <div class="set-row"><span>🎚️ Volumen</span>
      <input type="range" id="set-volume" min="0" max="100" value="${prefs.volume}"></div>
    <div class="sec"><h3>💾 Partida</h3>
      <button class="btn wide" id="set-save">💾 Guardar la región</button>
      <button class="btn wide" id="set-load">📂 Cargar la región guardada</button>
      <button class="btn wide danger" id="set-new">🌱 Nueva región (semilla aleatoria)</button>
    </div>`,'settings');
  $('modal-body').querySelectorAll('[data-speed]').forEach(btn=>btn.onclick=()=>{
    setSpeed(Number(btn.dataset.speed));AudioSys.click();openSettings();});
  $('set-mute').onclick=e=>{prefs.muted=!prefs.muted;savePrefs();AudioSys.init();AudioSys.applyPrefs();
    e.target.textContent=prefs.muted?'🔇 Silenciado':'🔊 Activado';};
  $('set-volume').addEventListener('input',e=>{prefs.volume=Number(e.target.value);
    savePrefs();AudioSys.init();AudioSys.applyPrefs();});
  $('set-save').onclick=()=>{saveGame();AudioSys.coin();};
  $('set-load').onclick=()=>{if(loadGame()){AudioSys.policy();closeModal();}};
  const nb=$('set-new');
  nb.onclick=()=>{
    if(nb.dataset.armed){newGame();AudioSys.policy();closeModal();
      toast('🌱 Una región nueva amanece.');}
    else{nb.dataset.armed='1';nb.classList.add('confirm');
      nb.textContent='¿Seguro? Se pierde la región actual 🌱';}
  };
}
function openHelp(){
  openModal(`<h2>❓ Cómo se juega</h2><div class="help-txt">
    <p>Eres un <b>dios menor</b>: no colocas edificios ni das órdenes directas. Cada pueblo tiene su
    <b>gobernante</b>, su carácter y su estandarte, y vive su vida.</p>
    <p>🗺️ <b>Arrastra</b> para moverte y <b>pellizca</b> (o usa ＋/－) para acercarte desde la región
    hasta un pueblo. Toca un pueblo o su <b>estandarte</b> para abrir su pergamino.</p>
    <p>🏗️ En el pergamino <b>encargas edificios</b>: el pueblo busca el sitio, reúne materiales y
    construye con andamios. Puedes reordenar la cola, marcar demoliciones, cambiar la política
    comercial, sustituir al gobernante u ordenar una <b>expedición</b> para fundar otro pueblo.</p>
    <p>🗳️ De vez en cuando hay <b>elecciones</b>: las de la región detienen el tiempo hasta que
    eliges carta; las de pueblo avisan con la campana 🔔 y, si no votas, decide el gobernante.</p>
    <p>🛤️ Los <b>caminos</b> nacen de las pisadas: sendero, grava y calzada según el tránsito.
    Los porteadores con carrito mueven recursos entre pueblos.</p>
    <p>⚙️ En ajustes cambias la <b>velocidad</b>, el sonido y guardas o cargas la partida.</p>
  </div>`,'help');
}
$('btn-region').onclick=()=>{AudioSys.click();openRegion();};
$('btn-log').onclick=()=>{AudioSys.click();openLog();};
$('btn-bell').onclick=()=>{AudioSys.click();openBell();};
$('btn-coin').onclick=()=>{AudioSys.coin();openCoin();};
$('btn-settings').onclick=()=>{AudioSys.click();openSettings();};
$('btn-help').onclick=()=>{AudioSys.click();openHelp();};
function setSpeed(s){speed=s;refreshRibbon();}

// ---------- Elecciones ----------
function electionCardsHTML(e){
  return `<div class="cards">${(e.options||[]).map(id=>{
    const d=policyDef(id);
    const dur=d.durationDays==null?'♾️ Permanente':`⏳ Dura ${d.durationDays} días`;
    return `<button class="card" data-policy="${esc(id)}">
      <span class="c-ic">${esc(d.icon||'📜')}</span>
      <span class="c-nm">${esc(d.name)}</span>
      <span class="c-desc">${esc(d.desc||'')}</span>
      <span class="c-dur">${dur}</span></button>`;}).join('')}</div>`;
}
function openElection(e,blocking){
  const v=e.villageId!=null?villageOf(e.villageId):null;
  let title,note;
  if(isRegionElection(e)){
    title='🗳️ Elección de la región';
    note='⏸️ El tiempo se detiene: toda la región espera tu decisión.';
  }else if(e.level==='replacement'){
    title='⚠️ Gobernante problemático'+(v?' en '+v.name:'');
    note=`Hay que decidir cómo se reemplaza. Si no eliges, <span class="countdown">${countdownText(e)}</span> y lo resolverá el pueblo a su manera.`;
  }else{
    title='🗳️ Elección'+(v?' en '+v.name:' del pueblo');
    note=`Elige la política del pueblo. Si no votas, <span class="countdown">${countdownText(e)}</span> y decidirá su gobernante${v?.ruler?.name?' ('+esc(v.ruler.name)+')':''}.`;
  }
  openModal(`<h2>${esc(title)}</h2><div class="election-note">${note}</div>${electionCardsHTML(e)}`,
    blocking?'region-election':'election');
  $('modal-body').querySelectorAll('[data-policy]').forEach(card=>card.onclick=()=>{
    const policyId=card.dataset.policy;
    const ok=callSim(()=>choosePolicy(state,e.id,policyId),
      `${policyDef(policyId).icon||'📜'} ${policyDef(policyId).name} aprobada`);
    if(ok){
      AudioSys.policy();
      if(isRegionElection(e))regionElectionId=null;
      closeModal(true);refreshBadges();
      if(sheetVillageId!=null)renderSheet(true);
    }
  });
}
// Detecta elecciones nuevas, abre la regional (pausa) y avisa de las locales.
function pollElections(){
  const pend=pendingElections();
  for(const e of pend){
    if(seenElectionIds.has(e.id))continue;
    seenElectionIds.add(e.id);
    if(isRegionElection(e)){/* se abre abajo */}
    else{
      const v=e.villageId!=null?villageOf(e.villageId):null;
      toast(e.level==='replacement'
        ?`⚠️ Gobernante problemático${v?' en '+v.name:''}: mira la campana 🔔`
        :`🗳️ Elección${v?' en '+v.name:''}: mira la campana 🔔`);
      AudioSys.bell();
    }
  }
  const region=pend.find(isRegionElection);
  if(region&&regionElectionId!==region.id){
    regionElectionId=region.id;
    AudioSys.bell();
    openElection(region,true);
  }
  if(!region)regionElectionId=null;
  refreshBadges();
}
// Toasts de crónica importante
function pollLog(){
  const log=state.log||[];
  if(log.length<lastLogSeen)lastLogSeen=log.length;
  const fresh=log.slice(lastLogSeen);lastLogSeen=log.length;
  const important=fresh.filter(e=>/⚠|🔥|⚔|☠|💀|👑|🏰|🎉|🗳|🧭|🏚|🌋|🦠/.test(e.msg||''));
  if(important.length)toast(important[important.length-1].msg);
}

// ---------- Guardar / cargar (clave v6; los guardados viejos se ignoran) ----------
function saveGame(silent){
  try{localStorage.setItem(SAVE_KEY,serialize(state));
    if(!silent)toast('💾 Región guardada');return true;}
  catch(e){console.warn(e);if(!silent)toast('⚠️ No se ha podido guardar.');return false;}
}
let autosaveTimer=0;
addEventListener('beforeunload',()=>{if(state)saveGame(true);});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'&&state)saveGame(true);});
function loadGame(){
  let raw=null;
  try{raw=localStorage.getItem(SAVE_KEY);}catch(e){}
  if(!raw){toast('📂 No hay ninguna región guardada.');return false;}
  try{
    const loaded=deserialize(raw);
    if(!loaded||!loaded.terrain||!loaded.villages)throw new Error('guardado inválido');
    state=loaded;afterStateSwap(true);
    toast('📂 Región cargada');return true;
  }catch(e){console.warn(e);toast('⚠️ El guardado no se ha podido cargar.');return false;}
}

// ---------- Bucle principal ----------
let lastT=performance.now(),accDays=0,uiTimer=0,sheetTimer=0,pollTimer=0;
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(0.1,(now-lastT)/1000);lastT=now;
  if(camAnim){
    camAnim.t+=dt/0.85;
    const k=camAnim.t>=1?1:1-Math.pow(1-camAnim.t,3);
    cam.x=camAnim.from.x+(camAnim.to.x-camAnim.from.x)*k;
    cam.y=camAnim.from.y+(camAnim.to.y-camAnim.from.y)*k;
    cam.zoom=camAnim.from.zoom+(camAnim.to.zoom-camAnim.from.zoom)*k;
    if(camAnim.t>=1)camAnim=null;
    clampCam();
  }
  const paused=speed===0||regionElectionId!=null;
  if(!paused&&state){
    accDays+=dt*speed/DAY_SECONDS;
    let guard=0;
    while(accDays>0&&guard++<40){
      const chunk=Math.min(accDays,0.02);
      step(state,chunk);
      accDays-=chunk;
      if(pendingElections().some(isRegionElection))break; // pausa inmediata
    }
    if(guard>=40)accDays=0;
    AudioSys.music();
  }
  // estación nueva: repintar terreno con su paleta
  if(state&&terrainCanvas&&dateOf(state).season!==terrainSeason&&atlasReady)scheduleTerrain();
  wearTimer+=dt;
  if(wearTimer>5){wearTimer=0;renderWear();}
  draw();
  uiTimer+=dt;
  if(uiTimer>0.3){uiTimer=0;refreshRibbon();tickSheet();}
  pollTimer+=dt;
  if(pollTimer>0.6){pollTimer=0;pollElections();pollLog();}
  autosaveTimer+=dt;
  if(autosaveTimer>15){autosaveTimer=0;if(state)saveGame(true);}
  sheetTimer+=dt;
  if(sheetTimer>2.2){sheetTimer=0;
    // refresco completo del pergamino sin robar scroll ni interrumpir toques
    const active=document.activeElement;
    const interacting=active&&$('sheet-body').contains(active)&&active.tagName!=='BODY';
    if(sheetVillageId!=null&&!$('sheet-wrap').hidden&&!interacting&&
       performance.now()-sheetPointerAt>900)
      renderSheet(true);
  }
}

// ---------- Arranque ----------
resize();
// Si hay guardado v6 se retoma; cualquier guardado de versiones viejas se ignora.
let booted=false;
try{
  const raw=localStorage.getItem(SAVE_KEY);
  if(raw){
    const loaded=deserialize(raw);
    if(loaded&&loaded.terrain&&loaded.villages){state=loaded;booted=true;}
  }
}catch(e){console.warn('Guardado v6 ilegible, región nueva.',e);}
if(!booted)state=createGame(Math.floor(Math.random()*1e9));
afterStateSwap(true);
requestAnimationFrame(frame);
setTimeout(()=>toast('🗺️ Toca un estandarte para abrir su pueblo.'),700);
