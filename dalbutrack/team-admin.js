(() => {
'use strict';
let ctx=null, ui=null, epoch=0;
const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
const field=(name,input)=>{const l=el('label',name);l.append(input);return l;};
function attach(){
 const strip=document.querySelector('.online-strip');if(!strip)return false;
 const button=el('button','Administrar equipo');button.type='button';button.className='dal-team-launch';button.hidden=true;button.setAttribute('aria-haspopup','dialog');
 const dialog=el('dialog');dialog.className='dal-team dal-admin';dialog.setAttribute('aria-label','Administrar equipo');
 const title=el('h2','Administrar equipo'),close=el('button','Cerrar');close.type='button';close.className='dal-team-close';
 const form=el('form');const select=el('select');select.required=true;
 const email=el('input');email.type='email';email.maxLength=254;email.required=true;email.autocomplete='off';
 const choices=el('fieldset');choices.append(el('legend','Ensayos autorizados'));
 const submit=el('button','Generar enlace de activación');submit.type='submit';
 const status=el('p');status.setAttribute('role','status');
 const result=el('input');result.type='url';result.readOnly=true;result.setAttribute('aria-label','Enlace privado de activación');
 const copy=el('button','Copiar enlace');copy.type='button';
 const share=el('section');share.hidden=true;
 share.append(el('p','Compartí el enlace solo con esa persona. No se envía ningún correo automáticamente.'),result,copy);
 form.append(field('Perfil pendiente',select),field('Correo de la persona',email),choices,submit);
 const head=el('div');head.className='dal-team-head';head.append(title,close);dialog.append(head,form,status,share);
 strip.append(button);document.body.append(dialog);
 ui={button,dialog,form,select,email,choices,submit,status,result,share};
 close.onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{if(!ui.submit.disabled){ui.form.reset();ui.result.value='';ui.share.hidden=true;ui.status.textContent='';}if(!button.hidden)button.focus();});
 button.onclick=()=>{if(!ctx)return;render();dialog.showModal();select.focus();};
 select.onchange=()=>{email.value='';share.hidden=true;result.value='';ui.status.textContent='';renderChoices();};
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(result.value);status.textContent='Enlace copiado.';}catch{result.select();status.textContent='Seleccioné el enlace para que lo copies.';}};
 form.onsubmit=send;
 return true;
}
function renderChoices(){
 const u=ui;u.choices.replaceChildren(el('legend','Ensayos autorizados'));
 const defaults=ctx.rows.find(r=>r.profile_key===u.select.value)?.scopes||[];
 for(const [code,name] of Object.entries(ctx.labels)){
  const checkbox=el('input');checkbox.type='checkbox';checkbox.value=code;checkbox.checked=defaults.includes(code);
  const l=el('label');l.append(checkbox,document.createTextNode(name));u.choices.append(l);
 }
}
function render(){
 const u=ui;u.select.replaceChildren(...ctx.rows.map(r=>new Option(r.display_name,r.profile_key)));
 u.form.hidden=!ctx.rows.length;
 u.status.textContent=ctx.rows.length?'Elegí el perfil, verificá su correo y revisá sus ensayos.':'No quedan perfiles pendientes.';
 renderChoices();
}
async function send(e){
 e.preventDefault();const active=ctx, token=epoch,u=ui;if(!active||u.submit.disabled)return;
 const scopes=[...u.choices.querySelectorAll('input:checked')].map(i=>i.value), profile=u.select.value;
 if(!scopes.length){u.status.textContent='Marcá al menos un ensayo.';return;}
 u.submit.disabled=true;u.share.hidden=true;u.result.value='';u.status.textContent='Generando…';
 try{
  const {data,error}=await active.db.functions.invoke('dalbu-team-admin',{body:{profile,email:u.email.value.trim(),scopes}});
  if(token!==epoch)return;
  const link=typeof data?.link==='string'?data.link:'';
  if(error||!link.startsWith(location.origin+'/proteccion-vegetal/dalbutrack/activar.html#')){
   let message='No se pudo generar el enlace. No se envió ningún correo.';
   try{const err=await error?.context?.json();if(typeof err?.error==='string')message=err.error;}catch{}
   if(token===epoch)u.status.textContent=message;
   return;
  }
  active.rows=active.rows.filter(r=>r.profile_key!==profile);u.email.value='';render();
  u.result.value=link;u.share.hidden=false;u.status.textContent='Enlace creado. La persona puede elegir su contraseña.';
 }catch{if(token===epoch)u.status.textContent='No se pudo conectar con el servicio de activación.';}
 finally{if(token===epoch)u.submit.disabled=false;}
}
function clear(){
 ctx=null;epoch++;if(!ui)return;
 ui.submit.disabled=false;ui.form.reset();ui.result.value='';ui.share.hidden=true;ui.status.textContent='';ui.button.hidden=true;
 if(ui.dialog.open)ui.dialog.close();
}
async function activate(db,labels){
 clear();const token=epoch, r=await db.rpc('dalbu_admin_candidates');
 if(token!==epoch||r.error||!Array.isArray(r.data)||!r.data.length||(!ui&&!attach()))return;
 ctx={db,labels,rows:r.data.filter(row=>typeof row.profile_key==='string'&&typeof row.display_name==='string')};
 ui.button.hidden=!ctx.rows.length;
}
window.dalbuAdmin=Object.freeze({activate,clear});
})();