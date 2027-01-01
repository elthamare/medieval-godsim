import {W,H,T,BUILDINGS,POLICIES,createGame,step,canPlace,placeBuilding,demolishAt,serialize,deserialize,
  population,avgMorale,dateOf,storageCap,tierUnlocked,trade,wearLevel,WEAR_NAMES,idx} from './sim.js?v=4';
import {ATLAS_META,ATLAS_PNG} from './atlas.js?v=4';

const canvas=document.getElementById('game'), ctx=canvas.getContext('2d');
ctx.imageSmoothingEnabled=false;
let state=createGame(Math.floor(Math.random()*1e9));
let cam={x:state.center.x,y:state.center.y,zoom:15}; // px por celda
let speed=1, tool=null, tab='1', hover=null, drag=null, keys=new Set();
let terrainCanvas=null, decoCanvas=null, wearCanvas=null, wearTimer=0, lastLogLen=0, bannerTimer=0;
let pending=null;          // ubicación elegida a la espera de validación
let validCells=null, validSig=''; // celdas donde cabe el edificio elegido (verde suave)
const DAY_SECONDS=18, CELL_PX=16; // buffer lógico del terreno/caminos

// ---------- Atlas Kenney (CC0) ----------
const atlasImg=new Image(); let atlasReady=false;
atlasImg.onload=()=>{atlasReady=true;renderTerrain();renderWear();};
atlasImg.src='data:image/png;base64,'+ATLAS_PNG;
function spr(c,name,x,y,w,h){
  const m=ATLAS_META[name]; if(!m||!atlasReady)return false;
  c.drawImage(atlasImg,m[0],m[1],m[2],m[3],x,y,w,h); return true;
}
// Dibuja el sprite entero con su proporción original (contain), anclado por
// su base en (cx,bottomY): nunca estirado ni recortado por la huella.
function sprFit(c,name,cx,bottomY,maxW,maxH){
  const m=ATLAS_META[name]; if(!m||!atlasReady)return false;
  const scale=Math.min(maxW/m[2],maxH/m[3]), w=m[2]*scale, h=m[3]*scale;
  c.drawImage(atlasImg,m[0],m[1],m[2],m[3],cx-w/2,bottomY-h,w,h); return true;
}
function blob(c,cx,cy,r,color,alpha=1){
  const g=c.createRadialGradient(cx,cy,r*0.2,cx,cy,r);
  g.addColorStop(0,color.replace('A',alpha)); g.addColorStop(1,color.replace('A',0));
  c.fillStyle=g;c.beginPath();c.arc(cx,cy,r,0,7);c.fill();
}
// hash determinista por celda para textura estable
function hash(x,y,k=0){ let n=(x*374761393+y*668265263+k*974634211)>>>0;
  n=(n^(n>>13))*1274126177>>>0; return ((n^(n>>16))>>>0)/4294967295; }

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

