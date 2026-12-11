(() => {
  const $ = s => document.querySelector(s);
  const forms = [$('#pv-cuenta-correo'), $('#pv-cuenta-codigo')];
  const buttons = [...document.querySelectorAll('[data-modo]')];
  const notice = $('#pv-cuenta-aviso');
  const help = $('#pv-cuenta-ayuda');
  const state = $('#pv-cuenta-estado');
  const emailInput = $('#pv-correo');
  const codeInput = $('#pv-codigo');
  const session = $('#pv-cuenta-sesion');
  const config = globalThis.PV_AUTH_CONFIG;
  let project, key;
  if (config && /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(config.projectUrl) &&
      /^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey)) {
    project = config.projectUrl.replace(/\/$/, '');
    key = config.publishableKey;
  }
  let mode = 'ingreso', step = 0, pendingEmail = '', busy = false, accessToken = '';
  const texts = {
    ingreso: ['Ingresar','Si ya tenés una cuenta, ingresá tu correo para recibir un código.'],
    registro: ['Crear cuenta','Registrate con tu correo. Te mandaremos un código para confirmarlo.']
  };
  function message(text = '', error = false) {
    state.textContent = text;
    state.dataset.error = String(error);
  }
  function render() {
    $('#pv-cuenta-modo').textContent = step === 2 ? 'Sesión iniciada' : texts[mode][0];
    help.textContent = step === 1 ? 'Ingresá el código que recibiste en ' + pendingEmail + '.' : texts[mode][1];
    help.hidden = step === 2;
    notice.hidden = Boolean(project);
    buttons.forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.modo === mode));
      b.disabled = busy || step === 2;
    });
    forms.forEach((form, i) => {
      form.hidden = step !== i;
      form.querySelector('fieldset').disabled = !project || busy || step !== i;
    });
    session.hidden = step !== 2;
  }
  async function request(route, payload, token) {
    const headers = {'apikey': key, 'Content-Type': 'application/json'};
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch(project + '/auth/v1/' + route, {
      method: 'POST', headers, cache: 'no-store', credentials: 'omit', redirect: 'error',
      referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000),
      body: payload ? JSON.stringify(payload) : undefined
    });
    if (!response.ok) throw new Error(response.status === 429 ? 'rate-limit' : 'request-failed');
    return response.status === 204 ? null : response.json();
  }
  buttons.forEach(b => b.addEventListener('click', () => {
    mode = b.dataset.modo; step = 0; pendingEmail = ''; codeInput.value = ''; message(); render();
  }));
  forms[0].addEventListener('submit', async event => {
    event.preventDefault();
    if (!project || busy || step !== 0 || !forms[0].reportValidity()) return;
    const email = emailInput.value.trim();
    if (!email) return;
    busy = true; message('Solicitando código…'); render();
    try {
      await request('otp', {email, create_user: mode === 'registro'});
      pendingEmail = email; step = 1;
      message('Si corresponde, vas a recibir el código por correo. Revisá también el correo no deseado.');
    } catch (e) {
      message(e.message === 'rate-limit' ? 'Esperá un momento antes de volver a pedir un código.' : 'No se pudo solicitar el código. Revisá el correo o probá más tarde.', true);
    } finally {
      busy = false; render();
      if (step === 1) codeInput.focus();
    }
  });
  forms[1].addEventListener('submit', async event => {
    event.preventDefault();
    if (!project || busy || step !== 1 || !forms[1].reportValidity()) return;
    const code = codeInput.value;
    if (!/^[0-9]{6}$/.test(code)) return;
    busy = true; message('Verificando código…'); render();
    try {
      const data = await request('verify', {email: pendingEmail, token: code, type: 'email'});
      if (typeof data?.access_token !== 'string' || !data?.user?.id) throw new Error('missing-session');
      accessToken = data.access_token;
      $('#pv-cuenta-identidad').textContent = data.user.email || pendingEmail;
      pendingEmail = ''; codeInput.value = ''; emailInput.value = ''; step = 2; message();
    } catch (e) {
      message(e.message === 'rate-limit' ? 'Esperá un momento e intentá otra vez.' : 'No se pudo validar el código. Revisalo o pedí uno nuevo.', true);
    } finally { busy = false; render(); }
  });
  $('#pv-cuenta-editar').addEventListener('click', () => {
    step = 0; pendingEmail = ''; codeInput.value = ''; message(); render(); emailInput.focus();
  });
  $('#pv-cuenta-salir').addEventListener('click', async () => {
    const token = accessToken; accessToken = ''; step = 0;
    $('#pv-cuenta-identidad').textContent = ''; message('Sesión cerrada en esta página.'); render();
    if (token) await request('logout?scope=local', undefined, token).catch(() => {});
  });
  render();
})();
