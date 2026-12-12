(() => {
'use strict';
const validStages=new Set(['V2','V4','V6','V8','V10','V12']);
const validPhoto=/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const between=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const valid=p=>p&&between(p.block,1,4)&&between(p.row,1,7)&&between(p.plant,1,28);
const match=(a,b)=>a.block===b.block&&a.row_no===b.row&&a.plant===b.plant;
const table='dalbu_plant_observations';
window.dalbuPlantBridge=Object.freeze({attach(frame,{db,preview}){
 let closed=false,records=[],active=false,busy=false,timer=null;
 const mode=preview?'demo':db?'online':'readonly';
 const post=(type,fields={})=>{if(!closed&&frame.contentWindow)frame.contentWindow.postMessage({app:'dalbu-plant',type,...fields},location.origin);};
 async function latest(){
  if(mode==='readonly'||!active)return;
  try{
   let data;
   if(mode==='demo'){
    const map=new Map();
    for(const row of records){if(row.stage){const key=[row.block,row.row_no,row.plant].join('/');if(!map.has(key))map.set(key,row);}}
    data=[...map.values()];
   }else{const result=await db.rpc('dalbu_plant_latest');if(result.error)throw Error();data=result.data||[];}
   post('stages',{rows:data.map(r=>({block:r.block,row:r.row_no,plant:r.plant,stage:r.stage})).filter(x=>valid(x)&&validStages.has(x.stage))});
  }catch{post('stages-error');}
 }
 async function history(p){
  if(mode==='demo')return records.filter(r=>match(r,p)).slice(0,8);
  if(mode!=='online')return [];
  const {data,error}=await db.from(table).select('id,stage,notes,photo_data,created_at').eq('block',p.block).eq('row_no',p.row).eq('plant',p.plant).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(8);
  if(error)throw Error();return data||[];
 }
 async function receive(e){
  if(closed||e.origin!==location.origin||e.source!==frame.contentWindow)return;
  const d=e.data;if(!d||d.app!=='dalbu-plant')return;
  if(d.type==='ready'){
   active=true;post('mode',{mode});void latest();
   if(mode==='online'&&!timer)timer=setInterval(latest,20000);
   return;
  }
  if(!valid(d.p)||!Number.isSafeInteger(d.req)||d.req<0)return;
  if(d.type==='history'){
   try{post('history',{req:d.req,rows:await history(d.p)});}catch{post('history-error',{req:d.req});}
  }
  if(d.type!=='save')return;
  if(mode==='readonly'||busy){post('save-error',{req:d.req});return;}
  const stage=d.stage==null?null:d.stage;
  const notes=typeof d.notes==='string'?d.notes.trim():null;
  const photo=d.photo==null?null:d.photo;
  if((stage!==null&&!validStages.has(stage))||(notes&&notes.length>1000)||(photo!==null&&(typeof photo!=='string'||photo.length>140000||!validPhoto.test(photo)))||(!stage&&!notes&&!photo)){
   post('save-error',{req:d.req,message:'Revisá el estado, la nota o el archivo.'});return;
  }
  busy=true;
  try{
   const row={block:d.p.block,row_no:d.p.row,plant:d.p.plant,stage,notes:notes||null,photo_data:photo};
   if(mode==='demo'){records=[{...row,created_at:new Date().toISOString()},...records].slice(0,150);}
   else{const {error}=await db.from(table).insert(row);if(error)throw Error();}
   post('saved',{req:d.req});void latest();
  }catch{post('save-error',{req:d.req});}
  finally{busy=false;}
 }
 const onFocus=()=>void latest();
 window.addEventListener('message',receive);window.addEventListener('focus',onFocus);
 return ()=>{closed=true;records=[];if(timer)clearInterval(timer);window.removeEventListener('message',receive);window.removeEventListener('focus',onFocus);};
}});
})();