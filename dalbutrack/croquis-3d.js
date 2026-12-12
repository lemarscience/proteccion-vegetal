'use strict';
(() => {
const WIDTH=4.2,LENGTH=8, ROWS=7, PLANTS=28, PER_GROUP=4, GROUPS=7, BLOCKS=4;
const ROW_GAP=.50, POSITION_GAP=.25;
const ROW_MARGIN=(WIDTH-(ROWS-1)*ROW_GAP)/2;
const PLANT_MARGIN=(LENGTH-(PLANTS-1)*POSITION_GAP)/2;
const INITIAL_YAW=-.45, INITIAL_PITCH=.77;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const overheadYaw=(w,h)=>w>h*1.30?Math.PI/2:0;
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
const STAGE_MODELS=Object.freeze({
 SEMILLA:Object.freeze({seed:true,leaves:0,height:.026,reach:.072,fill:'#f0ce89',stem:'#977448'}),
 VE:Object.freeze({leaves:0,height:.125,reach:.095,fill:'#78a84b',stem:'#3f6738'}),
 V2:Object.freeze({leaves:2,height:.34,reach:.22,fill:'#648e42',stem:'#476736'}),
 V4:Object.freeze({leaves:4,height:.55,reach:.28,fill:'#59853b',stem:'#406a35'}),
 V6:Object.freeze({leaves:6,height:.76,reach:.34,fill:'#4a8039',stem:'#356338'}),
 V8:Object.freeze({leaves:8,height:.97,reach:.40,fill:'#3f773b',stem:'#2f633a'}),
 V10:Object.freeze({leaves:10,height:1.17,reach:.46,fill:'#33723e',stem:'#295d37'}),
 V12:Object.freeze({leaves:12,height:1.35,reach:.52,fill:'#2a673f',stem:'#224f32'})
});
const UNRECORDED_MAIZE=STAGE_MODELS.SEMILLA;
const compactModels=new Map(), desktopModels=new Map();
function displayModel(stage,compact,heightCm=null){
 const base=stageModel(stage)||UNRECORDED_MAIZE;
 const cache=compact?compactModels:desktopModels;
 if(!cache.has(base))cache.set(base,Object.freeze({...base,height:base.height*(compact?.63:.88),reach:base.reach*(compact?.55:.82)}));
 const model=cache.get(base);
 return model.seed||heightCm===null?model:{...model,height:clamp(heightCm*.009,.045,1.50)*(compact?.68:1)};
}
const validPosition=(b,r,n)=>Number.isInteger(b)&&b>=1&&b<=BLOCKS&&Number.isInteger(r)&&r>=1&&r<=ROWS&&Number.isInteger(n)&&n>=1&&n<=PLANTS;
const plantNumber=(b,r,n)=>(b-1)*ROWS*PLANTS+(r-1)*PLANTS+n;
const stageModel=stage=>Object.prototype.hasOwnProperty.call(STAGE_MODELS,stage)?STAGE_MODELS[stage]:null;
const validDate=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null;
const parseStageRows=rows=>{
 const map=new Map();
 if(!Array.isArray(rows))return map;
 for(const item of rows){
   if(!item||!validPosition(item.block,item.row,item.plant))continue;
   const stage=typeof item.stage==='string'&&stageModel(item.stage)?item.stage:null;
   const heightCm=Number.isFinite(item.heightCm)&&item.heightCm>=0?item.heightCm:null;
   if(!stage&&heightCm===null)continue;
   map.set(plantNumber(item.block,item.row,item.plant),{stage,heightCm,observedOn:stage?validDate(item.observedOn):null,heightOn:heightCm!==null?validDate(item.heightOn??item.observedOn):null});
 }
 return map;
};
const geometry={WIDTH,LENGTH,ROWS,PLANTS,PER_GROUP,GROUPS,BLOCKS,ROW_GAP,POSITION_GAP,ROW_MARGIN,PLANT_MARGIN,groupOf,rowX,plantZ,tag,worldRows,sceneBlocks,rawProject,pointInPolygon,STAGE_MODELS,displayModel,overheadYaw,validPosition,plantNumber,stageModel,parseStageRows};
if(typeof module!=='undefined'&&module.exports)module.exports=geometry;
if(typeof document==='undefined')return;
if(new URLSearchParams(location.search).get('embed')==='1')document.body.classList.add('croquis-embedded');
const $=id=>document.getElementById(id);
const canvas=$('scene');
const ctx=canvas.getContext('2d');
const block=$('block'), row=$('row'), group=$('group'), plant=$('plant');
const positionKey=$('position-key'),positionInfo=$('position-info');
const guide=$('maize-guide');
function loadGuide(){
  if(!guide.open)return;
  for(const image of guide.querySelectorAll('img[data-src]:not([src])'))image.src=image.dataset.src;
}
guide?.addEventListener('toggle',loadGuide);
if(guide)loadGuide();

const state={block:0,row:0,group:0,plant:0,yaw:INITIAL_YAW,pitch:INITIAL_PITCH,zoom:1,pointers:new Map(),paused:false,moved:false,frame:0};
let spots=[],floors=[],recordedStages=new Map(),hoverPoint=null,tooltipSelection=false;
const tooltipStyles=document.createElement('link');tooltipStyles.rel='stylesheet';tooltipStyles.href='./croquis-3d-tooltip.css?v=1';document.head.append(tooltipStyles);
const tooltip=document.createElement('div');tooltip.id='croquis-plant-tip';tooltip.className='croquis-plant-tip';tooltip.hidden=true;tooltip.setAttribute('role','tooltip');
const tooltipName=document.createElement('strong'),tooltipStage=document.createElement('span');tooltip.append(tooltipName,tooltipStage);canvas.parentElement.append(tooltip);
const observedPlant=(b,r,n)=>recordedStages.get(plantNumber(b,r,n))||null;
const humanDate=v=>v.split('-').reverse().join('/');
const cmFormat=new Intl.NumberFormat('es-AR',{maximumFractionDigits:2});
function stageLabel(b,r,n){
 const obs=observedPlant(b,r,n);
 const stage=obs?.stage?((obs.stage==='SEMILLA'?'Semilla registrada':obs.stage)+(obs.observedOn?' ('+humanDate(obs.observedOn)+')':'')):
   obs?'Semilla esquemática · sin registro de estadio':'Semilla inicial · sin sembrar · sin registro';
 return obs?.heightCm!=null?stage+' · '+cmFormat.format(obs.heightCm)+' cm'+(obs.heightOn?' ('+humanDate(obs.heightOn)+')':''):stage;
}
const coarsePointer=window.matchMedia('(pointer: coarse)');
const touchCard=document.createElement('aside');touchCard.id='plant-touch-info';touchCard.hidden=true;touchCard.setAttribute('aria-label','Información de la planta seleccionada');
const touchText=document.createElement('div');touchText.className='plant-touch-copy';touchText.setAttribute('aria-live','polite');
const touchTitle=document.createElement('strong'), touchStage=document.createElement('span');touchText.append(touchTitle,touchStage);
const touchOpen=document.createElement('button');touchOpen.textContent='Abrir ficha';touchOpen.type='button';
const touchDismiss=document.createElement('button');touchDismiss.type='button';touchDismiss.className='plant-touch-dismiss';touchDismiss.textContent='×';touchDismiss.setAttribute('aria-label','Ocultar información');
touchCard.append(touchText,touchOpen,touchDismiss);document.body.append(touchCard);
let pickedTouch=null;
function hideTouch(){pickedTouch=null;touchCard.hidden=true;}
function updateTouch(){
 if(!pickedTouch)return;
 const {b,r,n}=pickedTouch;
 if(b!==state.block||r!==state.row||n!==state.plant){hideTouch();return;}
 touchTitle.textContent='Planta '+plantNumber(b,r,n)+' · B'+b+' · '+tag('H',r)+' · '+tag('P',n);
 touchStage.textContent=stageLabel(b,r,n);
}
function previewPlant(b,r,n){
 if(!validPosition(b,r,n))return;
 pickedTouch={b,r,n};hoverPoint=null;tooltipSelection=false;hideTooltip();
 updateTouch();touchCard.hidden=false;requestDraw();
}
touchOpen.addEventListener('click',()=>{if(!pickedTouch)return;const {b,r,n}=pickedTouch;confirmPlant(b,r,n);tooltipSelection=false;requestDraw();});
touchDismiss.addEventListener('click',hideTouch);
function hideTooltip(){tooltip.hidden=true;canvas.classList.remove('plant-pointer');}
function showTooltip(p,anchor){
  tooltipName.textContent='Planta '+plantNumber(p.block,p.row,p.plant)+' · B'+p.block+' · '+tag('H',p.row)+' · '+tag('P',p.plant);
  tooltipStage.textContent=stageLabel(p.block,p.row,p.plant);tooltip.hidden=false;
  const x=clamp(anchor.x-tooltip.offsetWidth/2,8,Math.max(8,canvas.clientWidth-tooltip.offsetWidth-8));
  const above=anchor.y-tooltip.offsetHeight-12, y=above>=6?above:Math.min(canvas.clientHeight-tooltip.offsetHeight-6,anchor.y+13);
  tooltip.style.left=x+'px';tooltip.style.top=Math.max(5,y)+'px';
}
function reflectTooltip(){
  if(hoverPoint){const p=spotAt(hoverPoint);if(p){showTooltip(p,hoverPoint);canvas.classList.add('plant-pointer');return;}}
  if(tooltipSelection&&state.plant){const p=spots.find(p=>p.block===state.block&&p.row===state.row&&p.plant===state.plant);if(p){showTooltip(p,p.ground);return;}}
  hideTooltip();
}
function confirmPlant(b,r,n){
  if(!validPosition(b,r,n))return;
  hoverPoint=null;tooltipSelection=true;requestDraw();
  window.dispatchEvent(new CustomEvent('dalbu:plant-selected',{detail:{block:b,row:r,plant:n}}));
}
window.addEventListener('dalbu:plant-stages',event=>{
  recordedStages=parseStageRows(event.detail);sync();
});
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
  updateTouch();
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
    if(state.plant)positionInfo.textContent='Planta '+plantNumber(state.block,state.row,state.plant)+' · '+stageLabel(state.block,state.row,state.plant);
    else if(state.group){const first=(state.group-1)*PER_GROUP+1;positionInfo.textContent='4 posiciones · '+tag('P',first)+' a '+tag('P',first+PER_GROUP-1);}
    else if(state.row)positionInfo.textContent='7 grupos de 4 · 28 posiciones';
    else positionInfo.textContent='7 hileras · 196 posiciones';
  }
  requestDraw();
}
function select(b,r=0,g=0,p=0){
  const old=state.block;hoverPoint=null;tooltipSelection=false;hideTooltip();
  state.block=b;state.row=b?r:0;state.group=b&&r?g:0;state.plant=b&&r?p:0;
  if(old!==b)state.zoom=1;
  sync();
}
block.addEventListener('change',()=>select(+block.value));row.addEventListener('change',()=>select(state.block,+row.value));
group.addEventListener('change',()=>select(state.block,state.row,+group.value));
plant.addEventListener('change',()=>{const p=+plant.value;select(state.block,state.row,p?groupOf(p):state.group,p);if(p)previewPlant(state.block,state.row,p);});
const minZoom=.70,maxZoom=3.2;
function zoom(f){state.zoom=clamp(state.zoom*f,minZoom,maxZoom);$('zoom-level').textContent=Math.round(state.zoom*100)+' %';requestDraw();}
function refreshCamera(){
  $('view-top').setAttribute('aria-pressed',String(state.pitch>=Math.PI/2-.0001));requestDraw();
}
function resetCamera(){state.yaw=INITIAL_YAW;state.pitch=INITIAL_PITCH;state.zoom=1;sync();}
$('zoom-in').addEventListener('click',()=>zoom(1.2));
$('zoom-out').addEventListener('click',()=>zoom(1/1.2));
$('view-overall').addEventListener('click',()=>{select(0);resetCamera();});
$('view-top').addEventListener('click',()=>{if(state.pitch>=Math.PI/2-.0001){state.pitch=INITIAL_PITCH;state.yaw=INITIAL_YAW;}else{state.pitch=Math.PI/2;state.yaw=overheadYaw(canvas.clientWidth,canvas.clientHeight);}refreshCamera();});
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
const plantPhase=p=>(p.plant*1.618+p.row*.49+p.block*.73)%Math.PI;
function drawMaize(p,project,scale,hover=false){
  const m=p.model;
  const stem=hover?'#96500a':m.stem, blade=hover?'#ffc63e':m.fill, shaded=hover?'#ed9b17':m.stem;
  const phase=plantPhase(p),h=m.height,lean=m.reach*.08;
  const at=(angle,lateral,rise,side=0)=>project(p.wx+Math.cos(angle)*lateral-Math.sin(angle)*side+Math.cos(phase)*lean*rise/h,rise,p.wz+Math.sin(angle)*lateral+Math.cos(angle)*side+Math.sin(phase)*lean*rise/h);
  if(m.seed){drawKernel(p,scale,hover,false);return;}
  if(!m.leaves){
    const base=at(phase,0,0),bend=at(phase,m.reach*.27,h*.64),tip=at(phase,m.reach*.56,h),back=at(phase,-m.reach*.31,h*.58);
    ctx.beginPath();ctx.moveTo(base.x,base.y);ctx.quadraticCurveTo(bend.x,bend.y,tip.x,tip.y);ctx.quadraticCurveTo(back.x,back.y,base.x,base.y);ctx.closePath();
    ctx.fillStyle=blade;ctx.fill();ctx.strokeStyle=stem;ctx.lineWidth=hover?1.3:.78;ctx.stroke();return;
  }
  stroke([p.ground,at(phase,0,h)],stem,clamp(scale*(hover?.048:.034),1.0,3.8));
  const ribbons=Array.from({length:m.leaves},(_,i)=>{
    const f=i/Math.max(1,m.leaves-1),angle=phase+(i%2)*Math.PI+Math.floor(i/2)*.16;
    const rise=h*(.18+.61*f),reach=m.reach*(1.24-.53*f)*(1+Math.sin(i*4.73+p.plant)*.10);
    const width=reach*(.124-.047*f),peak=h*(.29-.09*f),droop=h*(.055+.115*(1-f));
    const pt=(l,v,w=0)=>at(angle,reach*l,Math.max(.005,rise+v),width*w);
    return {start:pt(0,0),a:pt(.14,peak*.80,-.52),b:pt(.40,peak*1.17,-.85),crest:pt(.59,peak*.86,-.60),c:pt(.76,peak*.68,-.36),d:pt(.88,-droop*.62,-.19),end:pt(1,-droop),e:pt(.84,-droop*.35,.30),f:pt(.69,peak*.60,.76),g:pt(.53,peak*.69,1.09),h:pt(.29,peak*.77,.91),j:pt(.13,peak*.51,.51),vein:pt(.47,peak*.95),tone:i%3};
  }).sort((a,b)=>a.crest.depth-b.crest.depth);
  const bez=(a,b,c)=>ctx.bezierCurveTo(a.x,a.y,b.x,b.y,c.x,c.y);
  for(const l of ribbons){
    ctx.beginPath();ctx.moveTo(l.start.x,l.start.y);bez(l.a,l.b,l.crest);bez(l.c,l.d,l.end);bez(l.e,l.f,l.g);bez(l.h,l.j,l.start);ctx.closePath();
    ctx.fillStyle=l.tone===2?shaded:blade;ctx.fill();ctx.strokeStyle=stem;ctx.lineWidth=clamp(scale*.010,.36,.90);ctx.stroke();
    if(scale>69){ctx.beginPath();ctx.moveTo(l.start.x,l.start.y);ctx.quadraticCurveTo(l.vein.x,l.vein.y,l.end.x,l.end.y);ctx.strokeStyle=hover?'#fff1a5':'#e1f2a888';ctx.lineWidth=.65;ctx.stroke();}
  }
}