// ---------- Terreno con tiles Kenney + textura ----------
function renderTerrain(){
  // Suelo continuo: base única + manchas grandes irregulares que cruzan
  // celdas. Nada de tiles alternados por celda (eso creaba el damero).
  terrainCanvas=document.createElement('canvas');
  terrainCanvas.width=W*CELL_PX;terrainCanvas.height=H*CELL_PX;
  const c=terrainCanvas.getContext('2d');c.imageSmoothingEnabled=true;
  c.fillStyle='#77ac55';c.fillRect(0,0,terrainCanvas.width,terrainCanvas.height);
  const greens=['rgba(96,150,70,A)','rgba(128,178,88,A)','rgba(140,182,96,A)','rgba(104,158,76,A)','rgba(150,186,104,A)'];
  for(let gy=0;gy<18;gy++)for(let gx=0;gx<18;gx++){
    const cx=(gx*6+hash(gx,gy,31)*5)*CELL_PX, cy=(gy*6+hash(gy,gx,31)*5)*CELL_PX;
    blob(c,cx,cy,CELL_PX*(3.5+hash(gx,gy,32)*4.5),greens[Math.floor(hash(gx,gy,33)*greens.length)],0.5);
  }
  // motas finas de hierba, flores y calvas repartidas sin retícula
  for(let k=0;k<5200;k++){
    const x=hash(k,7,41)*W*CELL_PX, y=hash(7,k,41)*H*CELL_PX, r=hash(k,k,42);
    c.fillStyle=r<0.72?'rgba(58,108,46,0.4)':r<0.9?'rgba(168,206,120,0.4)':r<0.96?'rgba(242,230,162,0.8)':'rgba(232,139,176,0.8)';
    c.fillRect(x,y,r<0.9?1.6:2.4,r<0.72?3:2.2);
  }
  // Biomas como manchas fundidas sobre la base
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const t=state.terrain[idx(x,y)],cx=(x+0.5)*CELL_PX,cy=(y+0.5)*CELL_PX;
    if(t===T.FERTILE)blob(c,cx,cy,CELL_PX*1.05,'rgba(198,204,106,A)',0.42);
    else if(t===T.FOREST)blob(c,cx,cy,CELL_PX*1.0,'rgba(74,116,62,A)',0.4);
    else if(t===T.ROCK)blob(c,cx,cy,CELL_PX*0.95,'rgba(156,150,140,A)',0.42);
  }
  // Agua continua con orilla de arena fundida
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    if(state.terrain[idx(x,y)]!==T.WATER)continue;
    const px=x*CELL_PX,py=y*CELL_PX;
    c.fillStyle='#4a92c2';c.fillRect(px-1,py-1,CELL_PX+2,CELL_PX+2);
    blob(c,px+CELL_PX/2,py+CELL_PX/2,CELL_PX*0.95,'rgba(96,168,214,A)',0.55);
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy;
      if(nx<0||ny<0||nx>=W||ny>=H||state.terrain[idx(nx,ny)]===T.WATER)continue;
      blob(c,px+CELL_PX/2+dx*CELL_PX*0.62,py+CELL_PX/2+dy*CELL_PX*0.62,CELL_PX*0.62,'rgba(228,210,158,A)',0.8);
    }
    if(hash(x,y,17)<0.35){c.fillStyle='rgba(255,255,255,0.4)';
      c.fillRect(px+3+hash(x,y,18)*9,py+4+hash(y,x,18)*8,4,1.4);}
  }
  // Decoración en lienzo aparte: el tinte de colocación no tiñe sprites.
  decoCanvas=document.createElement('canvas');
  decoCanvas.width=W*CELL_PX;decoCanvas.height=H*CELL_PX;
  const d=decoCanvas.getContext('2d');d.imageSmoothingEnabled=false;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const t=state.terrain[idx(x,y)],px=x*CELL_PX,py=y*CELL_PX;
    if(t===T.FOREST){
      // Densidad irregular con claros: ruido de baja frecuencia, no retícula.
      const density=hash(Math.floor(x/4),Math.floor(y/4),61)*0.6+hash(x,y,62)*0.4;
      if(density<0.24)continue; // claro
      const jx=(hash(x,y,8)-0.5)*CELL_PX*1.05, jy=(hash(y,x,8)-0.5)*CELL_PX*0.8;
      const sc=0.8+hash(x,y,9)*0.75, kind=hash(x,y,11);
      if(kind<0.78)sprFit(d,'tree'+Math.floor(hash(x,y,10)*4),px+CELL_PX/2+jx,py+CELL_PX*1.02+jy,CELL_PX*1.55*sc,CELL_PX*1.55*sc);
      else sprFit(d,kind<0.9?'bush':'berrybush',px+CELL_PX/2+jx,py+CELL_PX*0.95+jy,CELL_PX*1.3*sc,CELL_PX*1.3*sc);
      if(hash(x,y,14)<0.3)sprFit(d,'bush',px+CELL_PX*(0.1+hash(x,y,15)*0.8),py+CELL_PX*1.05,CELL_PX*0.85,CELL_PX*0.85);
    }else if(t===T.ROCK){
      const sc=0.85+hash(x,y,12)*0.5;
      sprFit(d,['rock0','rock1','rock2','ore'][Math.floor(hash(x,y,13)*4)],
        px+CELL_PX/2+(hash(x,y,15)-0.5)*7,py+CELL_PX*0.98,CELL_PX*1.3*sc,CELL_PX*1.15*sc);
    }else if(t===T.GRASS&&hash(x,y,71)<0.05){
      sprFit(d,'bush',px+CELL_PX/2+(hash(x,y,72)-0.5)*8,py+CELL_PX,CELL_PX*0.9,CELL_PX*0.9);
    }
  }
}

