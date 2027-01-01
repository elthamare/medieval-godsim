import {W,H,T,BUILDINGS,POLICIES,createGame,step,canPlace,placeBuilding,demolishAt,serialize,deserialize,
  population,avgMorale,dateOf,storageCap,tierUnlocked,trade,wearLevel,WEAR_NAMES,idx} from './sim.js';

const canvas=document.getElementById('game'), ctx=canvas.getContext('2d');
ctx.imageSmoothingEnabled=false;
let state=createGame(Math.floor(Math.random()*1e9));
let cam={x:state.center.x,y:state.center.y,zoom:14}; // px por celda
let speed=1, tool=null, tab='1', hover=null, drag=null, keys=new Set();
let terrainCanvas=null, wearTimer=0, lastLogLen=0, bannerTimer=0;
const DAY_SECONDS=18;

// ---------- Audio sintetizado ----------
const AudioSys={ctx:null,master:null,muted:false,step:0,nextNote:0,
  init(){ if(this.ctx)return; const AC=window.AudioContext||window.webkitAudioContext; if(!AC)return;
    this.ctx=new AC(); this.master=this.ctx.createGain();
    this.master.gain.value=document.getElementById('volume').value/100*0.7;
    this.master.connect(this.ctx.destination); this.nextNote=this.ctx.currentTime+0.1; },
  tone(freq,dur,type='triangle',vol=0.12,when=0){ if(!this.ctx||this.muted)return;
    const t=this.ctx.currentTime+when,o=this.ctx.createOscillator(),g=this.ctx.createGain();
    o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(vol,t);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);o.connect(g);g.connect(this.master);
    o.start(t);o.stop(t+dur+0.02); },
  noise(dur=0.08,vol=0.15,freq=800){ if(!this.ctx||this.muted)return;
    const n=this.ctx.sampleRate*dur,buf=this.ctx.createBuffer(1,n,this.ctx.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);
    const src=this.ctx.createBufferSource();src.buffer=buf;
    const f=this.ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=freq;
    const g=this.ctx.createGain();g.gain.value=vol;src.connect(f);f.connect(g);g.connect(this.master);src.start(); },
  click(){this.tone(660,0.06,'triangle',0.05);},
  place(){this.noise(0.12,0.22,500);this.tone(140,0.15,'sine',0.16);},
  coin(){this.tone(1320,0.09,'square',0.05);this.tone(1760,0.14,'square',0.05,0.07);},
  bell(){this.tone(880,0.7,'sine',0.14);this.tone(1318,0.5,'sine',0.07);},
  policy(){this.tone(523,0.12,'triangle',0.07);this.tone(784,0.16,'triangle',0.07,0.09);},
  music(){ if(!this.ctx||this.muted)return;
    const scale=[293.66,329.63,349.23,392,440,493.88,523.25,587.33]; // re dórico
    const pattern=[0,2,4,3,5,4,2,1,0,2,4,7,5,4,3,2];
    while(this.nextNote<this.ctx.currentTime+0.6){
      const when=this.nextNote-this.ctx.currentTime, i=this.step%pattern.length;
      this.tone(scale[pattern[i]],0.55,'triangle',0.045,when);
      if(this.step%4===0)this.tone(scale[0]/2,1.4,'sine',0.05,when);
      if(this.step%8===4)this.tone(scale[4]/2,1.2,'sine',0.035,when);
      this.step++; this.nextNote+=0.42;
    } }
};
addEventListener('pointerdown',()=>{AudioSys.init();AudioSys.ctx?.resume();},{once:false});
document.getElementById('volume').addEventListener('input',e=>{ if(AudioSys.master)AudioSys.master.gain.value=e.target.value/100*0.7; });
document.getElementById('btn-sound').onclick=e=>{AudioSys.init();AudioSys.muted=!AudioSys.muted;e.target.textContent=AudioSys.muted?'🔇':'🔊';};

