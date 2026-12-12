
/* Private DalbuTrack roster; no records arrive until the signed-in user requests a scoped roster. */
(() => {
  'use strict';
  const safeAvatar = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
  const state={scope:null, request:null, token:0, launcher:null, dialog:null, output:null, rows:null, title:null};
  const text=(type, value, className)=>{const el=document.createElement(type);if(className)el.className=className;el.textContent=value;return el;};
  function clear(){
    state.token++;
    state.scope=null;state.request=null;
    if(state.dialog?.open)state.dialog.close();
    if(state.output)state.output.textContent='';
    if(state.rows)state.rows.replaceChildren();
    if(state.launcher)state.launcher.hidden=true;
  }
  function ensure(){
    if(state.launcher)return true;
    const strip=document.querySelector('.online-strip');
    if(!strip)return false;
    state.launcher=text('button','Equipo','dal-team-launch');
    state.launcher.type='button';state.launcher.hidden=true;
    state.launcher.setAttribute('aria-haspopup','dialog');
    state.launcher.setAttribute('aria-controls','dal-team');
    const dialog=document.createElement('dialog');
    dialog.id='dal-team';dialog.className='dal-team';dialog.setAttribute('aria-labelledby','dal-team-title');
    const head=text('div','','dal-team-head');
    const title=text('h2','Equipo del ensayo');
    title.id='dal-team-title';state.title=title;head.append(title);
    const close=text('button','Cerrar','dal-team-close');close.type='button';close.autofocus=true;
    close.addEventListener('click',()=>dialog.close());head.append(close);
    state.dialog=dialog;
    state.output=text('p','','dal-team-status');state.output.setAttribute('role','status');
    state.rows=text('ul','','dal-team-list');
    dialog.append(head,state.output,state.rows);
    dialog.addEventListener('close',()=>{
      state.token++;
      state.rows.replaceChildren();state.output.textContent='';
      if(!state.launcher.hidden)state.launcher.focus();
    });
    state.launcher.addEventListener('click',()=>void open());
    strip.append(state.launcher);document.body.append(dialog);return true;
  }
  function avatar(row,name){
    if(typeof row.avatar_data==='string'&&row.avatar_data.length<=200000&&safeAvatar.test(row.avatar_data)){
      const image=document.createElement('img');image.className='dal-team-avatar';image.alt='';image.src=row.avatar_data;image.width=40;image.height=40;return image;
    }
    const initials=name.split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]||'').join('').toLocaleUpperCase('es');
    const fallback=text('span',initials,'dal-team-avatar dal-team-initials');fallback.setAttribute('aria-hidden','true');return fallback;
  }
  async function open(){
    if(typeof state.request!=='function'||!state.scope||state.dialog.open)return;
    const token=++state.token;state.title.textContent='Equipo del ensayo';state.output.textContent='Cargando equipo...';state.rows.replaceChildren();
    state.dialog.showModal();
    try{
      const result=await state.request(state.scope);
      if(token!==state.token||!state.dialog.open)return;
      if(!result||result.error||!Array.isArray(result.data)){state.output.textContent='No se pudo cargar el equipo de este ensayo.';return;}
      const rows=result.data.filter(row=>row&&typeof row.display_name==='string'&&row.display_name.trim());
      if(!rows.length){state.output.textContent='A\u00fan no hay perfiles configurados para este ensayo.';return;}
      state.title.textContent=result.allProfiles?'Todos los perfiles':'Equipo del ensayo';
      state.output.textContent=result.allProfiles?rows.length+' perfiles. Los pendientes todavía no pueden ingresar.':'';
      for(const row of rows){
        const name=row.display_name.trim();
        const item=text('li','','dal-team-person');
        item.append(avatar(row,name),text('span',name,'dal-team-name'));
        if(row.is_self===true)item.append(text('span','Tu perfil','dal-team-self'));
        else if(row.is_pending===true)item.append(text('span','Por activar','dal-team-self'));
        state.rows.append(item);
      }
    }catch{
      if(token===state.token&&state.dialog.open)state.output.textContent='No se pudo cargar el equipo de este ensayo.';
    }
  }
  window.dalbuTeamRoster=Object.freeze({clear, activate(scope,request){
    clear();
    if(!scope||typeof request!=='function'||!ensure())return;
    state.scope=scope;state.request=request;state.launcher.hidden=false;
  }});
})();