// ---------- Caminos emergentes con desgaste y bordes emborronados ----------
// Cada celda desgastada se pinta como manchas blandas que se funden con las
// vecinas también pisadas: hierba rala -> tierra -> grava -> calzada.
const WEAR_STYLE=[
  null,
  {core:'rgba(168,138,88,',speck:['#8a6f42','#c2a468','#6f9c43'],r:0.34},   // sendero
  {core:'rgba(150,142,128,',speck:['#7d7668','#b5ad9c','#8a6f42'],r:0.44}, // grava
  {core:'rgba(192,186,172,',speck:['#98917e','#d8d2c2','#7d7668'],r:0.5},  // calzada
];
function renderWear(){
  if(!wearCanvas){wearCanvas=document.createElement('canvas');
    wearCanvas.width=W*CELL_PX;wearCanvas.height=H*CELL_PX;}
  const c=wearCanvas.getContext('2d');
  c.clearRect(0,0,wearCanvas.width,wearCanvas.height);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const v=state.wear[idx(x,y)],lvl=wearLevel(v);
    if(!lvl||state.terrain[idx(x,y)]===T.WATER)continue;
    const st=WEAR_STYLE[lvl],cx=(x+0.5)*CELL_PX,cy=(y+0.5)*CELL_PX;
    const strength=Math.min(1,0.35+v/70);
    // mancha central blanda + brazos hacia vecinos pisados (borde emborronado)
    const blob=(bx,by,r,alpha)=>{
      const g=c.createRadialGradient(bx,by,r*0.25,bx,by,r);
      g.addColorStop(0,st.core+(alpha*strength)+')');
      g.addColorStop(0.75,st.core+(alpha*strength*0.55)+')');
      g.addColorStop(1,st.core+'0)');
      c.fillStyle=g;c.beginPath();c.arc(bx,by,r,0,7);c.fill();};
    blob(cx+(hash(x,y,21)-0.5)*3,cy+(hash(y,x,21)-0.5)*3,CELL_PX*st.r*1.5,0.95);
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
      const nx=x+dx,ny=y+dy;
      if(nx<0||ny<0||nx>=W||ny>=H)continue;
      if(wearLevel(state.wear[idx(nx,ny)])>0&&state.terrain[idx(nx,ny)]!==T.WATER)
        blob(cx+dx*CELL_PX*0.42,cy+dy*CELL_PX*0.42,CELL_PX*st.r*1.25,0.8);
    }
    // piedras, matas y desgaste fino
    const n=3+lvl*3;
    for(let k=0;k<n;k++){
      c.fillStyle=st.speck[Math.floor(hash(x,y,30+k)*st.speck.length)];
      const sx=cx+(hash(x,y,40+k)-0.5)*CELL_PX*0.95, sy=cy+(hash(y,x,40+k)-0.5)*CELL_PX*0.95;
      c.fillRect(sx,sy,lvl===3?2.4:1.6,lvl===3?1.8:1.3);
    }
    if(lvl===3){ // juntas de losas
      c.strokeStyle='rgba(110,104,92,0.5)';c.lineWidth=1;
      c.beginPath();c.moveTo(cx-CELL_PX*0.32,cy+(hash(x,y,55)-0.5)*4);
      c.lineTo(cx+CELL_PX*0.32,cy+(hash(y,x,55)-0.5)*4);c.stroke();
    }
  }
}

// ---------- Edificios con sprites Kenney ----------
const BUILD_SPRITE={house:['house0','house1','house2','house3'],warehouse:['warehouse'],
  lumber:['lumber'],hunter:['hunter'],inn:['inn'],hall:['hall'],healer:['healer'],
  tower:['tower'],barracks:['barracks'],mill:['mill'],corral:[],farm:[],barley:[],
  orchard:[],quarry:[],dock:[],well:[],wall:[]};