// ---------- Terreno prerenderizado ----------
const TERRAIN_COLORS={0:['#79a84b','#84b356','#6f9c43','#7fae50'],1:['#2e6f9e','#357cae','#2a6492','#3a86b8'],
  2:['#4d7a35','#55853b','#456e2f','#5d8f42'],3:['#a9b84f','#b3c158','#9fae47','#b9c763'],4:['#8d8d84','#97978d','#82827a','#a0a097']};
function renderTerrain(){
  terrainCanvas=document.createElement('canvas');terrainCanvas.width=W*8;terrainCanvas.height=H*8;
  const c=terrainCanvas.getContext('2d');c.imageSmoothingEnabled=false;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){ const i=idx(x,y),t=state.terrain[i];
    c.fillStyle=TERRAIN_COLORS[t][state.variant[i]];c.fillRect(x*8,y*8,8,8);
    if(t===T.WATER&&state.variant[i]===0){c.fillStyle='#9fd3e8';c.fillRect(x*8+1,y*8+3,4,1);}
    if(t===T.FOREST){c.fillStyle='#2f5622';c.fillRect(x*8+2,y*8+1,4,5);c.fillStyle='#3d6e2c';c.fillRect(x*8+3,y*8,2,3);c.fillStyle='#5d4020';c.fillRect(x*8+3,y*8+6,2,2);}
    if(t===T.ROCK){c.fillStyle='#6e6e66';c.fillRect(x*8+1,y*8+3,6,4);c.fillStyle='#b5b5aa';c.fillRect(x*8+2,y*8+2,3,2);}
    if(t===T.FERTILE&&state.variant[i]===1){c.fillStyle='#c9d46a';c.fillRect(x*8+2,y*8+2,1,3);c.fillRect(x*8+5,y*8+3,1,3);}
    if(t===T.GRASS&&state.variant[i]===2){c.fillStyle='#5d8f3a';c.fillRect(x*8+3,y*8+4,2,2);}
  }
}
function drawWear(c){
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){ const v=state.wear[idx(x,y)],lvl=wearLevel(v);
    if(!lvl||state.terrain[idx(x,y)]===T.WATER)continue;
    c.fillStyle=['','#a98a5a','#9a958c','#c9c4b8'][lvl];
    const m=lvl===1?2:1;c.fillRect(x*8+m,y*8+m,8-2*m,8-2*m);
    if(lvl===3){c.fillStyle='#8f8a80';c.fillRect(x*8+3,y*8+1,1,6);c.fillRect(x*8+1,y*8+3,6,1);}
  }
}
const BUILD_COLORS={house:['#c9b18a','#8a4a2f'],warehouse:['#a98a5f','#5d4423'],lumber:['#8a6a42','#4d7a35'],
  dock:['#7a5c38','#2e6f9e'],farm:['#d9b84a','#a98a2f'],hunter:['#7a6a42','#3d5e28'],well:['#9a9a92','#2e6f9e'],
  inn:['#d9c29a','#8e3b5e'],hall:['#cbb59a','#6b3f8e'],healer:['#b8d9b0','#3f9e6b'],wall:['#8a6a42','#5d4020'],
  tower:['#9a8a72','#8a2f2f'],barracks:['#b09a7a','#8a2f2f'],corral:['#a9c46a','#7a5c38'],barley:['#cbb84a','#9a842f'],
  orchard:['#7ab84f','#c94a4a'],quarry:['#9a9a92','#666']};
