(() => {
'use strict';
const validStages=new Set(['SEMILLA','VE','V2','V4','V6','V8','V10','V12']);
const validPhoto=/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const between=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const valid=p=>p&&between(p.block,1,4)&&between(p.row,1,7)&&between(p.plant,1,28);
const visitOk=s=>typeof s==='string'&&/^(20\d{2}|2100)-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const number=n=>n===null||n===undefined||n===''?null:Number(n);
const heightOk=n=>Number.isFinite(n)&&n>=0&&n<=999.9;
const match=(a,b)=>a.block===b.block&&a.row_no===b.row&&a.plant===b.plant;
const table='dalbu_plant_observations';
const sortByDate=(a,b)=>b.observed_on.localeCompare(a.observed_on)||b.created_at.localeCompare(a.created_at);
function demoLatest(records){
 const map=new Map();
 for(const row of [...records].sort(sortByDate)){
  if(!row.stage&&row.height_cm===null)continue;
  const key=[row.block,row.row_no,row.plant].join('/');
  if(!map.has(key))map.set(key,{block:row.block,row_no:row.row_no,plant:row.plant,stage:null,observed_on:null,height_cm:null,height_on:null});
  const x=map.get(key);
  if(row.stage&&x.stage===null){x.stage=row.stage;x.observed_on=row.observed_on;}
  if(row.height_cm!==null&&x.height_cm===null){x.height_cm=row.height_cm;x.height_on=row.observed_on;}
 }
 return [...map.values()];
}
window.dalbuPlantBridge=Object.freeze({attach(frame,{db,preview}){
 let closed=false,records=[],active=false,busy=false,timer=null;
 const mode=preview?'demo':db?'online':'readonly';
 const post=(type,fields={})=>{if(!closed&&frame.contentWindow)frame.contentWindow.postMessage({app:'dalbu-plant',type,...fields},location.origin);};
 async function latest(){
  if(mode==='readonly'||!active)return;
  try{
   let data;
   if(mode==='demo')data=demoLatest(records);
   else{const result=await db.rpc('dalbu_plant_latest_v2');if(result.error)throw Error();data=result.data||[];}
   post('stages',{rows:data.map(r=>({block:r.block,row:r.row_no,plant:r.plant,stage:validStages.has(r.stage)?r.stage:null,
   observedOn:visitOk(r.observed_on)?r.observed_on:null,heightCm:heightOk(number(r.height_cm))?number(r.height_cm):null,heightOn:visitOk(r.height_on)?r.height_on:null})).filter(x=>valid(x)&&(x.stage||x.heightCm!==null))});
  }catch{post('stages-error');}
 }
 async function history(p){
  if(mode==='demo')return records.filter(r=>match(r,p)).sort(sortByDate).slice(0,8);
  if(mode!=='online')return [];
  const {data,error}=await db.rpc('dalbu_plant_history_v2',{b:p.block,r:p.row,p:p.plant});
  if(error)throw Error();return data||[];
 }
 async function receive(e){
  if(closed||e.origin!==location.origin||e.source!==frame.contentWindow)return;
  const d=e.data;if(!d||d.app!=='dalbu-plant')return;
  if(d.type==='ready'){active=true;post('mode',{mode});void latest();if(mode==='online'&&!timer)timer=setInterval(latest,20000);return;}
  if(!valid(d.p)||!Number.isSafeInteger(d.req)||d.req<0)return;
  if(d.type==='history'){try{post('history',{req:d.req,rows:await history(d.p)});}catch{post('history-error',{req:d.req});}}
  if(d.type!=='save')return;
  if(mode==='readonly'||busy){post('save-error',{req:d.req});return;}
  const stage=d.stage==null?null:d.stage, observed=d.observedOn, height=d.heightCm==null?null:d.heightCm;
  const notes=typeof d.notes==='string'?d.notes.trim():null;
  const photo=d.photo==null?null:d.photo;
  if(!visitOk(observed)||(height!==null&&!heightOk(height))||(stage!==null&&!validStages.has(stage))||
     (notes&&notes.length>1000)||(photo!==null&&(typeof photo!=='string'||photo.length>140000||!validPhoto.test(photo)))||
     (!stage&&!notes&&!photo&&height===null)){
   post('save-error',{req:d.req,message:'Revisá la fecha, la altura o los datos del registro.'});return;
  }
  busy=true;
  try{
   const row={block:d.p.block,row_no:d.p.row,plant:d.p.plant,stage,observed_on:observed,height_cm:height,notes:notes||null,photo_data:photo};
   if(mode==='demo')records=[{...row,created_at:new Date().toISOString()},...records].slice(0,6000);
   else{const {error}=await db.from(table).insert(row);if(error)throw Error();}
   post('saved',{req:d.req});void latest();
  }catch{post('save-error',{req:d.req});}
  finally{busy=false;}
 }
 const stopBulk=window.dalbuPlantBulk?.attach(frame,{db,preview,refreshStages:latest,putDemo(rows){const stamp=new Date().toISOString();records=[...rows.map(x=>({...x,height_cm:null,photo_data:null,created_at:stamp})),...records].slice(0,6000);}});
 const onFocus=()=>void latest();
 window.addEventListener('message',receive);window.addEventListener('focus',onFocus);
 return ()=>{closed=true;stopBulk?.();records=[];if(timer)clearInterval(timer);window.removeEventListener('message',receive);window.removeEventListener('focus',onFocus);};
}});
})();