function fieldTexture(c,b,sx,sy,z,kind){
  const def=BUILDINGS[b.type],w=def.w*z,h=def.h*z;
  c.fillStyle=kind==='barley'?'#c9b458':kind==='orchard'?'#7fae50':'#d9b84a';
  c.fillRect(sx+2,sy+2,w-4,h-4);
  c.strokeStyle='rgba(120,90,30,0.55)';c.lineWidth=Math.max(1,z*0.08);
  for(let i=1;i<def.h*2;i++){c.beginPath();c.moveTo(sx+3,sy+h*i/(def.h*2));c.lineTo(sx+w-3,sy+h*i/(def.h*2));c.stroke();}
  // espigas / frutos
  for(let gy=0;gy<def.h*2;gy++)for(let gx=0;gx<def.w*2;gx++){
    const hx=sx+(gx+0.5)*w/(def.w*2)+(hash(b.x+gx,b.y+gy,3)-0.5)*z*0.3;
    const hy=sy+(gy+0.5)*h/(def.h*2);
    if(kind==='orchard'){ if(hash(gx,gy,b.id)>0.45)sprFit(c,'berrybush',hx,hy+z*0.42,z*0.95,z*0.85); }
    else { c.fillStyle=kind==='barley'?'#e8d488':'#f0d070';
      c.fillRect(hx-1,hy-z*0.22,2,z*0.4); }
  }
  c.strokeStyle='rgba(90,64,32,0.8)';c.lineWidth=Math.max(1.5,z*0.12);
  c.strokeRect(sx+2,sy+2,w-4,h-4);
}
function drawBuilding(c,b,sx,sy,z,ghost=false){
  const def=BUILDINGS[b.type],w=def.w*z,h=def.h*z;
  c.save();
  if(ghost)c.globalAlpha=0.85; else if(!b.built)c.globalAlpha=0.6;
  c.fillStyle='rgba(0,0,0,0.22)';
  c.beginPath();c.ellipse(sx+w/2,sy+h-z*0.18,w*0.46,z*0.3,0,0,7);c.fill();
  const names=BUILD_SPRITE[b.type]||[];
  if(b.type==='farm'||b.type==='barley'||b.type==='orchard')fieldTexture(c,b,sx,sy,z,b.type);
  else if(b.type==='corral'){
    c.fillStyle='rgba(169,196,106,0.75)';c.fillRect(sx+2,sy+2,w-4,h-4);
    c.strokeStyle='#7a5c38';c.lineWidth=Math.max(2,z*0.16);c.strokeRect(sx+3,sy+3,w-6,h-6);
    for(let i=0;i<3;i++){const hx=sx+w*(0.25+0.25*i),hy=sy+h*(0.35+0.18*((i+b.id)%3));
      c.fillStyle='#f4f1e6';c.beginPath();c.ellipse(hx,hy,z*0.34,z*0.24,0,0,7);c.fill();
      c.fillStyle='#4a4038';c.fillRect(hx+z*0.26,hy-z*0.1,z*0.16,z*0.18);}
  }
  else if(b.type==='dock'){
    // tablones Kenney sobre el agua + postes
    for(let i=0;i<def.w;i++)spr(c,'woodfloor',sx+i*z,sy+z*0.15,z,z*1.5);
    c.fillStyle='#5d4423';
    for(const fx of [0.08,0.5,0.92])c.fillRect(sx+w*fx,sy+h-z*0.3,z*0.16,z*0.34);
    sprFit(c,'log',sx+w*0.68,sy+z*1.05,z*1.1,z*0.8);
  }
  else if(b.type==='well'){
    sprFit(c,'rock1',sx+w/2,sy+h*0.98,w*0.95,h*0.9);
    c.fillStyle='#2e6f9e';c.beginPath();c.ellipse(sx+w/2,sy+h*0.52,w*0.26,h*0.17,0,0,7);c.fill();
    c.strokeStyle='#7a5c38';c.lineWidth=Math.max(2,z*0.14);
    c.beginPath();c.moveTo(sx+w*0.18,sy+h*0.75);c.lineTo(sx+w*0.18,sy+h*0.18);
    c.moveTo(sx+w*0.82,sy+h*0.75);c.lineTo(sx+w*0.82,sy+h*0.18);
    c.moveTo(sx+w*0.1,sy+h*0.16);c.lineTo(sx+w*0.9,sy+h*0.16);c.stroke();
  }
  else if(b.type==='wall'){
    c.fillStyle='#8a6a42';
    for(let i=0;i<3;i++){c.fillRect(sx+z*(0.08+i*0.32),sy+z*0.12,z*0.24,z*0.8);
      c.beginPath();c.moveTo(sx+z*(0.08+i*0.32),sy+z*0.12);
      c.lineTo(sx+z*(0.2+i*0.32),sy-z*0.06);c.lineTo(sx+z*(0.32+i*0.32),sy+z*0.12);c.fill();}
    c.fillStyle='#6e5230';c.fillRect(sx,sy+z*0.42,z,z*0.14);
  }
  else if(b.type==='quarry'){
    sprFit(c,'ore',sx+w*0.42,sy+h*0.95,w*0.8,h*0.85); sprFit(c,'rock2',sx+w*0.72,sy+h*0.98,w*0.55,h*0.5);
  }
  else if(names.length){
    const name=names[Math.abs(b.id)%names.length];
    // Edificio entero y proporcionado, anclado a la base de su huella;
    // puede sobresalir un poco por arriba (tejado), nunca recortarse.
    sprFit(c,name,sx+w/2,sy+h-z*0.08,w*0.98,h*1.08);
    if(b.type==='mill'){ // aspas girando
      const frame=Math.floor(performance.now()/420+b.id)%3;
      const bs=z*2.5;
      spr(c,'blades'+frame,sx+w/2-bs/2,sy-h*0.55,bs,bs);
    }
    if(b.type==='inn'){c.fillStyle='#ffe9a8';
      c.fillRect(sx+w*0.24,sy+h*0.52,Math.max(2,z*0.2),Math.max(2,z*0.2));
      c.fillRect(sx+w*0.68,sy+h*0.52,Math.max(2,z*0.2),Math.max(2,z*0.2));}
  }
  if(!b.built&&!ghost){
    c.globalAlpha=1;const bh=Math.max(4,z*0.24);
    c.fillStyle='rgba(0,0,0,0.65)';c.fillRect(sx,sy+h+2,w,bh);
    c.fillStyle='#e8c877';c.fillRect(sx,sy+h+2,w*Math.min(1,b.progress),bh);
    c.strokeStyle='rgba(122,92,56,0.9)';c.lineWidth=Math.max(1.5,z*0.1);
    c.strokeRect(sx+2,sy+2,w-4,h-4);
  }
  c.restore();
}
function drawAgent(c,a,sx,sy,z,isBandit=false,seenBubbles=null){
  const moving=a.path&&a.pathI<a.path.length;
  const bob=moving?Math.abs(Math.sin(a.phase))*z*0.07:0;
  const workRock=a.atWork&&a.state==='working'?Math.sin(performance.now()/180+a.id)*z*0.05:0;
  c.fillStyle='rgba(0,0,0,0.3)';
  c.beginPath();c.ellipse(sx,sy+z*0.4,z*0.34,z*0.13,0,0,7);c.fill();
  if(a.tent&&a.state==='resting')sprFit(c,'tent',sx,sy+z*0.42,z*2.1,z*1.9);
  const size=z*(a.age<14?1.7:2.35); // legible frente a edificios de 3 celdas
  const name=isBandit?'bandit':(a.role==='barracks'?'militia':'villager'+((a.sprite||0)%12));
  c.save();
  if((a.face||1)<0){c.translate(sx,0);c.scale(-1,1);c.translate(-sx,0);}
  const ok=sprFit(c,name,sx+workRock,sy+z*0.38-bob,size*0.72,size);
  c.restore();
  if(!ok){c.fillStyle=a.color||'#b8a888';c.fillRect(sx-z*0.2,sy-z*0.5,z*0.4,z*0.6);}
  if(a.bubble&&z>=8){
    // Icono pequeño sobre la cabeza y sin duplicados apilados de vecinos.
    const key=a.bubble+'|'+Math.round(a.x/1.6)+'|'+Math.round(a.y/1.6);
    if(seenBubbles){ if(seenBubbles.has(key))return; seenBubbles.add(key); }
    const fs=Math.max(9,Math.min(13,z*0.5));
    c.font=`${fs}px serif`;c.textAlign='center';
    const tw=c.measureText(a.bubble).width+6, bh=fs+5, by=sy+z*0.38-bob-size-bh-3;
    c.fillStyle='rgba(255,253,242,0.92)';
    c.beginPath();c.roundRect(sx-tw/2,by,tw,bh,5);c.fill();
    c.fillText(a.bubble,sx,by+bh-4);
  }
}
function resize(){ const r=canvas.parentElement.getBoundingClientRect();
  canvas.width=r.width;canvas.height=r.height; }