function drawBuilding(c,b,sx,sy,z){
  const def=BUILDINGS[b.type],w=def.w*z,h=def.h*z;
  const [base,roof]=BUILD_COLORS[b.type]||['#c9b18a','#8a4a2f'];
  c.globalAlpha=b.built?1:0.55;
  c.fillStyle='#00000033';c.fillRect(sx+2,sy+h-3,w-2,3);
  c.fillStyle=base;c.fillRect(sx+1,sy+h*0.35,w-2,h*0.62);
  c.fillStyle=roof;
  c.beginPath();c.moveTo(sx,sy+h*0.42);c.lineTo(sx+w/2,sy+1);c.lineTo(sx+w,sy+h*0.42);c.closePath();c.fill();
  c.fillStyle='#3a2a18';const dw=Math.max(3,z*0.4);c.fillRect(sx+w/2-dw/2,sy+h-dw*1.5,dw,dw*1.5);
  if(z>=10){c.fillStyle='#ffe9a8';c.fillRect(sx+w*0.2,sy+h*0.5,Math.max(2,z*0.22),Math.max(2,z*0.22));
    c.fillRect(sx+w*0.72,sy+h*0.5,Math.max(2,z*0.22),Math.max(2,z*0.22));}
  if(b.type==='farm'||b.type==='barley'){c.strokeStyle='#8a742f';for(let i=1;i<4;i++){c.beginPath();c.moveTo(sx+2,sy+h*i/4);c.lineTo(sx+w-2,sy+h*i/4);c.stroke();}}
  if(b.type==='wall'){c.fillStyle='#6e5230';for(let i=0;i<3;i++)c.fillRect(sx+1+i*w/3,sy+2,w/3-2,h-3);}
  if(b.type==='tower'){c.fillStyle='#5d4423';c.fillRect(sx+w*0.3,sy+h*0.15,w*0.4,h*0.3);}
  if(!b.built){c.globalAlpha=1;c.fillStyle='#000a';c.fillRect(sx,sy-6,w,4);
    c.fillStyle='#e8c877';c.fillRect(sx,sy-6,w*b.progress,4);}
  c.globalAlpha=1;
}
function drawAgent(c,a,sx,sy,z,isBandit=false){
  const u=z/8, bob=Math.abs(Math.sin(a.phase))*u;
  c.fillStyle='#00000044';c.fillRect(sx-1.5*u,sy+2*u,3*u,Math.max(1,u));
  c.fillStyle=isBandit?'#333':(a.color||'#b8a888');
  c.fillRect(sx-1.5*u,sy-2*u-bob,3*u,3*u);            // cuerpo 3px
  c.fillStyle='#e8c39e';c.fillRect(sx-1*u,sy-4*u-bob,2*u,2*u); // cabeza
  c.fillStyle=isBandit?'#8a2f2f':'#5d4020';c.fillRect(sx-1*u,sy-4*u-bob,2*u,Math.max(1,u*0.7));
  const leg=Math.sin(a.phase)>0?1:-1;
  c.fillStyle='#3a2f24';c.fillRect(sx-1.5*u,sy+1*u-bob,1.2*u,1.4*u);c.fillRect(sx+0.3*u,sy+1*u-(leg>0?bob:0),1.2*u,1.4*u);
  if(a.tent&&a.state==='resting'){c.fillStyle='#c9b18a';c.beginPath();c.moveTo(sx-4*u,sy+2*u);c.lineTo(sx,sy-5*u);c.lineTo(sx+4*u,sy+2*u);c.fill();}
  if(a.bubble&&z>=9){ c.font=`${Math.max(10,z*0.85)}px serif`;c.textAlign='center';
    c.fillStyle='#fffdf2e6';const tw=c.measureText(a.bubble).width+6;
    c.beginPath();c.roundRect(sx-tw/2,sy-z*1.15,tw,z*0.95,4);c.fill();
    c.fillText(a.bubble,sx,sy-z*0.38); }
}
function resize(){ const r=canvas.parentElement.getBoundingClientRect();
  canvas.width=r.width;canvas.height=r.height; }