const aerialSprites=new Map();
function aerialSprite(stage,hover){
  const key=(stage||'neutral')+(hover?'!':'');
  if(aerialSprites.has(key))return aerialSprites.get(key);
  const m=stageModel(stage)||UNRECORDED_MAIZE,buffer=document.createElement('canvas');
  buffer.width=buffer.height=192;
  const art=buffer.getContext('2d');
  art.translate(96,96);art.lineCap='round';art.lineJoin='round';
  const tones=hover?['#865313','#f8b937','#ffdf73','#ffcb4a']:stage?['#245337',m.fill,'#b9d477','#3d743b']:['#486b52','#7ba078','#b7cda6','#648d64'];
  if(m.seed){
    const gold=art.createLinearGradient(-44,-49,42,52);gold.addColorStop(0,hover?'#fff2a1':'#fff0bb');gold.addColorStop(.49,hover?'#ffd34f':'#eecb80');gold.addColorStop(1,hover?'#e59d22':'#c69853');
    art.beginPath();art.moveTo(-64,-10);art.bezierCurveTo(-58,-62,-21,-75,24,-66);
    art.bezierCurveTo(58,-60,70,-39,58,-15);art.bezierCurveTo(50,11,28,35,8,52);
    art.quadraticCurveTo(-7,69,-28,53);art.bezierCurveTo(-56,34,-68,13,-64,-10);art.closePath();
    art.fillStyle=gold;art.fill();art.strokeStyle=hover?'#a77223':'#956a37';art.lineWidth=8;art.stroke();
    art.beginPath();art.moveTo(-35,5);art.quadraticCurveTo(-28,27,-12,40);art.quadraticCurveTo(2,53,16,32);
    art.quadraticCurveTo(36,5,10,3);art.quadraticCurveTo(-14,-3,-35,5);
    art.fillStyle=hover?'#fff4a6':'#ffe9b2';art.fill();art.strokeStyle=hover?'#e5a32b':'#d5ac69';art.lineWidth=4;art.stroke();
    aerialSprites.set(key,buffer);return buffer;
  }
  if(!m.leaves){
    art.beginPath();art.moveTo(-31,25);art.bezierCurveTo(-40,4,-9,-52,25,-61);
    art.bezierCurveTo(18,-18,39,-5,14,23);art.quadraticCurveTo(-8,39,-31,25);art.closePath();
    art.fillStyle=tones[1];art.fill();art.lineWidth=4;art.strokeStyle=tones[0];art.stroke();
    art.beginPath();art.moveTo(-23,20);art.quadraticCurveTo(-5,11,18,-47);art.strokeStyle=tones[2];art.lineWidth=5;art.stroke();
    aerialSprites.set(key,buffer);return buffer;
  }
  for(let i=0;i<m.leaves;i++){
    const f=i/Math.max(1,m.leaves-1),side=i%2?1:-1;
    const l=89*(.99-.52*f)*(i%3===0?.92:1);
    const w=Math.max(2.4,l*(.081+.027*(1-f))), bend=side*l*(.18+.10*f);
    const angle=(i%2)*Math.PI+Math.floor(i/2)*.52+side*.10;
    art.save();art.rotate(angle);
    const color=art.createLinearGradient(0,0,l,0);
    color.addColorStop(0,tones[0]);color.addColorStop(.23,tones[1]);color.addColorStop(.61,i%3===1?tones[2]:tones[1]);color.addColorStop(1,tones[3]);
    art.beginPath();art.moveTo(-1,0);
    art.bezierCurveTo(l*.19,-w*.36,l*.43,-w*.89,l*.66,bend*.32-w*.33);
    const fullTip=stage==='V2'&&i===0;
    if(fullTip)art.quadraticCurveTo(l*1.06,bend*1.03,l*.94,bend*1.08);
    else art.quadraticCurveTo(l*.81,bend*.60,l,bend);
    art.bezierCurveTo(l*.79,bend*.72,l*.59,bend*.38+w,l*.38,w*.69);
    art.quadraticCurveTo(l*.14,w*.15,-1,0);art.closePath();
    art.fillStyle=color;art.fill();art.strokeStyle=tones[0];art.lineWidth=1.15;art.stroke();
    art.beginPath();art.moveTo(0,0);art.quadraticCurveTo(l*.54,0,l*.91,bend*.83);
    art.strokeStyle=hover?'#ffebad':'#edf5c582';art.lineWidth=1.05;art.stroke();art.restore();
  }
  // The central coil is visual, not an additional counted leaf.
  art.beginPath();art.arc(0,0,12.5,0,Math.PI*2);art.fillStyle=tones[0];art.fill();
  art.beginPath();art.arc(0,0,8.9,-.82,Math.PI*1.63);art.strokeStyle=tones[2];art.lineWidth=3.2;art.stroke();
  art.beginPath();art.arc(0,0,4.4,1.15,Math.PI*2.05);art.strokeStyle=tones[3];art.lineWidth=2.6;art.stroke();
  aerialSprites.set(key,buffer);return buffer;
}
function drawKernel(p,scale,hover,overhead){
  const size=Math.max(overhead?4.5:5.2,scale*.205)*(hover?1.26:1);
  ctx.save();ctx.translate(p.ground.x,p.ground.y);
  if(!overhead)ctx.scale(1,.72);
  ctx.rotate(state.yaw+plantPhase(p));
  const src=aerialSprite(p.stage,hover);ctx.drawImage(src,-size/2,-size/2,size,size);ctx.restore();
}
function drawAerialMaize(p,scale,hover,compact,overall){
  if(p.model.seed){drawKernel(p,scale,hover,true);return;}
  const model=stageModel(p.stage);
  const maturity=!model?.leaves?.70:(.80+.29*(model.leaves-2)/10);
  const reach=(overall?.103:compact?.116:.153)*scale*maturity;
  const radius=Math.max(1.1,reach)*(hover?1.32:1),sprite=aerialSprite(p.stage,hover);
  const diameter=radius*2.38;
  ctx.save();ctx.translate(p.ground.x,p.ground.y);
  // The plant turns with the ground plane when rotating the overhead view.
  ctx.rotate(state.yaw+Math.PI/2+plantPhase(p));
  ctx.drawImage(sprite,-diameter/2,-diameter/2,diameter,diameter);ctx.restore();
}
function draw(){
  state.frame=0;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(w<10||h<10)return;
  const compact=w<=510||(coarsePointer.matches&&w<=720);
  const aerial=state.pitch>=Math.PI/2-.015;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  const pw=Math.round(w*dpr),ph=Math.round(h*dpr);
  if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const bs=sceneBlocks(state.block);
  const a=Math.cos(state.yaw),b=Math.sin(state.yaw),c=Math.sin(state.pitch),d=Math.cos(state.pitch);
  const raw=(x,y,z)=>{const depth=x*b+z*a;return {x:x*a-z*b,y:depth*c-y*d,depth};};
  const v=[];
  for(const b of bs)for(const x of [-WIDTH/2,WIDTH/2])for(const z of [-LENGTH/2,LENGTH/2])for(const y of [0,1.52])v.push(raw(b.x+x,y,b.z+z));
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
      stroke([bp(x,0,-LENGTH/2+.38),bp(x,0,LENGTH/2-.38)],highlight?'#51775a':aerial?'#9eb4a0a0':'#96b29a',highlight?2:1);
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
    const wx=p.x+b.x,wz=p.z+b.z,obs=observedPlant(b.block,p.row,p.plant),stage=obs?.stage||null,model=displayModel(stage,compact,obs?.heightCm??null);
    const ground=project(wx,0,wz),tip=project(wx,model.height,wz);
    spots.push({...p,wx,wz,model,stage,screen:tip,ground,block:b.block,hit:Math.max(5,Math.min(12,scale*.12+2))});
  }
  spots.sort((a,b)=>a.screen.depth-b.screen.depth);
  const hovered=hoverPoint?spotAt(hoverPoint):null;
  const radius=clamp(scale*.047,1,4.1);
  const paint=(p,isHover)=>{
    const selected=state.block===p.block&&state.row===p.row&&state.plant===p.plant;
    const mark=p.ground,k=isHover?Math.max(radius*2.45,5.5):selected?Math.max(radius*1.8,3.5):radius;
    if(selected||isHover){ctx.beginPath();ctx.arc(mark.x,mark.y,k+4,0,Math.PI*2);ctx.fillStyle=isHover?'#ffd257a8':'#eda03571';ctx.fill();ctx.strokeStyle=isHover?'#9b4e0a':'#855216';ctx.lineWidth=isHover?2:1.3;ctx.stroke();}
    if(aerial)drawAerialMaize(p,scale,isHover||selected,compact,!state.block);
    else{
      drawMaize(p,project,scale,isHover||selected);
      if(!p.model.seed){ctx.beginPath();ctx.arc(mark.x,mark.y,isHover?k*.7:Math.max(1,k*.65),0,Math.PI*2);ctx.fillStyle=isHover?'#ca650c':selected?'#8e4b13':p.model.stem;ctx.fill();}
    }
    if(selected&&!tooltipSelection&&!hoverPoint)label({x:p.screen.x,y:p.screen.y-k-13},tag('P',p.plant),true);
  };
  for(const p of spots)if(p!==hovered)paint(p,false);
  if(hovered)paint(hovered,true);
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
  reflectTooltip();
}
function screenPoint(e){const b=canvas.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top};}
function spotAt(point){
  let found=null,best=Infinity;
  for(const p of spots){
    const gx=p.ground.x,gy=p.ground.y,dx=p.screen.x-gx,dy=p.screen.y-gy;
    const floor=Math.hypot(point.x-gx,point.y-gy), length=dx*dx+dy*dy;
    const t=length?clamp(((point.x-gx)*dx+(point.y-gy)*dy)/length,0,1):0;
    const crown=Math.hypot(point.x-gx-dx*t,point.y-gy-dy*t);
    // Prioritize a plant's own position over taller foliage from its neighbors.
    const score=floor<=p.hit*.67?floor*.45:crown+p.hit*.4;
    if(crown<=p.hit&&score<=best){found=p;best=score;}
  }
  return found;
}
function pick(point){
  if(state.frame){cancelAnimationFrame(state.frame);draw();}
  const found=spotAt(point);
  if(found){select(found.block,found.row,found.group,found.plant);previewPlant(found.block,found.row,found.plant);return;}
  const floor=[...floors].reverse().find(x=>pointInPolygon(point.x,point.y,x.poly));
  if(floor)select(floor.block);
}
function distance(){const [a,b]=state.pointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;}
canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return;
  const point=screenPoint(e);
  if(!state.pointers.size){state.moved=false;state.paused=false;hoverPoint=null;tooltipSelection=false;hideTooltip();requestDraw();}
  state.pointers.set(e.pointerId,{...point,anchorX:point.x,anchorY:point.y});
  if(state.pointers.size>1){state.moved=true;state.paused=true;}
  try{canvas.setPointerCapture(e.pointerId);}catch{}
});
canvas.addEventListener('pointermove',e=>{
  const p=state.pointers.get(e.pointerId);
  if(!p){if(e.pointerType==='mouse'||e.pointerType==='pen'){const before=hoverPoint?spotAt(hoverPoint):null;hoverPoint=screenPoint(e);tooltipSelection=false;reflectTooltip();if(before!==spotAt(hoverPoint))requestDraw();}return;}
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

canvas.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch'){hoverPoint=null;if(!tooltipSelection)hideTooltip();requestDraw();}});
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
  else if(e.key==='Escape'){hoverPoint=null;tooltipSelection=false;hideTooltip();return;}
  else if((e.key==='Enter'||e.key===' ')&&state.plant&&!e.repeat){previewPlant(state.block,state.row,state.plant);touchOpen.focus();}
  else return;
  e.preventDefault();refreshCamera();
});
if(typeof ResizeObserver==='function')new ResizeObserver(requestDraw).observe(canvas);
else window.addEventListener('resize',requestDraw);
sync();
})();