addEventListener('resize',resize);resize();
function screenToWorld(px,py){ return {x:cam.x+(px-canvas.width/2)/cam.zoom,y:cam.y+(py-canvas.height/2)/cam.zoom}; }

// ---------- Colocación en dos pasos ----------
function computeValidCells(force=false){
  if(!tool||tool==='demolish'){validCells=null;validSig='';return;}
  const sig=tool+'|'+state.buildings.length+'|'+Math.floor(state.resources.wood)+
    '|'+Math.floor(state.resources.stone)+'|'+Math.floor(state.resources.gold)+'|'+population(state);
  if(!force&&sig===validSig&&validCells)return;
  validSig=sig;
  validCells=new Set();
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)
    if(canPlace(state,tool,x,y).ok)validCells.add(idx(x,y));
}
function ghostOrigin(w){
  const def=BUILDINGS[tool];
  return {x:Math.round(w.x-def.w/2),y:Math.round(w.y-def.h/2)};
}
function setTool(t){
  tool=t; pending=null; computeValidCells(true); refreshBuildBar(); refreshConfirm();
  if(t&&t!=='demolish')showBanner(`🏗️ ${BUILDINGS[t].name}: toca una zona teñida de verde suave para elegir sitio y valida.`,3600);
}
function refreshConfirm(){
  const bar=document.getElementById('confirmbar');
  if(!pending){bar.hidden=true;return;}
  const def=BUILDINGS[pending.type],chk=canPlace(state,pending.type,pending.x,pending.y);
  bar.hidden=false;
  document.getElementById('confirm-text').textContent=chk.ok
    ?`¿Construir ${def.icon} ${def.name} aquí? (${costText(def)})`
    :`⚠️ Aquí no: ${chk.why}. Toca otra zona teñida de verde suave.`;
  document.getElementById('btn-confirm').disabled=!chk.ok;
}
document.getElementById('btn-confirm').onclick=()=>{
  if(!pending)return;
  const r=placeBuilding(state,pending.type,pending.x,pending.y);
  if(r.ok){AudioSys.place();showBanner(`🏗️ ${BUILDINGS[pending.type].name} en obra, justo donde validaste.`);
    pending=null;computeValidCells();refreshHUD();refreshConfirm();}
  else{showBanner('⚠️ '+r.why);refreshConfirm();}
};
document.getElementById('btn-cancel-place').onclick=()=>{pending=null;refreshConfirm();AudioSys.click();};