addEventListener('resize',resize);resize();
function screenToWorld(px,py){ return {x:cam.x+(px-canvas.width/2)/cam.zoom,y:cam.y+(py-canvas.height/2)/cam.zoom}; }
function draw(){
  const z=cam.zoom;
  ctx.fillStyle='#20301c';ctx.fillRect(0,0,canvas.width,canvas.height);
  const ox=canvas.width/2-cam.x*z, oy=canvas.height/2-cam.y*z;
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(terrainCanvas,ox,oy,W*z,H*z);
  // caminos sobre el terreno prerenderizado: capa ligera cada frame solo celdas visibles
  const x0=Math.max(0,Math.floor(cam.x-canvas.width/2/z)),x1=Math.min(W-1,Math.ceil(cam.x+canvas.width/2/z));
  const y0=Math.max(0,Math.floor(cam.y-canvas.height/2/z)),y1=Math.min(H-1,Math.ceil(cam.y+canvas.height/2/z));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){ const lvl=wearLevel(state.wear[idx(x,y)]);
    if(!lvl||state.terrain[idx(x,y)]===T.WATER)continue;
    ctx.fillStyle=['','#a98a5a','#9a958c','#c9c4b8'][lvl];
    const m=lvl===1?z*0.25:z*0.12;ctx.fillRect(ox+x*z+m,oy+y*z+m,z-2*m,z-2*m); }
  for(const b of state.buildings)drawBuilding(ctx,b,ox+b.x*z,oy+b.y*z,z);
  const sorted=[...state.agents].sort((a,b)=>a.y-b.y);
  for(const a of sorted)drawAgent(ctx,a,ox+a.x*z,oy+a.y*z,z);
  for(const b of state.bandits)drawAgent(ctx,b,ox+b.x*z,oy+b.y*z,z,true);
  // fantasma de colocación
  if(tool&&tool!=='demolish'&&hover){ const def=BUILDINGS[tool];
    const gx=Math.floor(hover.x-def.w/2+0.5),gy=Math.floor(hover.y-def.h/2+0.5);
    const chk=canPlace(state,tool,gx,gy);
    ctx.fillStyle=chk.ok?'#7fe07f66':'#e04a4a66';ctx.fillRect(ox+gx*z,oy+gy*z,def.w*z,def.h*z);
    ctx.strokeStyle=chk.ok?'#7fe07f':'#e04a4a';ctx.strokeRect(ox+gx*z,oy+gy*z,def.w*z,def.h*z); }
  if(tool==='demolish'&&hover){ctx.strokeStyle='#e04a4a';ctx.lineWidth=2;
    ctx.strokeRect(ox+Math.floor(hover.x)*z,oy+Math.floor(hover.y)*z,z,z);ctx.lineWidth=1;}
  // noche
  const t=state.time, night=t>0.8||t<0.2?0.42:t>0.68?0.22:t<0.3?0.18:0;
  if(night){ctx.fillStyle=`rgba(10,14,44,${night})`;ctx.fillRect(0,0,canvas.width,canvas.height);}
  if(state.events.drought>0){ctx.fillStyle='rgba(230,180,80,0.10)';ctx.fillRect(0,0,canvas.width,canvas.height);}
}

