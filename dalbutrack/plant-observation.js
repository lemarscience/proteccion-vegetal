(() => {
'use strict';
const es=new Intl.DateTimeFormat('es-AR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Argentina/Buenos_Aires'});
const stages=['SEMILLA','VE','V2','V4','V6','V8','V10','V12'];
const photoPattern=/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const embedded=parent!==window&&new URLSearchParams(location.search).get('embed')==='1';
const element=(tag,s)=>{const x=document.createElement(tag);if(s)x.textContent=s;return x;};
const dialog=element('dialog');dialog.id='plant-observation';dialog.setAttribute('aria-labelledby','plant-observation-title');
const head=element('header'),title=element('h2');title.id='plant-observation-title';
const close=element('button','Cerrar');close.type='button';close.onclick=()=>dialog.close();head.append(title,close);
const hint=element('p');hint.className='obs-mode';const form=element('form');form.hidden=true;
const stage=element('select');stage.append(new Option('Sin cambio de estado',''),...stages.map(x=>new Option(x==='SEMILLA'?'Semilla (sin sembrar)':x,x)));

const isoDate=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/Argentina/Buenos_Aires'});
const today=()=>{const p=Object.fromEntries(isoDate.formatToParts(new Date()).map(a=>[a.type,a.value]));return p.year+'-'+p.month+'-'+p.day;};
const observed=element('input');observed.type='date';observed.required=true;observed.min='2000-01-01';
const height=element('input');height.type='text';height.inputMode='decimal';height.maxLength=5;height.placeholder='Ej.: 42,5';
const heightFmt=new Intl.NumberFormat('es-AR',{maximumFractionDigits:1});
function defaultDate(){observed.max=today();observed.value=observed.max;}

const notes=element('textarea');notes.rows=3;notes.maxLength=1000;notes.placeholder='Escribí una observación';
const photo=element('input');photo.type='file';photo.accept='image/*';
const labeled=(s,node)=>{const lab=element('label',s);lab.append(node);return lab;};
const submit=element('button','Guardar registro');submit.type='submit';
const status=element('p');status.setAttribute('role','status');status.className='obs-status';
const list=element('ul');list.className='obs-history';const sub=element('h3','Registros recientes');
form.append(labeled('Fecha de observación',observed),labeled('Estado fenológico observado',stage),labeled('Altura medida (cm)',height),labeled('Observación',notes),labeled('Agregar foto',photo),submit);
dialog.append(head,hint,form,status,sub,list);document.body.append(dialog);
let mode=embedded?'loading':'readonly',selected=null,next=0,historyId=0,saveId=0,saving=false,openSerial=0,saveTimer=0;
const tell=(type,fields={})=>{if(embedded)parent.postMessage({app:'dalbu-plant',type,...fields},location.origin);};
const pad=n=>String(n).padStart(2,'0');
function describe(){
 hint.textContent=mode==='online'?'Registro privado de Infectivas.':mode==='demo'?'Demostración: se borra al salir del croquis. No se guarda en el ensayo.':mode==='loading'?'Conectando con DalbuTrack…':'Abrí Infectivas desde DalbuTrack para agregar registros.';
 form.hidden=!(mode==='online'||mode==='demo');
}
function loadHistory(){if(!selected||!embedded)return;historyId=++next;tell('history',{p:selected,req:historyId});}
function unsetBusy(){clearTimeout(saveTimer);saving=false;submit.disabled=false;}
window.addEventListener('dalbu:plant-selected',e=>{
 const v=e.detail;
 if(!v||!Number.isInteger(v.block)||!Number.isInteger(v.row)||!Number.isInteger(v.plant)||saving)return;
 openSerial++;selected={block:v.block,row:v.row,plant:v.plant};
 title.textContent='B'+v.block+' · H'+pad(v.row)+' · Planta '+pad(v.plant);
 form.reset();defaultDate();list.replaceChildren();status.textContent=embedded?'Cargando registros…':'';
 describe();if(!dialog.open)dialog.showModal();loadHistory();
});
dialog.addEventListener('close',()=>{openSerial++;status.textContent='';form.reset();list.replaceChildren();selected=null;unsetBusy();});
async function compress(file){
 if(!file||!file.size)return null;
 if(file.size>18000000||!file.type.startsWith('image/'))throw Error('Elegí una imagen de menos de 18 MB.');
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  if(!image.naturalWidth||!image.naturalHeight)throw Error('No pude abrir esa imagen.');
  const canvas=document.createElement('canvas'),context=canvas.getContext('2d',{alpha:false});
  for(const [max,quality] of [[1000,.79],[800,.72],[640,.66],[480,.62],[360,.6]]){
   const ratio=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
   canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
   context.fillStyle='white';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
   const data=canvas.toDataURL('image/jpeg',quality);if(data.length<=140000&&photoPattern.test(data))return data;
  }
  throw Error('La foto quedó demasiado pesada.');
 }finally{URL.revokeObjectURL(url);}
}
function showHistory(rows){
 list.replaceChildren();
 if(!Array.isArray(rows)||!rows.length){list.append(element('li','Sin registros.'));return;}
 for(const row of rows){
  const card=element('li'), date=new Date(row.created_at);
  const stamp=typeof row.observed_on==='string'?row.observed_on.split('-').reverse().join('/'):!Number.isNaN(date.getTime())?es.format(date):'';
  const cm=row.height_cm!==null&&row.height_cm!==undefined&&Number.isFinite(Number(row.height_cm))?' · '+heightFmt.format(Number(row.height_cm))+' cm':'';
  card.append(element('strong',(stages.includes(row.stage)?(row.stage==='SEMILLA'?'Semilla':row.stage):'Observación')+(stamp?' · '+stamp:'')+cm));
  if(typeof row.notes==='string'&&row.notes)card.append(element('p',row.notes));
  if(typeof row.photo_data==='string'&&row.photo_data.length<=140000&&photoPattern.test(row.photo_data)){const img=element('img');img.src=row.photo_data;img.alt='Foto de la planta';img.loading='lazy';card.append(img);}
  list.append(card);
 }
}
form.onsubmit=async e=>{
 e.preventDefault();if(!selected||saving||form.hidden)return;
 const p=selected,serial=openSerial,st=stage.value||null,note=notes.value.trim(),file=photo.files[0],observedOn=observed.value;
 const rawHeight=height.value.trim(),heightCm=rawHeight?Number(rawHeight.replace(',','.')):null;
 if(!observedOn||observedOn<observed.min||observedOn>today()){status.textContent='Ingresá una fecha de observación válida.';return;}
 if(rawHeight&&(!/^\d{1,3}(?:[.,]\d)?$/.test(rawHeight)||!Number.isFinite(heightCm)||heightCm<0||heightCm>999.9)){status.textContent='Ingresá la altura en cm, con un decimal como máximo.';return;}
 if(!st&&!note&&!file&&heightCm===null){status.textContent='Elegí un estado o agregá una altura, nota o foto.';return;}
 saving=true;submit.disabled=true;status.textContent=file?'Preparando foto…':'Guardando…';
 try{
  const image=await compress(file);if(serial!==openSerial||!dialog.open)return;
  saveId=++next;status.textContent='Guardando…';tell('save',{p,req:saveId,stage:st,observedOn,heightCm,notes:note,photo:image});
  saveTimer=setTimeout(()=>{if(serial===openSerial&&saving){unsetBusy();status.textContent='No se recibió confirmación. Revisá Registros recientes antes de repetir.';loadHistory();}},15000);
 }catch(err){if(serial===openSerial){status.textContent=err.message||'No se pudo preparar la foto.';unsetBusy();}}
};
window.addEventListener('message',e=>{
 if(!embedded||e.origin!==location.origin||e.source!==parent||e.data?.app!=='dalbu-plant')return;
 const d=e.data;
 if(d.type==='mode'&&['demo','online','readonly'].includes(d.mode)){mode=d.mode;describe();if(dialog.open){if(mode==='readonly')status.textContent='';else loadHistory();}}
 if(d.type==='stages'&&Array.isArray(d.rows)){window.dispatchEvent(new CustomEvent('dalbu:plant-stages',{detail:d.rows}));}
 if(!dialog.open)return;
 if(d.req===historyId&&d.type==='history'){if(status.textContent==='Cargando registros…')status.textContent='';showHistory(d.rows);}
 if(d.req===historyId&&d.type==='history-error'){status.textContent='No se pudieron cargar los registros.';}
 if(d.req===saveId&&d.type==='saved'){unsetBusy();form.reset();defaultDate();status.textContent=mode==='demo'?'Registro guardado solo en esta demostración.':'Registro guardado.';loadHistory();}
 if(d.req===saveId&&d.type==='save-error'){unsetBusy();status.textContent=d.message||'No se guardó. Revisá la conexión y reintentá.';}
});
if(embedded)tell('ready');
})();