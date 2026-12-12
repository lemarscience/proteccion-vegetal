(() => {
'use strict';
const isEmbedded=parent!==window&&new URLSearchParams(location.search).get('embed')==='1';
if(!isEmbedded)return;
const el=(tag,s)=>{const x=document.createElement(tag);if(s)x.textContent=s;return x;};
const asButton=(s,type='button')=>{const b=el('button',s);b.type=type;return b;};
const sel=items=>{const s=el('select');s.append(...items.map(([value,label])=>new Option(label,value)));return s;};
const label=(s,x)=>{const l=el('label',s);x.setAttribute('aria-label',s);l.append(x);return l;};
const range=(n,p)=>Array.from({length:n},(_,i)=>[String(i+1),p+(i+1)]);
const blockOptions=range(4,'Bloque '),rowOptions=range(7,'Hilera '),groupOptions=range(7,'Grupo ');
const matOpts=[['H1','Híbrido 1'],['H2','Híbrido 2'],['H3','Híbrido 3'],['H4','Híbrido 4'],['H5','Híbrido 5'],['T','Testigo']];
const stages=[['','Sin cambio de estado'],['SEMILLA','Semilla (sin sembrar)'],['VE','VE'],...['V2','V4','V6','V8','V10','V12'].map(x=>[x,x])];
const strip=el('section');strip.className='bulk-actions';strip.hidden=true;strip.setAttribute('aria-label','Registros grupales');
const launch=asButton('Carga grupal'),assign=asButton('Asignar híbridos');
assign.hidden=true;strip.append(launch,assign);
const scene=document.querySelector('.layout');if(!scene)return;scene.before(strip);
let mode='readonly',serial=0,busy=false,current=null,prepared=null,waiting='',pendingTimer=0;
const send=(type,fields={})=>{const id=++serial;parent.postMessage({app:'dalbu-bulk',type,id,...fields},location.origin);return id;};
const dialog=el('dialog');dialog.id='plant-bulk';dialog.setAttribute('aria-labelledby','bulk-title');
const header=el('header'),heading=el('h2');heading.id='bulk-title';
const close=asButton('Cerrar');header.append(heading,close);dialog.append(header);
const context=el('p');context.className='bulk-context';
const status=el('p');status.setAttribute('role','status');
const form=el('form'), setup=el('form');
const kind=sel([['','Elegí el alcance'],['all','Todas las plantas'],['blocks','Bloques'],['row','Hilera'],['group','Grupo'],['material','Híbrido o testigo']]);kind.required=true;
const panel=el('div'),bl=sel(blockOptions),rw=sel(rowOptions),gr=sel(groupOptions),ma=sel(matOpts);
const blocks=blockOptions.map(([num,txt])=>{const i=el('input');i.type='checkbox';i.value=num;const l=el('label');l.append(i,document.createTextNode(txt));return {l,i};});
const when=el('input');when.type='date';when.min='2000-01-01';when.required=true;
const stage=sel(stages);const note=el('textarea');note.rows=3;note.maxLength=1000;note.placeholder='Observación compartida';
const prepare=asButton('Preparar carga','submit'), apply=asButton('Guardar');apply.hidden=true;
form.append(label('Aplicar a',kind),panel,label('Fecha de observación',when),label('Estado observado',stage),label('Nota común',note),prepare,apply);
const sb=sel(blockOptions),sr=sel(rowOptions),sg=sel(groupOptions),sm=sel([['','Sin asignar'],...matOpts]),store=asButton('Guardar asignación','submit');
setup.append(el('p','Cada grupo corresponde a cuatro plantas. El material no se asigna por defecto.'),label('Bloque',sb),label('Hilera',sr),label('Grupo',sg),label('Material',sm),store);
dialog.append(context,form,setup,status);document.body.append(dialog);
function dateNow(){
 const x=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/Argentina/Buenos_Aires'}).formatToParts(new Date());
 const m=Object.fromEntries(x.map(y=>[y.type,y.value]));return m.year+'-'+m.month+'-'+m.day;
}
function invalidate(){prepared=null;apply.hidden=true;if(!busy)status.textContent='';}
function scopeFields(){
 panel.replaceChildren();
 if(kind.value==='blocks'){const f=el('fieldset');f.append(el('legend','Marcá los bloques'),...blocks.map(x=>x.l));panel.append(f);}
 if(kind.value==='row'||kind.value==='group')panel.append(label('Bloque',bl),label('Hilera',rw));
 if(kind.value==='group')panel.append(label('Grupo',gr));
 if(kind.value==='material')panel.append(label('Material',ma));
}
function state(save){
 busy=save;prepare.disabled=save;apply.disabled=save;store.disabled=save;close.disabled=save;
 for(const node of [...form.querySelectorAll('input,select,textarea'),...setup.querySelectorAll('input,select')])node.disabled=save;
}
function dropdownData(){return {block:Number(sb.value),row:Number(sr.value),group:Number(sg.value)};}
function resetPending(){
 clearTimeout(pendingTimer);current=null;waiting='';state(false);
}
function go(type,data){
 current=send(type,data);waiting=type;state(true);
 const started=current;
 clearTimeout(pendingTimer);pendingTimer=setTimeout(()=>{
  if(current!==started)return;
  resetPending();
  status.textContent=type==='save'?'Sin confirmación. Reintentá con esta misma selección.':'No se recibió respuesta. Reintentá.';
 },17000);
}
function getMaterial(){sm.value='';status.textContent='Buscando asignación…';go('material-get',dropdownData());}
function open(which){
 context.textContent=mode==='demo'?'Demo: los registros y las asignaciones se borran al salir.':'Infectivas · Registros privados del ensayo';
 form.hidden=which!=='bulk';setup.hidden=which!=='setup';
 heading.textContent=which==='bulk'?'Carga grupal':'Asignar híbridos y testigo';
 status.textContent='';resetPending();invalidate();
 if(which==='bulk'){form.reset();for(const x of blocks)x.i.checked=false;when.max=dateNow();when.value=when.max;scopeFields();}
 if(!dialog.open)dialog.showModal();
 if(which==='setup')getMaterial();
}
close.onclick=()=>{if(!busy)dialog.close();};
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
dialog.addEventListener('close',()=>{resetPending();invalidate();});
launch.onclick=()=>open('bulk');assign.onclick=()=>open('setup');
kind.onchange=()=>{scopeFields();invalidate();};form.addEventListener('input',invalidate);
for(const x of [sb,sr,sg])x.onchange=()=>{if(!busy)getMaterial();};
setup.onsubmit=e=>{e.preventDefault();if(!busy){status.textContent='Guardando asignación…';go('material-set',{...dropdownData(),material:sm.value});}};
form.onsubmit=e=>{
 e.preventDefault();if(busy)return;invalidate();
 const scope={kind:kind.value,blocks:blocks.filter(x=>x.i.checked).map(x=>Number(x.i.value)),block:Number(bl.value),row:Number(rw.value),group:Number(gr.value),material:ma.value};
 if(!scope.kind||!when.value||when.value>dateNow()||(!stage.value&&!note.value.trim())){status.textContent='Elegí el alcance, una fecha y al menos un estado o nota.';return;}
 if(scope.kind==='blocks'&&!scope.blocks.length){status.textContent='Marcá al menos un bloque.';return;}
 status.textContent='Calculando cuántas plantas incluye…';go('prepare',{scope,date:when.value,stage:stage.value,note:note.value});
};
apply.onclick=()=>{if(prepared&&!busy){status.textContent='Guardando el registro grupal…';go('save',{key:prepared.key});}};
window.addEventListener('message',e=>{
 if(e.source!==parent||e.origin!==location.origin||e.data?.app!=='dalbu-bulk')return;
 const d=e.data;
 if(d.type==='mode'){mode=d.mode;strip.hidden=mode==='readonly';assign.hidden=!d.allowedAssign;return;}
 if(d.id!==current||!dialog.open)return;
 const op=waiting;resetPending();
 if(d.type==='error'){if(op==='prepare')invalidate();status.textContent=d.message;return;}
 if(d.type==='material-current'){sm.value=d.material;status.textContent=d.material?'Asignación actual cargada.':'Este grupo aún no tiene material.';}
 if(d.type==='material-saved')status.textContent=mode==='demo'?'Asignación guardada solo en la demo.':'Asignación guardada.';
 if(d.type==='prepared'){
  if(!Number.isInteger(d.count)||d.count<1||d.count>784||typeof d.key!=='string')return;
  prepared={key:d.key};status.textContent=d.count+' plantas seleccionadas. Se creará una observación por planta. Las alturas individuales no cambian.';
  apply.textContent='Guardar en '+d.count+' plantas';apply.hidden=false;apply.focus();
 }
 if(d.type==='saved'){invalidate();status.textContent='Registro guardado en '+d.count+' plantas'+(mode==='demo'?' (solo demo).':'.');}
});
send('ready');
})();