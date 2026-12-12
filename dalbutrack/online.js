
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
  let step='pin', demoUnlocked=false;
  let session=null, active=null, watcher=null, preview=false, generation=0, reloadTimer=0;
  let demoRows=[],demoPoints=[];
  const notify=(table,rows)=>window.dispatchEvent(new CustomEvent('dalbu:'+table,{detail:rows}));
  function stop(){
    generation++;
    window.dalbuTeamRoster?.clear();active=null;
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
    get('online-scope-label').textContent=preview?'Demo · '+labels[scope]:labels[scope];
    if(preview){notify('monitoreos',demoRows);notify('puntos',demoPoints);return}
    if(session&&db)window.dalbuTeamRoster?.activate(scope,selected_scope=>db.rpc('dalbu_team_for_scope',{selected_scope}));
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
  const demoViews={pin:'demo-pin-form',trials:'demo-trials',treatment:'demo-treatment'};
  function wizard(next){
    step=next;get('demo-wizard').hidden=false;liveForm.hidden=true;scopeForm.hidden=true;
    Object.entries(demoViews).forEach(([key,id])=>get(id).hidden=next!==key);
    get('demo-back').hidden=next==='pin';get('demo-real').hidden=next!=='pin'||!enabled;get('demo-keys').hidden=next==='pin';
    get('sign-heading').textContent={trials:'Elegí un ensayo',treatment:'Elegí un tratamiento',pin:'Entrá a DalbuTrack'}[next];
    status.textContent=next==='treatment'?'Curasemillas · demostración sin datos reales.':'Demostración sin datos reales.';
    if(next==='pin'){get('demo-pin').value='';get('demo-pin').focus();}
    else get(demoViews[next]).querySelector('button').focus();
  }
  function demoOpen(scope){if(!demoUnlocked||!hasScope(scope))return;preview=true;demoRows=[];demoPoints=[];open(scope);}
  get('demo-trials').querySelectorAll('[data-trial]').forEach(b=>b.onclick=()=>{if(!demoUnlocked)return;const trial=b.dataset.trial;if(trial==='curasemillas')wizard('treatment');else demoOpen(trial);});
  get('demo-treatment').querySelectorAll('[data-treatment]').forEach(b=>b.onclick=()=>demoOpen('curasemillas/'+b.dataset.treatment));
  get('demo-pin-form').onsubmit=e=>{e.preventDefault();const pin=get('demo-pin');const ok=pin.value.trim()==='1212';pin.value='';if(!ok){status.textContent='Código incorrecto. Para la demo usá 1212.';pin.focus();return;}demoUnlocked=true;wizard('trials');};
  get('demo-back').onclick=()=>{if(step==='treatment'){wizard('trials');return;}demoUnlocked=false;wizard('pin');};
  get('demo-real').onclick=()=>{if(!enabled)return;get('demo-wizard').hidden=true;liveForm.hidden=false;get('sign-heading').textContent='Ingresá con tu cuenta';status.textContent='Solo para cuentas habilitadas en DalbuTrack.';get('online-email').focus();};
  get('online-back').onclick=()=>{get('online-password').value='';wizard('pin');};
  window.addEventListener('keydown',e=>{
    if(!demoUnlocked||get('demo-wizard').hidden||login.hidden|| (step!=='trials'&&step!=='treatment') || e.ctrlKey||e.altKey||e.metaKey||e.repeat||!/^([1-4])$/.test(e.key))return;
    const choice=get(demoViews[step]).querySelectorAll('button')[Number(e.key)-1];if(choice){e.preventDefault();choice.click();}
  });
  get('online-signin').disabled=!enabled;get('demo-real').hidden=!enabled;
  liveForm.onsubmit=async e=>{
    e.preventDefault();if(!enabled)return;
    const button=get('online-signin');button.disabled=true;
    try{
      await getDb();
      const {data,error}=await db.auth.signInWithPassword({email:get('online-email').value.trim(),password:get('online-password').value});
      get('online-password').value='';
      if(error){status.textContent='No se pudo iniciar sesión. Revisá tu cuenta y contraseña.';return}
      session=data.session;await showScopes();
    }catch{status.textContent='No se pudo conectar.'}
    finally{button.disabled=false}
  };
  scopeForm.onsubmit=e=>{e.preventDefault();if(session&&hasScope(trial.value))open(trial.value)};
  const back=async()=>{
    preview=false;stop();showPanel(false);liveForm.hidden=false;scopeForm.hidden=true;
    if(db&&session)await db.auth.signOut({scope:'local'});
    session=null;demoUnlocked=false;wizard('pin');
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
          if(event==='SIGNED_OUT'){session=null;stop();showPanel(false);demoUnlocked=false;wizard('pin');}
          if(event==='TOKEN_REFRESHED')session=newSession;
        });
        resolve(db);
      }catch(error){script.remove();reject(error);}};
      document.head.append(script);
    }).catch(error=>{dbLoad=null;throw error;});
    return dbLoad;
  }
})();
