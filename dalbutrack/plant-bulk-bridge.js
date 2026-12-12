(() => {
'use strict';
const STAGES=new Set(['SEMILLA','VE','V2','V4','V6','V8','V10','V12']);
const MATERIALS=new Set(['H1','H2','H3','H4','H5','T']);
const within=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const gKey=(b,r,g)=>[b,r,g].join('/');
const dateOk=s=>typeof s==='string'&&/^(20\d{2}|2100)-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
function targets(scope,materials){
 if(!scope||!['all','blocks','row','group','material'].includes(scope.kind))return null;
 if(scope.kind==='blocks'&&(!Array.isArray(scope.blocks)||!scope.blocks.length||!scope.blocks.every(b=>within(b,1,4))))return null;
 if(['row','group'].includes(scope.kind)&&(!within(scope.block,1,4)||!within(scope.row,1,7)))return null;
 if(scope.kind==='group'&&!within(scope.group,1,7))return null;
 if(scope.kind==='material'&&!MATERIALS.has(scope.material))return null;
 const out=[];
 for(let block=1;block<=4;block++)for(let row_no=1;row_no<=7;row_no++)for(let plant=1;plant<=28;plant++){
  const group=Math.ceil(plant/4);
  if(scope.kind==='blocks'&&!scope.blocks.includes(block))continue;
  if(['row','group'].includes(scope.kind)&&(scope.block!==block||scope.row!==row_no))continue;
  if(scope.kind==='group'&&scope.group!==group)continue;
  if(scope.kind==='material'&&materials.get(gKey(block,row_no,group))!==scope.material)continue;
  out.push({block,row_no,plant});
 }
 return out;
}
window.dalbuPlantBulk=Object.freeze({attach(frame,{db,preview,refreshStages,putDemo}){
 const mode=preview?'demo':db?'online':'readonly', materials=new Map();
 let closed=false,allowedAssign=false,plan=null,working=false;
 const send=(type,fields={})=>{if(!closed&&frame.contentWindow)frame.contentWindow.postMessage({app:'dalbu-bulk',type,...fields},location.origin);};
 const fault=(id,message)=>send('error',{id,message});
 async function loadMaterials(){
  if(mode!=='online')return;
  const {data,error}=await db.from('dalbu_plant_materials').select('block,row_no,group_no,material');
  if(error)throw Error();
  materials.clear();for(const x of data||[])if(within(x.block,1,4)&&within(x.row_no,1,7)&&within(x.group_no,1,7)&&MATERIALS.has(x.material))materials.set(gKey(x.block,x.row_no,x.group_no),x.material);
 }
 async function receive(e){
  if(closed||e.origin!==location.origin||e.source!==frame.contentWindow||e.data?.app!=='dalbu-bulk')return;
  const d=e.data,id=d.id;
  if(d.type==='ready'){
   if(mode==='demo')allowedAssign=true;
   if(mode==='online'){try{const r=await db.rpc('dalbu_can_assign_material');allowedAssign=!r.error&&r.data===true;}catch{}}
   send('mode',{mode,allowedAssign});return;
  }
  if(!Number.isSafeInteger(id)||id<0||mode==='readonly')return;
  if(d.type==='material-get'){
   if(!allowedAssign||!within(d.block,1,4)||!within(d.row,1,7)||!within(d.group,1,7))return;
   try{await loadMaterials();send('material-current',{id,material:materials.get(gKey(d.block,d.row,d.group))||''});}
   catch{fault(id,'No se pudo cargar la asignación.');}return;
  }
  if(working){fault(id,'Hay otro cambio guardándose.');return;}
  if(d.type==='material-set'){
   if(!allowedAssign||!within(d.block,1,4)||!within(d.row,1,7)||!within(d.group,1,7)||(d.material!==''&&!MATERIALS.has(d.material)))return;
   working=true;
   try{
    if(mode==='online'){
     const row={block:d.block,row_no:d.row,group_no:d.group,material:d.material};
     const target=db.from('dalbu_plant_materials');
     const {error}=d.material?await target.upsert(row,{onConflict:'block,row_no,group_no'}):
       await target.delete().eq('block',row.block).eq('row_no',row.row_no).eq('group_no',row.group_no);
     if(error)throw Error();
    }
    const key=gKey(d.block,d.row,d.group);
    if(d.material)materials.set(key,d.material);else materials.delete(key);
    plan=null;send('material-saved',{id});
   }catch{fault(id,'No se pudo guardar la asignación.');}
   finally{working=false;}
   return;
  }
  if(d.type==='prepare'){
   const stage=d.stage||null,note=typeof d.note==='string'?d.note.trim():'';
   if(!dateOk(d.date)||(stage&&!STAGES.has(stage))||note.length>1000||(!stage&&!note)){fault(id,'Elegí una fecha, un estado o una nota válidos.');return;}
   try{
    if(d.scope?.kind==='material')await loadMaterials();
    const rows=targets(d.scope,materials);
    if(!rows||!rows.length){plan=null;fault(id,d.scope?.kind==='material'?'No hay grupos asignados a ese material.':'No hay plantas en la selección.');return;}
    const key=crypto.randomUUID();
    plan={key,scope:d.scope,rows:rows.map(x=>({...x,stage,observed_on:d.date,notes:note||null,batch_key:key}))};
    send('prepared',{id,key,count:rows.length});
   }catch{plan=null;fault(id,'No se pudo preparar la carga.');}
   return;
  }
  if(d.type==='save'){
   if(!plan||plan.key!==d.key){fault(id,'Volvé a preparar la carga.');return;}
   const selected=plan;working=true;
   try{
    if(selected.scope.kind==='material'&&mode==='online'){
     await loadMaterials();
     const checked=targets(selected.scope,materials);
     if(!checked||checked.length!==selected.rows.length||checked.some((r,i)=>r.block!==selected.rows[i].block||r.row_no!==selected.rows[i].row_no||r.plant!==selected.rows[i].plant)){
      plan=null;fault(id,'Cambió la asignación de híbridos. Volvé a preparar la carga.');return;
     }
    }
    if(mode==='demo')putDemo(selected.rows);
    else{
     const {error}=await db.from('dalbu_plant_observations').upsert(selected.rows,{onConflict:'batch_key,block,row_no,plant',ignoreDuplicates:true});if(error)throw Error();
    }
    plan=null;send('saved',{id,count:selected.rows.length});void refreshStages();
   }catch{fault(id,'No se confirmó el guardado. Reintentá con esta misma selección para evitar duplicados.');}
   finally{working=false;}
  }
 }
 window.addEventListener('message',receive);
 return ()=>{closed=true;plan=null;materials.clear();window.removeEventListener('message',receive);};
}});
})();