// ---------- UI ----------
const $=id=>document.getElementById(id);
const RES=[['wood','🪵'],['stone','🪨'],['food','🍞'],['pelts','🐑'],['gold','🪙']];
function refreshHUD(){
  const r=state.resources;
  $('resources').innerHTML=RES.map(([k,i])=>`<b title="${k}">${i} ${Math.floor(r[k])}</b>`).join('')
    +`<b title="Población">👥 ${population(state)}</b><b title="Moral media">😊 ${avgMorale(state)}</b>`
    +`<b title="Capacidad">📦 ${storageCap(state)}</b>`;
  const d=dateOf(state);
  $('datebox').textContent=`Día ${d.day} · ${d.season} · Año ${d.year}${state.events.drought>0?' · ☀️ sequía':''}${state.bandits.length?' · 🏴‍☠️ ¡incursión!':''}`;
  $('tab-market').hidden=!state.market;
  if(state.market&&tab!=='market')$('tab-market').textContent=`🛒 Mercado (${state.market.offers.length})`;
}
function costText(def){ return Object.entries(def.cost).map(([k,v])=>`${{wood:'🪵',stone:'🪨',gold:'🪙',food:'🍞'}[k]}${v}`).join(' '); }
function refreshBuildBar(){
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
  const box=$('buildings');box.innerHTML='';
  if(tab==='demolish'){box.innerHTML='<div class="build">🧨 <b>Demoler</b><small>Toca un edificio para derribarlo. Recuperas algo de madera.</small></div>';return;}
  const types=Object.entries(BUILDINGS).filter(([,d])=>tab==='market'?d.market&&state.marketUnlocked[Object.keys(BUILDINGS).find(k=>BUILDINGS[k]===d)]:d.tier===Number(tab));
  for(const [type,def] of types){
    const locked=!def.market&&!tierUnlocked(state,def.tier);
    const btn=document.createElement('button');btn.className='build'+(tool===type?' on':'');
    btn.disabled=locked;
    btn.innerHTML=`${def.icon} <b>${def.name}</b><small>${locked?(def.tier===2?'🔒 10 aldeanos':'🔒 20 aldeanos o 1ª incursión'):def.desc}</small><small class="cost">${costText(def)}</small>`;
    btn.onclick=()=>{AudioSys.init();AudioSys.click();tool=tool===type?null:type;refreshBuildBar();};
    box.appendChild(btn);
  }
  if(tab==='market'){
    const div=document.createElement('div');div.className='trade';
    div.innerHTML=`<button data-trade="wood">Vender 40🪵</button><button data-trade="food">Vender 40🍞</button>
      <button data-trade="pelts">Vender 10🐑</button><button data-trade="buyfood">Comprar comida 30🪙</button>`;
    div.querySelectorAll('button').forEach(b=>b.onclick=()=>{const r=trade(state,b.dataset.trade);
      if(r.ok)AudioSys.coin();else showBanner(r.why);refreshHUD();});
    box.appendChild(div);
  }
}
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>{
  tab=b.dataset.tab;tool=tab==='demolish'?'demolish':null;AudioSys.click();refreshBuildBar();});
document.querySelectorAll('[data-speed]').forEach(b=>b.onclick=()=>{
  speed=Number(b.dataset.speed);AudioSys.click();
  document.querySelectorAll('[data-speed]').forEach(o=>o.classList.toggle('on',o===b));});
function showBanner(msg,ms=3200){ const el=$('banner');el.textContent=msg;el.hidden=false;
  clearTimeout(bannerTimer);bannerTimer=setTimeout(()=>el.hidden=true,ms); }
function openPanel(html){$('panel-content').innerHTML=html;$('panel').hidden=false;}
$('panel-close').onclick=()=>$('panel').hidden=true;
$('btn-policies').onclick=()=>{ AudioSys.click();
  openPanel('<h2>📜 Políticas</h2><p>Toda política da algo y quita algo. Como la vida.</p>'+
    Object.entries(POLICIES).map(([k,p])=>`<div class="policy"><b>${p.name}</b>
      <div class="pro">✓ ${p.pro}</div><div class="con">✗ ${p.con}</div>
      <button data-policy="${k}">${state.policies[k]?'Desactivar':'Activar'}</button>
      ${state.policies[k]?' <b>ACTIVA</b>':''}</div>`).join(''));
  document.querySelectorAll('[data-policy]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.policy;state.policies[k]=!state.policies[k];
    state.log.push({day:Math.floor(state.day),msg:`📜 Política ${state.policies[k]?'activada':'desactivada'}: ${POLICIES[k].name}.`});
    AudioSys.policy();$('btn-policies').click();});
};
$('btn-log').onclick=()=>{ AudioSys.click();
  openPanel('<h2>🗞️ Registro de la aldea</h2>'+[...state.log].reverse().slice(0,120)
    .map(e=>`<div class="logline"><span>Día ${e.day+1}</span> ${e.msg}</div>`).join('')); };
