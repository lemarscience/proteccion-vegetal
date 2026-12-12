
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
  let db=null, dbLoad=null;
  const hasScope=scope=>Object.prototype.hasOwnProperty.call(labels,scope);
  let step='trials', demoUnlocked=false, linked=null, pendingScope=null, entryRun=0;
  const entryKey = new URLSearchParams(window.location.hash.slice(1)).get('equipo');
  if(entryKey)window.history.replaceState(null,'',window.location.pathname+window.location.search);
  let session=null, active=null, watcher=null, preview=false, generation=0, reloadTimer=0;
  let demoRows=[],demoPoints=[];
  const notify=(table,rows)=>window.dispatchEvent(new CustomEvent('dalbu:'+table,{detail:rows}));
  let sketch=null, releasePlantBridge=null;
  function closeSketch(){
    if(!sketch)return;
    const current=sketch;sketch=null;releasePlantBridge?.();releasePlantBridge=null;
    if(current.open)current.close();
    current.remove();
  }
  function showSketch(){
    showPanel(false);login.hidden=true;login.inert=true;
    const dialog=document.createElement('dialog');dialog.id='infectivas-sketch';dialog.setAttribute('aria-label','Croquis 3D de Infectivas');
    const bar=document.createElement('div');bar.className='infectivas-sketch-bar';
    const heading=document.createElement('strong');heading.textContent='Infectivas';
    const back=document.createElement('button');back.type='button';back.textContent='Volver a ensayos';
    const frame=document.createElement('iframe');frame.title='Croquis 3D de Infectivas';frame.src='./croquis-3d.html?embed=1&v=5';
    const leave=()=>{closeSketch();preview=false;if(session)void showScopes();else{stop();showPanel(false);wizard('trials');}};
    back.addEventListener('click',leave);dialog.addEventListener('cancel',e=>{e.preventDefault();leave();});
    bar.append(heading,back);dialog.append(bar,frame);document.body.append(dialog);sketch=dialog;
    releasePlantBridge=window.dalbuPlantBridge?.attach(frame,{db:session?db:null,preview});
    dialog.showModal();back.focus();
  }
  function stop(){
    generation++;
    closeSketch();
    window.dalbuTeamRoster?.clear();window.dalbuAdmin?.clear();active=null;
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
    stop();
    if(scope==='infectivas'){showSketch();return;}
    active=scope;
    showPanel(true);
    get('online-scope-label').textContent=preview?'Demo · '+labels[scope]:labels[scope];
    if(preview){notify('monitoreos',demoRows);notify('puntos',demoPoints);return}
    if(session&&db)void window.dalbuAdmin?.activate(db,labels).catch(()=>{});
    if(session&&db)window.dalbuTeamRoster?.activate(scope,async selected_scope=>{
      const registry=await db.rpc('dalbu_owner_pending_roster');
      if(!registry.error&&Array.isArray(registry.data)&&registry.data.length&&linked?.name){
        const rows=registry.data.map(row=>({...row,is_pending:true}));
        const scoped=await db.rpc('dalbu_team_for_scope',{selected_scope});
        for(const row of scoped.data||[]){
          if(!row.is_self&&!String(row.display_name||'').endsWith(' · por activar'))rows.push(row);
        }
        rows.push({display_name:linked.name,is_self:true,avatar_data:linked.avatar||null});
        return {data:rows,allProfiles:true};
      }
      return db.rpc('dalbu_team_for_scope',{selected_scope});
    });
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
    const items=(data||[]).filter(e=>hasScope(e.scope));
    trial.replaceChildren(...items.map(e=>new Option(labels[e.scope],e.scope)));
    get('online-open').disabled=!!error||!items.length;
    status.textContent=error?'No se pudieron verificar las asignaciones.':items.length?'Elegí el ensayo que querés abrir.':'Esta cuenta todavía no tiene ensayos asignados.';
  }
  const demoViews={trials:'demo-trials',treatment:'demo-treatment',profile:'linked-profile'};
  function wizard(next){
    step=next;get('demo-wizard').hidden=false;liveForm.hidden=true;scopeForm.hidden=true;
    Object.entries(demoViews).forEach(([key,id])=>get(id).hidden=next!==key);
    get('demo-back').hidden=next==='trials';get('demo-keys').hidden=next==='profile';
    get('sign-heading').textContent={trials:'Elegí un ensayo',treatment:'Elegí un tratamiento',profile:'Elegí tu perfil'}[next];
    status.textContent=linked?(next==='profile'?labels[pendingScope]:'Acceso privado del equipo.'):entryKey?'Enlace privado del equipo.':next==='treatment'?'Curasemillas · demostración sin datos reales.':'Demostración sin datos reales.';
    get(demoViews[next]).querySelector('button:not([hidden])')?.focus();
  }
  function demoOpen(scope){if(!demoUnlocked||!hasScope(scope))return;if(linked){if(!linked.scopes.includes(scope))return;pendingScope=scope;wizard('profile');return;}preview=true;demoRows=[];demoPoints=[];open(scope);}
  get('demo-trials').querySelectorAll('[data-trial]').forEach(b=>b.onclick=()=>{if(!demoUnlocked)return;const trial=b.dataset.trial;if(trial==='curasemillas')wizard('treatment');else demoOpen(trial);});
  get('demo-treatment').querySelectorAll('[data-treatment]').forEach(b=>b.onclick=()=>demoOpen('curasemillas/'+b.dataset.treatment));
  function filterChoices(){
    for(const b of get('demo-trials').querySelectorAll('[data-trial]')) b.hidden=!!linked&&!linked.scopes.some(s=>s===b.dataset.trial||s.startsWith(b.dataset.trial+'/'));
    for(const b of get('demo-treatment').querySelectorAll('[data-treatment]'))b.hidden=!!linked&&!linked.scopes.includes('curasemillas/'+b.dataset.treatment);
  }
  async function prepareEntry(){
    const run=++entryRun;linked=null;pendingScope=null;demoUnlocked=false;
    if(!entryKey){demoUnlocked=true;filterChoices();wizard('trials');return;}
    get('demo-wizard').hidden=true;liveForm.hidden=true;scopeForm.hidden=true;
    get('sign-heading').textContent='Elegí un ensayo';
    if(!enabled||!(/^[a-f0-9]{64}$/).test(entryKey)){status.textContent='El enlace privado no es válido.';return;}
    status.textContent='Verificando el acceso privado...';
    try{
      await getDb();const {data,error}=await db.rpc('dalbu_device_profile',{entry_key:entryKey});if(run!==entryRun)return;const record=Array.isArray(data)?data[0]:null;
      if(error||!record||typeof record.login_id!=='string'||typeof record.display_name!=='string'){status.textContent='El enlace privado no es válido o venció.';return;}
      const scopes=(record.scopes||[]).filter(hasScope);if(!scopes.length){status.textContent='La cuenta no tiene ensayos asignados.';return;}
      linked={loginId:record.login_id,scopes,name:record.display_name};get('linked-profile-name').textContent=linked.name;
      const img=get('linked-profile-photo');const photo=record.avatar_data;linked.avatar=photo;img.hidden=true;img.removeAttribute('src');
      if(typeof photo==='string'&&photo.length<=200000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo)){img.src=photo;img.hidden=false;}
      demoUnlocked=true;filterChoices();wizard('trials');
    }catch{if(run===entryRun)status.textContent='No se pudo conectar. Volvé a abrir tu enlace.';}
  }
  get('demo-back').onclick=()=>{if(step==='profile'){wizard(pendingScope?.startsWith('curasemillas/')?'treatment':'trials');return;}if(step==='treatment')wizard('trials');};
  get('linked-profile-button').onclick=()=>{if(!linked||!pendingScope)return;get('demo-wizard').hidden=true;liveForm.hidden=false;get('sign-heading').textContent='Ingresá tu contraseña';get('online-person-name').textContent=linked.name;status.textContent='Ensayo: '+labels[pendingScope];get('online-password').focus();};
  get('online-back').onclick=()=>{get('online-password').value='';wizard('profile');};
  window.addEventListener('keydown',e=>{
    if(!demoUnlocked||get('demo-wizard').hidden||login.hidden|| (step!=='trials'&&step!=='treatment') || e.ctrlKey||e.altKey||e.metaKey||e.repeat||!/^([1-4])$/.test(e.key))return;
    const choice=get(demoViews[step]).querySelectorAll('button:not([hidden])')[Number(e.key)-1];if(choice){e.preventDefault();choice.click();}
  });
  get('online-signin').disabled=!enabled;
  liveForm.onsubmit=async e=>{
    e.preventDefault();if(!enabled||!linked||!pendingScope)return;
    const button=get('online-signin');button.disabled=true;
    try{
      await getDb();
      const {data,error}=await db.auth.signInWithPassword({email:linked.loginId,password:get('online-password').value});
      get('online-password').value='';
      if(error){status.textContent='No se pudo iniciar sesión. Revisá tu cuenta y contraseña.';return}
      session=data.session;const verify=await db.from('trial_access').select('scope').eq('scope',pendingScope).maybeSingle();if(session&&!verify.error&&verify.data?.scope===pendingScope){preview=false;open(pendingScope);}else if(session)await showScopes();
    }catch{status.textContent='No se pudo conectar.'}
    finally{button.disabled=false}
  };
  scopeForm.onsubmit=e=>{e.preventDefault();if(session&&hasScope(trial.value))open(trial.value)};
  const back=async()=>{
    preview=false;stop();showPanel(false);liveForm.hidden=false;scopeForm.hidden=true;
    if(db&&session)await db.auth.signOut({scope:'local'});
    session=null;await prepareEntry();
  };
  out.onclick=back;get('online-logout').onclick=back;
  get('online-switch').onclick=()=>{if(preview){preview=false;stop();showPanel(false);wizard('trials');}else if(session)void showScopes();};
  function getDb(){
    if(db)return Promise.resolve(db);
    if(dbLoad)return dbLoad;
    dbLoad=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='./vendor/supabase.js';
      const timer=setTimeout(()=>{script.remove();reject(new Error('Tiempo de espera agotado'))},12000);
      script.onerror=()=>{clearTimeout(timer);script.remove();reject(new Error('No se pudo cargar la conexión'))};
      script.onload=()=>{clearTimeout(timer);try{
        db=window.supabase.createClient(config.url,config.publishableKey,{auth:{persistSession:false,detectSessionInUrl:false}});
        db.auth.onAuthStateChange((event,newSession)=>{
          if(event==='SIGNED_OUT'&&session){session=null;stop();showPanel(false);void prepareEntry();}
          if(event==='TOKEN_REFRESHED')session=newSession;
        });
        resolve(db);
      }catch(error){script.remove();reject(error);}};
      document.head.append(script);
    }).catch(error=>{dbLoad=null;throw error;});
    return dbLoad;
  }
  void prepareEntry();
})();
