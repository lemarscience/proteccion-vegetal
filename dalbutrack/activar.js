(() => {
'use strict';
const args=new URLSearchParams(location.hash.slice(1));
let invite=args.get('invite'), team=args.get('equipo');
if(location.hash)history.replaceState(null,'',location.pathname+location.search);
const status=document.getElementById('activation-status'), form=document.getElementById('set-pass');
const pass=document.getElementById('new-pass'), again=document.getElementById('confirm-pass'), entry=document.getElementById('entry');
const config=window.DALBUTRACK_CONFIG;
if(!/^[a-f0-9]{64}$/.test(invite||'')||!/^[a-f0-9]{64}$/.test(team||'')||!config||!window.supabase){status.textContent='Abrí el enlace privado que te dio el administrador.';return;}
const db=window.supabase.createClient(config.url,config.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
form.hidden=false;let verified=false, busy=false;
form.onsubmit=async e=>{
 e.preventDefault();if(busy)return;
 if(pass.value!==again.value||pass.value.length<12){status.textContent='Las contraseñas deben coincidir y tener 12 caracteres o más.';return;}
 const submit=form.querySelector('button');busy=true;submit.disabled=true;status.textContent='Activando…';
 try{
  if(!verified){
   const res=await db.auth.verifyOtp({token_hash:invite,type:'invite'});
   if(res.error||!res.data?.session){status.textContent='El enlace de activación venció o ya fue usado.';return;}
   verified=true;invite=null;
  }
  const result=await db.auth.updateUser({password:pass.value});
  if(result.error){status.textContent='No se pudo guardar. Probá una contraseña distinta y más larga.';return;}
  form.reset();form.hidden=true;
  await db.auth.signOut({scope:'local'}).catch(()=>{});
  entry.href='./?v=13#equipo='+team;team=null;entry.hidden=false;status.textContent='Tu cuenta está lista. Guardá el enlace de entrada para volver.';
 }catch{status.textContent='No se pudo conectar. Podés reintentar en esta ventana.';}
 finally{busy=false;submit.disabled=false;}
};
})();