$('btn-help').onclick=()=>{ AudioSys.click();
  openPanel(`<h2>❓ Cómo se juega</h2>
  <p>Eres un dios menor con buen gusto urbanístico. <b>No controlas aldeanos</b>: colocas edificios, eliges políticas y aprovechas el mercado. Ellos comen, duermen, trabajan, se enamoran de la rutina y a veces mueren.</p>
  <p>🖱️ Arrastra para moverte, rueda o pellizca para zoom, WASD/flechas también. Elige un edificio abajo y toca el mapa para construirlo; los aldeanos lo levantarán.</p>
  <p>🏠 Sin casas, los inmigrantes montan tiendas. 🌾 Sin comida, hambre. 🧱 La empalizada y la torre llegan en Tier 3. 🛒 Cada 10 días, mercado con edificios temporales.</p>
  <p>Los caminos aparecen solos donde la gente camina. No hay victoria: hay una aldea que prospera o colapsa.</p>`); };
$('btn-save').onclick=()=>{localStorage.setItem('medieval-godsim-save',serialize(state));showBanner('💾 Aldea guardada');AudioSys.coin();};
$('btn-load').onclick=()=>{const j=localStorage.getItem('medieval-godsim-save');
  if(!j){showBanner('No hay partida guardada');return;}
  state=deserialize(j);cam.x=state.center.x;cam.y=state.center.y;renderTerrain();refreshHUD();refreshBuildBar();
  showBanner('📂 Aldea cargada');};
$('btn-new').onclick=()=>{ if(confirm('¿Nueva aldea? Se pierde la actual si no la guardas.')){
  state=createGame(Math.floor(Math.random()*1e9));cam={x:state.center.x,y:state.center.y,zoom:14};
  tool=null;renderTerrain();refreshHUD();refreshBuildBar();showBanner('🌱 Una nueva aldea despierta');} };

// ---------- Entrada ----------
function pointerPos(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
canvas.addEventListener('pointerdown',e=>{AudioSys.init();canvas.setPointerCapture(e.pointerId);
  drag={...pointerPos(e),camX:cam.x,camY:cam.y,moved:false};});
canvas.addEventListener('pointermove',e=>{ const p=pointerPos(e);hover=screenToWorld(p.x,p.y);
  if(drag){const dx=p.x-drag.x,dy=p.y-drag.y;
    if(Math.hypot(dx,dy)>6)drag.moved=true;
    if(drag.moved){cam.x=drag.camX-dx/cam.zoom;cam.y=drag.camY-dy/cam.zoom;}}
  updateTooltip(p);
});
canvas.addEventListener('pointerup',e=>{ const p=pointerPos(e),w=screenToWorld(p.x,p.y);
  if(drag&&!drag.moved){
    if(tool==='demolish'){const r=demolishAt(state,Math.floor(w.x),Math.floor(w.y));
      if(r.ok)AudioSys.place();else showBanner(r.why);refreshHUD();}
    else if(tool){const def=BUILDINGS[tool];
      const gx=Math.floor(w.x-def.w/2+0.5),gy=Math.floor(w.y-def.h/2+0.5);
      const r=placeBuilding(state,tool,gx,gy);
      if(r.ok){AudioSys.place();refreshHUD();}else showBanner('⚠️ '+r.why);}
  }
  drag=null;});
canvas.addEventListener('wheel',e=>{e.preventDefault();
  cam.zoom=Math.max(4,Math.min(42,cam.zoom*(e.deltaY<0?1.14:0.88)));},{passive:false});
let pinch=null;
canvas.addEventListener('touchmove',e=>{ if(e.touches.length===2){e.preventDefault();
  const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
  if(pinch)cam.zoom=Math.max(4,Math.min(42,cam.zoom*d/pinch)); pinch=d;}},{passive:false});
canvas.addEventListener('touchend',()=>pinch=null);
addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());
  if(e.code==='Space'){e.preventDefault();speed=speed===0?1:0;
    document.querySelectorAll('[data-speed]').forEach(o=>o.classList.toggle('on',Number(o.dataset.speed)===speed));}});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