function draw(){
  const z=cam.zoom;
  ctx.fillStyle='#20301c';ctx.fillRect(0,0,canvas.width,canvas.height);
  const ox=canvas.width/2-cam.x*z, oy=canvas.height/2-cam.y*z;
  ctx.imageSmoothingEnabled=false;
  ctx.imageSmoothingEnabled=true;
  if(terrainCanvas)ctx.drawImage(terrainCanvas,ox,oy,W*z,H*z);
  if(wearCanvas)ctx.drawImage(wearCanvas,ox,oy,W*z,H*z);
  ctx.imageSmoothingEnabled=false;
  const x0=Math.max(0,Math.floor(cam.x-canvas.width/2/z)),x1=Math.min(W-1,Math.ceil(cam.x+canvas.width/2/z));
  const y0=Math.max(0,Math.floor(cam.y-canvas.height/2/z)),y1=Math.min(H-1,Math.ceil(cam.y+canvas.height/2/z));
  // Zonas donde se puede colocar: verde suave
  if(tool&&tool!=='demolish'&&validCells){
    // Verde suave pero claramente distinguible de la pradera, con rejilla.
    ctx.fillStyle='rgba(120,255,170,0.20)';
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)
      if(validCells.has(idx(x,y)))ctx.fillRect(ox+x*z,oy+y*z,z,z);
    if(z>=9){ctx.strokeStyle='rgba(235,255,240,0.22)';ctx.lineWidth=1;ctx.beginPath();
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(validCells.has(idx(x,y)))
        ctx.strokeRect(ox+x*z+0.5,oy+y*z+0.5,z-1,z-1);
      ctx.stroke();}
  }
  if(decoCanvas)ctx.drawImage(decoCanvas,ox,oy,W*z,H*z);
  const sortedB=[...state.buildings].sort((a,b)=>a.y-b.y);
  for(const b of sortedB)drawBuilding(ctx,b,ox+b.x*z,oy+b.y*z,z);
  const sorted=[...state.agents].sort((a,b)=>a.y-b.y);
  const seenBubbles=new Set();
  for(const a of sorted)drawAgent(ctx,a,ox+a.x*z,oy+a.y*z,z,false,seenBubbles);
  for(const b of state.bandits)drawAgent(ctx,b,ox+b.x*z,oy+b.y*z,z,true,seenBubbles);
  // Fantasma: sigue al dedo/ratón, o fijo donde se eligió a la espera de validar
  if(tool&&tool!=='demolish'){
    const pos=pending||(hover?{type:tool,...ghostOrigin(hover)}:null);
    if(pos){ const def=BUILDINGS[tool],chk=canPlace(state,tool,pos.x,pos.y);
      ctx.fillStyle=chk.ok?'rgba(110,230,120,0.22)':'rgba(224,74,74,0.28)';
      ctx.fillRect(ox+pos.x*z,oy+pos.y*z,def.w*z,def.h*z);
      ctx.strokeStyle=chk.ok?'rgba(190,255,205,0.75)':'rgba(255,190,190,0.8)';ctx.lineWidth=1;
      for(let gy=0;gy<def.h;gy++)for(let gx=0;gx<def.w;gx++)
        ctx.strokeRect(ox+(pos.x+gx)*z+0.5,oy+(pos.y+gy)*z+0.5,z-1,z-1);
      drawBuilding(ctx,{type:tool,x:pos.x,y:pos.y,built:true,progress:1,id:999},
                   ox+pos.x*z,oy+pos.y*z,z,true);
      ctx.strokeStyle=chk.ok?'#7fe07f':'#e04a4a';ctx.lineWidth=2;
      ctx.strokeRect(ox+pos.x*z,oy+pos.y*z,def.w*z,def.h*z);ctx.lineWidth=1;
      if(!chk.ok&&pending){ctx.fillStyle='#fff';ctx.font='bold 13px Georgia';ctx.textAlign='center';
        ctx.fillText('⚠️ '+chk.why,ox+(pos.x+def.w/2)*z,oy+pos.y*z-8);}
    }
  }
  if(tool==='demolish'&&hover){ctx.strokeStyle='#e04a4a';ctx.lineWidth=2;
    ctx.strokeRect(ox+Math.floor(hover.x)*z,oy+Math.floor(hover.y)*z,z,z);ctx.lineWidth=1;}
  const t=state.time, night=t>0.8||t<0.2?0.42:t>0.68?0.22:t<0.3?0.18:0;
  if(night){ctx.fillStyle=`rgba(10,14,44,${night})`;ctx.fillRect(0,0,canvas.width,canvas.height);
    // ventanas cálidas de noche
    ctx.fillStyle='rgba(255,200,110,0.85)';
    for(const b of state.buildings)if(b.built&&(b.type==='house'||b.type==='inn'))
      ctx.fillRect(ox+(b.x+BUILDINGS[b.type].w/2)*z-2,oy+(b.y+BUILDINGS[b.type].h*0.55)*z,4,4);}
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
  const types=Object.entries(BUILDINGS).filter(([k,d])=>tab==='market'?d.market&&state.marketUnlocked[k]:d.tier===Number(tab));
  for(const [type,def] of types){
    const locked=!def.market&&!tierUnlocked(state,def.tier);
    const btn=document.createElement('button');btn.className='build'+(tool===type?' on':'');
    btn.disabled=locked;
    btn.innerHTML=`${def.icon} <b>${def.name}</b><small>${locked?(def.tier===2?'🔒 10 aldeanos':'🔒 20 aldeanos o 1ª incursión'):def.desc}</small><small class="cost">${costText(def)}</small>`;
    btn.onclick=()=>{AudioSys.init();AudioSys.click();setTool(tool===type?null:type);};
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
  tab=b.dataset.tab;AudioSys.click();setTool(tab==='demolish'?'demolish':null);});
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
  <p>Eres un dios menor con buen gusto urbanístico. <b>No controlas aldeanos</b>: colocas edificios, eliges políticas y aprovechas el mercado. Ellos comen, duermen, trabajan en su puesto, se enamoran de la rutina y a veces mueren.</p>
  <p>🖱️ Arrastra para moverte, rueda o pellizca para zoom, WASD/flechas también. Elige un edificio abajo: se tiñe de verde suave donde cabe, toca el sitio exacto y <b>valida</b> para construirlo ahí.</p>
  <p>🏠 Sin casas, los inmigrantes montan tiendas. 🌾 Sin comida, hambre. 🌬️ El molino (Tier 2) mejora las granjas cercanas. 🧱 La empalizada y la torre llegan en Tier 3. 🛒 Cada 10 días, mercado con edificios temporales.</p>
  <p>Los caminos aparecen solos donde la gente camina: hierba pisada, tierra, grava y calzada. No hay victoria: hay una aldea que prospera o colapsa.</p>`); };
$('btn-save').onclick=()=>{localStorage.setItem('medieval-godsim-save',serialize(state));showBanner('💾 Aldea guardada');AudioSys.coin();};
$('btn-load').onclick=()=>{const j=localStorage.getItem('medieval-godsim-save');
  if(!j){showBanner('No hay partida guardada');return;}
  state=deserialize(j);cam.x=state.center.x;cam.y=state.center.y;
  pending=null;computeValidCells();renderTerrain();renderWear();refreshHUD();refreshBuildBar();refreshConfirm();
  showBanner('📂 Aldea cargada');};
$('btn-new').onclick=()=>{ if(confirm('¿Nueva aldea? Se pierde la actual si no la guardas.')){
  state=createGame(Math.floor(Math.random()*1e9));cam={x:state.center.x,y:state.center.y,zoom:15};
  pending=null;setTool(null);renderTerrain();renderWear();refreshHUD();refreshBuildBar();
  showBanner('🌱 Una nueva aldea despierta');} };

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
      if(r.ok){AudioSys.place();computeValidCells();}else showBanner(r.why);refreshHUD();}
    else if(tool){ // paso 1: elegir ubicación exacta; paso 2: validar en la barra
      const g=ghostOrigin(w);
      pending={type:tool,x:g.x,y:g.y};
      AudioSys.click();refreshConfirm();
      const chk=canPlace(state,tool,g.x,g.y);
      if(!chk.ok)showBanner('⚠️ '+chk.why+' — toca una zona verde.');
    }
  }
  drag=null;});
canvas.addEventListener('wheel',e=>{e.preventDefault();
  cam.zoom=Math.max(4,Math.min(48,cam.zoom*(e.deltaY<0?1.14:0.88)));},{passive:false});
let pinch=null;
canvas.addEventListener('touchmove',e=>{ if(e.touches.length===2){e.preventDefault();
  const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
  if(pinch)cam.zoom=Math.max(4,Math.min(48,cam.zoom*d/pinch)); pinch=d;}},{passive:false});
canvas.addEventListener('touchend',()=>pinch=null);
addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());
  if(e.code==='Space'){e.preventDefault();speed=speed===0?1:0;
    document.querySelectorAll('[data-speed]').forEach(o=>o.classList.toggle('on',Number(o.dataset.speed)===speed));}
  if(e.key==='Enter'&&pending&&!document.getElementById('btn-confirm').disabled)
    document.getElementById('btn-confirm').click();
  if(e.key==='Escape'){pending=null;setTool(null);}});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
const STATE_ES={working:'trabajando',eating:'comiendo',resting:'descansando',building:'construyendo',
  social:'de ocio',sick:'enfermo',fighting:'combatiendo',fleeing:'huyendo',idle:'sin tarea'};
function updateTooltip(p){
  const tip=$('tooltip'); if(!hover||drag?.moved||pending){tip.hidden=true;return;}
  const gx=Math.floor(hover.x),gy=Math.floor(hover.y);
  if(gx<0||gy<0||gx>=W||gy>=H){tip.hidden=true;return;}
  const b=state.buildings.find(o=>gx>=o.x&&gx<o.x+BUILDINGS[o.type].w&&gy>=o.y&&gy<o.y+BUILDINGS[o.type].h);
  const a=state.agents.find(o=>Math.hypot(o.x-hover.x,o.y-hover.y)<0.7);
  let html='';
  if(a)html=`<b>${a.name}</b>, ${Math.floor(a.age)} años<br>${STATE_ES[a.state]||a.state} · ❤️${Math.round(a.health)} 🍞${Math.round(a.hunger)} 💤${Math.round(a.energy)} 😊${Math.round(a.morale)}${a.sick>0?' · 🤒 enfermo':''}${a.tent?' · ⛺ sin casa':''}`;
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
renderTerrain();renderWear();refreshHUD();refreshBuildBar();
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
  wearTimer-=dtReal;
  if(wearTimer<=0){wearTimer=1.6;renderWear();}
  draw();
  hudTimer-=dtReal;
  if(hudTimer<=0){hudTimer=0.4;refreshHUD();
    if(tool&&tool!=='demolish'&&!pending)computeValidCells();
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
