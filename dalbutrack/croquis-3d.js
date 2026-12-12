'use strict';
(() => {
if(new URLSearchParams(location.search).get('embed')==='1')document.body.classList.add('croquis-embedded');
const WIDTH=4.2,LENGTH=8, ROWS=7, PLANTS=28, PER_GROUP=4, GROUPS=7, BLOCKS=4;
const ROW_GAP=.50, POSITION_GAP=.25;
const ROW_MARGIN=(WIDTH-(ROWS-1)*ROW_GAP)/2;
const PLANT_MARGIN=(LENGTH-(PLANTS-1)*POSITION_GAP)/2;
const INITIAL_YAW=-.45, INITIAL_PITCH=.77;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const groupOf=plant=>1+Math.floor((plant-1)/PER_GROUP);
const rowX=row=>-WIDTH/2+ROW_MARGIN+(row-1)*ROW_GAP;
const plantZ=plant=>-LENGTH/2+PLANT_MARGIN+(plant-1)*POSITION_GAP;
const tag=(which,n)=>which+String(n).padStart(2,'0');
const worldRows=Array.from({length:ROWS},(_,r)=>Array.from({length:PLANTS},(_,p)=>({row:r+1,plant:p+1,group:groupOf(p+1),x:rowX(r+1),z:plantZ(p+1)}))).flat();
function sceneBlocks(selected){
  if(selected)return [{block:selected,x:0,z:0}];
  // Separation here is purely for the on-screen arrangement, not a field measurement.
  return Array.from({length:BLOCKS},(_,i)=>({block:i+1,x:i%2===0?-2.68:2.68,z:i<2?-4.55:4.55}));
}
function rawProject(x,y,z,yaw,pitch){
  const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.sin(pitch),d=Math.cos(pitch);
  const depth=x*b+z*a;
  return {x:x*a-z*b,y:depth*c-y*d,depth};
}
function pointInPolygon(px,py,poly){
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>py)!==(b.y>py)&&px<(b.x-a.x)*(py-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
}
const geometry={WIDTH,LENGTH,ROWS,PLANTS,PER_GROUP,GROUPS,BLOCKS,ROW_GAP,POSITION_GAP,ROW_MARGIN,PLANT_MARGIN,groupOf,rowX,plantZ,tag,worldRows,sceneBlocks,rawProject,pointInPolygon};
if(typeof module!=='undefined'&&module.exports)module.exports=geometry;
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id);
const canvas=$('scene');
const ctx=canvas.getContext('2d');
const block=$('block'), row=$('row'), group=$('group'), plant=$('plant');
const positionKey=$('position-key'),positionInfo=$('position-info');
const state={block:0,row:0,group:0,plant:0,yaw:INITIAL_YAW,pitch:INITIAL_PITCH,zoom:1,pointers:new Map(),paused:false,moved:false,frame:0};
let spots=[],floors=[];
const opts=(el,max,prefix)=>{for(let n=1;n<=max;n++){const option=document.createElement('option');option.value=String(n);option.textContent=prefix==='B'?'B'+n:tag(prefix,n);el.append(option);}};
opts(block,BLOCKS,'B');opts(row,ROWS,'H');opts(group,GROUPS,'G');
function updatePlants(){
  const first=state.group?(state.group-1)*PER_GROUP+1:1,last=state.group?first+PER_GROUP-1:PLANTS;
  const current=+plant.value;
  if(plant.dataset.range===first+':'+last)return;
  plant.dataset.range=first+':'+last;
  const all=document.createElement('option');all.value='0';all.textContent='Todas las plantas';plant.replaceChildren(all);
  for(let n=first;n<=last;n++){const o=document.createElement('option');o.value=String(n);o.textContent=tag('P',n);plant.append(o);}
  plant.value=current>=first&&current<=last?String(current):'0';
}
function sync(){
  block.value=String(state.block);row.value=String(state.row);group.value=String(state.group);
  updatePlants();plant.value=String(state.plant);
  row.disabled=!state.block;group.disabled=!state.row;plant.disabled=!state.row;
  $('view-overall').setAttribute('aria-pressed',String(!state.block));
  $('view-top').setAttribute('aria-pressed',String(state.pitch>=Math.PI/2-.0001));
  $('stage-title').textContent=state.block?'Bloque B'+state.block:'Vista general';
  $('zoom-level').textContent=Math.round(state.zoom*100)+' %';
  if(!state.block){positionKey.textContent='B1–B4';positionInfo.textContent='4 bloques · 784 posiciones';}
  else{
    positionKey.textContent=['B'+state.block,state.row?tag('H',state.row):'',state.group?tag('G',state.group):'',state.plant?tag('P',state.plant):''].filter(Boolean).join(' · ');
    if(state.plant)positionInfo.textContent='Posición del croquis; material no asignado.';
    else if(state.group){const first=(state.group-1)*PER_GROUP+1;positionInfo.textContent='4 posiciones · '+tag('P',first)+' a '+tag('P',first+PER_GROUP-1);}
    else if(state.row)positionInfo.textContent='7 grupos de 4 · 28 posiciones';
    else positionInfo.textContent='7 hileras · 196 posiciones';
  }
  requestDraw();
}
function select(b,r=0,g=0,p=0){
  const old=state.block;
  state.block=b;state.row=b?r:0;state.group=b&&r?g:0;state.plant=b&&r?p:0;
  if(old!==b)state.zoom=1;
  sync();
}
block.addEventListener('change',()=>select(+block.value));row.addEventListener('change',()=>select(state.block,+row.value));
group.addEventListener('change',()=>select(state.block,state.row,+group.value));
plant.addEventListener('change',()=>{const p=+plant.value;select(state.block,state.row,p?groupOf(p):state.group,p);});
const minZoom=.70,maxZoom=3.2;
function zoom(f){state.zoom=clamp(state.zoom*f,minZoom,maxZoom);$('zoom-level').textContent=Math.round(state.zoom*100)+' %';requestDraw();}
function refreshCamera(){
  $('view-top').setAttribute('aria-pressed',String(state.pitch>=Math.PI/2-.0001));requestDraw();
}
function resetCamera(){state.yaw=INITIAL_YAW;state.pitch=INITIAL_PITCH;state.zoom=1;sync();}
$('zoom-in').addEventListener('click',()=>zoom(1.2));
$('zoom-out').addEventListener('click',()=>zoom(1/1.2));
$('view-overall').addEventListener('click',()=>{select(0);resetCamera();});
$('view-top').addEventListener('click',()=>{if(state.pitch>=Math.PI/2-.0001){state.pitch=INITIAL_PITCH;state.yaw=INITIAL_YAW;}else{state.pitch=Math.PI/2;state.yaw=0;}refreshCamera();});
$('reset').addEventListener('click',resetCamera);
if(!ctx){
  canvas.setAttribute('aria-label','Croquis no disponible en este navegador');
  $('scene-help').textContent='El dibujo no está disponible. Usá los selectores para recorrer el croquis.';
  for(const id of ['view-overall','view-top','reset','zoom-out','zoom-in'])if(id!=='view-overall')$(id).disabled=true;
}
function requestDraw(){if(ctx&&!state.frame)state.frame=requestAnimationFrame(draw);}
function path(points,close=false){
  ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);
  if(close)ctx.closePath();
}
function stroke(points,color,width=1){path(points);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
function roundRect(x,y,w,h,r){
  ctx.beginPath();
  if(typeof ctx.roundRect==='function')ctx.roundRect(x,y,w,h,r);
  else ctx.rect(x,y,w,h);
}
function label(point,name,small=false){
  ctx.font=(small?'700 10':'800 13')+'px system-ui,sans-serif';
  const width=ctx.measureText(name).width+(small?8:15),height=small?16:24;
  const x=clamp(point.x-width/2,4,Math.max(4,canvas.clientWidth-width-4));
  const y=clamp(point.y-height/2,4,Math.max(4,canvas.clientHeight-height-4));
  roundRect(x,y,width,height,small?4:8);ctx.fillStyle=small?'#eef6eeed':'#193c30f2';ctx.fill();
  ctx.fillStyle=small?'#28533c':'#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,x+width/2,y+height/2+.5);
}
function draw(){
  state.frame=0;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(w<10||h<10)return;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  const pw=Math.round(w*dpr),ph=Math.round(h*dpr);
  if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const bs=sceneBlocks(state.block);
  const raw=(x,y,z)=>rawProject(x,y,z,state.yaw,state.pitch);
  const v=[];
  for(const b of bs)for(const x of [-WIDTH/2,WIDTH/2])for(const z of [-LENGTH/2,LENGTH/2])for(const y of [0,1.03])v.push(raw(b.x+x,y,b.z+z));
  const x0=Math.min(...v.map(p=>p.x)),x1=Math.max(...v.map(p=>p.x)),y0=Math.min(...v.map(p=>p.y)),y1=Math.max(...v.map(p=>p.y));
  const space=w<460?25:43;
  const scale=Math.min((w-space*2)/(x1-x0),(h-space*2)/(y1-y0))*state.zoom;
  const project=(x,y,z)=>{const a=raw(x,y,z);return {x:w/2+(a.x-(x0+x1)/2)*scale,y:h/2+(a.y-(y0+y1)/2)*scale,depth:a.depth};};
  spots=[];floors=[];
  ctx.lineJoin='round';ctx.lineCap='round';
  for(const b of [...bs].sort((a,b)=>raw(a.x,0,a.z).depth-raw(b.x,0,b.z).depth)){
    const bp=(x,y,z)=>project(b.x+x,y,b.z+z);
    const base=[[-WIDTH/2,-LENGTH/2],[WIDTH/2,-LENGTH/2],[WIDTH/2,LENGTH/2],[-WIDTH/2,LENGTH/2]];
    const mapped=base.map(([x,z])=>bp(x,0,z));
    const shadow=mapped.map(p=>({x:p.x+Math.max(1,scale*.05),y:p.y+Math.max(3,scale*.08)}));
    path(shadow,true);ctx.fillStyle='#d0dcd1';ctx.fill();
    path(mapped,true);ctx.fillStyle='#e1eadb';ctx.fill();ctx.strokeStyle='#799985';ctx.lineWidth=1.3;ctx.stroke();
    floors.push({poly:mapped,block:b.block});
    // Ground group shading indicates segmentation only, not genotype or treatment.
    for(let g=1;g<=GROUPS;g++){
      const begin=plantZ((g-1)*PER_GROUP+1)-.10,end=plantZ(g*PER_GROUP)+.10;
      if(g%2===0){
        path([bp(-WIDTH/2+.12,0,begin),bp(WIDTH/2-.12,0,begin),bp(WIDTH/2-.12,0,end),bp(-WIDTH/2+.12,0,end)],true);
        ctx.fillStyle='#d5e1d2';ctx.fill();
      }
    }
    for(let r=1;r<=ROWS;r++){
      const x=rowX(r), highlight=state.block===b.block&&state.row===r;
      stroke([bp(x,0,-LENGTH/2+.38),bp(x,0,LENGTH/2-.38)],highlight?'#51775a':'#96b29a',highlight?2:1);
      if(highlight&&state.group){
        const start=plantZ((state.group-1)*PER_GROUP+1)-.13,end=plantZ(state.group*PER_GROUP)+.13;
        path([bp(x-.19,0,start),bp(x+.19,0,start),bp(x+.19,0,end),bp(x-.19,0,end)],true);
        ctx.fillStyle='#f5c565a1';ctx.fill();
      }
    }
    const lean=state.pitch<Math.PI/2-.015;
    if(lean){
      // A neutral wire silhouette, not measured structural geometry.
      for(const z of [-LENGTH/2,0,LENGTH/2]){
        const arch=Array.from({length:13},(_,i)=>{const t=Math.PI*i/12;return bp(-Math.cos(t)*WIDTH/2,Math.sin(t)*1.03,z);});
        stroke(arch,'#678d7e8c',1);
      }
      stroke([bp(0,1.03,-LENGTH/2),bp(0,1.03,LENGTH/2)],'#678d7e8c',1);
    }
  }
  for(const b of bs)for(const p of worldRows){
    const ground=project(p.x+b.x,0,p.z+b.z);
    const tip=project(p.x+b.x,.16,p.z+b.z);
    spots.push({...p,screen:tip,ground,block:b.block,hit:Math.max(4,Math.min(13,scale*.126+2))});
  }
  spots.sort((a,b)=>a.screen.depth-b.screen.depth);
  const small=!state.block||scale<35;
  const radius=clamp(scale*.05,1.05,5.7);
  for(const p of spots){
    const highlight=state.block===p.block&&state.row===p.row&&(!state.group||p.group===state.group);
    const chosen=highlight&&state.plant===p.plant;
    const k=chosen?Math.max(3.5,radius*1.8):highlight?radius*1.27:radius;
    if(chosen){
      ctx.beginPath();ctx.arc(p.screen.x,p.screen.y,k+4,0,Math.PI*2);ctx.fillStyle='#ffce67ad';ctx.fill();
      ctx.strokeStyle='#855216';ctx.lineWidth=1.5;ctx.stroke();
    }
    if(!small)stroke([p.ground,p.screen],highlight?'#416b41':'#81a183',1);
    ctx.beginPath();ctx.arc(p.screen.x,p.screen.y,k,0,Math.PI*2);
    ctx.fillStyle=chosen?'#8e4b13':highlight?'#235537':p.group%2?'#3d7854':'#568770';ctx.fill();
    if(chosen)label({x:p.screen.x,y:p.screen.y-k-13},tag('P',p.plant),true);
  }
  for(const b of bs){
    const lead=project(b.x,0,b.z-LENGTH/2-.23);
    const far=project(b.x,0,b.z+LENGTH/2+.23);
    const nearest=lead.y>far.y?lead:far;
    label({x:nearest.x,y:nearest.y+12},'B'+b.block);
    if(state.block&&scale>=30&&w>=410){
      for(let r=1;r<=ROWS;r++){
        const head=project(b.x+rowX(r),0,b.z-LENGTH/2+.12);
        label(head,tag('H',r),true);
      }
    }
  }
}
function screenPoint(e){const b=canvas.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top};}
function pick(point){
  if(state.frame){cancelAnimationFrame(state.frame);draw();}
  let found=null,best=Infinity;
  for(const p of spots){
    const dist=Math.hypot(p.screen.x-point.x,p.screen.y-point.y);
    if(dist<=p.hit&&dist<=best){found=p;best=dist;}
  }
  if(found){select(found.block,found.row,found.group,found.plant);return;}
  const floor=[...floors].reverse().find(x=>pointInPolygon(point.x,point.y,x.poly));
  if(floor)select(floor.block);
}
function distance(){const [a,b]=state.pointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;}
canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return;
  const point=screenPoint(e);
  if(!state.pointers.size){state.moved=false;state.paused=false;}
  state.pointers.set(e.pointerId,{...point,anchorX:point.x,anchorY:point.y});
  if(state.pointers.size>1){state.moved=true;state.paused=true;}
  try{canvas.setPointerCapture(e.pointerId);}catch{}
});
canvas.addEventListener('pointermove',e=>{
  const p=state.pointers.get(e.pointerId);
  if(!p)return;
  const point=screenPoint(e),prev=distance(),dx=point.x-p.x,dy=point.y-p.y;
  p.x=point.x;p.y=point.y;
  if(state.pointers.size>1){
    const next=distance();
    if(prev>0&&next>0)zoom(next/prev);
    return;
  }
  if(Math.hypot(point.x-p.anchorX,point.y-p.anchorY)>4)state.moved=true;
  if(state.moved){
    canvas.classList.add('dragging');
    state.yaw+=dx*.009;
    state.pitch=clamp(state.pitch+dy*.008,.29,Math.PI/2);refreshCamera();
  }
});
function release(e,cancelled=false){
  if(!state.pointers.has(e.pointerId))return;
  const point=screenPoint(e);
  state.pointers.delete(e.pointerId);
  if(!state.pointers.size){
    canvas.classList.remove('dragging');
    if(!cancelled&&!state.moved&&!state.paused)pick(point);
  }
}
canvas.addEventListener('pointerup',e=>release(e));
canvas.addEventListener('pointercancel',e=>release(e,true));
canvas.addEventListener('lostpointercapture',e=>release(e,true));
canvas.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)return;e.preventDefault();zoom(e.deltaY<0?1.12:1/1.12);},{passive:false});
canvas.addEventListener('keydown',e=>{
  const amount=.12;
  if(e.key==='ArrowLeft')state.yaw-=amount;
  else if(e.key==='ArrowRight')state.yaw+=amount;
  else if(e.key==='ArrowUp')state.pitch=clamp(state.pitch+amount,.29,Math.PI/2);
  else if(e.key==='ArrowDown')state.pitch=clamp(state.pitch-amount,.29,Math.PI/2);
  else if(e.key==='+'||e.key==='=')zoom(1.2);
  else if(e.key==='-'||e.key==='−')zoom(1/1.2);
  else if(e.key==='0')resetCamera();
  else return;
  e.preventDefault();refreshCamera();
});
if(typeof ResizeObserver==='function')new ResizeObserver(requestDraw).observe(canvas);
else window.addEventListener('resize',requestDraw);
sync();
})();