function updateTooltip(p){
  const tip=$('tooltip'); if(!hover||drag?.moved){tip.hidden=true;return;}
  const gx=Math.floor(hover.x),gy=Math.floor(hover.y);
  if(gx<0||gy<0||gx>=W||gy>=H){tip.hidden=true;return;}
  const b=state.buildings.find(o=>gx>=o.x&&gx<o.x+BUILDINGS[o.type].w&&gy>=o.y&&gy<o.y+BUILDINGS[o.type].h);
  const a=state.agents.find(o=>Math.hypot(o.x-hover.x,o.y-hover.y)<0.7);
  let html='';
  if(a)html=`<b>${a.name}</b>, ${Math.floor(a.age)} años<br>${a.state} · ❤️${Math.round(a.health)} 🍞${Math.round(a.hunger)} 💤${Math.round(a.energy)} 😊${Math.round(a.morale)}${a.sick>0?' · 🤒 enfermo':''}${a.tent?' · ⛺ sin casa':''}`;
  else if(b){const def=BUILDINGS[b.type];
    html=`<b>${def.icon} ${def.name}</b>${b.built?'':' (en obra '+Math.round(b.progress*100)+'%)'}<br>${def.desc}`
      +(def.jobs?`<br>Trabajadores: ${b.workers.length}/${def.jobs}`:'')
      +(b.type==='house'?`<br>Ocupantes: ${state.agents.filter(o=>o.home===b.id).length}/4`:'');}
  else{const t=state.terrain[idx(gx,gy)],lvl=wearLevel(state.wear[idx(gx,gy)]);
    html=`${['Pradera','Agua','Bosque','Tierra fértil','Roca'][t]}${lvl?` · ${WEAR_NAMES[lvl]}`:''}`;}
  tip.innerHTML=html;tip.hidden=false;
  tip.style.left=Math.min(canvas.width-270,p.x+14)+'px';tip.style.top=(p.y+14)+'px';
}
// ---------- Bucle ----------
renderTerrain();refreshHUD();refreshBuildBar();
let last=performance.now(),hudTimer=0;
function frame(now){
  const dtReal=Math.min(0.1,(now-last)/1000);last=now;
  const pan=34/cam.zoom*dtReal*8;
  if(keys.has('w')||keys.has('arrowup'))cam.y-=pan;
  if(keys.has('s')||keys.has('arrowdown'))cam.y+=pan;
  if(keys.has('a')||keys.has('arrowleft'))cam.x-=pan;
  if(keys.has('d')||keys.has('arrowright'))cam.x+=pan;
  cam.x=Math.max(0,Math.min(W,cam.x));cam.y=Math.max(0,Math.min(H,cam.y));
  if(speed>0)step(state,dtReal/DAY_SECONDS*speed);
  AudioSys.music();
  draw();
  hudTimer-=dtReal;
  if(hudTimer<=0){hudTimer=0.4;refreshHUD();
    if(state.log.length>lastLogLen){ const fresh=state.log.slice(lastLogLen);lastLogLen=state.log.length;
      const important=fresh.find(e=>/Incursión|mercado|Sequía|enfermado|Fiesta/.test(e.msg));
      if(important){showBanner(important.msg,4200);
        if(/Incursión|enfermado/.test(important.msg))AudioSys.bell();
        if(/mercado/.test(important.msg)){AudioSys.coin();refreshBuildBar();}}
    }
    if(state.market)refreshBuildBar();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
