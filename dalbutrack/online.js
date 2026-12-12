
(() => {
  'use strict';
  const get=id=>document.getElementById(id), login=get('sign-in'), trial=get('online-scope'), status=get('online-status'), out=get('sign-out'), app=document.querySelector('.dashboard'), liveForm=get('online-auth'), scopeForm=get('online-enter');
  const labels={
    'curasemillas/thiodicarb':'Curasemillas / Thiodicarb','curasemillas/clothianidin':'Curasemillas / Clothianidin',
    'curasemillas/tiametoxam':'Curasemillas / Tiametoxam','curasemillas/imidacloprid':'Curasemillas / Imidacloprid',
    insecticidas:'Insecticidas',infectivas:'Infectivas'
  };
  const config=window.DALBUTRACK_CONFIG||{};
  const enabled=/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(config.url||'')&&(/^sb_publishable_/.test(config.publishableKey||''));
  const db=enabled&&window.supabase?.createClient(config.url,config.publishableKey,{auth:{persistSession:false,detectSessionInUrl:false}});
  let step='trials', requestedScope=null, demoProfile=null;
  let session=null, active=null, watcher=null, preview=false, generation=0, reloadTimer=0;
  let demoRows=[],demoPoints=[];
  const notify=(table,rows)=>window.dispatchEvent(new CustomEvent('dalbu:'+table,{detail:rows}));
  function stop(){
    generation++;active=null;
    clearTimeout(reloadTimer);
    if(watcher&&db)void db.removeChannel(watcher);
    watcher=null;
    notify('monitoreos',[]);notify('puntos',[]);
  }
  function showPanel(visible){
    app.hidden=!visible;app.inert=!visible;login.hidden=visible;login.inert=visible;out.hidden=!visible;
    get('online-status-label').textContent=preview?'Vista previa local':visible?'Conectando…':'DalbuTrack';
  }
  function open(scope){
    stop();active=scope;
    showPanel(true);
    get('online-scope-label').textContent=preview?'Demo · '+labels[scope]+' · '+demoProfile:labels[scope];
    if(preview){notify('monitoreos',demoRows);notify('puntos',demoPoints);return}
    const token=generation;
    const schedule=()=>{
      clearTimeout(reloadTimer);
      reloadTimer=setTimeout(()=>void refresh(token),140);
    };
    watcher=db.channel('dalbutrack-records-'+scope.replace('/','-'))
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'monitoreos',filter:'scope=eq.'+scope},schedule)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'puntos',filter:'scope=eq.'+scope},schedule)
      .subscribe(state=>{
        if(token!==generation)return;
        get('online-status-label').textContent=state==='SUBSCRIBED'?'En vivo':state==='CHANNEL_ERROR'||state==='TIMED_OUT'?'Sin conexión en vivo':'Conectando…';
        if(state==='SUBSCRIBED')schedule();
      });
    void refresh(token);
  }
  async function refresh(token=generation){
    if(!active||token!==generation||!db||!session)return;
    const scope=active;
    const results=await Promise.all(['monitoreos','puntos'].map(table=>db.from(table).select('*').eq('scope',scope).order('id',{ascending:false}).limit(table==='puntos'?30:300)));
    if(token!==generation)return;
    results.forEach((res,i)=>{if(!res.error)notify(i===0?'monitoreos':'puntos',res.data||[]);});
    if(results.some(r=>r.error))get('online-status-label').textContent='No se pudieron cargar registros';
  }
  window.dalbuStore=Object.freeze({ async add(table,data){
    if(!['monitoreos','puntos'].includes(table)||!active)throw Error('sin sesión');
    if(data.photo&&data.photo.length>125000)throw Error('Foto demasiado grande para esta prueba.');
    if(preview){
      if(table==='monitoreos'){demoRows=[data,...demoRows];notify(table,demoRows)}
      else{demoPoints=[data,...demoPoints];notify(table,demoPoints)}
      return;
    }
    if(!db||!session)throw Error('sin sesión');
    const token=generation;
    const {error}=await db.from(table).insert({...data,scope:active});
    if(error)throw Error('No se pudo guardar en Supabase.');
    await refresh(token);
  }});
  async function showScopes(){
    stop();showPanel(false);
    get('demo-wizard').hidden=true;liveForm.hidden=!!session;scopeForm.hidden=!session;
    status.textContent=session?'Buscando ensayos asignados…':'Ingresá con una cuenta habilitada para el ensayo.';
    if(!session)return;
    get('sign-heading').textContent='Elegí un ensayo asignado';
    const token=generation;
    const {data,error}=await db.from('trial_access').select('scope');
    if(token!==generation)return;
    const items=(data||[]).filter(e=>Object.hasOwn(labels,e.scope));
    if(!error&&requestedScope&&items.some(e=>e.scope===requestedScope)){open(requestedScope);return;}
    trial.replaceChildren(...items.map(e=>new Option(labels[e.scope],e.scope)));
    get('online-open').disabled=!!error||!items.length;
    status.textContent=error?'No se pudieron verificar las asignaciones.':items.length?'Elegí el ensayo que querés abrir.':'Esta cuenta todavía no tiene ensayos asignados.';
  }
  function wizard(next){
    step=next;get('demo-wizard').hidden=false;liveForm.hidden=true;scopeForm.hidden=true;
    const views={trials:'demo-trials',treatment:'demo-treatment',profiles:'demo-profiles',pin:'demo-pin-form'};
    Object.entries(views).forEach(([key,id])=>get(id).hidden=next!==key);
    get('demo-back').hidden=next==='trials';get('demo-real').hidden=next!=='pin'||!db;
    get('sign-heading').textContent={trials:'Elegí un ensayo',treatment:'Elegí un tratamiento',profiles:'Elegí un perfil',pin:'Ingresá la contraseña'}[next];
    status.textContent=next==='pin'?(labels[requestedScope]+' · '+demoProfile+' · Sin datos reales'):next==='profiles'?labels[requestedScope]+' · Perfiles de demostración.':'Demostración sin datos reales.';
    if(next==='pin'){get('demo-pin').value='';get('demo-pin').focus();}
    else if(next==='treatment'){get('demo-treatment-select').focus();}
    else if(next==='profiles'){get('demo-profiles').querySelector('button').focus();}
  }
  get('demo-trials').querySelectorAll('[data-trial]').forEach(b=>b.onclick=()=>{
    requestedScope=b.dataset.trial;demoProfile=null;
    if(requestedScope==='curasemillas'){get('demo-treatment-select').value='';wizard('treatment');}else wizard('profiles');
  });
  get('demo-treatment').onsubmit=e=>{e.preventDefault();const scope='curasemillas/'+get('demo-treatment-select').value;if(Object.hasOwn(labels,scope)){requestedScope=scope;wizard('profiles');}};
  get('demo-profiles').querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>{demoProfile=b.dataset.profile;wizard('pin');});
  get('demo-pin-form').onsubmit=e=>{e.preventDefault();const pin=get('demo-pin');const ok=pin.value==='1212';pin.value='';if(!ok){status.textContent='Contraseña de demostración incorrecta.';pin.focus();return;}if(!Object.hasOwn(labels,requestedScope)||!demoProfile)return;preview=true;demoRows=[];demoPoints=[];open(requestedScope);};
  get('demo-back').onclick=()=>{if(step==='pin'){wizard('profiles');return;}if(step==='profiles'&&requestedScope?.startsWith('curasemillas/')){wizard('treatment');return;}requestedScope=null;wizard('trials');};
  get('demo-real').onclick=()=>{if(!db)return;get('demo-wizard').hidden=true;liveForm.hidden=false;get('sign-heading').textContent='Ingresá con tu cuenta';status.textContent='Solo para cuentas habilitadas en DalbuTrack.';get('online-email').focus();};
  get('online-back').onclick=()=>{get('online-password').value='';wizard('pin');};
  get('online-signin').disabled=!db;
  liveForm.onsubmit=async e=>{
    e.preventDefault();if(!db)return;
    const button=get('online-signin');button.disabled=true;
    try{
      const {data,error}=await db.auth.signInWithPassword({email:get('online-email').value.trim(),password:get('online-password').value});
      get('online-password').value='';
      if(error){status.textContent='No se pudo iniciar sesión. Revisá tu cuenta y contraseña.';return}
      session=data.session;await showScopes();
    }catch{status.textContent='No se pudo conectar.'}
    finally{button.disabled=false}
  };
  scopeForm.onsubmit=e=>{e.preventDefault();if(session&&Object.hasOwn(labels,trial.value))open(trial.value)};
  const back=async()=>{
    preview=false;stop();showPanel(false);liveForm.hidden=false;scopeForm.hidden=true;
    if(db&&session)await db.auth.signOut({scope:'local'});
    session=null;requestedScope=null;demoProfile=null;wizard('trials');
  };
  out.onclick=back;get('online-logout').onclick=back;
  get('online-switch').onclick=()=>{if(preview)back();else if(session){requestedScope=null;get('sign-heading').textContent='Elegí un ensayo asignado';void showScopes();}};
  window.addEventListener('dalbu:ready',()=>{if(!app.hidden)app.inert=false;else login.inert=false},{once:true});
  if(db){
    db.auth.onAuthStateChange((event,newSession)=>{
      if(event==='SIGNED_OUT'){session=null;stop();showPanel(false);requestedScope=null;demoProfile=null;wizard('trials');}
      if(event==='TOKEN_REFRESHED')session=newSession;
    });
    db.auth.getSession().then(({data})=>{if(data.session){session=data.session;void showScopes();}});
  }
})();
