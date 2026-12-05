/* DC Soporte · centro de control de la plataforma DC Gestión Jurídica
   Solo la cuenta de plataforma puede ver datos: cada consulta la verifica el servidor. */
'use strict';
const VERSION = '1.9.2';
const SB = 'https://okvxxppudwbcldxpxyfw.supabase.co';
const LLAVE = 'sb_publishable_oDR8SiWeo1owprP7to2azQ_S30AT_8Y';
const CLAVE_SESION = 'dcsoporte-sesion';
const INACTIVIDAD_MIN = 15;
const ZONA = 'America/Bogota';

const $app = document.getElementById('app');
const E = { vista: 'inicio', filtro: 'todos', busca: '', det: null, detTab: 'resumen', tablero: null, despachos: null, detalle: null, perfil: null, ventas: null, periodo: 'mes', verTodosMov: false, soporte: null, modo: null, vivo: null, todasAcc: false, sopTab: 'buzon', buzTab: 'abiertos', buzon: null, caso: null, casoId: null, vtab: 'mov', aper: 'mes', aatras: 0, aint: false, analitica: null, wper: '24h', web: null, wanios: null };

/* ---------- utilidades ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function ic(nombre, peso = 'regular', tam = 20) {
  const k = ICONOS[nombre + ':' + peso] || ICONOS[nombre + ':regular'] || ICONOS[nombre + ':dt'] || ICONOS[nombre + ':bold'] || '';
  return `<svg class="ico" width="${tam}" height="${tam}" viewBox="0 0 256 256" aria-hidden="true">${k}</svg>`;
}
const pesos = n => '$' + Math.round(Number(n) || 0).toLocaleString('es-CO');
const corto = n => { n = Number(n) || 0; if (n >= 1e6) return (n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + 'M'; if (n >= 1e3) return Math.round(n / 1e3) + 'K'; return String(n); };
const fecha = (f, o) => f ? new Date(f).toLocaleDateString('es-CO', Object.assign({ timeZone: ZONA, day: '2-digit', month: '2-digit', year: 'numeric' }, o || {})) : '—';
const hora = f => f ? new Date(f).toLocaleTimeString('es-CO', { timeZone: ZONA, hour: 'numeric', minute: '2-digit' }) : '';
function hace(f) {
  if (!f) return 'Nunca';
  const m = Math.round((Date.now() - new Date(f).getTime()) / 60000);
  if (m < -60) { const d = Math.ceil(-m / 1440); return d <= 1 ? 'Mañana' : `En ${d} días`; }
  if (m < 1) return 'Ahora'; if (m < 60) return `Hace ${m} min`;
  const h = Math.round(m / 60); if (h < 24) return `Hace ${h} h`;
  const d = Math.round(h / 24); if (d === 1) return 'Ayer'; if (d < 30) return `Hace ${d} días`;
  return fecha(f);
}
const duracion = min => { min = Math.round(min || 0); const h = Math.floor(min / 60), m = min % 60; return h ? `${h} h ${m ? m + ' min' : ''}`.trim() : `${m} min`; };
const iniciales = n => String(n || '?').replace(/[^\p{L}\s]/gu, ' ').trim().split(/\s+/).filter(w => w.length > 2 || /^[A-ZÁÉÍÓÚÑ]/.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); }
const TIPO = { pago: ['Pago', 'e-pago'], prueba: ['Prueba', 'e-prueba'], invitado: ['Invitado', 'e-invitado'] };
function salud(n) { let s = ''; const c = n >= 4 ? 'g' : n === 3 ? 'y' : 'r'; for (let i = 1; i <= 5; i++) s += `<s class="${i <= n ? c : ''}"></s>`; return `<span class="salud" title="Salud ${n} de 5">${s}</span>`; }

/* ---------- sesión (se borra al cerrar el navegador) ---------- */
function leerSesion() { try { return JSON.parse(sessionStorage.getItem(CLAVE_SESION)); } catch (e) { return null; } }
function guardarSesion(s) { try { sessionStorage.setItem(CLAVE_SESION, JSON.stringify(s)); } catch (e) { } }
function borrarSesion() { try { sessionStorage.removeItem(CLAVE_SESION); } catch (e) { } }
// Sesión que entrega la huella: se lee el vencimiento y el correo del mismo token.
function sesionDeTokens(v) {
  let p = {}; try { p = JSON.parse(atob(v.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { }
  const s = { t: v.access_token, r: v.refresh_token, exp: p.exp ? p.exp * 1000 - 60000 : Date.now() + 50 * 60000, correo: p.email || '' };
  return s;
}
function saludo() { const h = Number(new Date().toLocaleString('en-US', { timeZone: ZONA, hour: 'numeric', hour12: false })) % 24; return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'; }
const taparCorreo = c => { const m = String(c || '').match(/^(.{1,2})[^@]*(@.+)$/); return m ? m[1] + '•••' + m[2] : ''; };
async function auth(tipo, cuerpo) {
  const r = await fetch(`${SB}/auth/v1/token?grant_type=${tipo}`, { method: 'POST', headers: { apikey: LLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.msg || 'No se pudo entrar');
  const s = { t: j.access_token, r: j.refresh_token, exp: Date.now() + (j.expires_in - 60) * 1000, correo: j.user && j.user.email };
  guardarSesion(s); return s;
}
async function token() {
  let s = leerSesion(); if (!s) throw new Error('SIN_SESION');
  if (Date.now() > s.exp) { try { s = await auth('refresh_token', { refresh_token: s.r }); } catch (e) { borrarSesion(); throw new Error('SIN_SESION'); } }
  return s.t;
}
async function rpc(fn, datos = {}) {
  const t = await token();
  const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: LLAVE, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ datos }) });
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    const msg = (j && (j.message || j.hint)) || 'Error del servidor';
    if (r.status === 401 || /DC403|solo de la plataforma|JWT/i.test(msg)) { borrarSesion(); throw new Error('NO_PLATAFORMA'); }
    throw new Error(msg);
  }
  return j;
}
async function salir(motivo) {
  const s = leerSesion();
  if (s) fetch(`${SB}/auth/v1/logout`, { method: 'POST', headers: { apikey: LLAVE, Authorization: 'Bearer ' + s.t } }).catch(() => { });
  pararVivo(); try { sessionStorage.removeItem(CLAVE_USO); } catch (e) { } document.querySelectorAll('.hoja').forEach(h => h.remove());
  pilaNav = []; borrarSesion(); Object.assign(E, { tablero: null, despachos: null, detalle: null, det: null, ventas: null, analitica: null, web: null, opiniones: null, docdai: null, dper: 'mes', datras: 0, vtab: 'mov', vista: 'inicio', soporte: null, modo: null, vivo: null, buzon: null, caso: null, casoId: null, ajustes: null, ajSec: null, borrador: '' });
  pintarEntrada(motivo);
}
let reloj = null, vigilando = false;
// Cierre por inactividad (1.6.2): se guarda la hora del último toque o tecla y se revisa cada 20 segundos y al volver
// a la app. Así se cierra aunque el celular haya estado bloqueado o la pestaña en segundo plano (ahí el navegador
// congela los relojes). Solo cuentan los toques y teclas de la persona: el desplazamiento no, porque la app también
// se desplaza sola al actualizarse cada 15 segundos.
const CLAVE_USO = 'dcsoporte-ultimo-uso';
function marcarUso() { try { sessionStorage.setItem(CLAVE_USO, String(Date.now())); } catch (e) { } }
function ultimoUso() { try { return Number(sessionStorage.getItem(CLAVE_USO)) || 0; } catch (e) { return 0; } }
function revisarInactividad() {
  if (!leerSesion()) return;
  const u = ultimoUso();
  if (u && Date.now() - u >= INACTIVIDAD_MIN * 60000) salir('Se cerró la sesión por 15 minutos sin uso.');
}
function reiniciarInactividad() { if (leerSesion()) marcarUso(); }
function vigilarInactividad() {
  if (!vigilando) {
    vigilando = true;
    ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => addEventListener(ev, reiniciarInactividad, { passive: true }));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') revisarInactividad(); });
    addEventListener('focus', revisarInactividad); addEventListener('pageshow', revisarInactividad);
    setInterval(revisarInactividad, 20000);
  }
  marcarUso();
}

/* ---------- entrada (copia de la entrada de la web de DC Gestión Jurídica) ---------- */
let apagarEntrada = null;
function pintarEntrada(aviso) {
  if (apagarEntrada) apagarEntrada();
  $app.classList.add('modo-ent');
  const sv = (vb, cuerpo, extra) => `<svg viewBox="${vb}" fill="none" ${extra || ''}>${cuerpo}</svg>`;
  const mv = (icono, t) => `<div class="mv">${ic(icono, 'dt', 46)}${t}</div>`;
  $app.innerHTML = `<main class="ent">
  <div class="cielo"></div><canvas id="red" aria-hidden="true"></canvas><canvas id="chispas" aria-hidden="true"></canvas>
  <section class="ent-marca"><div class="marca-in" id="marcaIn">
    <div class="escenario" id="logo3d" role="img" aria-label="DC Soporte">
      <div class="ent-logo capa" data-p="-.5"><div class="fondo-logo"></div><div class="luz-logo"></div><div class="barrido"></div></div>
      <svg class="filo" viewBox="0 0 228 200" aria-hidden="true"><defs><linearGradient id="gfilo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe2ff"/><stop offset=".35" stop-color="#4f86ea"/><stop offset=".7" stop-color="#173a86"/><stop offset="1" stop-color="#8fb6ff"/></linearGradient></defs><rect x="1.5" y="1.5" width="225" height="197" rx="29" pathLength="1000"/></svg>
      <div class="letra capa" data-p="1.15" id="letraD"></div><div class="letra capa" data-p="1.15" id="letraC"></div>
    </div>
    <div class="nombre capa" data-p=".5"><span class="tinta">DC Soporte<sup>®</sup></span></div>
    <div class="linea-oro capa" data-p=".4"></div>
    <div class="lema capa" data-p=".3">Centro de control y soporte</div>
    <div class="frase capa" data-p=".2"><span class="ent-barra"></span><p>Control, soporte y crecimiento<br>de toda la plataforma.</p></div>
    <div class="modulos capa" data-p=".12">${mv('buildings', 'Despachos')}${mv('chart-line-up', 'Ventas')}${mv('headset', 'Soporte')}</div>
  </div></section>
  <section class="tarjeta" id="tarjeta"></section>
  <div class="version">DC Soporte · Versión ${VERSION}</div>
</main>`;
  const tarjeta = document.getElementById('tarjeta');
  const AVATAR = `    <div class="avatar">${sv('0 0 24 24', '<circle cx="12" cy="8" r="4.2"/><path d="M4 20.5c0-4.2 3.6-6.8 8-6.8s8 2.6 8 6.8z" stroke-linejoin="round"/>', 'stroke="#fff" stroke-width="1.8"')}</div>`;
  const SELLOS = `    <div class="sellos">
      <div class="sello">${sv('0 0 24 24', '<path d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6z"/><path d="M8.3 12l2.6 2.6 4.9-5"/>', 'stroke="#141d33" stroke-width="1.6" stroke-linejoin="round"')}Datos seguros</div>
      <div class="sello">${sv('0 0 24 24', '<rect x="4" y="10.5" width="16" height="11" rx="1.5"/><path d="M7.5 10.5V7.5a4.5 4.5 0 0 1 9 0v3"/><path d="M12 14.5v3"/>', 'stroke="#141d33" stroke-width="1.6" stroke-linejoin="round"')}Acceso exclusivo</div>
      <div class="sello">${sv('0 0 24 24', '<path d="M12 3l10 5-10 5L2 8z"/><path d="M2 12l10 5 10-5M2 16l10 5 10-5"/>', 'stroke="#141d33" stroke-width="1.6" stroke-linejoin="round"')}Registro de auditoría</div>
    </div>`;
  // Formulario de contraseña (lo de siempre).
  const formClave = (msgInicial) => {
  tarjeta.innerHTML = AVATAR + `
    <h1>Iniciar Sesión</h1>
    <div class="sub">Acceda a su centro de control y soporte</div>
    <div class="subraya"></div>
    <label class="campo">${sv('0 0 24 24', '<rect x="2.5" y="5" width="19" height="14" rx="1.5"/><path d="M3 6l9 7 9-7"/>', 'stroke="#1b2438" stroke-width="1.8"')}
      <input id="correo" type="email" autocomplete="username" placeholder="Correo electrónico"></label>
    <label class="campo">${sv('0 0 24 24', '<rect x="4" y="10.5" width="16" height="11" rx="1.5"/><path d="M7.5 10.5V7.5a4.5 4.5 0 0 1 9 0v3"/><circle cx="12" cy="15" r="1.4" fill="#1b2438"/><path d="M12 16v2.5"/>', 'stroke="#1b2438" stroke-width="1.8"')}
      <input id="clave" type="password" autocomplete="current-password" placeholder="Contraseña">
      <button type="button" class="ojo" id="ver" aria-label="Mostrar contraseña"></button></label>
    <div id="msg"></div>
    <div class="olvido"><button type="button" id="olvido">¿Olvidó su contraseña?</button></div>
    <button class="btn-ent" id="entrar">${sv('0 0 40 36', '<path d="M22 4h10a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H22"/><path d="M4 18h21M17 10l8 8-8 8"/>', 'stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"')}<span>Ingresar</span></button>` + SELLOS;
  if (msgInicial) document.getElementById('msg').innerHTML = `<div class="msg mal">${esc(msgInicial)}</div>`;
  const ojo = (abierto) => sv('0 0 24 24', abierto
    ? '<path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3.3"/>'
    : '<path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3.3"/><path d="M3 3l18 18"/>', 'stroke="#1b2438" stroke-width="1.9"');
  const c = document.getElementById('correo'), k = document.getElementById('clave'), b = document.getElementById('entrar'), v = document.getElementById('ver'), msg = document.getElementById('msg');
  const decir = (t, bien) => { msg.innerHTML = t ? `<div class="msg ${bien ? 'bien' : 'mal'}">${esc(t)}</div>` : ''; };
  v.innerHTML = ojo(true);
  v.onclick = () => { const ver = k.type === 'password'; k.type = ver ? 'text' : 'password'; v.innerHTML = ojo(!ver); v.setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña'); };
  const ir = async () => {
    if (!c.value.trim() || !k.value) return decir('Escriba su correo y su contraseña.');
    b.disabled = true; b.querySelector('span').textContent = 'Un momento…'; decir('');
    try { await auth('password', { email: c.value.trim(), password: k.value }); if (apagarEntrada) { apagarEntrada(); apagarEntrada = null; } E.via = 'clave'; await iniciar(); }
    catch (e) {
      b.disabled = false; b.querySelector('span').textContent = 'Ingresar';
      decir(e.message === 'NO_PLATAFORMA' ? 'Esta cuenta no es la de la plataforma. Solo el dueño puede entrar.' : 'Correo o contraseña incorrectos.');
    }
  };
  document.getElementById('olvido').onclick = async () => {
    const correo = c.value.trim();
    if (!correo) { decir('Escriba su correo arriba y vuelva a tocar «¿Olvidó su contraseña?».'); c.focus(); return; }
    try {
      const r = await fetch(`${SB}/auth/v1/recover`, { method: 'POST', headers: { apikey: LLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: correo }) });
      if (!r.ok) throw new Error();
      decir('Le enviamos al correo un enlace para crear una contraseña nueva.', true);
    } catch (e) { decir('No se pudo enviar el enlace. Intente de nuevo en un momento.'); }
  };
  b.onclick = ir; [c, k].forEach(i => i.onkeydown = e => { if (e.key === 'Enter') ir(); });
  const g = DCHuella.quien(); if (!c.value && g.correo && DCHuella.activaAqui()) c.value = g.correo;
  };
  // Entrada con huella estilo banco: aparece sola si la huella está activa en este equipo.
  const formHuella = () => {
    const g = DCHuella.quien();
    tarjeta.innerHTML = AVATAR + `<div class="hb">
      <div class="hb-hola">${esc(saludo())},</div><div class="hb-nom">${esc(g.nombre || 'Bienvenido')}</div><div class="hb-correo">${esc(taparCorreo(g.correo))}</div>
      <button type="button" class="hb-circ" id="hb-tocar" aria-label="Entrar con su huella">${ic('fingerprint', 'regular', 64)}</button>
      <div class="hb-toque" id="hb-toque">Toque para entrar con su huella</div><div class="hb-toque2">También sirve el reconocimiento de la cara</div>
      <div id="msg">${aviso ? `<div class="msg mal">${esc(aviso)}</div>` : ''}</div>
      <button type="button" class="hb-clave" id="hb-clave">Entrar con contraseña</button>
      <button type="button" class="hb-cambio" id="hb-cambio">¿No es usted? <b>Entrar con otra cuenta</b></button></div>` + SELLOS;
    const msg = document.getElementById('msg'), toque = document.getElementById('hb-toque'), circ = document.getElementById('hb-tocar');
    const decir = t => { msg.innerHTML = t ? `<div class="msg mal">${esc(t)}</div>` : ''; };
    DCHuella.prepararReto();
    let entrando = false;
    DCHuella.alFirmar = () => { tarjeta.classList.add('hb-entrando'); toque.textContent = 'Entrando…'; };
    circ.onclick = async () => {
      if (entrando) return; entrando = true; circ.disabled = true; decir('');
      try {
        const v = await DCHuella.entrar();
        if (!v) return;
        guardarSesion(sesionDeTokens(v));
        if (apagarEntrada) { apagarEntrada(); apagarEntrada = null; }
        E.via = 'huella'; await iniciar(); return;
      } catch (e) {
        decir(e.message);
        if (e.estado === 404) return formClave(e.message);
      } finally {
        entrando = false; circ.disabled = false; tarjeta.classList.remove('hb-entrando'); toque.textContent = 'Toque para entrar con su huella';
        if (document.getElementById('hb-tocar')) DCHuella.prepararReto();
      }
    };
    document.getElementById('hb-clave').onclick = () => formClave();
    document.getElementById('hb-cambio').onclick = () => { DCHuella.olvidar(); formClave(); const c = document.getElementById('correo'); if (c) c.value = ''; };
  };
  formClave(aviso);
  if (DCHuella.activaAqui()) DCHuella.disponible().then(ok => { if (ok && document.getElementById('tarjeta') === tarjeta && !document.getElementById('clave').value) formHuella(); });
  apagarEntrada = efectosEntrada();
}

/* ---------- armazón ---------- */
function nav() {
  const it = (v, icono, t) => `<button class="it ${E.vista === v ? 'on' : ''}" data-ir="${v}">${ic(icono, E.vista === v ? 'fill' : 'regular', 25)}${t}</button>`;
  const on = E.vista === 'inicio';
  return `<nav class="nav"><div class="base">${it('despachos', 'buildings', 'Despachos')}${it('ventas', 'chart-line-up', 'Ventas')}<div class="hueco"></div>${it('soporte', 'lifebuoy', 'Soporte')}${it('ajustes', 'gear-six', 'Ajustes')}</div>
    <button class="centro ${on ? 'on' : ''}" data-ir="inicio" aria-label="Inicio">${ic('house', on ? 'fill' : 'bold', 32)}</button><span class="lab ${on ? 'on' : ''}">Inicio</span></nav>`;
}
/* 1.6.6 · Botón o gesto de regresar del celular y la tableta: vuelve a la pantalla anterior (o cierra la ventana
   abierta). En Inicio, sin nada abierto, avisa; un segundo toque seguido sí sale de la aplicación. */
const CAMPOS_NAV = ['vista', 'det', 'detTab', 'ajSec', 'sopTab', 'buzTab', 'modo', 'casoId', 'vtab'];
let pilaNav = [], restaurando = false, guardiaPuesta = false, saliendoNav = 0, relojSalida = null;
const llaveNav = o => CAMPOS_NAV.map(k => o[k] == null ? '' : o[k]).join('|');
function ponerGuardia() { if (guardiaPuesta) return; try { history.pushState({ dcs: 1 }, ''); guardiaPuesta = true; } catch (e) { } }
function anotarPantalla() {
  ponerGuardia();
  const foto = {}; CAMPOS_NAV.forEach(k => foto[k] = E[k] == null ? null : E[k]);
  const tope = pilaNav[pilaNav.length - 1];
  if (tope && llaveNav(tope) === llaveNav(foto)) return;
  if (restaurando) { if (tope) Object.assign(tope, foto); return; }
  if (tope) tope.y = scrollY;
  // Volver a Inicio desde el menú deja la pila limpia: atrás desde Inicio ya pide salir.
  if (foto.vista === 'inicio') pilaNav = [];
  pilaNav.push(foto); if (pilaNav.length > 40) pilaNav.shift();
}
function cerrarHojaAbierta() {
  const hs = [...document.querySelectorAll('.hoja')]; if (!hs.length) return false;
  const h = hs[hs.length - 1], c = h.querySelector('[data-cerrar]');
  if (c) c.click(); else { h.classList.remove('on'); setTimeout(() => h.remove(), 220); }
  return true;
}
addEventListener('popstate', () => {
  guardiaPuesta = false;
  if (!leerSesion() || $app.classList.contains('modo-ent')) return;   // en la entrada, atrás sale normal
  if (cerrarHojaAbierta()) { ponerGuardia(); return; }
  if (pilaNav.length > 1) {
    pilaNav.pop(); const ant = pilaNav[pilaNav.length - 1];
    const cambiaDesp = ant.det && ant.det !== E.det, cambiaCaso = ant.casoId && ant.casoId !== E.casoId, cambiaModo = ant.modo !== E.modo;
    if (E.modo && cambiaModo) pararVivo();
    CAMPOS_NAV.forEach(k => E[k] = ant[k]);
    if (cambiaModo) E.vivo = null;
    if (cambiaCaso) E.caso = null;
    restaurando = true;
    if (cambiaDesp) {
      const tab = ant.detTab;
      abrirDespacho(ant.det).then(() => { if (E.det === ant.det && tab && E.detTab !== tab) { E.detTab = tab; render(); } }).finally(() => { restaurando = false; });
    } else { try { render(); } finally { restaurando = false; } }
    requestAnimationFrame(() => scrollTo(0, ant.y || 0));
    ponerGuardia(); return;
  }
  if (E.vista !== 'inicio') { ir('inicio'); ponerGuardia(); return; }
  // En Inicio: primer toque avisa; si en 2,5 segundos no hay otro, se vuelve a cuidar el botón.
  if (Date.now() - saliendoNav < 2500) return;
  saliendoNav = Date.now();
  toast('Toque otra vez «atrás» para salir de DC Soporte.');
  clearTimeout(relojSalida); relojSalida = setTimeout(() => { saliendoNav = 0; if (leerSesion()) ponerGuardia(); }, 2500);
});
function pintar(html) {
  if (apagarEntrada) { apagarEntrada(); apagarEntrada = null; }
  $app.classList.remove('modo-ent');
  $app.innerHTML = html + nav();
  anotarPantalla();
  $app.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => ir(b.dataset.ir));
  $app.querySelectorAll('[data-desp]').forEach(b => b.onclick = () => abrirDespacho(Number(b.dataset.desp)));
  $app.querySelectorAll('[data-pronto]').forEach(b => b.onclick = () => toast(b.dataset.pronto));
  $app.querySelectorAll('[data-chat]').forEach(b => b.onclick = () => abrirChatDespacho(Number(b.dataset.chat)));
  $app.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => { pararVivo(); E.vista = 'soporte'; E.det = null; E.casoId = null; E.modo = Number(b.dataset.modo); E.vivo = null; scrollTo(0, 0); render(); });
  const va = document.getElementById('ver-atencion'); if (va) va.onclick = () => { const t = document.getElementById('atencion'); if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); t.classList.add('resalta'); setTimeout(() => t.classList.remove('resalta'), 1600); } };
  $app.querySelectorAll('[data-nuevo-desp]').forEach(b => b.onclick = nuevoDespacho);
  $app.querySelectorAll('#cambiar-lim,[data-cambiar-lim]').forEach(b => b.onclick = cambiarUsuarios);
  $app.querySelectorAll('[data-reenviar]').forEach(b => b.onclick = () => reenviarEnlace(Number(b.dataset.reenviar), b.dataset.nom));
  const ct = document.getElementById('cambiar-tema');
  if (ct) ct.onclick = () => {
    const nuevo = document.documentElement.getAttribute('data-tema') === 'claro' ? 'oscuro' : 'claro';
    try { localStorage.setItem('dcsoporte-tema', nuevo); } catch (e) { }
    document.documentElement.setAttribute('data-tema', nuevo); render();
  };
}
function ir(destino) {
  const [v, sub] = String(destino).split(':');
  if (v === 'soporte') { E.modo = null; E.soporte = null; E.casoId = null; E.buzon = null; if (sub === 'asistencia') E.sopTab = 'asistencia'; else if (sub) { E.sopTab = 'buzon'; E.buzTab = sub; } }
  if (v === 'ajustes') { E.ajustes = null; E.ajSec = sub || null; }
  pararVivo(); E.vista = v; if (v !== 'despachos') E.det = null; if (v === 'ventas') { E.analitica = null; E.web = null; E.opiniones = null; } scrollTo(0, 0); render();
  if (v === 'inicio' && E.tablero) cargar('tablero', () => rpc('dcsoporte_tablero_transaccional')).then(ok => ok && E.vista === 'inicio' && render());
}
function render() {
  try {
    if (E.vista === 'inicio') return vistaInicio();
    if (E.vista === 'despachos') return vistaDespachos();
    if (E.vista === 'ajustes') return vistaAjustes();
    if (E.vista === 'ventas') return vistaVentas();
    if (E.vista === 'soporte') return E.casoId ? vistaCaso() : E.modo ? vistaModo() : vistaSoporte();
    return vistaPronto(E.vista);
  } catch (e) { console.error(e); pintar(`<div class="cuerpo"><div class="aviso">${ic('warning-circle')}<div>Algo falló al mostrar esta pantalla. Toque Inicio para volver.</div></div></div>`); }
}
async function cargar(clave, fn, datos) {
  try { E[clave] = await fn(datos); return true; }
  catch (e) { if (e.message === 'SIN_SESION') { salir(); return false; } if (e.message === 'NO_PLATAFORMA') { if (E.via === 'huella') DCHuella.olvidar(); salir('Esta cuenta no es la de la plataforma.'); return false; } toast('No se pudo cargar: ' + e.message); return false; }
}

/* ---------- Inicio ---------- */
const ATN = { asistencia: ['siren', '#b91c1c'], vence: ['hourglass-medium', '#8a5a00'], error: ['bug-beetle', '#b91c1c'], venta: ['credit-card', '#15803d'] };
function vistaInicio() {
  const T = E.tablero;
  const hoy = new Date().toLocaleDateString('es-CO', { timeZone: ZONA, weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
  const cab = `<header class="cab">${logoHtml()}<div class="marca"><b>DC Soporte<sup>®</sup></b><span>Centro de control</span><i class="ver-app" title="Versión de DC Soporte">Versión ${VERSION}</i></div>
    <div class="hola"><small>Bienvenido,</small><h2>Darío Carvajal</h2><div class="rol">${ic('shield-check', 'fill', 15).replace('class="ico"', 'class="ico" style="color:#e7b94a"')}Dueño de la plataforma</div>
    <div class="fecha">${ic('calendar-blank', 'regular', 17)}${esc(hoy.charAt(0).toUpperCase() + hoy.slice(1))}</div></div>
    <div class="der"><button class="btn-ico" id="cambiar-tema" aria-label="Cambiar modo claro u oscuro">${ic(document.documentElement.getAttribute('data-tema') === 'claro' ? 'moon' : 'sun', 'regular', 26)}</button>
    <button class="btn-ico" id="ver-atencion" aria-label="Avisos">${ic('bell', 'regular', 26)}${T && T.atencion.length ? '<i></i>' : ''}</button>
    <button class="btn-ico" data-ir="ajustes" aria-label="Mi cuenta">${ic('user-circle', 'regular', 28)}</button></div></header>`;
  if (!T) { pintar(cab + '<div class="cargando"></div>'); return; }
  const dif = T.ingreso_mes_anterior > 0 ? Math.round((T.ingreso_mes - T.ingreso_mes_anterior) * 100 / T.ingreso_mes_anterior) : null;
  const k = (icono, n, l, e, cl, flecha) => `<div class="k"><div class="l1">${ic(icono, 'regular', 24)}<b>${esc(n)}</b></div><span>${esc(l)}</span><em class="${cl}">${flecha ? ic(flecha, 'bold', 11) : ''}${esc(e)}</em></div>`;
  const kpis = `<div class="kpis">
    ${k('buildings', T.despachos, 'Despachos', T.nuevos_mes ? `+${T.nuevos_mes} nuevos` : 'sin nuevos', T.nuevos_mes ? 'up' : 'neu', T.nuevos_mes ? 'trend-up' : '')}
    ${k('currency-circle-dollar', corto(T.ingreso_mes), 'Ventas mes', dif == null ? 'este mes' : `${dif >= 0 ? '+' : ''}${dif}%`, dif == null ? 'neu' : dif >= 0 ? 'up' : 'down', dif == null ? '' : dif >= 0 ? 'trend-up' : 'trend-down')}
    ${k('pulse', T.conectados, 'Conectados', `${T.usuarios_hoy} hoy`, 'neu', '')}
    ${k('warning-circle', T.errores_7d, 'Errores 7 días', T.errores_7d > T.errores_ayer ? `+${T.errores_7d - T.errores_ayer}` : 'en calma', T.errores_7d > T.errores_ayer ? 'down' : 'up', T.errores_7d > T.errores_ayer ? 'trend-up' : '')}</div>`;
  const M = (v, icono, t, extra, msg) => `<button class="mod ${v === 'despachos' ? 'on' : ''}" ${msg ? `data-pronto="${esc(msg)}"` : `data-ir="${v}"`}>${ic(icono, 'dt', 38).replace('class="ico"', 'class="ico" style="color:#0f1e3d"')}<div>${t}</div>${extra || ''}</button>`;
  const grid = `<div class="sec">${ic('squares-four', 'fill', 22)}Centro de control<a data-ir="despachos">Ver todo${ic('caret-right', 'bold', 12)}</a></div><div class="grid">
    ${M('despachos', 'buildings', 'Despachos')}${M('ventas', 'chart-line-up', 'Ventas')}
    ${M('soporte:asistencia', 'headset', 'Asistencia')}${M('soporte:errores', 'bug-beetle', 'Errores', T.errores_7d ? `<span class="bad">${T.errores_7d}</span>` : '')}
    ${M('soporte:pqrs', 'chat-circle-text', 'PQRS')}${M('ajustes:anuncios', 'megaphone', 'Anuncios')}
    ${M('ajustes:planes', 'tag', 'Planes y precios')}${M('ajustes:salud', 'heartbeat', 'Salud')}</div>
</div>`;
  const acc = (lado) => `<div class="acc acc-${lado}"><button class="btn oro" data-nuevo-desp><span class="cir">${ic('plus', 'bold', 16)}</span>Nuevo despacho</button>
    <button class="btn az" data-ir="ajustes:anuncios">${ic('paper-plane-tilt', 'regular', 20)}Enviar anuncio</button>`;
  const atn = T.atencion.length ? T.atencion.map(a => {
    const [icono, col] = ATN[a.tipo] || ['warning-circle', '#5b6478'];
    return `<div class="fl" ${a.despacho_id ? `data-desp="${Number(a.despacho_id)}" style="cursor:pointer"` : ''}>${ic(icono, 'dt', 26).replace('class="ico"', `class="ico" style="color:${col}"`)}<p>${esc(a.titulo)}<small>${esc(a.detalle)}</small></p><div class="h">${esc(hace(a.fecha))}</div></div>`;
  }).join('') : `<div class="vacio">${ic('shield-check', 'dt', 24).replace('class="ico"', 'class="ico" style="color:#15803d"')}Todo en orden. No hay nada pendiente.</div>`;
  const tar = `<div class="tar" id="atencion"><h4>${ic('clock-countdown', 'regular', 22)}Requiere su atención<a data-ir="despachos">Ver todo${ic('caret-right', 'bold', 12)}</a></h4>${atn}</div>
    <div class="tar"><h4>${ic('heartbeat', 'dt', 22).replace('class="ico"', 'class="ico" style="color:#0f1e3d"')}Resumen de despachos</h4>
      <div class="dato"><span>Pagaron por la página</span><b>${T.pagos}</b></div><div class="dato"><span>En prueba</span><b>${T.prueba}</b></div>
      <div class="dato"><span>Invitados</span><b>${T.invitados}</b></div><div class="dato"><span>Versión publicada · en uso</span><b>${esc(T.version_publicada || '—')} · ${esc(T.version || '—')}</b></div></div>`;
  pintar(cab + `<div class="cuerpo"><div class="inicio-cols"><div>${kpis}${grid}${acc('izq')}</div><div>${tar}${acc('der')}</div></div></div>`);
}

/* ---------- Despachos ---------- */
function filaDespacho(d) {
  const [t, c] = TIPO[d.tipo] || ['—', 'e-gris'];
  const vence = d.vigente_hasta && new Date(d.vigente_hasta) < new Date(Date.now() + 3 * 864e5);
  const sub = d.conectado ? `<span class="vivo"></span>Conectado ahora · ${d.usuarios} de ${d.usuarios_limite || '—'} usuarios`
    : vence ? `${new Date(d.vigente_hasta) < new Date() ? 'Vencido' : 'Vence'} ${fecha(d.vigente_hasta)} · ${hace(d.ultima).toLowerCase()}`
    : `Última conexión: ${d.ultima ? hace(d.ultima).toLowerCase() : 'nunca'} · ${d.usuarios} ${d.usuarios === 1 ? 'usuario' : 'usuarios'}`;
  return `<div class="desp" data-desp="${Number(d.id)}"><div class="av">${esc(iniciales(d.nombre))}</div><p>${esc(d.nombre)}<small>${sub}</small>${salud(d.salud)}</p>
    <span class="et ${vence ? 'e-ven' : c}">${vence ? 'VENCE' : esc(d.tipo === 'pago' ? d.plan.toUpperCase() : t.toUpperCase())}</span></div>`;
}
function vistaDespachos() {
  const L = E.despachos && E.despachos.despachos;
  const cab = `<header class="top2">${logoHtml()}<div><b>Despachos</b><small>${L ? `${L.length} en total · ${L.filter(d => d.conectado).length} conectados ahora` : 'Cargando…'}</small></div>
    <button class="vol" style="margin-left:auto" id="recargar" aria-label="Actualizar">${ic('arrows-clockwise', 'regular', 20)}</button></header>`;
  if (!L) { pintar(cab + '<div class="cargando"></div>'); return; }
  const cuenta = t => L.filter(d => d.tipo === t).length;
  const q = E.busca.trim().toLowerCase();
  const vis = L.filter(d => (E.filtro === 'todos' || d.tipo === E.filtro) && (!q || d.nombre.toLowerCase().includes(q)));
  const seg = `<div class="seg">${[['todos', 'Todos', L.length], ['pago', 'Pagos', cuenta('pago')], ['prueba', 'Prueba', cuenta('prueba')], ['invitado', 'Invitados', cuenta('invitado')]].map(([v, t, n]) => `<button data-f="${v}" class="${E.filtro === v ? 'on' : ''}">${t} ${n}</button>`).join('')}</div>`;
  const pagos = vis.filter(d => d.tipo === 'pago'), otros = vis.filter(d => d.tipo !== 'pago');
  const bloque = (icono, titulo, arr) => arr.length ? `<div class="tar"><h4>${ic(icono, 'dt', 22).replace('class="ico"', 'class="ico" style="color:#0f1e3d"')}${titulo}</h4>${arr.map(filaDespacho).join('')}</div>` : '';
  const lista = `${seg}<div class="bus">${ic('magnifying-glass', 'regular', 18)}<input id="busca" placeholder="Buscar por nombre" value="${esc(E.busca)}"></div>
    ${bloque('credit-card', 'Pagaron por la página (Bold)', pagos)}${bloque('gift', 'En prueba e invitados', otros)}
    ${!vis.length ? `<div class="tar"><div class="vacio">${ic('magnifying-glass')}No hay despachos con ese filtro.</div></div>` : ''}`;
  const det = E.det ? panelDetalle() : `<div class="tar"><div class="vacio">${ic('buildings', 'dt', 24).replace('class="ico"', 'class="ico" style="color:#0f1e3d"')}Toque un despacho para ver su detalle.</div></div>`;
  pintar((E.det && innerWidth < 900 ? '' : cab) + `<div class="cuerpo"><div class="split ${E.det ? 'con-det' : ''}"><div class="panel-lista">${lista}</div><div class="panel-det">${det}</div></div></div>`);
  $app.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { E.filtro = b.dataset.f; vistaDespachos(); });
  const bi = document.getElementById('busca'); if (bi) bi.oninput = () => { E.busca = bi.value; const p = bi.selectionStart; vistaDespachos(); const n = document.getElementById('busca'); n.focus(); n.setSelectionRange(p, p); };
  const rc = document.getElementById('recargar'); if (rc) rc.onclick = async () => { E.despachos = null; vistaDespachos(); await cargar('despachos', () => rpc('dcsoporte_despachos_transaccional')); vistaDespachos(); };
  $app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { E.detTab = b.dataset.tab; vistaDespachos(); });
  const v = document.getElementById('volver'); if (v) v.onclick = () => { E.det = null; vistaDespachos(); };
  $app.querySelectorAll('[data-pronto]').forEach(b => b.onclick = () => toast(b.dataset.pronto));
}
async function abrirDespacho(id) {
  E.vista = 'despachos'; E.det = id; E.detTab = 'resumen'; E.detalle = null;
  if (!E.despachos) cargar('despachos', () => rpc('dcsoporte_despachos_transaccional')).then(() => E.vista === 'despachos' && vistaDespachos());
  scrollTo(0, 0); vistaDespachos();
  E.titular = null; rpc('dcsoporte_titular_transaccional', { despacho_id: id }).then(t => { if (E.det === id) { E.titular = t; if (E.detalle && E.detTab === 'resumen' && !t.entro) vistaDespachos(); } }).catch(() => { });
  if (await cargar('detalle', () => rpc('dcsoporte_despacho_transaccional', { id }))) if (E.det === id) vistaDespachos();
}
function panelDetalle() {
  const D = E.detalle;
  const volver = `<button class="vol" id="volver" aria-label="Volver">${ic('caret-left', 'bold', 20)}</button>`;
  if (!D || D.id !== E.det) return `<div class="top2" style="padding:4px 0 12px">${volver}</div><div class="cargando"></div>`;
  const [t] = TIPO[D.tipo] || ['—'];
  const cab = `<div class="top2" style="padding:4px 0 12px">${volver}<div class="av" style="width:48px;height:48px">${esc(iniciales(D.nombre))}</div>
    <div style="min-width:0"><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(D.nombre)}</b><small>${esc(t)} · plan ${esc(D.plan ? D.plan.nombre : 'sin plan')} · desde ${fecha(D.creado_en)}</small></div></div>`;
  const tabs = `<div class="seg">${[['resumen', 'Resumen'], ['actividad', 'Actividad'], ['usuarios', 'Usuarios'], ['pagos', 'Pagos']].map(([v, n]) => `<button data-tab="${v}" class="${E.detTab === v ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  let cuerpo = '';
  const U = D.ultima;
  if (E.detTab === 'resumen') {
    const lim = (D.plan ? D.plan.usuarios : 0) + (D.usuarios_extra || 0);
    const activos = D.usuarios.filter(u => u.activo).length;
    const roles = {}; D.usuarios.filter(u => u.activo).forEach(u => roles[u.rol] = (roles[u.rol] || 0) + 1);
    const vencido = D.vigente_hasta && new Date(D.vigente_hasta) < new Date();
    cuerpo = `<div class="kpis dos">
      <div class="k"><div class="l1">${ic('plugs-connected', 'regular', 24)}<b>${U && U.conectado ? 'Ahora' : esc(U ? hace(U.fecha) : 'Nunca')}</b></div><span>Última conexión${U ? ' · ' + esc(U.equipo || '') : ''}</span><em class="${U && U.conectado ? 'up' : 'neu'}">${U ? (U.conectado ? ic('circle', 'fill', 9) : '') + esc(U.usuario || '') : 'Aún no entra'}</em></div>
      <div class="k"><div class="l1">${ic('timer', 'regular', 24)}<b>${esc(duracion(D.minutos_total))}</b></div><span>Tiempo de uso total</span><em class="${D.minutos_7d ? 'up' : 'neu'}">${D.minutos_7d ? ic('trend-up', 'bold', 11) : ''}${esc(duracion(D.minutos_7d))} esta semana</em></div>
      <div class="k"><div class="l1">${ic('users-three', 'regular', 24)}<b>${activos} de ${lim || '—'}</b>${D.plan ? `<button class="cambiar-lim" id="cambiar-lim" aria-label="Cambiar cantidad de usuarios">${ic('pencil-simple-line', 'bold', 15)}</button>` : ''}</div><span>Usuarios del plan</span><em class="neu">${esc(Object.entries(roles).map(([r, n]) => `${n} ${r}`).join(' · ') || 'Sin usuarios')}</em></div>
      <div class="k"><div class="l1">${ic('calendar-check', 'regular', 24)}<b>${D.vigente_hasta ? esc(fecha(D.vigente_hasta, { year: '2-digit' })) : 'Sin fecha'}</b></div><span>Vigente hasta</span><em class="${vencido ? 'down' : 'neu'}">${vencido ? 'Vencido' : D.tipo === 'pago' ? 'Renueva con Bold' : 'Sin cobro'}</em></div></div>
      ${D.soporte ? `<div class="aviso">${ic('lock-key', 'fill', 22)}<div>Este despacho le dio permiso de soporte hasta el ${esc(fecha(D.soporte.vence_en))} a las ${esc(hora(D.soporte.vence_en))}</div></div>` : ''}
      ${tarUso(D, 5)}
      ${E.titular && E.titular.correo && !E.titular.entro && E.titular.despacho !== 0 ? `<div class="aviso aviso-enl">${ic('envelope-simple', 'regular', 22)}<div>El titular (${esc(E.titular.correo)}) todavía no ha entrado.</div><button class="mini-btn" data-reenviar="${Number(D.id)}" data-nom="${esc(D.nombre)}">Reenviar enlace</button></div>` : ''}
      <div class="tar"><h4>${ic('identification-card', 'dt', 22).replace('class="ico"', 'class="ico" style="color:#0f1e3d"')}Datos del despacho</h4>
        <div class="dato"><span>Sesiones totales</span><b>${D.sesiones}</b></div><div class="dato"><span>Versión que usa</span><b>${esc(U ? U.version || '—' : '—')}</b></div>
        <div class="dato"><span>Errores en 30 días</span><b>${D.errores_30d}</b></div><div class="dato"><span>Procesos incluidos</span><b>${(D.plan ? D.plan.procesos : 0) + (D.procesos_extra || 0)}${D.plan ? `<button class="cambiar-lim chico" data-cambiar-lim aria-label="Cambiar cantidad de procesos">${ic('pencil-simple-line', 'bold', 13)}</button>` : ''}</b></div></div>
      <div class="acc"><button class="btn oro" ${D.soporte ? `data-modo="${Number(D.id)}"` : `data-pronto="${esc(D.nombre)} no le ha dado permiso de soporte. Pídale que lo autorice en Configuración › Soporte técnico."`}><span class="cir">${ic('headset', 'bold', 15)}</span>Dar soporte</button>
      <button class="btn az" data-chat="${Number(D.id)}">${ic('envelope-simple', 'regular', 20)}Escribirle</button></div>`;
  } else if (E.detTab === 'actividad') {
    cuerpo = tarRecorrido(D);
  } else if (E.detTab === 'usuarios') {
    cuerpo = `<div class="tar"><h4>${ic('users-three', 'dt', 22).replace('class="ico"', 'class="ico" style="color:#0f1e3d"')}Usuarios (${D.usuarios.length})</h4>${D.usuarios.length ? D.usuarios.map(u => `
      <div class="fl">${ic(u.titular ? 'crown' : 'user-gear', 'dt', 26).replace('class="ico"', 'class="ico" style="color:#0f1e3d"')}<p>${esc(u.nombre)}${u.titular ? ' · titular' : ''}<small>${esc(u.rol)} · ${esc(u.correo || '')}<br>${u.ultima ? 'Última vez ' + esc(hace(u.ultima).toLowerCase()) : 'Nunca ha entrado'}${u.equipos && u.equipos.length ? ' · ' + esc(u.equipos.join(', ')) : ''}</small></p>
      <span class="et ${u.activo ? 'e-pago' : 'e-gris'}">${u.activo ? 'ACTIVO' : 'INACTIVO'}</span></div>`).join('') : `<div class="vacio">Sin usuarios.</div>`}</div>`;
  } else {
    cuerpo = `<div class="tar"><h4>${ic('receipt', 'dt', 22).replace('class="ico"', 'class="ico" style="color:#0f1e3d"')}Pagos y renovaciones</h4>${D.pagos.length ? D.pagos.map(p => `
      <div class="fl">${ic(p.anulado ? 'arrow-u-up-left' : (p.monto > 0 ? 'plus-circle' : 'gift'), 'dt', 26).replace('class="ico"', `class="ico" style="color:${p.anulado ? '#b91c1c' : p.monto > 0 ? '#15803d' : '#1d4ed8'}"`)}<p>${p.anulado ? 'Anulado' : p.monto > 0 ? 'Pago' : 'Días sin cobro'} · ${esc(p.plan || D.plan && D.plan.nombre || '')}<small>${esc(fecha(p.fecha))} · ${p.dias ? p.dias + ' días' : 'no cambia la vigencia'} · ${esc(p.fuente || '')}${p.referencia ? ' · ' + esc(p.referencia) : ''}</small></p>
      <b style="font-size:13px;${p.anulado ? 'color:#b91c1c;text-decoration:line-through' : ''}">${p.monto > 0 ? pesos(p.monto) : '—'}</b></div>`).join('') : `<div class="vacio">Todavía no tiene pagos.</div>`}</div>`;
  }
  return cab + tabs + cuerpo;
}
const NOMBRE_MODULO = {
  DASHBOARD: ['Inicio', 'house'], SEGUIMIENTO_JUDICIAL: ['Vigilancia judicial', 'binoculars'], AVISOS_DEL_DIA: ['Avisos del día', 'megaphone'],
  SIMULADOR_LIQUIDACION: ['Simulador de liquidación', 'calculator'], NUEVO_CLIENTE: ['Nuevo cliente', 'identification-card'], CLIENTES: ['Clientes', 'identification-card'],
  MENSAJES_CLIENTES: ['Mensajes de clientes', 'chat-circle-text'], CLIENTES_PORTAL: ['Portal del cliente', 'identification-card'], CARTERA: ['Cartera', 'coins'],
  CONTABILIDAD: ['Contabilidad', 'calculator'], COTIZACIONES: ['Cotizaciones', 'receipt'], CONTRATOS: ['Contratos', 'receipt'], EXPEDIENTES: ['Expedientes', 'folder-open'],
  HISTORIA_JURIDICA: ['Historia jurídica', 'folder-open'], TERMINOS_JURIDICOS: ['Términos', 'hourglass-medium'], CENTRO_VENCIMIENTOS: ['Vencimientos', 'hourglass-medium'],
  CALENDARIO_AGENDA: ['Calendario y agenda', 'calendar-check'], ALERTAS_RIESGO: ['Alertas de riesgo', 'siren'], LECTURA_DOCUMENTOS: ['Lectura de documentos', 'folder-open'],
  ASISTENTE_JURIDICO: ['Doc Dai', 'chat-circle-text'], CONSULTA_RAMA_JUDICIAL: ['Consulta Rama Judicial', 'binoculars'], FIRMA_ELECTRONICA: ['Firma y solicitudes', 'receipt'],
  TAREAS_RECORDATORIOS: ['Tareas', 'list-checks'], ADMIN_PLANTILLAS_JURIDICAS: ['Plantillas jurídicas', 'receipt'], DOCUMENTOS: ['Documentos', 'folder-open'],
  AUDITORIA: ['Auditoría', 'list-checks'], CONFIGURACION: ['Configuración', 'user-gear'], INSOLVENCIA: ['Insolvencia', 'coins'], INFORMES_VIGILANCIA: ['Informes de vigilancia', 'binoculars'],
  ENVIO_CORREO_CERTIFICADO: ['Correo certificado', 'paper-plane-tilt'], ADMIN_DC: ['Administración DC', 'crown']
};
const nomMod = m => (NOMBRE_MODULO[m] || [String(m || 'General').toLowerCase().replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()), 'folder-open']);
const tiempoMod = seg => { const m = Math.round((seg || 0) / 60); if (m < 1) return 'menos de 1 min'; if (m < 60) return m + ' min'; const h = Math.floor(m / 60), r = m % 60; return h + ' h' + (r ? ' ' + r + ' min' : ''); };
function tarUso(D, n) {
  const U = D.uso_modulos || [];
  if (!U.length) return tarModulos(D, n);
  const M = U.slice(0, n), max = Math.max(1, ...M.map(m => m.segundos));
  return `<div class="tar"><h4>${ic('list-magnifying-glass', 'regular', 22)}Módulos más usados (30 días)${n < 50 ? `<a data-tab="actividad">Recorrido${ic('caret-right', 'bold', 12)}</a>` : ''}</h4>
    ${M.map(m => { const [t, i] = nomMod(m.modulo); return `<div class="mo"><span class="n">${ic(i, 'dt', 20).replace('class="ico"', 'class="ico" style="color:#0f1e3d"')}${esc(t)}</span><div class="barra"><i style="width:${Math.max(3, Math.round(m.segundos * 100 / max))}%"></i></div><b>${esc(tiempoMod(m.segundos))}</b></div>`; }).join('')}</div>`;
}
function tarRecorrido(D) {
  const U = D.uso_modulos || [], H = D.uso_hoy || [];
  const ahora = D.modulo_actual ? `<div class="aviso">${ic('circle', 'fill', 12).replace('class="ico"', 'class="ico" style="color:#22c55e"')}<div>Conectado ahora en <b>${esc(nomMod(D.modulo_actual)[0])}</b></div></div>` : '';
  const hoy = `<div class="tar"><h4>${ic('clock-countdown', 'regular', 22)}Recorrido de hoy</h4>${H.length ? H.map(h => { const [t, i] = nomMod(h.modulo); return `<div class="fl">${ic(i, 'dt', 24).replace('class="ico"', 'class="ico" style="color:#0f1e3d"')}<p>${esc(t)}<small>${esc(h.usuario || 'Usuario')} · último uso ${esc(hora(h.ultima))}</small></p><div class="h">${esc(tiempoMod(h.segundos))}</div></div>`; }).join('') : `<div class="vacio">Hoy todavía no ha usado ningún módulo.</div>`}</div>`;
  const tabla = U.length ? `<div class="tar"><h4>${ic('list-magnifying-glass', 'regular', 22)}Tiempo por módulo (30 días)</h4>${U.map(m => { const [t, i] = nomMod(m.modulo); return `<div class="fl">${ic(i, 'dt', 24).replace('class="ico"', 'class="ico" style="color:#0f1e3d"')}<p>${esc(t)}<small>${m.visitas} ${m.visitas === 1 ? 'entrada' : 'entradas'} · ${m.usuarios} ${m.usuarios === 1 ? 'usuario' : 'usuarios'} · último uso ${esc(hace(m.ultima).toLowerCase())}</small></p><div class="monto">${esc(tiempoMod(m.segundos))}</div></div>`; }).join('')}</div>`
    : `<div class="aviso">${ic('clock-countdown', 'regular', 22)}<div>El tiempo en cada módulo se empieza a contar desde la versión 1.7.43 de la app comercial. Abajo se ven las acciones que la app ya anotaba.</div></div>`;
  return ahora + hoy + tabla + tarModulos(D, 50);
}
function tarModulos(D, n) {
  const M = D.modulos.slice(0, n); const max = Math.max(1, ...M.map(m => m.acciones));
  return `<div class="tar"><h4>${ic('list-magnifying-glass', 'regular', 22)}Actividad por módulo (30 días)${n < 50 ? `<a data-tab="actividad">Ver todo${ic('caret-right', 'bold', 12)}</a>` : ''}</h4>
    ${M.length ? M.map(m => `<div class="mo"><span class="n">${ic('folder-open', 'dt', 20).replace('class="ico"', 'class="ico" style="color:#0f1e3d"')}${esc(m.modulo || 'General')}</span><div class="barra"><i style="width:${Math.max(3, Math.round(m.acciones * 100 / max))}%"></i></div><b>${m.acciones} acc.</b></div>`).join('')
      : `<div class="vacio">Sin actividad registrada en 30 días.</div>`}</div>`;
}

/* ---------- Ajustes (etapa 6): avisos al celular, anuncios, mantenimiento, planes, versiones y salud ---------- */
const SECCIONES_AJ = [
  ['avisos', 'bell-ringing', '#c58a12', 'Avisos al celular', 'Solo lo importante'],
  ['anuncios', 'megaphone', '#1d4ed8', 'Anuncios a todos', 'Novedades y mensajes'],
  ['mantenimiento', 'wrench', '#b91c1c', 'Modo mantenimiento', 'Pausar la app un rato'],
  ['planes', 'tag', '#15803d', 'Planes y precios', 'Lo que se vende'],
  ['versiones', 'arrows-clockwise', '#c58a12', 'Versiones', 'Quién sigue en una vieja'],
  ['salud', 'heartbeat', '#b91c1c', 'Salud del sistema', 'Servidor, correo, Bold'],
  ['apariencia', 'circle-half', '#0f1e3d', 'Apariencia', 'Claro u oscuro'],
  ['seguridad', 'shield-check', '#0f1e3d', 'Seguridad', 'Su cuenta y la sesión']
];
const EVENTOS_AVISO = [['venta', 'Venta nueva o renovación'], ['anulacion', 'Anulación de un pago'], ['caso', 'Caso o mensaje nuevo en el buzón'], ['error', 'Error que se repite (3 veces en una hora)'], ['vence', 'Despacho que vence mañana'], ['asistencia', 'Un despacho le da permiso de soporte']];
function vistaAjustes() {
  const A = E.ajustes, sec = E.ajSec || (innerWidth >= 900 ? 'avisos' : null);
  const cab = `<header class="top2">${sec && innerWidth < 900 ? `<button class="vol" id="volver-aj" aria-label="Volver">${ic('caret-left', 'bold', 20)}</button>` : logoHtml()}<div><b>${sec && innerWidth < 900 ? esc(SECCIONES_AJ.find(x => x[0] === sec)[3]) : 'Ajustes'}</b><small>DC Soporte ${VERSION}</small></div></header>`;
  if (!A) {
    pintar(cab + `<div class="cuerpo"><div class="cargando"></div></div>`); enlazarAjustes();
    cargar('ajustes', async () => rpc('dcsoporte_ajustes_transaccional', { endpoint: await endpointPush() })).then(ok => {
      if (E.vista !== 'ajustes') return; if (ok) return vistaAjustes();
      const cu = $app.querySelector('.cuerpo'); if (cu) { cu.innerHTML = `<div class="tar"><div class="vacio">${ic('warning-circle')}No se pudieron cargar los ajustes.</div><div class="acc"><button class="btn az" id="reintentar-aj">${ic('arrows-clockwise', 'regular', 20)}Intentar de nuevo</button></div></div>`; document.getElementById('reintentar-aj').onclick = () => vistaAjustes(); }
    });
    return;
  }
  const icT = (n, col, t = 26) => ic(n, 'dt', t).replace('class="ico"', `class="ico" style="color:${col}"`);
  const menu = `<div class="aj-menu">${SECCIONES_AJ.map(([k, i, col, t, sub]) => `<button class="aj-it ${sec === k ? 'on' : ''}" data-aj="${k}">${icT(i, col, 28)}<span><b>${t}</b><small>${esc(resumenAj(k, A) || sub)}</small></span>${ic('caret-right', 'bold', 14)}</button>`).join('')}</div>`;
  const panel = sec ? panelAjustes(sec, A) : '';
  const cuerpo = innerWidth >= 900 ? `<div class="aj-cols">${menu}<div>${panel}</div></div>` : (sec ? panel : menu);
  pintar(cab + `<div class="cuerpo">${cuerpo}</div>`);
  enlazarAjustes(sec);
}
function resumenAj(k, A) {
  if (k === 'avisos') return A.avisos.activo_aqui ? 'Activos en este equipo' : 'Apagados en este equipo';
  if (k === 'mantenimiento') return A.mantenimiento.activo ? 'ENCENDIDO' : 'Apagado';
  if (k === 'versiones') return A.versiones.viejos ? `${A.versiones.viejos} ${A.versiones.viejos === 1 ? 'equipo' : 'equipos'} en versión vieja` : `Todos en ${A.versiones.ultima}`;
  if (k === 'salud') { const m = A.salud.filter(x => x.estado !== 'ok').length; return m ? `${m} por revisar` : 'Todo bien'; }
  if (k === 'anuncios') { const v = A.anuncios.filter(x => x.activo).length; return v ? `${v} ${v === 1 ? 'anuncio activo' : 'anuncios activos'}` : ''; }
  if (k === 'planes') return `${A.planes.filter(p => p.activo).length} planes a la venta`;
  if (k === 'seguridad') return HUELLA_OK && DCHuella.activaAqui() ? 'Huella activa en este equipo' : '';
  return '';
}
function panelAjustes(sec, A) {
  const icT = (n, col, t = 22) => ic(n, 'dt', t).replace('class="ico"', `class="ico" style="color:${col}"`);
  const interruptor = (id, on) => `<button class="swi ${on ? 'on' : ''}" id="${id}" role="switch" aria-checked="${on}"><i></i></button>`;
  if (sec === 'avisos') return `<div class="tar"><h4>${icT('bell-ringing', '#c58a12')}Avisos al celular</h4>
      <div class="fila-sw"><span><b>Recibir avisos en este equipo</b><small>${A.avisos.equipos} ${A.avisos.equipos === 1 ? 'equipo activado' : 'equipos activados'} en total</small></span>${interruptor('sw-avisos', A.avisos.activo_aqui)}</div>
      <div class="sub-t">Avisarme cuando…</div>
      <div class="chks">${EVENTOS_AVISO.map(([k, t]) => `<label class="chk"><input type="checkbox" data-ev="${k}" ${A.avisos.eventos.includes(k) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
      <div class="acc" style="margin:12px 0 4px"><button class="btn az" id="probar-aviso">${ic('paper-plane-tilt', 'regular', 20)}Enviar un aviso de prueba</button></div>
      <div class="nota">Nada más que esto, para no llenarlo de ruido. En el iPhone, primero agregue DC Soporte a la pantalla de inicio desde Safari.</div></div>`;
  if (sec === 'anuncios') return `<div class="tar"><h4>${icT('megaphone', '#1d4ed8')}Nuevo anuncio para todos los despachos</h4>
      <div class="opc opc-t">${[['novedad', 'sparkle', 'Novedad'], ['aviso', 'info', 'Aviso'], ['importante', 'warning-circle', 'Importante']].map(([v, i, t], n) => `<button data-tan="${v}" class="${n === 0 ? 'on' : ''}">${ic(i, 'regular', 22)}${t}</button>`).join('')}</div>
      <input class="campo" id="an-tit" maxlength="80" placeholder="Título (ej.: Ya puede escribirnos desde la app)">
      <textarea class="campo" id="an-txt" rows="3" maxlength="400" placeholder="Mensaje corto que verán al entrar a la app"></textarea>
      <div class="acc" style="margin:4px 0"><button class="btn oro" id="an-pub"><span class="cir">${ic('megaphone', 'bold', 15)}</span>Publicar a todos</button></div>
      <div class="nota">Sale una sola vez a cada persona, al entrar a la app comercial (versión 1.7.45 en adelante). Usted ve cuántos lo leyeron.</div></div>
    <div class="tar"><h4>${icT('list-checks', '#0f1e3d')}Anuncios publicados</h4>${A.anuncios.length ? A.anuncios.map(x => `<div class="fl">${icT(x.tipo === 'importante' ? 'warning-circle' : x.tipo === 'aviso' ? 'info' : 'sparkle', x.tipo === 'importante' ? '#b91c1c' : '#1d4ed8', 24)}<p>${esc(x.titulo)}<small>${esc(fecha(x.creado_en))} · leído por ${x.leidos} de ${x.personas} personas</small></p>${x.activo ? `<button class="mini-btn" data-retirar="${Number(x.id)}">Retirar</button>` : '<span class="et e-gris">RETIRADO</span>'}</div>`).join('') : `<div class="vacio">Todavía no ha publicado anuncios.</div>`}</div>`;
  if (sec === 'mantenimiento') { const M = A.mantenimiento; return `<div class="tar"><h4>${icT('wrench', '#b91c1c')}Modo mantenimiento</h4>
      <div class="fila-sw"><span><b>${M.activo ? 'La app está en mantenimiento' : 'La app funciona normal'}</b><small>${M.activo ? 'Desde ' + esc(hora(M.desde)) : 'Nadie ve ningún aviso'}</small></span>${interruptor('sw-mant', M.activo)}</div>
      <textarea class="campo" id="mt-txt" rows="2" maxlength="160">${esc(M.mensaje || 'Estamos mejorando la aplicación. Volvemos en un momento.')}</textarea>
      <div class="nota">Mientras esté encendido, todos los despachos ven este mensaje en pantalla completa y no pueden trabajar. Usted (la plataforma) sigue entrando normal. Se apaga solo en ${M.horas || 2} horas si lo olvida.</div></div>`; }
  if (sec === 'planes') return `<div class="aviso">${ic('warning-circle', 'regular', 22)}<div>Un precio nuevo aplica de una vez a las compras nuevas. A quien ya pagó, se le cobra en su siguiente renovación y solo después de avisarle con 30 días, como dice el contrato.</div></div>
    <div class="planes-g">${A.planes.map(p => `<div class="tar plan"><h4>${icT('tag', '#15803d')}${esc(p.nombre)}${interruptor('sw-plan-' + p.id, p.activo).replace('class="swi', 'class="swi mini')}</h4>
      <div class="pl-g">
        <label>Mensual<input class="campo" inputmode="numeric" data-pl="${p.id}" data-k="precio_mensual" value="${esc(pesos(p.precio_mensual))}"></label>
        <label>Anual<input class="campo" inputmode="numeric" data-pl="${p.id}" data-k="precio_anual" value="${esc(pesos(p.precio_anual))}"></label>
        <label>Usuarios<input class="campo" inputmode="numeric" data-pl="${p.id}" data-k="usuarios_incluidos" value="${p.usuarios_incluidos}"></label>
        <label>Usuario extra<input class="campo" inputmode="numeric" data-pl="${p.id}" data-k="precio_usuario_adicional" value="${esc(pesos(p.precio_usuario_adicional))}"></label>
      </div><small class="pl-n">${p.despachos} ${p.despachos === 1 ? 'despacho lo tiene' : 'despachos lo tienen'} · ${p.procesos_incluidos} procesos incluidos</small></div>`).join('')}</div>
    <div class="acc"><button class="btn oro" id="pl-guardar"><span class="cir">${ic('check', 'bold', 15)}</span>Guardar precios</button></div>`;
  if (sec === 'versiones') { const V = A.versiones; return `<div class="kpis dos"><div class="k"><div class="l1">${ic('rocket-launch', 'regular', 24)}<b>${esc(V.ultima)}</b></div><span>Versión publicada</span><em class="up">${esc(hace(V.publicada_en))}</em></div>
      <div class="k"><div class="l1">${ic('desktop', 'regular', 24)}<b>${V.equipos - V.viejos} de ${V.equipos}</b></div><span>Equipos al día (7 días)</span><em class="${V.viejos ? 'down' : 'up'}">${V.viejos ? V.viejos + ' en versión vieja' : 'Todos al día'}</em></div></div>
    <div class="tar"><h4>${icT('arrows-clockwise', '#c58a12')}Equipos por despacho</h4>${V.despachos.map(d => `<div class="fl">${icT(d.viejos ? 'warning-circle' : 'check-circle', d.viejos ? '#c58a12' : '#15803d', 24)}<p>${esc(d.nombre)}<small>${d.detalle.map(x => esc(x.equipo) + ' · v' + esc(x.version)).join(' · ')}</small></p>${d.viejos ? `<button class="mini-btn" data-forzar="${Number(d.id)}" data-nom="${esc(d.nombre)}">Forzar</button>` : '<span class="et e-pago">AL DÍA</span>'}</div>`).join('') || '<div class="vacio">Nadie ha entrado en los últimos 7 días.</div>'}</div>
    <div class="nota">La app se actualiza sola cuando cada persona sale y vuelve a entrar. «Forzar» la recarga en el próximo minuto.</div>`; }
  if (sec === 'salud') return `<div class="tar"><h4>${icT('heartbeat', '#b91c1c')}Salud del sistema</h4>${A.salud.map(x => `<div class="fl">${icT(x.estado === 'ok' ? 'check-circle' : x.estado === 'alerta' ? 'warning-circle' : 'warning-octagon', x.estado === 'ok' ? '#15803d' : x.estado === 'alerta' ? '#c58a12' : '#b91c1c', 26)}<p>${esc(x.nombre)}<small>${esc(x.detalle)}</small></p><span class="et ${x.estado === 'ok' ? 'e-pago' : x.estado === 'alerta' ? 'e-oro' : 'e-ven'}">${x.estado === 'ok' ? 'BIEN' : x.estado === 'alerta' ? 'REVISAR' : 'FALLA'}</span></div>`).join('')}</div>
    <div class="nota">Se revisa cada vez que abre esta pantalla. Si algo falla, también le llega un aviso al celular.</div>`;
  if (sec === 'apariencia') { let modo = 'auto'; try { modo = localStorage.getItem('dcsoporte-tema') || 'auto'; } catch (e) { }
    return `<div class="tar"><h4>${ic('circle-half', 'regular', 22)}Apariencia</h4><div class="opc" style="margin-top:8px">
      ${[['oscuro', 'moon', 'Oscuro'], ['claro', 'sun', 'Claro'], ['auto', 'circle-half', 'Automático']].map(([v, i, t]) => `<button data-tema-op="${v}" class="${modo === v ? 'on' : ''}">${ic(i, 'regular', 24)}${t}</button>`).join('')}</div>
      <div class="nota">Automático usa el modo que tenga puesto su celular o computador.</div></div>`; }
  const s = leerSesion() || {};
  return `<div class="tar"><h4>${ic('shield-check', 'regular', 22)}Seguridad</h4>
      ${HUELLA_OK ? `<div class="fila-sw"><span><b>Entrar con huella en este equipo</b><small>${DCHuella.activaAqui() ? 'Activa: al abrir, solo toque su huella' : 'Apagada: entra con la contraseña'}</small></span><button class="swi ${DCHuella.activaAqui() ? 'on' : ''}" id="sw-huella" role="switch" aria-checked="${DCHuella.activaAqui()}"><i></i></button></div>` : `<div class="dato"><span>Entrar con huella</span><b>Solo en celular o tableta con huella</b></div>`}
      <div class="dato"><span>Cuenta</span><b>${esc(s.correo || '—')}</b></div>
      <div class="dato"><span>Cierre por inactividad</span><b>${INACTIVIDAD_MIN} minutos</b></div>
      <div class="dato"><span>Al cerrar el navegador</span><b>Se cierra la sesión</b></div>
      <div class="nota">Cada consulta la revisa el servidor: si la cuenta no es la de la plataforma, no se entrega ningún dato.</div></div>
    <button class="btn az" id="salir" style="width:100%">${ic('sign-out', 'regular', 20)}Cerrar sesión</button>`;
}
function enlazarAjustes(sec) {
  const v = document.getElementById('volver-aj'); if (v) v.onclick = () => { E.ajSec = null; vistaAjustes(); };
  $app.querySelectorAll('[data-aj]').forEach(b => b.onclick = () => { E.ajSec = b.dataset.aj; scrollTo(0, 0); vistaAjustes(); });
  $app.querySelectorAll('[data-tema-op]').forEach(b => b.onclick = () => {
    try { localStorage.setItem('dcsoporte-tema', b.dataset.temaOp); } catch (e) { }
    const m = b.dataset.temaOp; document.documentElement.setAttribute('data-tema', m === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'oscuro') : m);
    vistaAjustes();
  });
  const sl = document.getElementById('salir'); if (sl) sl.onclick = () => salir();
  const sh = document.getElementById('sw-huella'); if (sh) sh.onclick = () => cambiarHuella(sh);
  $app.querySelectorAll('[data-forzar]').forEach(b => b.onclick = () => forzarVersion(Number(b.dataset.forzar), b.dataset.nom));
  $app.querySelectorAll('[data-tan]').forEach(b => b.onclick = () => { $app.querySelectorAll('[data-tan]').forEach(x => x.classList.toggle('on', x === b)); });
  if (typeof enlazarAjustesServidor === 'function') enlazarAjustesServidor(sec);
}
/* ---------- Ajustes: acciones con el servidor ---------- */
async function regTrabajador() { if (!('serviceWorker' in navigator)) return null; try { return await navigator.serviceWorker.ready; } catch (e) { return null; } }
async function endpointPush() {
  try { if (!('PushManager' in window) || !navigator.serviceWorker.controller) return null; const r = await regTrabajador(); const s = r && await r.pushManager.getSubscription(); return s ? s.endpoint : null; } catch (e) { return null; }
}
function llaveB64(b) { const p = '='.repeat((4 - b.length % 4) % 4), r = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); }
async function activarAvisos(si) {
  const A = E.ajustes;
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
    throw new Error(/iPhone|iPad/.test(navigator.userAgent) ? 'En el iPhone, primero agregue DC Soporte a la pantalla de inicio desde Safari y ábralo desde allí.' : 'Este navegador no permite avisos. Use Chrome.');
  const reg = await regTrabajador(); if (!reg) throw new Error('Recargue la página e intente de nuevo.');
  let sub = await reg.pushManager.getSubscription();
  if (!si) { if (sub) { await rpc('dcsoporte_push_suscribir_transaccional', { endpoint: sub.endpoint, activo: false }); await sub.unsubscribe().catch(() => { }); } return; }
  if (await Notification.requestPermission() !== 'granted') throw new Error('Debe permitir las notificaciones para DC Soporte en el navegador.');
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: llaveB64(A.avisos.vapid) });
  const j = sub.toJSON();
  await rpc('dcsoporte_push_suscribir_transaccional', { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, agente: navigator.userAgent.slice(0, 200), activo: true });
}
const numPesos = v => Number(String(v || '').replace(/[^\d]/g, '')) || 0;
async function accionAj(btn, fn, ok) {
  if (btn) btn.disabled = true;
  try { await fn(); if (ok) toast(ok); E.ajustes = null; vistaAjustes(); }
  catch (e) { if (e.message === 'SIN_SESION') return salir(); toast(e.message); if (btn) btn.disabled = false; }
}
function enlazarAjustesServidor(sec) {
  const $ = id => document.getElementById(id);
  if ($('sw-avisos')) $('sw-avisos').onclick = () => { const si = !E.ajustes.avisos.activo_aqui; accionAj($('sw-avisos'), () => activarAvisos(si), si ? 'Listo. Este equipo recibirá los avisos.' : 'Avisos apagados en este equipo.'); };
  $app.querySelectorAll('[data-ev]').forEach(c => c.onchange = () => {
    const ev = [...$app.querySelectorAll('[data-ev]')].filter(x => x.checked).map(x => x.dataset.ev);
    rpc('dcsoporte_avisos_guardar_transaccional', { eventos: ev }).then(() => { E.ajustes.avisos.eventos = ev; toast('Guardado.'); }).catch(e => toast(e.message));
  });
  if ($('probar-aviso')) $('probar-aviso').onclick = () => accionAj($('probar-aviso'), () => rpc('dcsoporte_aviso_prueba_transaccional'), 'Enviado. Debe llegarle en unos segundos.');
  if ($('an-pub')) $('an-pub').onclick = () => {
    const tipo = ($app.querySelector('[data-tan].on') || {}).dataset?.tan || 'novedad', titulo = $('an-tit').value.trim(), texto = $('an-txt').value.trim();
    if (titulo.length < 3) return toast('Escriba un título.');
    hojaSoporte(`<h4>¿Publicar a todos los despachos?</h4><small>Cada persona lo verá una vez al entrar a la app.</small><div class="tar" style="margin:12px 0"><b>${esc(titulo)}</b><div class="nota">${esc(texto)}</div></div>
      <div class="acc"><button class="btn az" data-cerrar>Cancelar</button><button class="btn oro" id="h-pub">Publicar</button></div>`, (h, cerrar) => {
      h.querySelector('#h-pub').onclick = () => { cerrar(); accionAj($('an-pub'), () => rpc('dcsoporte_anuncio_publicar_transaccional', { tipo, titulo, texto }), 'Anuncio publicado.'); };
    });
  };
  $app.querySelectorAll('[data-retirar]').forEach(b => b.onclick = () => accionAj(b, () => rpc('dcsoporte_anuncio_retirar_transaccional', { id: Number(b.dataset.retirar) }), 'Anuncio retirado. Ya nadie más lo verá.'));
  if ($('sw-mant')) $('sw-mant').onclick = () => {
    const si = !E.ajustes.mantenimiento.activo, mensaje = $('mt-txt').value.trim();
    if (!si) return accionAj($('sw-mant'), () => rpc('dcsoporte_mantenimiento_transaccional', { activo: false, mensaje }), 'La app volvió a funcionar normal.');
    hojaSoporte(`<h4>¿Poner la app en mantenimiento?</h4><small>Todos los despachos verán este mensaje en pantalla completa y no podrán trabajar. Se apaga solo en 2 horas.</small><div class="tar" style="margin:12px 0">${esc(mensaje)}</div>
      <div class="acc"><button class="btn az" data-cerrar>Cancelar</button><button class="btn rojo-fin" id="h-mant">Encender</button></div>`, (h, cerrar) => {
      h.querySelector('#h-mant').onclick = () => { cerrar(); accionAj($('sw-mant'), () => rpc('dcsoporte_mantenimiento_transaccional', { activo: true, mensaje }), 'Mantenimiento encendido.'); };
    });
  };
  $app.querySelectorAll('[id^="sw-plan-"]').forEach(b => b.onclick = () => { b.classList.toggle('on'); b.setAttribute('aria-checked', b.classList.contains('on')); });
  $app.querySelectorAll('[data-pl][data-k^="precio"]').forEach(i => i.onblur = () => { i.value = pesos(numPesos(i.value)); });
  if ($('pl-guardar')) $('pl-guardar').onclick = () => {
    const planes = E.ajustes.planes.map(p => { const v = k => $app.querySelector(`[data-pl="${p.id}"][data-k="${k}"]`).value;
      return { id: p.id, precio_mensual: numPesos(v('precio_mensual')), precio_anual: numPesos(v('precio_anual')), usuarios_incluidos: numPesos(v('usuarios_incluidos')), precio_usuario_adicional: numPesos(v('precio_usuario_adicional')), activo: $('sw-plan-' + p.id).classList.contains('on') }; });
    accionAj($('pl-guardar'), () => rpc('dcsoporte_planes_guardar_transaccional', { planes }), 'Precios guardados. La página de compra ya usa los nuevos.');
  };
}
/* ---------- Ventas (etapa 2): pagos de Bold, renovaciones, anulaciones y ajustes manuales ---------- */
const MOV = {
  venta: ['plus-circle', '#15803d', 'Venta'], renovacion: ['arrows-clockwise', '#c58a12', 'Renovación'],
  anulacion: ['arrow-u-up-left', '#b91c1c', 'Anulación'], manual: ['sliders-horizontal', '#5b6478', 'Ajuste manual']
};
const PERIODOS = [['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año'], ['todo', 'Todo']];
const MEDIO = { CARD: 'tarjeta', PSE: 'PSE', NEQUI: 'Nequi', BANCOLOMBIA_TRANSFER: 'Bancolombia', manual: 'a mano' };
function tituloPeriodo(V) {
  const ahora = new Date();
  if (V.periodo === 'mes') return 'Ingreso de ' + ahora.toLocaleDateString('es-CO', { timeZone: ZONA, month: 'long' });
  if (V.periodo === 'anio') return 'Ingreso de ' + ahora.toLocaleDateString('es-CO', { timeZone: ZONA, year: 'numeric' });
  if (V.periodo === 'semana') return 'Ingreso de los últimos 7 días';
  return 'Ingreso total';
}
function grafica(serie) {
  const vals = (serie || []).map(s => Number(s.total) || 0);
  if (vals.length < 2) vals.unshift(0);
  let acc = 0; const pts = vals.map(v => (acc += v));               // acumulado: la línea sube con cada pago
  const W = 600, H = 150, max = Math.max(1, ...pts);
  const xy = pts.map((v, i) => [Math.round(i * W / (pts.length - 1)), Math.round(H - 8 - (v / max) * (H - 26))]);
  const linea = xy.map((p, i) => (i ? 'L' : 'M') + p[0] + ',' + p[1]).join(' ');
  return `<svg class="graf" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e7b94a" stop-opacity=".45"/><stop offset="1" stop-color="#e7b94a" stop-opacity="0"/></linearGradient></defs>
    <path d="${linea} L${W},${H} L0,${H} Z" fill="url(#gv)"/><path d="${linea}" fill="none" stroke="#c9941f" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}
function filaMov(m) {
  const [icono, col, t] = MOV[m.tipo] || MOV.venta;
  const plan = m.plan ? m.plan : (m.tipo === 'manual' ? `${m.dias} días` : 'Plan');
  const sub = `${esc(plan)}${m.medio && m.tipo !== 'manual' ? ' · ' + esc(MEDIO[m.medio] || m.medio) : ''} · ${esc(hace(m.fecha))}`;
  const monto = m.monto == null ? '<span class="neu">sin cobro</span>' : (m.tipo === 'anulacion' ? `<span class="rojo">−${pesos(m.monto)}</span>` : pesos(m.monto));
  return `<div class="fl" ${m.despacho_id ? `data-desp="${Number(m.despacho_id)}" style="cursor:pointer"` : ''}>${ic(icono, 'dt', 26).replace('class="ico"', `class="ico" style="color:${col}"`)}
    <p>${t} · ${esc(m.despacho)}<small>${sub}${m.tipo === 'anulacion' && m.motivo ? ' · ' + esc(m.motivo) : ''}</small></p><div class="monto">${monto}</div></div>`;
}
function menuDescarga(V) {
  const h = document.createElement('div'); h.className = 'hoja';
  h.innerHTML = `<div class="caja" role="dialog" aria-label="Descargar informe"><i class="asa"></i><h4>Descargar informe de ventas</h4><small>${esc(periodoTexto(V))} · ${V.movimientos.length} ${V.movimientos.length === 1 ? 'movimiento' : 'movimientos'}</small>
    <button data-fmt="pdf">${ic('file-pdf', 'dt', 34).replace('class="ico"', 'class="ico" style="color:#b91c1c"')}<span><b>PDF</b><em>Para ver, imprimir o enviar</em></span>${ic('caret-right', 'bold', 16)}</button>
    <button data-fmt="xlsx">${ic('microsoft-excel-logo', 'dt', 34).replace('class="ico"', 'class="ico" style="color:#15803d"')}<span><b>Excel</b><em>Tabla con filtros, totales y fórmulas</em></span>${ic('caret-right', 'bold', 16)}</button>
    <button class="cancelar" data-fmt="">Cancelar</button></div>`;
  const cerrar = () => { h.classList.remove('on'); setTimeout(() => h.remove(), 220); };
  h.onclick = e => { if (e.target === h) cerrar(); };
  h.querySelectorAll('[data-fmt]').forEach(b => b.onclick = async () => {
    const f = b.dataset.fmt; if (!f) return cerrar();
    b.disabled = true; b.querySelector('em').textContent = 'Preparando el archivo…';
    try { await (f === 'pdf' ? informePDF(V) : informeExcel(V)); cerrar(); toast(f === 'pdf' ? 'Listo: el PDF quedó en sus descargas.' : 'Listo: el Excel quedó en sus descargas.'); }
    catch (e) { console.error(e); b.disabled = false; b.querySelector('em').textContent = 'No se pudo crear. Toque para intentar de nuevo.'; }
  });
  document.body.appendChild(h); requestAnimationFrame(() => h.classList.add('on'));
}
function vistaVentas() {
  if (E.vtab === 'ana') return vistaAnalitica();
  if (E.vtab === 'web') return vistaWeb();
  if (E.vtab === 'op') return vistaOpiniones();
  if (E.vtab === 'dd') return vistaDocDai();
  const V = E.ventas && E.ventas.periodo === E.periodo ? E.ventas : null;
  const cab = `<header class="top2">${logoHtml()}<div><b>Ventas</b><small>Pagos procesados por Bold</small></div>
    <button class="vol" style="margin-left:auto" id="bajar" aria-label="Descargar informe en PDF o Excel">${ic('download-simple', 'regular', 22)}</button></header>`;
  const seg = `<div class="seg">${PERIODOS.map(([v, t]) => `<button data-per="${v}" class="${E.periodo === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  if (!V) {
    pintar(cab + `<div class="cuerpo">${pestanasVentas()}${seg}<div class="cargando"></div></div>`); enlazarVentas(null);
    cargar('ventas', () => rpc('dcsoporte_ventas_transaccional', { periodo: E.periodo })).then(ok => ok && E.vista === 'ventas' && vistaVentas());
    return;
  }
  const dif = V.total_anterior > 0 ? Math.round((V.total - V.total_anterior) * 100 / V.total_anterior) : null;
  const ingreso = `<div class="tar ingreso"><h4>${ic('chart-line-up', 'regular', 22)}${esc(tituloPeriodo(V))}${dif != null ? `<em class="${dif >= 0 ? 'up' : 'down'}">${ic(dif >= 0 ? 'trend-up' : 'trend-down', 'bold', 13)}${dif >= 0 ? '+' : ''}${dif}%</em>` : ''}</h4>
    <div class="cifra">${pesos(V.total)}</div>${grafica(V.serie)}
    <div class="nota">${V.ventas_n} ${V.ventas_n === 1 ? 'venta nueva' : 'ventas nuevas'} por ${pesos(V.ventas_monto)}${V.pendientes ? ` · ${V.pendientes} ${V.pendientes === 1 ? 'compra empezada sin pagar' : 'compras empezadas sin pagar'}` : ''}</div></div>`;
  const k = (icono, n, l, e, cl) => `<div class="k"><div class="l1">${ic(icono, 'regular', 24)}<b>${esc(n)}</b></div><span>${esc(l)}</span><em class="${cl}">${esc(e)}</em></div>`;
  const kpis = `<div class="kpis dos">${k('arrows-clockwise', V.renovaciones_n, V.renovaciones_n === 1 ? 'Renovación' : 'Renovaciones', pesos(V.renovaciones_monto), V.renovaciones_n ? 'up' : 'neu')}
    ${k('arrow-u-up-left', V.anulaciones_n, (V.anulaciones_n === 1 ? 'Anulación' : 'Anulaciones') + ' · ' + pesos(V.anulaciones_monto), V.anulaciones_n ? 'descontado' : 'ninguna', V.anulaciones_n ? 'down' : 'up')}</div>`;
  const todos = E.verTodosMov, lista = todos ? V.movimientos : V.movimientos.slice(0, 5);
  const movs = `<div class="tar"><h4>${ic('receipt', 'regular', 22)}Movimientos${V.movimientos.length > 5 ? `<a id="vertodos">${todos ? 'Ver menos' : `Ver todos (${V.movimientos.length})`}${ic('caret-right', 'bold', 12)}</a>` : ''}</h4>
    ${lista.length ? lista.map(filaMov).join('') : `<div class="vacio">${ic('receipt', 'dt', 24).replace('class="ico"', 'class="ico" style="color:#0f1e3d"')}No hubo movimientos en este periodo.</div>`}
    ${V.manuales_n ? `<div class="nota">Los ajustes manuales son días que usted dio a mano desde la app (sin cobro por Bold).</div>` : ''}</div>`;
  pintar(cab + `<div class="cuerpo">${pestanasVentas()}<div class="ventas-cols"><div>${seg}${ingreso}${kpis}</div><div>${movs}</div></div></div>`);
  enlazarVentas(V);
}
function enlazarVentas(V) {
  enlazarPestanas();
  $app.querySelectorAll('[data-per]').forEach(b => b.onclick = () => { E.periodo = b.dataset.per; E.verTodosMov = false; vistaVentas(); });
  const bj = document.getElementById('bajar'); if (bj) bj.onclick = () => V ? menuDescarga(V) : toast('Espere a que carguen las ventas.');
  const vt = document.getElementById('vertodos'); if (vt) vt.onclick = () => { E.verTodosMov = !E.verTodosMov; vistaVentas(); };
  $app.querySelectorAll('.fl[data-desp]').forEach(b => b.onclick = () => { E.vista = 'despachos'; abrirDespacho(Number(b.dataset.desp)); });
}

/* ---------- 1.7.0 · Analítica: ventas y pruebas gratis por horas, días, meses y años ---------- */
const APER = [['hoy', 'Hoy'], ['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año'], ['todo', 'Todo']];
const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DSEM = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const icA = (n, col, t = 22, p = 'dt') => ic(n, p, t).replace('class="ico"', `class="ico" style="color:${col}"`);
const fLocal = s => { const [d, h] = String(s || '').split('T'); const [y, m, dd] = d.split('-').map(Number); return { y, m, d: dd, h: Number(h || 0) }; };   // fechas que ya vienen en hora de Colombia
const hora12 = h => h === 0 ? '12 a. m.' : h < 12 ? `${h} a. m.` : h === 12 ? '12 m.' : `${h - 12} p. m.`;
const pct = (a, b) => b > 0 ? Math.round(a * 100 / b) : 0;
function pestanasVentas() {
  const t = E.vtab || 'mov';
  return `<div class="pest"><button data-vtab="mov" class="${t === 'mov' ? 'on' : ''}">${ic('receipt', 'regular', 18)}Movimientos</button><button data-vtab="ana" class="${t === 'ana' ? 'on' : ''}">${ic('chart-line-up', 'regular', 18)}Analítica</button><button data-vtab="web" class="${t === 'web' ? 'on' : ''}">${ic('globe', 'regular', 18)}Página web</button><button data-vtab="op" class="${t === 'op' ? 'on' : ''}">${ic('star', 'dt', 18)}Opiniones</button><button data-vtab="dd" class="${t === 'dd' ? 'on' : ''}">${ic('sparkle', 'dt', 18)}Doc Dai</button></div>`;
}
function enlazarPestanas() { $app.querySelectorAll('[data-vtab]').forEach(b => b.onclick = () => { if ((E.vtab || 'mov') === b.dataset.vtab) return; E.vtab = b.dataset.vtab; scrollTo(0, 0); vistaVentas(); }); }
function tituloAn(A) {
  const i = fLocal(A.desde), mes = n => new Date(2000, n - 1, 1).toLocaleDateString('es-CO', { month: 'long' });
  const dia = (o, conDsem) => new Date(o.y, o.m - 1, o.d).toLocaleDateString('es-CO', conDsem ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' });
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  if (A.periodo === 'hoy') return [A.atras === 0 ? 'Hoy, ' + dia(i, true) : A.atras === 1 ? 'Ayer, ' + dia(i, true) : cap(dia(i, true)), A.atras === 0 ? 'Por horas · comparado con ayer a esta hora' : 'Por horas · comparado con el día anterior'];
  if (A.periodo === 'semana') { const f = new Date(i.y, i.m - 1, i.d + 6); return [`${dia(i)} al ${dia({ y: f.getFullYear(), m: f.getMonth() + 1, d: f.getDate() })}`, 'Por días · comparado con los 7 días anteriores']; }
  if (A.periodo === 'mes') return [`${cap(mes(i.m))} de ${i.y}`, `Por días · comparado con ${mes(i.m === 1 ? 12 : i.m - 1)}${A.atras === 0 ? ' al mismo día' : ''}`];
  if (A.periodo === 'anio') return [String(i.y), `Por meses · comparado con ${i.y - 1}${A.atras === 0 ? ' a la misma fecha' : ''}`];
  return ['Desde el comienzo', 'Por años · todo lo que ha pasado'];
}
function cambio(a, b, dinero) {
  if (b == null) return ['en total', 'neu', ''];
  if (!a && !b) return ['igual', 'neu', ''];
  if (!b) return [dinero ? 'nuevo' : `+${a}`, 'up', 'trend-up'];
  if (dinero) { const p = Math.round((a - b) * 100 / b); return [`${p >= 0 ? '+' : ''}${p}%`, p >= 0 ? 'up' : 'down', p >= 0 ? 'trend-up' : 'trend-down']; }
  const d = a - b; return [d === 0 ? 'igual' : `${d > 0 ? '+' : ''}${d}`, d > 0 ? 'up' : d < 0 ? 'down' : 'neu', d > 0 ? 'trend-up' : d < 0 ? 'trend-down' : ''];
}
function graficaAn(A) {
  const S = A.serie || [], n = Math.max(1, S.length), W = 600, H = 200, base = H - 4, alto = H - 16, bw = W / n;
  const maxI = Math.max(1, ...S.map(s => Number(s.ingresos) || 0)), maxP = Math.max(1, ...S.map(s => s.pruebas || 0));
  const ahora = fLocal(A.ahora); let hoyI = -1;
  S.forEach((s, k) => { const f = fLocal(s.f); const igual = A.periodo === 'hoy' ? f.h === ahora.h && f.d === ahora.d && f.m === ahora.m && f.y === ahora.y
    : A.periodo === 'anio' ? f.m === ahora.m && f.y === ahora.y : A.periodo === 'todo' ? f.y === ahora.y : f.d === ahora.d && f.m === ahora.m && f.y === ahora.y; if (igual) hoyI = k; });
  let g = `<svg class="an-graf" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="gaO" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d27a"/><stop offset="1" stop-color="#c58a12"/></linearGradient></defs>`;
  for (let k = 1; k <= 3; k++) { const y = base - alto * k / 3; g += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="#e6eaf2" stroke-width="1" vector-effect="non-scaling-stroke"/>`; }
  if (hoyI >= 0) g += `<rect x="${hoyI * bw}" y="0" width="${bw}" height="${base}" fill="rgba(231,185,74,.14)"/>`;
  S.forEach((s, k) => {
    const vi = Number(s.ingresos) || 0, vp = s.pruebas || 0;
    if (vi) { const h = Math.max(3, alto * vi / maxI); g += `<rect x="${k * bw + bw * .1}" y="${base - h}" width="${bw * .42}" height="${h}" rx="${Math.min(4, bw * .12)}" fill="url(#gaO)"/>`; }
    if (vp) { const h = Math.max(3, alto * vp / maxP * .7); g += `<rect x="${k * bw + bw * .54}" y="${base - h}" width="${bw * .36}" height="${h}" rx="${Math.min(4, bw * .12)}" fill="#2c56b8"/>`; }
  });
  g += `<line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="#d5dce8" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
  // etiquetas del eje: unas pocas, repartidas
  const et = (k) => { const f = fLocal(S[k].f); return A.periodo === 'hoy' ? hora12(f.h) : A.periodo === 'semana' ? DSEM[(new Date(f.y, f.m - 1, f.d).getDay() + 6) % 7] : A.periodo === 'mes' ? (k === 0 ? `1 ${MESES_C[f.m - 1]}` : String(f.d)) : A.periodo === 'anio' ? MESES_C[f.m - 1] : String(f.y); };
  const idx = A.periodo === 'semana' || S.length <= 7 ? S.map((_, k) => k) : A.periodo === 'hoy' ? [0, 6, 12, 18, 23] : A.periodo === 'anio' ? [0, 2, 4, 6, 8, 11] : [0, 7, 14, 21, S.length - 1];
  const ejes = `<div class="an-ejes">${idx.filter(k => k < S.length).map(k => `<span>${esc(et(k))}</span>`).join('')}</div>`;
  const vacio = !S.some(s => Number(s.ingresos) || s.pruebas);
  return `<div class="an-llena an-gwrap">${g}${vacio ? `<div class="an-sobre">${icA('chart-line-up', '#9aa6bd', 26)}Todavía no hay ventas ni pruebas en este periodo</div>` : ''}</div>${ejes}`;
}
function textoMejor(A) {
  if (!A.mejor) return 'Aún no hay un mejor momento: no hubo ventas';
  const f = fLocal(A.mejor.f), d = new Date(f.y, f.m - 1, f.d);
  const t = A.periodo === 'hoy' ? `de ${hora12(f.h)} a ${hora12((f.h + 1) % 24)}` : A.periodo === 'anio' ? new Date(f.y, f.m - 1, 1).toLocaleDateString('es-CO', { month: 'long' }) : A.periodo === 'todo' ? String(f.y) : d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric' });
  return `Mejor ${A.periodo === 'hoy' ? 'hora' : A.periodo === 'anio' ? 'mes' : A.periodo === 'todo' ? 'año' : 'día'}: <b>${esc(t)}</b> · ${pesos(A.mejor.monto)}`;
}
function filaPrueba(p) {
  const total = p.dias_total || 15, dia = Math.min(p.dia || 1, total), quedan = total - dia;
  const [t, cl] = !p.entro ? ['Sin entrar', 'e-gris'] : quedan <= 3 ? ['Vence pronto', 'e-ven'] : dia <= 2 ? ['Nueva', 'e-pago'] : ['Activa', 'e-prueba'];
  const ini = String(p.nombre || '?').split(/\s+/).filter(w => w.length > 2).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
  const sub = [p.ciudad, p.personas ? `${p.personas} pers.` : null, `día ${dia} de ${total}`].filter(Boolean).join(' · ');
  const acc = p.celular ? `<a class="an-wa" href="https://wa.me/57${esc(String(p.celular).replace(/^57(?=\d{10}$)/, ''))}" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp">${ic('whatsapp-logo', 'regular', 20)}</a>`
    : `<button class="an-wa ir" data-desp="${Number(p.id)}" aria-label="Abrir el despacho">${ic('caret-right', 'bold', 16)}</button>`;
  return `<div class="an-pr"><div class="av">${esc(ini)}</div><p><span class="t1">${esc(p.nombre)}</span><small>${esc(sub)}</small><span class="dia"><i style="width:${Math.round(dia * 100 / total)}%"></i></span><span class="et et2 ${cl}">${t}</span></p><span class="et et1 ${cl}">${t}</span>${acc}</div>`;
}
function vistaAnalitica() {
  const per = E.aper || 'mes', atras = E.aatras || 0, intern = !!E.aint;
  const A = E.analitica && E.analitica.periodo === per && E.analitica.atras === atras && E.analitica.internos === intern ? E.analitica : null;
  const cab = `<header class="top2">${logoHtml()}<div><b>Ventas</b><small>Analítica de ventas y pruebas gratis</small></div>
    <button class="vol" style="margin-left:auto" id="an-como" aria-label="¿Cómo funciona?">${ic('question', 'dt', 22)}</button></header>`;
  const seg = `<div class="seg">${APER.map(([v, t]) => `<button data-aper="${v}" class="${per === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  if (!A) {
    pintar(cab + `<div class="cuerpo">${pestanasVentas()}${seg}<div class="cargando"></div></div>`); enlazarAnalitica(null);
    cargar('analitica', () => rpc('dcsoporte_analitica_transaccional', { periodo: per, atras, internos: intern })).then(ok => ok && E.vista === 'ventas' && E.vtab === 'ana' && vistaAnalitica());
    return;
  }
  const [tit, sub] = tituloAn(A);
  const navp = A.periodo === 'todo' ? `<div class="nav-per solo"><div>${esc(tit)}<small>${esc(sub)}</small></div></div>`
    : `<div class="nav-per"><button id="an-atras" aria-label="Periodo anterior">${ic('caret-left', 'bold', 16)}</button><div>${esc(tit)}<small>${esc(sub)}</small></div><button id="an-adelante" aria-label="Periodo siguiente" ${atras === 0 ? 'disabled' : ''}>${ic('caret-right', 'bold', 16)}</button></div>`;
  const k = (icono, peso, n, l, [e, cl, fl]) => `<div class="k"><div class="l1">${ic(icono, peso, 24)}<b>${esc(n)}</b></div><span>${esc(l)}</span><em class="${cl}">${fl ? ic(fl, 'bold', 11) : ''}${esc(e)}</em></div>`;
  const Em = A.embudo || {};
  const kpis = `<div class="kpis an-kpis">
    ${k('currency-circle-dollar', 'regular', A.ingresos >= 1e6 ? '$' + corto(A.ingresos) : pesos(A.ingresos), 'Ingresos', cambio(A.ingresos, A.ingresos_ant, true))}
    ${k('shopping-cart', 'regular', A.ventas_n, A.ventas_n === 1 ? 'Venta o renovación' : 'Ventas y renovaciones', cambio(A.ventas_n, A.ventas_n_ant))}
    ${k('flask', 'dt', A.pruebas_n, A.pruebas_n === 1 ? 'Prueba nueva' : 'Pruebas nuevas', cambio(A.pruebas_n, A.pruebas_n_ant))}
    ${k('funnel-simple', 'regular', Em.creadas ? pct(Em.compraron, Em.creadas) + '%' : '—', 'Pruebas que compran', [Em.creadas ? `${Em.compraron} de ${Em.creadas}` : 'sin pruebas aún', 'neu', ''])}</div>`;
  const tar = (icono, col, t, cuerpo, pie, extra, peso) => `<div class="tar an-c"><h4>${icA(icono, col, 22, peso || 'dt')}<span class="tt">${t}</span>${extra || ''}</h4>${cuerpo}<div class="an-pie">${pie}</div></div>`;
  const c1 = tar('chart-line-up', '#c58a12', A.periodo === 'hoy' ? 'Movimiento por hora' : A.periodo === 'anio' ? 'Movimiento por mes' : A.periodo === 'todo' ? 'Movimiento por año' : 'Movimiento por día',
    `<div class="an-ley"><span><i style="background:#d9a53a"></i>Ingresos</span><span><i style="background:#2c56b8"></i>Pruebas</span>${A.atras === 0 ? '<span><i style="background:rgba(231,185,74,.35)"></i>Ahora</span>' : ''}</div>${graficaAn(A)}`, textoMejor(A));
  const fe = (t, n, w, bg) => `<div class="f"><span class="n">${t}</span><div class="b">${n ? `<i style="width:${Math.max(9, w)}%;background:${bg}">${n}</i>` : ''}</div><em>${Em.creadas ? pct(n, Em.creadas) + '%' : '—'}</em></div>`;
  const c2 = tar('funnel-simple', '#1d4ed8', 'De la prueba a la compra',
    `<div class="an-emb an-llena">${fe('Pruebas creadas', Em.creadas || 0, Em.creadas ? 100 : 0, '#0f1e3d')}${fe('Entraron a la app', Em.entraron || 0, pct(Em.entraron, Em.creadas), '#1d4ed8')}${fe('La usaron 3+ días', Em.usaron3 || 0, pct(Em.usaron3, Em.creadas), '#3b82f6')}${fe('Compraron', Em.compraron || 0, pct(Em.compraron, Em.creadas), 'linear-gradient(90deg,#d9a53a,#c58a12)')}</div>`,
    Em.dia_compra != null ? `En promedio compran al <b>día ${Em.dia_compra}</b> de la prueba` : Em.creadas ? 'Ninguna de estas pruebas ha comprado todavía' : 'Pruebas que empezaron en este periodo', '', 'regular');
  const EC = A.en_curso || [];
  const c3 = tar('hourglass-medium', '#1d4ed8', 'Pruebas en curso',
    `<div class="an-llena an-lista">${EC.length ? EC.slice(0, 3).map(filaPrueba).join('') : `<div class="an-sobre">${icA('hourglass-medium', '#9aa6bd', 26)}No hay pruebas en curso</div>`}</div>`,
    EC.length ? `<b>${A.vencen_semana}</b> ${A.vencen_semana === 1 ? 'vence' : 'vencen'} esta semana · <b>${A.sin_entrar}</b> sin entrar` : 'Aquí verá cada despacho que esté probando la app',
    EC.length > 3 ? `<a id="an-todas">Ver las ${EC.length}${ic('caret-right', 'bold', 12)}</a>` : '');
  const H = A.horas || [], mh = Math.max(1, ...H), D = A.dsem || [], md = Math.max(1, ...D), hayEv = H.some(Boolean);
  let mejorH = '';
  if (hayEv) {   // franja de 2 horas con más movimiento y los 2 mejores días
    let bi = 0; for (let h = 0; h < 24; h++) if (H[h] + H[(h + 1) % 24] > H[bi] + H[(bi + 1) % 24]) bi = h;
    const dias = D.map((v, i) => [v, i]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 2).map(x => ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'][x[1]]);
    mejorH = `Más movimiento: <b>${hora12(bi)} a ${hora12((bi + 2) % 24)}</b>${dias.length ? ` · <b>${dias.join(' y ')}</b>` : ''}`;
  }
  const c4 = tar('clock', '#c58a12', '¿A qué hora llegan?',
    `<div class="an-llena an-col">${hayEv ? '' : `<div class="an-sobre">${icA('clock', '#9aa6bd', 26)}Sin ventas ni pruebas para medir</div>`}<div class="an-horas">${H.map(v => `<i class="${v && v >= mh * .66 ? 'a' : ''}" style="height:${Math.max(4, v / mh * 100)}%"></i>`).join('')}</div>
    <div class="an-ejes"><span>12 a. m.</span><span>6 a. m.</span><span>12 m.</span><span>6 p. m.</span><span>11 p. m.</span></div>
    <div class="an-dsem">${DSEM.map((t, i) => `<div><b style="background:rgba(197,138,18,${D[i] ? .2 + .8 * D[i] / md : .08})"></b>${t}</div>`).join('')}</div></div>`,
    hayEv ? mejorH : 'Cuenta ventas y pruebas según la hora en que llegan');
  const P = A.planes || [], totP = P.reduce((s, p) => s + p.n, 0), colP = { Independiente: '#0f1e3d', Despacho: '#2c56b8', Firma: '#d9a53a' };
  const lista = (L, max) => L.length ? L.slice(0, max).map(x => `${esc(x.t)} ${x.n}`).join(' · ') : '—';
  const c5 = tar('tag', '#c58a12', 'Qué compran',
    `<div class="an-llena an-col">${totP ? `<div class="an-mix">${P.map(p => `<i style="width:${p.n * 100 / totP}%;background:${colP[p.plan] || '#7c8aa5'}"></i>`).join('')}</div>
    <div class="an-mixl">${P.slice(0, 3).map(p => `<div><i style="background:${colP[p.plan] || '#7c8aa5'}"></i>${esc(p.plan)}<b>${p.n} · ${pesos(p.monto)}</b></div>`).join('')}</div>` : `<div class="an-sobre chico">${icA('tag', '#9aa6bd', 24)}Aún no hay ventas en este periodo</div>`}
    <div class="an-fila"><span>Medio de pago</span><b>${lista(A.medios || [], 3)}</b></div>
    <div class="an-fila"><span>Modalidad</span><b>${lista(A.modalidades || [], 2)}</b></div>
    <div class="an-fila"><span>Ciudades</span><b>${lista(A.ciudades || [], 3)}</b></div></div>`,
    P.length ? `Más vendido: <b>${esc(P.slice().sort((a, b) => b.n - a.n)[0].plan)}</b>` : 'Planes, medios de pago y ciudades');
  const ca = (a, b, din) => { const [e, cl] = cambio(a, b, din); return `<em class="${cl}">${esc(e)}</em>`; };
  const c6 = tar('calculator', '#c58a12', 'Otras cifras',
    `<div class="an-otras an-llena">
    <div><b>${pesos(A.promedio)}</b><span>Promedio por compra</span>${A.promedio ? ca(A.promedio, A.promedio_ant, true) : '<em class="neu">sin ventas</em>'}</div>
    <div><b>${pesos(A.ingreso_fijo)}</b><span>Ingreso fijo al mes</span><em class="neu">planes vigentes</em></div>
    <div><b>${A.pagando_n}</b><span>Despachos pagando</span><em class="${A.pagando_nuevos ? 'up' : 'neu'}">${A.pagando_nuevos ? `+${A.pagando_nuevos} nuevos` : 'hoy'}</em></div>
    <div><b>${A.sin_pagar}</b><span>Compras sin pagar</span><em class="neu">empezadas</em></div>
    <div><b>${A.vencidas}</b><span>Pruebas vencidas</span><em class="${A.vencidas ? 'down' : 'up'}">${A.vencidas ? 'sin comprar' : 'ninguna'}</em></div>
    <div><b>${A.anulaciones_n}</b><span>Anulaciones</span><em class="${A.anulaciones_n ? 'down' : 'up'}">${A.anulaciones_n ? '−' + pesos(A.anulaciones_monto) : 'ninguna'}</em></div></div>`,
    A.periodo === 'todo' ? 'Cifras de todo el tiempo' : 'Comparado con el periodo anterior');
  const inter = `<button class="an-inter ${intern ? 'on' : ''}" id="an-int" role="switch" aria-checked="${intern}"><span class="sw"></span>Incluir mis compras y pruebas internas (las que usted hizo para ensayar)</button>`;
  pintar(cab + `<div class="cuerpo">${pestanasVentas()}${seg}${navp}${kpis}<div class="an-cols">${c1}${c2}${c3}${c4}${c5}${c6}</div>${inter}</div>`);
  enlazarAnalitica(A);
}
function enlazarAnalitica(A) {
  enlazarPestanas();
  $app.querySelectorAll('[data-aper]').forEach(b => b.onclick = () => { E.aper = b.dataset.aper; E.aatras = 0; vistaAnalitica(); });
  const at = document.getElementById('an-atras'); if (at) at.onclick = () => { E.aatras = (E.aatras || 0) + 1; vistaAnalitica(); };
  const ad = document.getElementById('an-adelante'); if (ad) ad.onclick = () => { if (E.aatras > 0) { E.aatras--; vistaAnalitica(); } };
  const it = document.getElementById('an-int'); if (it) it.onclick = () => { E.aint = !E.aint; vistaAnalitica(); };
  const co = document.getElementById('an-como'); if (co) co.onclick = comoAnalitica;
  const td = document.getElementById('an-todas'); if (td && A) td.onclick = () => hojaSoporte(`<h4>Pruebas en curso</h4><small>${A.en_curso.length} despachos probando la app · primero los que vencen antes</small><div class="an-hoja-lista">${A.en_curso.map(filaPrueba).join('')}</div><button class="cancelar" data-cerrar>Cerrar</button>`,
    (h, cerrar) => h.querySelectorAll('[data-desp]').forEach(b => b.onclick = () => { cerrar(); E.vista = 'despachos'; abrirDespacho(Number(b.dataset.desp)); }));
  $app.querySelectorAll('.an-pr [data-desp]').forEach(b => b.onclick = () => { E.vista = 'despachos'; abrirDespacho(Number(b.dataset.desp)); });
}
function comoAnalitica() {
  const p = (i, t, d) => `<div class="an-como-f">${icA(i, '#c58a12', 26)}<div><b>${t}</b><span>${d}</span></div></div>`;
  hojaSoporte(`<h4>¿Cómo funciona la Analítica?</h4><small>Le muestra cómo van las ventas y las pruebas gratis de la app comercial, con la hora de Colombia.</small>
    <div class="an-como">
    ${p('calendar-check', 'Escoja el periodo', 'Hoy se ve por horas; Semana y Mes, por días; Año, por meses; y Todo, por años. Con las flechas pasa al periodo anterior.')}
    ${p('trend-up', 'Siempre comparado', 'Cada cifra se compara con el periodo anterior hasta el mismo momento. Verde es que va mejor; rojo, que va peor.')}
    ${p('flask', 'Pruebas gratis', 'Cuenta los despachos creados en prueba, desde la página web o desde DC Soporte. «Compraron» son los que después pagaron un plan.')}
    ${p('whatsapp-logo', 'Seguimiento', 'En «Pruebas en curso» están primero las que vencen antes. Si dejaron celular, el botón verde abre WhatsApp para escribirles.')}
    ${p('shield-check', 'Sus ensayos aparte', 'Sus compras y pruebas internas no se cuentan, salvo que encienda el interruptor de abajo.')}
    ${p('envelope-simple', 'Resumen por correo', 'Cada viernes a las 6:00 p. m. le llega a dcgestionjuridicaco@gmail.com el resumen de la semana.')}
    </div><button class="cancelar" data-cerrar>Entendido</button>`);
}

/* ---------- 1.8.0 · Página web: visitas a dcgestionjuridica.com (contador propio, sin cookies ni datos personales) ---------- */
const WPER = [['24h', '24 h'], ['48h', '48 h'], ['72h', '72 h'], ['30d', '30 días'], ['60d', '60 días'], ['90d', '90 días'], ['1a', '1 año']];
const anioCo = () => Number(new Date().toLocaleDateString('en-CA', { timeZone: ZONA }).slice(0, 4));
const W_RUTAS = { '/': 'Inicio', '/insolvencia': 'Insolvencia (guía)', '/insolvencia-persona-natural-ley-2445': 'Insolvencia, Ley 2445', '/como-contar-terminos-judiciales': 'Cómo contar términos',
  '/comprar': 'Comprar', '/renovar': 'Renovar', '/cartera-y-cobro-de-honorarios': 'Cartera y honorarios', '/vigilancia-de-procesos': 'Vigilancia de procesos' };
const W_SECC = { accion: 'Verla en acción', modulos: 'Módulos', porque: 'Todo en una sola app', insolvencia: 'Insolvencia', celular: 'En el celular', portal: 'Portal del cliente', dia: 'Un día con la app',
  seguridad: 'Seguridad', quienes: 'Quiénes somos', pasos: 'Tres pasos', planes: 'Planes y precios', prueba: 'Prueba gratis', preguntas: 'Preguntas', cierre: 'Cierre', legal: 'Información legal' };
const W_ORIG = { 'Buscaron en Google': 'G', Google: 'G', 'Anuncio de Google': 'Ad', Directo: '→', Facebook: 'f', Instagram: 'IG', WhatsApp: 'W', LinkedIn: 'in', YouTube: 'YT', TikTok: 'TT', Correo: '@', Bing: 'B', 'Inteligencia artificial': 'IA' };
const W_ORIG_T = { Google: 'Buscaron en Google', Directo: 'Escribieron la dirección', 'Otro buscador': 'Otro buscador' };
const W_EQ = { celular: 'Celular', computador: 'Computador', tableta: 'Tableta', otro: 'Otro' };
let nomPais = c => c;
try { const dn = new Intl.DisplayNames(['es'], { type: 'region' }); nomPais = c => c === '??' ? 'Sin identificar' : (dn.of(c) || c); } catch (e) { }
const wRuta = r => W_RUTAS[r] || r;
const wOrig = o => W_ORIG_T[o] || o;
function wSeg(s) { s = Math.round(s || 0); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`; }
function wPers(W) { const t = W.tot || {}; return t.personas || 0; }
function wTitulo(W) {
  const p = W.periodo;
  if (p.startsWith('y:')) return [`Año ${p.slice(2)}`, `Por meses · comparado con ${Number(p.slice(2)) - 1}`];
  if (p === '1a') return ['Últimos 12 meses', 'Por meses · comparado con los 12 meses anteriores'];
  const n = parseInt(p, 10);
  return p.endsWith('h') ? [`Últimas ${n} horas`, `Por horas · comparado con las ${n} horas anteriores`] : [`Últimos ${n} días`, `Por días · comparado con los ${n} días anteriores`];
}
function wGrafica(W) {
  const S = W.serie || [], n = Math.max(1, S.length), Wd = 600, H = 200, base = H - 4, alto = H - 16, bw = Wd / n, mx = Math.max(1, ...S.map(s => s.v || 0));
  let g = `<svg class="an-graf" viewBox="0 0 ${Wd} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="gwO" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d27a"/><stop offset="1" stop-color="#c58a12"/></linearGradient></defs>`;
  for (let k = 1; k <= 3; k++) { const y = base - alto * k / 3; g += `<line x1="0" x2="${Wd}" y1="${y}" y2="${y}" stroke="#e6eaf2" stroke-width="1" vector-effect="non-scaling-stroke"/>`; }
  const actual = W.periodo.startsWith('y:') && Number(W.periodo.slice(2)) !== anioCo() ? -1 : (() => { const a = fLocal(W.ahora); return S.findIndex(s => { const f = fLocal(s.f); return W.gran === 'hora' ? f.y === a.y && f.m === a.m && f.d === a.d && f.h === a.h : W.gran === 'dia' ? f.y === a.y && f.m === a.m && f.d === a.d : f.y === a.y && f.m === a.m; }); })();
  S.forEach((s, k) => { if (!s.v) return; const h = Math.max(3, alto * s.v / mx); g += `<rect x="${k * bw + bw * .14}" y="${base - h}" width="${bw * .72}" height="${h}" rx="${Math.min(4, bw * .15)}" fill="${k === actual ? '#2c56b8' : 'url(#gwO)'}"/>`; });
  g += `<line x1="0" x2="${Wd}" y1="${base}" y2="${base}" stroke="#d5dce8" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
  const et = k => { const f = fLocal(S[k].f); return W.gran === 'hora' ? (k === S.length - 1 && actual === k ? 'ahora' : hora12(f.h)) : W.gran === 'dia' ? `${f.d} ${MESES_C[f.m - 1]}` : MESES_C[f.m - 1]; };
  const L = S.length, idx = W.gran === 'mes' ? [0, 2, 4, 6, 8, 11] : [0, Math.round((L - 1) / 4), Math.round((L - 1) / 2), Math.round(3 * (L - 1) / 4), L - 1];
  const vacio = !S.some(s => s.v);
  return { html: `<div class="an-llena an-gwrap">${g}${vacio ? `<div class="an-sobre">${icA('chart-line-up', '#9aa6bd', 26)}Todavía no hay visitas en este periodo</div>` : ''}</div><div class="an-ejes">${[...new Set(idx)].filter(k => k < L).map(k => `<span>${esc(et(k))}</span>`).join('')}</div>`, actual };
}
function wRank(L, total, fmt, color, max, ini) {
  if (!L.length) return '';
  const T = total || L.reduce((s, x) => s + x.n, 0) || 1;
  return L.slice(0, max).map((x, i) => `<div class="w-f"><span class="w-ib">${esc(ini ? ini(x, i) : String(i + 1))}</span><div class="w-tx"><span>${esc(fmt(x.t))}</span><i><u style="width:${Math.max(3, Math.round(x.n * 100 / T))}%;background:${color}"></u></i></div><em><b>${x.n}</b> · ${pct(x.n, T)}%</em></div>`).join('');
}
function vistaWeb() {
  const per = E.wper || '24h';
  const W = E.web && E.web.periodo === per ? E.web : null;
  const anios = (W && W.anios) || E.wanios || [anioCo()];
  const botones = WPER.concat(anios.slice(0, 2).map(y => ['y:' + y, String(y)]));
  const cab = `<header class="top2">${logoHtml()}<div><b>Ventas</b><small>Visitas a la página web</small></div>
    <button class="vol" style="margin-left:auto" id="w-como" aria-label="¿Cómo funciona?">${ic('question', 'dt', 22)}</button>
    <button class="vol" id="w-bajar" aria-label="Descargar informe en PDF o Excel">${ic('download-simple', 'regular', 22)}</button></header>`;
  const seg = `<div class="w-per" style="--n:${botones.length}">${botones.map(([v, t]) => `<button data-wper="${v}" class="${per === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  if (!W) {
    pintar(cab + `<div class="cuerpo">${pestanasVentas()}${seg}<div class="cargando"></div></div>`); enlazarWeb(null);
    cargar('web', () => rpc('dcsoporte_analitica_web_transaccional', { periodo: per })).then(ok => { if (ok && E.web) E.wanios = E.web.anios; if (ok && E.vista === 'ventas' && E.vtab === 'web') vistaWeb(); });
    return;
  }
  const t = W.tot || {}, a = W.ant || {}, L = W.listas || {}, [tit, sub] = wTitulo(W);
  const vivo = `<div class="w-vivo"><span class="pt"></span><div>Ahora mismo: <b>${W.vivo || 0}</b> ${W.vivo === 1 ? 'persona' : 'personas'} en la página</div><small>En vivo<br>se actualiza cada minuto</small></div>`;
  const navp = `<div class="nav-per solo"><div>${esc(tit)}<small>${esc(sub)}</small></div></div>`;
  const k = (icono, peso, n, l, [e, cl, fl]) => `<div class="k"><div class="l1">${ic(icono, peso, 24)}<b>${esc(n)}</b></div><span>${esc(l)}</span><em class="${cl}">${fl ? ic(fl, 'bold', 11) : ''}${esc(e)}</em></div>`;
  const pv = t.vistas || 0, vis = t.visitas || 0, pers = t.personas || 0, prs = t.pruebas || 0;
  const kpis = `<div class="kpis an-kpis">
    ${k('users-three', 'regular', pers, pers === 1 ? 'Persona' : 'Personas', cambio(pers, a.personas || 0, true))}
    ${k('eye', 'regular', vis, vis === 1 ? 'Visita' : 'Visitas', cambio(vis, a.visitas || 0))}
    ${k('browser', 'regular', pv, 'Páginas vistas', [vis ? `${(pv / vis).toLocaleString('es-CO', { maximumFractionDigits: 1 })} por visita` : 'sin visitas aún', 'neu', ''])}
    ${k('flask', 'dt', prs, prs === 1 ? 'Pidió prueba gratis' : 'Pidieron prueba gratis', [pers ? `${(prs * 100 / pers).toLocaleString('es-CO', { maximumFractionDigits: 1 })}% de las personas` : 'sin visitas aún', prs ? 'up' : 'neu', prs ? 'trend-up' : ''])}</div>`;
  const tar = (icono, col, tt, cuerpo, pie, extra, peso) => `<div class="tar an-c"><h4>${icA(icono, col, 22, peso || 'dt')}<span class="tt">${tt}</span>${extra || ''}</h4>${cuerpo}<div class="an-pie">${pie}</div></div>`;
  const vacio = (icono, txt) => `<div class="an-sobre">${icA(icono, '#9aa6bd', 26)}${txt}</div>`;
  // 1 · movimiento
  const G = wGrafica(W), S = W.serie || [];
  let mejor = null; S.forEach(s => { if (s.v && (!mejor || s.v > mejor.v)) mejor = s; });
  const tMejor = !mejor ? (W.inicio ? `Se empezó a medir el <b>${esc(new Date(W.inicio + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }))}</b>` : 'Aquí verá el movimiento de la página')
    : (() => { const f = fLocal(mejor.f); const q = W.gran === 'hora' ? `${hora12(f.h)} a ${hora12((f.h + 1) % 24)}` : W.gran === 'dia' ? new Date(f.y, f.m - 1, f.d).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }) : new Date(f.y, f.m - 1, 1).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
      return `${W.gran === 'hora' ? 'Hora' : W.gran === 'dia' ? 'Día' : 'Mes'} con más movimiento: <b>${esc(q)}</b> · ${mejor.v} ${mejor.v === 1 ? 'vista' : 'vistas'}`; })();
  const c1 = tar('chart-line-up', '#c58a12', W.gran === 'hora' ? 'Visitas por hora' : W.gran === 'dia' ? 'Visitas por día' : 'Visitas por mes',
    `<div class="an-ley"><span><i style="background:#d9a53a"></i>Páginas vistas</span>${G.actual >= 0 ? `<span><i style="background:#2c56b8"></i>${W.gran === 'hora' ? 'Hora actual' : W.gran === 'dia' ? 'Hoy' : 'Este mes'}</span>` : ''}</div>${G.html}`, tMejor);
  // 2 · país
  const P = L.pais || [], totP = P.reduce((s, x) => s + x.n, 0);
  const P5 = P.length > 6 ? P.slice(0, 5).concat([{ t: '+', n: P.slice(5).reduce((s, x) => s + x.n, 0), otros: P.length - 5 }]) : P;
  const c2 = tar('globe', '#1d4ed8', '¿De qué país?',
    `<div class="an-llena w-rk">${P.length ? wRank(P5, totP, c => c === '+' ? `Otros ${P.length - 5} países` : nomPais(c), 'linear-gradient(90deg,#1d4ed8,#60a5fa)', 6, x => x.t === '+' ? '+' : x.t === '??' ? '?' : x.t) : vacio('globe', 'Todavía no hay visitas para saber de dónde son')}</div>`,
    P.length ? `<b>${P.length}</b> ${P.length === 1 ? 'país' : 'países'} · ${esc(nomPais(P[0].t))} es el <b>${pct(P[0].n, totP)} %</b>` : 'País de cada persona, según la hora de su equipo');
  // 3 · origen
  const O = L.origen || [], PO = L.prueba_origen || [];
  const ad = O.find(x => x.t === 'Anuncio de Google'), adP = PO.find(x => x.t === 'Anuncio de Google');
  const c3 = tar('signpost', '#c58a12', '¿Cómo llegaron?',
    `<div class="an-llena w-rk">${O.length ? wRank(O, vis, wOrig, 'linear-gradient(90deg,#d9a53a,#c58a12)', 6, x => W_ORIG[x.t] || x.t.charAt(0).toUpperCase()) : vacio('signpost', 'Todavía no hay visitas en este periodo')}</div>`,
    ad ? `El anuncio trajo <b>${ad.n}</b> ${ad.n === 1 ? 'visita' : 'visitas'} · <b>${adP ? adP.n : 0}</b> pidieron prueba` : O.length ? `Lo que más trae gente: <b>${esc(wOrig(O[0].t))}</b>` : 'Google, el anuncio, redes, WhatsApp o directo');
  // 4 · páginas
  const R = L.ruta || [], Fin = L.fin || [], Qt = L.quieto || [];
  let sale = null; Qt.forEach(q => { const f = Fin.find(x => x.t === q.t); if (f && f.n >= 3 && (!sale || q.n > sale.n)) sale = { t: q.t, n: q.n, p: pct(q.n, f.n) }; });
  const c4 = tar('files', '#1d4ed8', '¿Qué páginas ven?',
    `<div class="an-llena w-rk">${R.length ? wRank(R, pv, wRuta, 'linear-gradient(90deg,#0f1e3d,#2c56b8)', 6) : vacio('files', 'Todavía no hay páginas vistas')}</div>`,
    sale ? `Salen sin tocar nada: <b>${esc(wRuta(sale.t))}</b> (${sale.p} %)` : 'Cuántas veces se abrió cada página',
    (L.seccion || []).length ? `<a id="w-secc">Secciones${ic('caret-right', 'bold', 12)}</a>` : '');
  // 5 · clics
  const C = L.clic || [], totC = C.reduce((s, x) => s + x.n, 0), B = {}; (L.baja || []).forEach(x => B[x.t] = x.n);
  const bajan = B.n ? `<div class="w-baja">${[['n', 'Ven el inicio'], ['mitad', 'Bajan a la mitad'], ['planes', 'Ven los planes'], ['final', 'Llegan al final']].map(([c, l]) => `<div><b>${pct(B[c] || 0, B.n)}%</b>${l}</div>`).join('')}</div>` : '';
  const c5 = tar('cursor-click', '#c58a12', '¿Dónde hacen clic?',
    `<div class="an-llena w-rk w-clic">${C.length ? wRank(C, totC, x => x, 'linear-gradient(90deg,#d9a53a,#c58a12)', bajan ? 4 : 6) : (bajan ? '' : vacio('cursor-click', 'Todavía no hay clics en este periodo'))}${bajan}</div>`,
    t.seg_n ? `Tiempo promedio en cada página: <b>${wSeg(t.seg_suma / t.seg_n)}</b>` : 'Botones y enlaces que más tocan', C.length > (bajan ? 4 : 6) ? `<a id="w-clics">Todos${ic('caret-right', 'bold', 12)}</a>` : '', 'regular');
  // 6 · equipo
  const Q = L.equipo || [], totQ = Q.reduce((s, x) => s + x.n, 0), colQ = { celular: '#0f1e3d', computador: '#2c56b8', tableta: '#d9a53a', otro: '#9aa6bd' };
  const top3 = (X) => { const T = X.reduce((s, x) => s + x.n, 0); return X.length ? X.slice(0, 3).map(x => `${esc(x.t)} ${pct(x.n, T)}%`).join(' · ') : '—'; };
  const c6 = tar('device-mobile', '#1d4ed8', '¿Desde qué equipo?',
    `<div class="an-llena an-col">${totQ ? `<div class="an-mix">${Q.map(x => `<i style="width:${x.n * 100 / totQ}%;background:${colQ[x.t] || '#9aa6bd'}"></i>`).join('')}</div>
    <div class="an-mixl">${Q.slice(0, 3).map(x => `<div><i style="background:${colQ[x.t] || '#9aa6bd'}"></i>${esc(W_EQ[x.t] || x.t)}<b>${x.n} · ${pct(x.n, totQ)}%</b></div>`).join('')}</div>` : `<div class="an-sobre chico">${icA('device-mobile', '#9aa6bd', 24)}Todavía no hay visitas en este periodo</div>`}
    <div class="an-fila"><span>Navegador</span><b>${top3(L.navegador || [])}</b></div>
    <div class="an-fila"><span>Sistema</span><b>${top3(L.sistema || [])}</b></div>
    <div class="an-fila"><span>Personas que vuelven</span><b>${pers ? `${t.vuelven || 0} de ${pers} (${pct(t.vuelven || 0, pers)}%)` : '—'}</b></div></div>`,
    totQ ? `La mayoría entra desde el <b>${esc((W_EQ[Q[0].t] || Q[0].t).toLowerCase())}</b>` : 'Celular, computador o tableta');
  pintar(cab + `<div class="cuerpo">${pestanasVentas()}${seg}${navp}${vivo}${kpis}<div class="an-cols">${c1}${c2}${c3}${c4}${c5}${c6}</div></div>`);
  enlazarWeb(W);
}
async function refrescarWeb() {
  if (E.vista !== 'ventas' || E.vtab !== 'web') { pararVivo(); return; }
  if (document.visibilityState !== 'visible' || document.querySelector('.hoja')) return;
  try { const r = await rpc('dcsoporte_analitica_web_transaccional', { periodo: E.wper || '24h' }); if (E.vista === 'ventas' && E.vtab === 'web' && r && r.periodo === (E.wper || '24h')) { const y = scrollY; E.web = r; vistaWeb(); scrollTo(0, y); } } catch (e) { }
}
function enlazarWeb(W) {
  enlazarPestanas();
  if (!relojVivo) relojVivo = setInterval(refrescarWeb, 60000);
  $app.querySelectorAll('[data-wper]').forEach(b => b.onclick = () => { if (E.wper === b.dataset.wper) return; E.wper = b.dataset.wper; vistaWeb(); });
  const co = document.getElementById('w-como'); if (co) co.onclick = comoWeb;
  const bj = document.getElementById('w-bajar'); if (bj) bj.onclick = () => W ? menuDescargaWeb(W) : toast('Espere a que carguen las visitas.');
  const lista = (titulo, sub, L, fmt) => hojaSoporte(`<h4>${titulo}</h4><small>${sub}</small><div class="an-hoja-lista w-rk">${wRank(L, L.reduce((s, x) => s + x.n, 0), fmt, 'linear-gradient(90deg,#d9a53a,#c58a12)', 60)}</div><button class="cancelar" data-cerrar>Cerrar</button>`);
  const sc = document.getElementById('w-secc'); if (sc && W) sc.onclick = () => { const B = {}; (W.listas.baja || []).forEach(x => B[x.t] = x.n);
    hojaSoporte(`<h4>Secciones del inicio que más ven</h4><small>De cada 100 personas que abren el inicio, cuántas llegan a ver cada parte</small><div class="an-hoja-lista w-rk">${wRank(W.listas.seccion || [], B.n || 1, s => W_SECC[s] || s, 'linear-gradient(90deg,#0f1e3d,#2c56b8)', 30)}</div><button class="cancelar" data-cerrar>Cerrar</button>`); };
  const cl = document.getElementById('w-clics'); if (cl && W) cl.onclick = () => lista('Todos los clics', 'Botones y enlaces que tocaron en este periodo', W.listas.clic || [], x => x);
}
function comoWeb() {
  const p = (i, t, d) => `<div class="an-como-f">${icA(i, '#c58a12', 26)}<div><b>${t}</b><span>${d}</span></div></div>`;
  hojaSoporte(`<h4>¿Cómo funciona «Página web»?</h4><small>Le muestra quién visita dcgestionjuridica.com y qué hace allí, con la hora de Colombia.</small>
    <div class="an-como">
    ${p('calendar-check', 'Escoja el periodo', '24, 48 y 72 horas se ven por horas; 30, 60 y 90 días, por días; el año, por meses. Se guarda este año y el anterior; lo más viejo se borra solo para no cargar el servidor.')}
    ${p('pulse', 'En vivo', '«Ahora mismo» cuenta a las personas que tienen la página abierta en este momento. La pantalla se actualiza sola cada minuto.')}
    ${p('users-three', 'Personas, visitas y páginas', 'Una persona se cuenta una vez por día en cada equipo. Una visita es cada vez que entra; en una visita puede abrir varias páginas.')}
    ${p('globe', 'País', 'Se sabe por la zona horaria del celular o computador de la persona, sin pedirle la ubicación.')}
    ${p('signpost', 'Cómo llegaron', 'Si vino buscando en Google, por el anuncio, por Facebook, Instagram, WhatsApp, por un enlace de otra página o escribiendo la dirección.')}
    ${p('cursor-click', 'Clics y hasta dónde bajan', 'Cuenta los botones y enlaces que tocan, qué tanto bajan en el inicio y cuánto tiempo se quedan en cada página.')}
    ${p('shield-check', 'Sin datos personales', 'No usa cookies ni guarda nombres, correos o direcciones de internet. Por eso no puede saber la edad ni el sexo.')}
    </div><button class="cancelar" data-cerrar>Entendido</button>`);
}
function menuDescargaWeb(W) {
  const [tit] = wTitulo(W);
  hojaSoporte(`<h4>Descargar informe de visitas</h4><small>${esc(tit)} · ${(W.tot || {}).personas || 0} personas</small>
    <button data-fmt="pdf">${ic('file-pdf', 'dt', 34).replace('class="ico"', 'class="ico" style="color:#b91c1c"')}<span><b>PDF</b><em>Para ver, imprimir o enviar</em></span>${ic('caret-right', 'bold', 16)}</button>
    <button data-fmt="xlsx">${ic('microsoft-excel-logo', 'dt', 34).replace('class="ico"', 'class="ico" style="color:#15803d"')}<span><b>Excel</b><em>Todas las tablas, con filtros y totales</em></span>${ic('caret-right', 'bold', 16)}</button>
    <button class="cancelar" data-cerrar>Cancelar</button>`, (h, cerrar) => h.querySelectorAll('[data-fmt]').forEach(b => b.onclick = async () => {
    b.disabled = true; b.querySelector('em').textContent = 'Preparando el archivo…';
    try { await (b.dataset.fmt === 'pdf' ? informeWebPDF(W) : informeWebExcel(W)); cerrar(); toast(b.dataset.fmt === 'pdf' ? 'Listo: el PDF quedó en sus descargas.' : 'Listo: el Excel quedó en sus descargas.'); }
    catch (e) { console.error(e); b.disabled = false; b.querySelector('em').textContent = 'No se pudo crear. Toque para intentar de nuevo.'; }
  }));
}

/* ---------- 1.8.1 · Opiniones: encuestas de valoración con estrellas de la app comercial ---------- */
const OP_ESTADO = { publicada: ['En la página', 'e-pago'], no_publicada: ['No publicada', 'e-gris'], retirada: ['Permiso retirado', 'e-oro'], revisando: ['Revisando', 'e-prueba'] };
const estrellasTxt = n => `<span class="op-est" aria-label="${n} de 5 estrellas">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
function vistaOpiniones() {
  const O = E.opiniones;
  const cab = `<header class="top2">${logoHtml()}<div><b>Ventas</b><small>Opiniones de quienes usan la app</small></div>
    <button class="vol" style="margin-left:auto" id="op-como" aria-label="¿Cómo funciona?">${ic('question', 'dt', 22)}</button></header>`;
  if (!O) {
    pintar(cab + `<div class="cuerpo">${pestanasVentas()}<div class="cargando"></div></div>`); enlazarOpiniones();
    cargar('opiniones', () => rpc('dcsoporte_opiniones_transaccional', {})).then(ok => ok && E.vista === 'ventas' && E.vtab === 'op' && vistaOpiniones());
    return;
  }
  const R = O.resumen || {}, L = O.lista || [], tot = Number(R.total) || 0;
  const k = (icono, peso, n, l) => `<div class="k"><div class="l1">${ic(icono, peso, 24)}<b>${esc(n)}</b></div><span>${esc(l)}</span></div>`;
  const kpis = `<div class="kpis">
    ${k('star', 'dt', tot ? String(R.promedio).replace('.', ',') : '—', 'Promedio')}
    ${k('users-three', 'regular', tot, tot === 1 ? 'Valoración' : 'Valoraciones')}
    ${k('globe', 'regular', Number(R.publicadas) || 0, 'En la página')}
    ${k('warning-circle', 'regular', Number(R.bajas) || 0, 'Bajas (1-2)')}</div>`;
  const pe = R.por_estrella || {}, maxE = Math.max(1, ...[1, 2, 3, 4, 5].map(n => Number(pe[n]) || 0));
  const dist = `<div class="op-dist">${[5, 4, 3, 2, 1].map(n => `<div class="f"><span>${n} ★</span><i><b style="width:${Math.round((Number(pe[n]) || 0) * 100 / maxE)}%"></b></i><em>${Number(pe[n]) || 0}</em></div>`).join('')}</div>`;
  const tarjeta = o => {
    const [et, cl] = OP_ESTADO[o.estado] || ['—', 'e-gris'];
    const quien = [o.despacho, o.usuario].filter(Boolean).join(' · ');
    const pub = o.autorizacion === 'no' ? 'No autorizó publicarla' : `Autorizó publicar como «${esc(o.nombre_publico || (o.autorizacion === 'iniciales' ? 'iniciales' : 'nombre'))}»${o.ciudad ? ' · ' + esc(o.ciudad) : ''}`;
    const accion = o.estado === 'publicada' ? `<button class="op-btn" data-op-ocultar="${Number(o.id)}">${ic('eye-slash', 'regular', 16)}Quitar de la página</button>`
      : (o.estado === 'no_publicada' && o.autorizacion !== 'no' && o.estrellas >= 4) ? `<button class="op-btn" data-op-mostrar="${Number(o.id)}">${ic('eye', 'regular', 16)}Publicar</button>` : '';
    return `<div class="op-c${o.estrellas <= 2 ? ' baja' : ''}"><div class="op-l1">${estrellasTxt(o.estrellas)}<span class="et ${cl}">${et}</span></div>
      <p class="op-q">${esc(quien)}<small>${fecha(o.creado_en, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}${o.encuesta ? ` · encuesta ${o.encuesta}` : ' · desde el menú'}</small></p>
      ${o.texto ? `<p class="op-t">«${esc(o.estado === 'publicada' && o.texto_publico ? o.texto_publico : o.texto)}»</p>` : '<p class="op-t vacio">Sin comentario</p>'}
      ${(o.modulos || []).length ? `<div class="op-mods">${o.modulos.map(m => `<span>${esc(m)}</span>`).join('')}</div>` : ''}
      <small class="op-mot">${pub}${o.motivo && o.motivo !== 'No autorizó publicarla' ? '<br>' + esc(o.motivo) : ''}</small>${accion}</div>`;
  };
  const lista = L.length ? `<div class="op-lista">${L.map(tarjeta).join('')}</div>`
    : `<div class="vacio-op">${ic('star', 'dt', 30)}<b>Todavía no hay opiniones</b><span>La app las pide sola a los 10, 60 y 90 días de uso, y luego cada 90 días.</span></div>`;
  pintar(cab + `<div class="cuerpo">${pestanasVentas()}${kpis}${tot ? dist : ''}${lista}</div>`);
  enlazarOpiniones();
}
function enlazarOpiniones() {
  enlazarPestanas();
  const co = document.getElementById('op-como'); if (co) co.onclick = comoOpiniones;
  const cambiar = (id, mostrar) => rpc('dcsoporte_opinion_mostrar_transaccional', { id, mostrar })
    .then(() => { toast(mostrar ? 'Publicada en la página.' : 'Quitada de la página.'); E.opiniones = null; vistaOpiniones(); }).catch(e => toast(e.message));
  $app.querySelectorAll('[data-op-ocultar]').forEach(b => b.onclick = () => cambiar(Number(b.dataset.opOcultar), false));
  $app.querySelectorAll('[data-op-mostrar]').forEach(b => b.onclick = () => cambiar(Number(b.dataset.opMostrar), true));
}
function comoOpiniones() {
  const p = (i, t, d) => `<div class="an-como-f">${icA(i, '#c58a12', 26)}<div><b>${t}</b><span>${d}</span></div></div>`;
  hojaSoporte(`<h4>¿Cómo funcionan las Opiniones?</h4><small>Las encuestas con estrellas que responden quienes usan la app comercial.</small>
    <div class="an-como">
    ${p('calendar-check', 'Cuándo se piden', 'La app la pide sola a los 10, 60 y 90 días de uso de cada persona, y después cada 90 días. Responder es voluntario: nadie queda bloqueado. También pueden opinar cuando quieran desde «Mi opinión» en el menú.')}
    ${p('check-circle', 'Se publican solas', 'Si la persona lo autoriza, las de 4 y 5 estrellas que la revisión automática ve positivas y respetuosas salen en dcgestionjuridica.com. Las malas palabras se tapan con ****.')}
    ${p('warning-circle', 'Las bajas le avisan', 'Cuando alguien califica con 1 o 2 estrellas, le llega un aviso a este celular para que lo contacte.')}
    ${p('eye-slash', 'Usted decide al final', 'Con «Quitar de la página» saca una opinión publicada. Con «Publicar» muestra una de 4 o 5 estrellas que la revisión dejó por fuera, siempre que la persona lo haya autorizado. El texto nunca se puede cambiar.')}
    ${p('star', 'Un promedio honesto', 'El promedio cuenta la última valoración de cada persona, se publique o no. La sección de la página aparece sola cuando haya 3 opiniones publicadas.')}
    ${p('envelope-simple', 'En el correo del viernes', 'El resumen semanal trae las opiniones de la semana y las que conviene atender.')}
    </div><button class="cancelar" data-cerrar>Entendido</button>`);
}

/* ---------- Soporte (etapa 4): asistencia remota con el permiso que da cada despacho ---------- */
const APP_COMERCIAL = 'https://app.dcgestionjuridica.com/';
const quedan = m => m == null ? '' : m >= 1440 ? `${Math.floor(m / 1440)} d ${Math.floor(m % 1440 / 60)} h` : m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? (m % 60) + ' min' : ''}`.trim() : `${m} min`;
const NOMBRE_ACCION = { ENTRAR: 'Entró a la app', SALIR: 'Salió de la app', CREAR: 'Creó', EDITAR: 'Editó', ELIMINAR: 'Eliminó', GUARDAR: 'Guardó', ENVIAR: 'Envió' };
const nomAccion = a => NOMBRE_ACCION[a] || String(a || '').toLowerCase().replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
let relojVivo = null;
function pararVivo() { if (relojVivo) { clearInterval(relojVivo); relojVivo = null; } }
function vistaSoporte() {
  pararVivo();
  if (E.sopTab === 'buzon') return vistaBuzon();
  const S = E.soporte;
  const cab = cabSoporte('Asistencia remota con permiso del despacho');
  if (!S) {
    pintar(cab + `<div class="cuerpo">${segSoporte()}<div class="cargando"></div></div>`); enlazarSegSoporte();
    cargar('soporte', () => rpc('dcsoporte_soporte_transaccional')).then(ok => ok && E.vista === 'soporte' && !E.modo && vistaSoporte());
    return;
  }
  const con = S.despachos.filter(d => d.minutos != null), sin = S.despachos.filter(d => d.minutos == null);
  const fila = d => {
    const vivo = S.atendiendo === d.id, gente = d.conectados ? `${d.conectados} ${d.conectados === 1 ? 'conectado' : 'conectados'} ahora` : 'Nadie conectado';
    const sub = d.minutos != null ? `Quedan ${quedan(d.minutos)} · ${gente}` : `${gente}${d.ultima_ayuda ? ' · última ayuda ' + hace(d.ultima_ayuda).toLowerCase() : ''}`;
    const et = vivo ? '<span class="et e-ven">EN VIVO</span>' : d.minutos != null ? '<span class="et e-pago">CON PERMISO</span>' : '';
    return `<div class="desp" data-sop="${Number(d.id)}" style="cursor:pointer"><div class="av">${esc(iniciales(d.nombre))}</div><p>${esc(d.nombre)}<small>${d.conectados ? '<i class="pt-verde"></i>' : ''}${esc(sub)}</small></p>${et}${ic('caret-right', 'bold', 14)}</div>`;
  };
  const icT = (n, col) => ic(n, 'dt', 22).replace('class="ico"', `class="ico" style="color:${col || '#0f1e3d'}"`);
  const conP = `<div class="tar"><h4>${icT('lock-key')}Le dieron permiso (${con.length})</h4>${con.length ? con.map(fila).join('') : `<div class="vacio">${icT('lifebuoy')}Ningún despacho tiene el permiso de soporte abierto en este momento.</div>`}</div>`;
  const sinP = sin.length ? `<div class="tar"><h4>${icT('buildings')}Sin permiso (${sin.length})</h4>${sin.map(fila).join('')}</div>` : '';
  const como = `<div class="aviso">${ic('lock-key', 'fill', 22)}<div>Usted solo entra a un despacho cuando el titular o un administrador le da permiso desde su app, en <b>Configuración › Soporte técnico</b>, por 2, 24 o 72 horas. Todo lo que haga queda anotado y ellos lo ven.</div></div>`;
  pintar(cab + `<div class="cuerpo">${segSoporte()}<div class="ventas-cols"><div>${como}${conP}</div><div>${sinP}</div></div></div>`);
  enlazarSegSoporte();
  $app.querySelectorAll('[data-sop]').forEach(b => b.onclick = () => {
    const d = S.despachos.find(x => x.id === Number(b.dataset.sop));
    if (d.minutos == null) return toast(`${d.nombre} no le ha dado permiso de soporte. Pídale que lo autorice en Configuración › Soporte técnico.`);
    E.modo = d.id; E.vivo = null; scrollTo(0, 0); vistaModo();
  });
}
async function cargarVivo() {
  const id = E.modo;
  try { const r = await rpc('dcsoporte_en_vivo_transaccional', { id }); if (E.modo === id) { E.vivo = r; if (E.vista === 'soporte' && !document.querySelector('.hoja')) vistaModo(); } }
  catch (e) {
    if (e.message === 'SIN_SESION') return salir(); if (e.message === 'NO_PLATAFORMA') return salir('Esta cuenta no es la de la plataforma.');
    pararVivo(); toast(/autoriz|venci/i.test(e.message) ? 'El permiso de soporte de este despacho venció o lo retiraron.' : 'No se pudo cargar: ' + e.message);
    E.modo = null; E.soporte = null; if (E.vista === 'soporte') vistaSoporte();
  }
}
function vistaModo() {
  const V = E.vivo && E.vivo.id === E.modo ? E.vivo : null;
  const d = (E.soporte && E.soporte.despachos.find(x => x.id === E.modo)) || {};
  const nombre = V ? V.nombre : d.nombre || '';
  const enVivo = V ? V.atendiendo : E.soporte && E.soporte.atendiendo === E.modo;
  const cab = `<header class="top2"><button class="vol" id="volver-sop" aria-label="Volver">${ic('caret-left', 'bold', 20)}</button>
    <div style="min-width:0"><b>Modo soporte</b><small class="sub2">${esc(nombre)}${V && V.minutos != null ? ' · quedan ' + esc(quedan(V.minutos)) : ''}</small></div>
    <span class="et ${enVivo ? 'e-ven' : 'e-oro'}" style="margin-left:auto">${enVivo ? 'EN VIVO' : 'SOLO MIRAR'}</span></header>`;
  if (!relojVivo) { cargarVivo(); relojVivo = setInterval(cargarVivo, 15000); }
  if (!V) { pintar(cab + `<div class="cuerpo"><div class="cargando"></div></div>`); enlazarModo(); return; }
  const icT = (n, col, t = 22) => ic(n, 'dt', t).replace('class="ico"', `class="ico" style="color:${col || '#0f1e3d'}"`);
  const aviso = `<div class="aviso">${ic('lock-key', 'fill', 22)}<div>El despacho le <b>concedió</b> este acceso. Todo lo que haga queda anotado y ellos lo ven en su historial. Mirar en vivo no abre datos de sus clientes; solo se abren si usted entra a corregir.</div></div>`;
  const gente = `<div class="tar" id="en-vivo"><h4>${icT('eye')}En vivo ahora<a id="act-vivo">Actualiza sola · ${esc(hora(V.ahora))}</a></h4>${V.conectados.length ? V.conectados.map(u => `
    <div class="fl">${icT(u.modulo ? nomMod(u.modulo)[1] : 'user', '#0f1e3d', 26)}<p>${esc(u.usuario)} · ${esc(u.rol || '')}<small>${u.modulo ? 'En <b>' + esc(nomMod(u.modulo)[0]) + '</b> · ' : ''}${esc(u.equipo || '')}${u.version ? ' · v' + esc(u.version) : ''}</small></p><div class="h">${esc(hace(u.ultima))}</div></div>`).join('')
    : `<div class="vacio">${icT('user')}Nadie del despacho está conectado en este momento.</div>`}</div>`;
  const todas = E.todasAcc, lista = V.acciones.slice(0, todas ? 15 : 8);
  const acciones = `<div class="tar" id="acciones"><h4>${icT('list-checks')}Últimas acciones${V.acciones.length > 2 ? `<a id="ver-acc">${todas ? 'Ver menos' : 'Ver todas'}${ic('caret-right', 'bold', 12)}</a>` : ''}</h4>${lista.length ? lista.map(a => {
    const mal = a.resultado && !/^ok$/i.test(a.resultado);
    return `<div class="fl">${mal ? icT('warning-octagon', '#b91c1c', 24) : icT('check-circle', '#15803d', 24)}<p>${esc(nomAccion(a.accion))}${a.modulo ? ' · ' + esc(a.modulo) : ''}<small>${esc(a.usuario || '')}${mal ? ' · ' + esc(a.resultado) : ''}</small></p><div class="h">${esc(hace(a.fecha))}<br>${esc(hora(a.fecha))}</div></div>`; }).join('')
    : `<div class="vacio">${icT('list-checks')}Todavía no hay acciones anotadas.</div>`}</div>`;
  const t = (id, icono, col, l1, l2) => `<button class="mosaico" id="${id}">${icT(icono, col, 40)}<b>${l1}</b><span>${l2}</span></button>`;
  const mosaicos = `<div class="mosaicos">${t('m-ver', 'eye', '#0f1e3d', 'Ver en vivo', '(solo mirar)')}${t('m-corregir', 'pencil-simple-line', '#0f1e3d', 'Corregir', '(con segundo sí)')}
    ${t('m-version', 'arrows-clockwise', '#c58a12', 'Forzar versión', 'nueva')}${t('m-chat', 'chats', '#0f1e3d', 'Chat del', 'caso')}</div>`;
  const fin = `<button class="btn rojo-fin" id="m-fin">${ic('stop-circle', 'bold', 22)}Terminar y enviar resumen</button>`;
  const y = scrollY;
  pintar(cab + `<div class="cuerpo"><div class="ventas-cols"><div>${aviso}${gente}</div><div>${mosaicos}${fin}${acciones}</div></div></div>`);
  if (!todas) {                                   // se muestran las acciones que caben en la pantalla; el resto con «Ver todas»
    const filas = [...document.querySelectorAll('#acciones .fl')];
    while (filas.length > 2 && document.documentElement.scrollHeight > innerHeight + 1) filas.pop().remove();
    const va = document.getElementById('ver-acc'); if (va && filas.length >= V.acciones.length) va.remove();
  }
  scrollTo(0, y); enlazarModo();
}
/* 1.6.5 · Cambiar la cantidad de usuarios y de procesos de un despacho (de prueba o comprado). No genera cobro.
   El límite puede quedar por encima o por debajo del plan; nunca por debajo de lo que ya está en uso. */
async function cambiarUsuarios() {
  const D = E.detalle; if (!D || !D.plan) return;
  let I;
  try { I = await rpc('plataforma_limites_transaccional', { despacho_id: D.id, consultar: true }); }
  catch (e) { toast(e.message || 'No se pudo consultar el despacho.'); return; }
  const L = {
    u: { base: I.usuarios_plan, uso: I.usuarios_en_uso, min: Math.max(1, I.usuarios_en_uso), max: I.usuarios_plan + 500, paso: 1, t: I.usuarios_plan + I.usuarios_extra, uno: 'usuario', var: 'usuarios', icono: 'users-three', tit: 'Usuarios' },
    q: { base: I.procesos_plan, uso: I.procesos_en_uso, min: I.procesos_en_uso, max: I.procesos_plan + 100000, paso: 10, t: I.procesos_plan + I.procesos_extra, uno: 'proceso', var: 'procesos', icono: 'folders', tit: 'Procesos en vigilancia' },
    /* 05/12/2026 · Doc Dai: con o sin IA y cuántas consultas al mes (regalo, nunca genera cobro). */
    ia: { base: I.doc_dai_plan != null ? I.doc_dai_plan : 50, uso: I.doc_dai_usadas || 0, min: 10, max: 2000, paso: 10, uno: 'consulta paga al mes', var: 'consultas pagas al mes', icono: 'sparkle', tit: 'Doc Dai (IA)' },
  };
  /* En el plan Prueba, sin cupo propio, Doc Dai trabaja solo con la IA gratuita (0 consultas pagas). */
  const soloGratis = I.doc_dai_propio == null && D.plan && D.plan.nombre === 'Prueba';
  L.ia.t = soloGratis ? 0 : I.doc_dai_cupo != null ? Number(I.doc_dai_cupo) : L.ia.base;
  const K = ['u', 'q', 'ia'];
  L.u.t = Math.max(L.u.min, L.u.t); L.q.t = Math.max(L.q.min, L.q.t);
  const ini = { u: L.u.t, q: L.q.t, ia: L.ia.t };
  const esPago = I.tipo === 'pago';
  const P = { modo: 'pago', monto: 0, medio: 'Transferencia', comp: '' };
  const bloque = k => `<div class="lim-b${k === 'ia' ? ' lim-ia' : ''}"><div class="lim-tit">${ic(L[k].icono, 'dt', 20)}${L[k].tit}</div>
    ${k === 'ia' ? '<div class="lim-si"><button data-ia="1">Con consultas pagas</button><button data-ia="0">Solo IA gratuita</button></div>' : ''}
    <div class="lim-num"><button data-k="${k}" data-d="-1" aria-label="Menos">−</button><div><input id="lim-${k}" inputmode="numeric" aria-label="${L[k].tit}"><span id="lim-${k}-u"></span></div><button data-k="${k}" data-d="1" aria-label="Más">+</button></div>
    <div class="lim-det" id="lim-${k}-det"></div></div>`;
  hojaSoporte(`<div class="hdr"><h4>Usuarios, procesos y Doc Dai</h4></div>
    <small>${esc(D.nombre)} · plan ${esc(D.plan.nombre)} (incluye ${L.u.base} ${L.u.base === 1 ? 'usuario' : 'usuarios'}${D.plan.nombre === 'Prueba' ? ' y ' + L.q.base + ' procesos; Doc Dai con IA gratuita' : `, ${L.q.base} procesos y ${L.ia.base} consultas pagas de Doc Dai al mes`})</small>
    <div class="lim-dos lim-3">${bloque('u')}${bloque('q')}${bloque('ia')}</div>
    <div id="lim-pago"></div>
    <div class="nota">${ic('info', 'regular', 15)}Rige de inmediato. Puede subirlo o bajarlo cuando quiera, pero nunca por debajo de lo que ya está en uso.${esPago ? '' : ' Este despacho no es de pago: los extras van sin cobro.'} Las consultas pagas de Doc Dai que dé aquí van siempre de regalo; con «Solo IA gratuita», Doc Dai sigue funcionando con Gemini gratis.</div>
    <div class="nd-err" id="lim-err"></div>
    <div class="acc"><button class="btn az" data-cerrar>Cancelar</button><button class="btn oro" id="lim-ok"><span class="cir">${ic('check', 'bold', 15)}</span>Guardar</button></div>`, (h, cerrar) => {
    h.classList.add('nd', 'lim');
    const pintar = soloTexto => {
      for (const k of K) {
        const x = L[k], sinIa = k === 'ia' && x.t === 0;
        if (!soloTexto) h.querySelector('#lim-' + k).value = x.t;
        h.querySelector(`#lim-${k}-u`).textContent = x.t === 1 ? x.uno : x.var;
        h.querySelector(`#lim-${k}-det`).innerHTML = sinIa ? '<b>Solo IA gratuita</b>: sigue con Gemini gratis' : (x.t === x.base ? 'Lo que incluye el plan' : x.t > x.base ? `${x.base} del plan + <b>${x.t - x.base} extra</b>` : `<b>${x.base - x.t} menos</b> de lo que incluye el plan`) + (k === 'ia' ? ` · ${x.uso} usadas este mes` : ` · ${x.uso} en uso`);
        if (k === 'ia' && !sinIa && D.plan.nombre === 'Prueba') h.querySelector('#lim-ia-det').innerHTML = `<b>De regalo</b> · ${x.uso} usadas este mes`;
        h.querySelector(`[data-k="${k}"][data-d="-1"]`).disabled = sinIa || x.t <= x.min;
        h.querySelector(`[data-k="${k}"][data-d="1"]`).disabled = sinIa || x.t >= x.max;
        if (k === 'ia') { h.querySelector('#lim-ia').disabled = sinIa; h.querySelector('.lim-ia').classList.toggle('apagado', sinIa);
          h.querySelectorAll('[data-ia]').forEach(b => b.classList.toggle('on', (b.dataset.ia === '1') !== sinIa)); }
      }
      h.querySelector('#lim-ok').disabled = K.every(k => L[k].t === ini[k]);
      const sube = L.u.t > ini.u || L.q.t > ini.q, caja = h.querySelector('#lim-pago');
      const quiere = esPago && sube;
      if (!quiere) { if (caja.innerHTML) caja.innerHTML = ''; return; }
      if (caja.dataset.modo === P.modo && caja.innerHTML) return;
      caja.dataset.modo = P.modo;
      caja.innerHTML = `<div class="sub-t">Estos extras son</div>
        <div class="tipo"><button data-modo="pago" class="${P.modo === 'pago' ? 'on' : ''}">${ic('credit-card', 'dt', 26)}<span><b>Pagados</b><em>Quedan en Ventas</em></span></button>
        <button data-modo="obsequio" class="${P.modo === 'obsequio' ? 'on' : ''}">${ic('gift', 'dt', 26)}<span><b>Obsequio</b><em>Sin cobro</em></span></button></div>
        ${P.modo === 'pago' ? `<div class="chips">${MEDIOS.map(m => `<button data-medio="${esc(m)}" class="${P.medio === m ? 'on' : ''}">${esc(m)}</button>`).join('')}</div>
        <div class="fila2" style="margin-top:8px"><input class="campo" id="lim-monto" inputmode="numeric" aria-label="Valor recibido" placeholder="Valor recibido" value="${P.monto ? esc(pesos(P.monto)) : ''}"><input class="campo" id="lim-comp" maxlength="40" placeholder="Comprobante" value="${esc(P.comp)}"></div>` : ''}`;
      caja.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => { P.modo = b.dataset.modo; caja.dataset.modo = ''; pintar(true); });
      caja.querySelectorAll('[data-medio]').forEach(b => b.onclick = () => { P.medio = b.dataset.medio; caja.querySelectorAll('[data-medio]').forEach(x => x.classList.toggle('on', x === b)); });
      const mo = caja.querySelector('#lim-monto'); if (mo) { mo.oninput = () => { P.monto = numPesos(mo.value); }; mo.onblur = () => { mo.value = P.monto ? pesos(P.monto) : ''; }; }
      const co = caja.querySelector('#lim-comp'); if (co) co.oninput = () => { P.comp = co.value; };
    };
    h.querySelectorAll('[data-ia]').forEach(b => b.onclick = () => { L.ia.t = b.dataset.ia === '1' ? (L.ia.t || ini.ia || L.ia.base || 50) : 0; pintar(); });
    h.querySelectorAll('.lim-num button').forEach(b => b.onclick = () => { const x = L[b.dataset.k], d = Number(b.dataset.d);
      x.t = Math.max(x.min, Math.min(x.max, d > 0 ? Math.floor(x.t / x.paso) * x.paso + x.paso : Math.ceil(x.t / x.paso) * x.paso - x.paso));
      h.querySelector('#lim-err').textContent = ''; pintar(); });
    K.forEach(k => { const inp = h.querySelector('#lim-' + k);
      inp.oninput = () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); const n = Number(inp.value); if (inp.value !== '') { L[k].t = Math.min(L[k].max, n); pintar(true); } };
      inp.onblur = () => { if (k === 'ia' && L.ia.t === 0) return pintar(); L[k].t = Math.max(L[k].min, Math.min(L[k].max, Number(inp.value) || 0)); pintar(); }; });
    pintar();
    h.querySelector('#lim-ok').onclick = async () => {
      const ok = h.querySelector('#lim-ok'); ok.disabled = true;
      for (const k of K) if (!(k === 'ia' && L.ia.t === 0)) L[k].t = Math.max(L[k].min, Math.min(L[k].max, L[k].t));
      const cobra = esPago && (L.u.t > ini.u || L.q.t > ini.q);
      if (cobra && P.modo === 'pago' && !(P.monto > 0)) { h.querySelector('#lim-err').textContent = 'Escriba el valor que le pagaron.'; ok.disabled = false; return; }
      const datos = { despacho_id: D.id, usuarios_extra: L.u.t - L.u.base, procesos_extra: L.q.t - L.q.base, modo: cobra ? P.modo : 'sin_cobro' };
      if (L.ia.t !== ini.ia) datos.doc_dai_cupo = L.ia.t;
      if (cobra && P.modo === 'pago') Object.assign(datos, { monto: P.monto, medio: P.medio, comprobante: P.comp });
      try {
        const r = await rpc('plataforma_limites_transaccional', datos);
        if (E.detalle && E.detalle.id === D.id) { E.detalle.usuarios_extra = r.usuarios_extra; E.detalle.procesos_extra = r.procesos_extra; }
        cerrar(); vistaDespachos();
        if (r.pago_id) { E.ventas = null; E.analitica = null; E.detalle = null; abrirDespacho(D.id); }
        toast(`Listo. ${D.nombre} queda con ${L.u.t} ${L.u.t === 1 ? 'usuario' : 'usuarios'}, ${L.q.t} procesos y ${L.ia.t ? L.ia.t + ' consultas pagas de Doc Dai al mes' : 'Doc Dai con IA gratuita'}${r.pago_id ? ` · pago de ${pesos(P.monto)} registrado en Ventas` : r.modo === 'obsequio' ? ' · como obsequio' : ''}.`);
      } catch (e) { h.querySelector('#lim-err').textContent = e.message || 'No se pudo guardar. Inténtelo de nuevo.'; ok.disabled = false; }
    };
  });
}
function hojaSoporte(html, alAbrir) {
  const h = document.createElement('div'); h.className = 'hoja';
  h.innerHTML = `<div class="caja" role="dialog"><i class="asa"></i>${html}</div>`;
  const cerrar = () => { h.classList.remove('on'); setTimeout(() => h.remove(), 220); };
  h.onclick = e => { if (e.target === h) cerrar(); };
  h.querySelectorAll('[data-cerrar]').forEach(b => b.onclick = cerrar);
  document.body.appendChild(h); requestAnimationFrame(() => h.classList.add('on'));
  if (alAbrir) alAbrir(h, cerrar);
}
function enlazarModo() {
  const v = document.getElementById('volver-sop'); if (v) v.onclick = () => { pararVivo(); E.modo = null; E.soporte = null; vistaSoporte(); };
  const ver = document.getElementById('m-ver'); if (ver) ver.onclick = () => { document.getElementById('en-vivo').scrollIntoView({ behavior: 'smooth', block: 'start' }); cargarVivo(); toast('Mirando en vivo. Se actualiza cada 15 segundos.'); };
  const va = document.getElementById('ver-acc'); if (va) va.onclick = () => { E.todasAcc = !E.todasAcc; vistaModo(); };
  const ver2 = document.getElementById('m-version'); if (ver2) ver2.onclick = () => forzarVersion(E.modo, E.vivo ? E.vivo.nombre : '');
  const ch = document.getElementById('m-chat'); if (ch) ch.onclick = () => abrirChatDespacho(E.modo);
  const co = document.getElementById('m-corregir'); if (co) co.onclick = () => {
    const nombre = E.vivo ? E.vivo.nombre : '';
    hojaSoporte(`<h4>¿Entrar a corregir?</h4><small>Va a entrar a <b>${esc(nombre)}</b> con su cuenta de la plataforma. Verá sus datos como ellos los ven, cada cambio queda anotado y el despacho lo ve en su historial. Se abre la app comercial en otra pestaña.</small>
      <button class="hb" id="h-si">${ic('pencil-simple-line', 'dt', 30).replace('class="ico"', 'class="ico" style="color:#0f1e3d"')}<span><b>Sí, entrar a corregir</b><em>Segundo sí: queda anotado al instante</em></span>${ic('arrow-square-out', 'bold', 16)}</button>
      <button class="cancelar" data-cerrar>Cancelar</button>`, (h, cerrar) => {
      h.querySelector('#h-si').onclick = async () => {
        const pest = window.open('', '_blank');                  // se abre ya, para que el navegador no la bloquee
        try {
          await rpc('plataforma_entrar_despacho_transaccional', { despacho_id: E.modo });
          if (pest) { pest.opener = null; pest.location.href = APP_COMERCIAL; } else location.assign(APP_COMERCIAL);
          cerrar(); toast('Entró al despacho. Cuando termine, vuelva aquí y toque «Terminar y enviar resumen».'); cargarVivo();
        } catch (e) { if (pest) pest.close(); toast('No se pudo entrar: ' + e.message); }
      };
    });
  };
  const fin = document.getElementById('m-fin'); if (fin) fin.onclick = () => {
    hojaSoporte(`<h4>Terminar el soporte</h4><small>Escriba en pocas palabras qué revisó o qué corrigió. El despacho lo verá en su historial de soporte.</small>
      <textarea id="h-res" maxlength="300" rows="4" placeholder="Ejemplo: Revisé el error al guardar abonos en Cartera y quedó corregido."></textarea><div class="cuenta"><span id="h-n">0</span>/300</div>
      <button class="hb" id="h-env">${ic('paper-plane-tilt', 'dt', 30).replace('class="ico"', 'class="ico" style="color:#b91c1c"')}<span><b>Enviar resumen y salir</b><em>Usted sale del despacho; el permiso sigue hasta que venza</em></span>${ic('caret-right', 'bold', 16)}</button>
      <button class="cancelar" data-cerrar>Cancelar</button>`, (h, cerrar) => {
      const ta = h.querySelector('#h-res'), n = h.querySelector('#h-n');
      ta.oninput = () => { n.textContent = ta.value.length; }; setTimeout(() => ta.focus(), 250);
      h.querySelector('#h-env').onclick = async () => {
        const r = ta.value.trim(); if (r.length < 5) { ta.focus(); return toast('Escriba un resumen corto de lo que hizo.'); }
        const b = h.querySelector('#h-env'); b.disabled = true;
        try { await rpc('dcsoporte_soporte_terminar_transaccional', { id: E.modo, resumen: r }); cerrar(); pararVivo(); E.modo = null; E.soporte = null; vistaSoporte(); toast('Listo: salió del despacho y el resumen quedó en su historial.'); }
        catch (e) { b.disabled = false; toast('No se pudo enviar: ' + e.message); }
      };
    });
  };
}

/* ---------- Buzón (etapa 5): casos que escribe cada despacho, PQRS, errores automáticos y chat del caso ---------- */
const TIPO_CASO = {
  error: ['bug-beetle', '#b91c1c', 'ERROR', 'e-ven'], peticion: ['question', '#1d4ed8', 'PETICIÓN', 'e-prueba'], queja: ['megaphone', '#8a5a00', 'QUEJA', 'e-oro'],
  reclamo: ['megaphone', '#8a5a00', 'RECLAMO', 'e-oro'], sugerencia: ['lightbulb', '#15803d', 'SUGERENCIA', 'e-pago'], felicitacion: ['star', '#c58a12', 'FELICITACIÓN', 'e-oro']
};
const tipoCaso = t => TIPO_CASO[t] || TIPO_CASO.peticion;
const numCaso = id => '#' + String(id).padStart(4, '0');
function cabSoporte(sub) {
  return `<header class="top2">${logoHtml()}<div><b>${E.sopTab === 'buzon' ? 'Buzón de soporte' : 'Soporte'}</b><small>${sub}</small></div>
    <button class="vol" style="margin-left:auto" id="recargar-sop" aria-label="Actualizar">${ic('arrows-clockwise', 'regular', 22)}</button></header>`;
}
function segSoporte() {
  const B = E.buzon, nuevos = B ? B.casos.filter(c => c.estado !== 'cerrado' && c.sin_leer).length : 0;
  return `<div class="seg seg-sop"><button data-stab="buzon" class="${E.sopTab === 'buzon' ? 'on' : ''}">${ic('chat-circle-text', 'dt', 18)}Buzón${nuevos ? ` <i class="pt-num">${nuevos}</i>` : ''}</button><button data-stab="asistencia" class="${E.sopTab === 'asistencia' ? 'on' : ''}">${ic('headset', 'dt', 18)}Asistencia remota</button></div>`;
}
function enlazarSegSoporte() {
  $app.querySelectorAll('[data-stab]').forEach(b => b.onclick = () => { E.sopTab = b.dataset.stab; scrollTo(0, 0); vistaSoporte(); });
  const rc = document.getElementById('recargar-sop'); if (rc) rc.onclick = () => { E.soporte = null; E.buzon = null; vistaSoporte(); };
}
function vistaBuzon() {
  const B = E.buzon, cab = cabSoporte('Casos, errores y PQRS en un lugar');
  if (!B) {
    pintar(cab + `<div class="cuerpo">${segSoporte()}<div class="cargando"></div></div>`); enlazarSegSoporte();
    cargar('buzon', () => rpc('dcsoporte_buzon_transaccional')).then(ok => ok && E.vista === 'soporte' && E.sopTab === 'buzon' && !E.casoId && !E.modo && vistaBuzon());
    return;
  }
  const abiertos = B.casos.filter(c => c.estado !== 'cerrado'), pqrs = abiertos.filter(c => ['peticion', 'queja', 'reclamo'].includes(c.tipo)), cerrados = B.casos.filter(c => c.estado === 'cerrado');
  const tabs = [['abiertos', 'Abiertos', abiertos.length], ['errores', 'Errores', B.errores.length], ['pqrs', 'PQRS', pqrs.length], ['cerrados', 'Cerrados', cerrados.length]];
  const seg2 = `<div class="seg">${tabs.map(([v, t, n]) => `<button data-btab="${v}" class="${E.buzTab === v ? 'on' : ''}">${t}${v !== 'cerrados' ? ' ' + n : ''}</button>`).join('')}</div>`;
  const icT = (n, col, t = 26) => ic(n, 'dt', t).replace('class="ico"', `class="ico" style="color:${col}"`);
  const filaCaso = c => {
    const [icono, col, et, cl] = tipoCaso(c.tipo);
    const dias = c.vence_en && c.estado !== 'cerrado' ? Math.ceil((new Date(c.vence_en) - Date.now()) / 864e5) : null;
    const sub = `${esc(c.despacho)} · ${esc(hace(c.actualizado_en).toLowerCase())}${dias != null ? ` · ${dias > 0 ? 'vence en ' + dias + (dias === 1 ? ' día' : ' días') : '<b class="rojo">vencido</b>'}` : ''}`;
    return `<div class="fl caso" data-caso="${Number(c.id)}">${icT(icono, col)}<p>${numCaso(c.id)} · ${esc(c.asunto)}<small>${sub}</small>${c.ultimo ? `<small class="ult">${esc(c.ultimo)}</small>` : ''}</p>
      <div class="lado">${c.urgente ? '<span class="et e-ven">URGENTE</span>' : `<span class="et ${cl}">${et}</span>`}${c.sin_leer ? `<i class="pt-num">${c.sin_leer}</i>` : c.estado === 'respondido' ? '<small class="resp">Respondido</small>' : ''}</div></div>`;
  };
  const filaError = e => `<div class="fl">${icT('bug-beetle', '#b91c1c')}<p>${esc(e.mensaje || e.tipo)}<small>${e.despachos} ${e.despachos === 1 ? 'despacho' : 'despachos'}, ${e.veces} ${e.veces === 1 ? 'vez' : 'veces'}${e.version ? ' · ' + esc(e.version) : ''}${e.pantalla ? ' · ' + esc(nomMod(e.pantalla)[0]) : ''}</small><small class="ult">${esc((e.nombres || []).join(', '))} · ${esc(hace(e.ultima).toLowerCase())}</small></p><span class="et e-ven">${esc(String(e.tipo || 'ERROR').replace(/_/g, ' ').slice(0, 14))}</span></div>`;
  let lista, vacio;
  if (E.buzTab === 'errores') { lista = B.errores.map(filaError); vacio = 'No hubo errores automáticos en los últimos 7 días.'; }
  else { const L = E.buzTab === 'pqrs' ? pqrs : E.buzTab === 'cerrados' ? cerrados : abiertos; lista = L.map(filaCaso); vacio = E.buzTab === 'cerrados' ? 'No hay casos cerrados en los últimos 60 días.' : 'No hay casos abiertos. Cuando un despacho escriba desde su app, aparece aquí.'; }
  const tarjeta = `<div class="tar buz">${lista.length ? lista.join('') : `<div class="vacio">${icT('check-circle', '#15803d', 24)}${vacio}</div>`}</div>`;
  const nota = E.buzTab === 'errores' ? `<div class="aviso">${ic('bug-beetle', 'dt', 22)}<div>Estos errores los anota la app sola, sin que el despacho escriba nada. Se agrupan por mensaje (últimos 7 días).</div></div>`
    : E.buzTab === 'pqrs' ? `<div class="aviso">${ic('hourglass-medium', 'dt', 22)}<div>Las peticiones, quejas y reclamos deben responderse dentro de 15 días hábiles. Cada caso muestra cuánto le queda.</div></div>` : '';
  pintar(cab + `<div class="cuerpo">${segSoporte()}${seg2}${nota}${tarjeta}</div>`);
  enlazarSegSoporte();
  $app.querySelectorAll('[data-btab]').forEach(b => b.onclick = () => { E.buzTab = b.dataset.btab; vistaBuzon(); });
  $app.querySelectorAll('[data-caso]').forEach(b => b.onclick = () => abrirCaso(Number(b.dataset.caso)));
}
function abrirCaso(id) { pararVivo(); E.vista = 'soporte'; E.casoId = id; E.caso = null; scrollTo(0, 0); render(); }
async function abrirChatDespacho(desp) {
  if (!E.buzon) await cargar('buzon', () => rpc('dcsoporte_buzon_transaccional'));
  const c = E.buzon && E.buzon.casos.find(x => x.despacho_id === desp && x.estado !== 'cerrado');
  if (c) return abrirCaso(c.id);
  const d = (E.despachos && E.despachos.despachos.find(x => x.id === desp)) || (E.detalle && E.detalle.id === desp ? E.detalle : {}) || {};
  hojaSoporte(`<h4>Escribirle a ${esc(d.nombre || 'este despacho')}</h4><small>Se abre un caso nuevo en el buzón. El titular y los administradores lo ven en su app, en Configuración › Soporte técnico › Mis casos, y pueden responderle.</small>
    <input class="campo" id="h-asunto" maxlength="120" placeholder="Asunto (ej.: Revisión de su cuenta)" style="margin-top:12px">
    <textarea class="campo" id="h-texto" rows="4" maxlength="2000" placeholder="Escriba su mensaje"></textarea>
    <div class="acc"><button class="btn az" data-cerrar>Cancelar</button><button class="btn oro" id="h-enviar"><span class="cir">${ic('paper-plane-tilt', 'bold', 15)}</span>Enviar</button></div>`, (h, cerrar) => {
    setTimeout(() => h.querySelector('#h-asunto').focus(), 250);
    h.querySelector('#h-enviar').onclick = async () => {
      const asunto = h.querySelector('#h-asunto').value.trim(), texto = h.querySelector('#h-texto').value.trim();
      if (asunto.length < 3) return toast('Escriba el asunto.'); if (texto.length < 3) return toast('Escriba el mensaje.');
      const b = h.querySelector('#h-enviar'); b.disabled = true;
      try { const r = await rpc('dcsoporte_caso_crear_transaccional', { despacho_id: desp, asunto, texto }); cerrar(); E.buzon = null; toast('Mensaje enviado. El despacho lo ve en su app.'); abrirCaso(r.id); }
      catch (e) { b.disabled = false; toast('No se pudo enviar: ' + e.message); }
    };
  });
}
/* ---------- Nuevo despacho (modelo 9, aprobado 20/11/2026) ---------- */
const FUNC = n => `${SB}/functions/v1/${n}`;
async function funcion(nombre, cuerpo) {
  const t = await token();
  const corte = new AbortController(); const reloj = setTimeout(() => corte.abort(), 45000);
  try {
    const r = await fetch(FUNC(nombre), { method: 'POST', headers: { apikey: LLAVE, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo), signal: corte.signal });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || 'No se pudo completar.');
    return j;
  } catch (e) { if (e.name === 'AbortError') throw new Error('El servidor tardó demasiado. Revise en Despachos si quedó creado.'); throw e; }
  finally { clearTimeout(reloj); }
}
const CORREO_OK = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const TIEMPO_PRUEBA = [[15, '15 días'], [30, '1 mes'], [60, '2 meses'], [90, '3 meses'], [0, 'Sin límite']];
const TIEMPO_PAGO = [[1, '1 mes'], [3, '3 meses'], [6, '6 meses'], [12, '1 año'], ['otro', 'Otro']];
const MEDIOS = ['Transferencia', 'Efectivo', 'Nequi', 'Bold', 'Otro'];
function vencePrevio(dias) { if (!dias) return null; const d = new Date(Date.now() + dias * 86400000); return fecha(d.toISOString()); }
function diasDeMeses(m) { return m === 12 ? 365 : m === 24 ? 730 : m * 30; }
function valorSugerido(pl, m) { if (!pl) return 0; return m === 12 ? Number(pl.anual) : m === 24 ? Number(pl.anual) * 2 : Number(pl.mensual) * m; }
async function nuevoDespacho() {
  if (!E.planes) { try { E.planes = await rpc('dcsoporte_planes_transaccional'); } catch (e) { if (e.message === 'SIN_SESION') return salir(); return toast('No se pudieron cargar los planes: ' + e.message); } }
  const P = E.planes;
  const prueba = P.find(x => x.nombre === 'Prueba'), venta = P.filter(x => x.nombre !== 'Prueba' && x.activo !== false);
  const N = { tipo: 'prueba', nombre: '', titular: '', correo: '', planPrueba: prueba ? prueba.id : (venta[0] || {}).id, planPago: (venta.find(x => x.nombre === 'Despacho') || venta[0] || {}).id,
    ue: 0, pe: 0, dias: 30, meses: 12, otro: false, medio: 'Transferencia', monto: null, comp: '', ia: false, cupo: null };
  hojaSoporte('<div id="nd"></div>', (h, cerrar) => {
    h.classList.add('nd'); h.onclick = null;
    const caja = h.querySelector('#nd');
    const leer = () => { const v = id => { const e = caja.querySelector('#' + id); return e ? e.value : null; };
      if (v('nd-nom') != null) { N.nombre = v('nd-nom'); N.titular = v('nd-tit'); N.correo = v('nd-cor'); }
      if (v('nd-monto') != null) { N.monto = Number(String(v('nd-monto')).replace(/\D/g, '')) || 0; N.comp = v('nd-comp'); }
      if (v('nd-meses') != null) N.meses = Math.max(1, Math.min(24, Number(v('nd-meses')) || 1)); };
    const plan = () => P.find(x => x.id === (N.tipo === 'pago' ? N.planPago : N.planPrueba));
    const pintarNd = () => {
      const pago = N.tipo === 'pago', pl = plan();
      if (pago && N.monto == null) N.monto = valorSugerido(pl, N.meses);
      if (N.cupo == null) N.cupo = pl && pl.doc_dai != null ? Number(pl.doc_dai) : 50;
      const lista = pago ? venta : [prueba, ...venta.filter(x => x.nombre !== 'Independiente')].filter(Boolean);
      const planes = `<div class="planes">${lista.map(x => `<button data-pl="${x.id}" class="${pl && x.id === pl.id ? 'on' : ''}"><b>${esc(x.nombre)}</b><em>${x.usuarios} ${x.usuarios === 1 ? 'usuario' : 'usuarios'}<br>${Number(x.procesos || 0).toLocaleString('es-CO')} procesos</em><strong>${pago ? pesos(x.mensual) + '/mes' : 'Sin cobro'}</strong></button>`).join('')}</div>`;
      const mas = (k, icono, t) => `<div class="mas"><span>${ic(icono, 'regular', 18)}${t}</span><span><button data-mas="${k}" data-d="-1" aria-label="Menos">−</button><b>${N[k]}</b><button data-mas="${k}" data-d="1" aria-label="Más">+</button></span></div>`;
      /* 05/12/2026 · Doc Dai en pruebas y regalos (aprobado por Darío): consultas pagas al mes (regalo) o solo la IA gratuita
         de Gemini, que es lo de siempre en las pruebas. Doc Dai nunca se apaga. En los de pago rige el cupo del plan. */
      const ia = pago ? '' : `<div class="sub-t">3 · Doc Dai (asistente con IA)</div>
          <div class="chips dos"><button data-ia="1" class="${N.ia ? 'on' : ''}">Con consultas pagas</button><button data-ia="0" class="${N.ia ? '' : 'on'}">Solo IA gratuita</button></div>
          ${N.ia ? `<div style="margin-top:8px">${mas('cupo', 'sparkle', 'Consultas pagas al mes')}</div>` : `<div class="nota">Doc Dai igual funciona con la IA gratuita de Gemini (a veces más lenta). Puede regalarle consultas pagas después desde el despacho.</div>`}`;
      const textoIa = N.ia ? `Doc Dai con <b>${N.cupo} ${N.cupo === 1 ? 'consulta paga' : 'consultas pagas'} al mes</b>` : 'Doc Dai con <b>IA gratuita</b>';
      const chips = (L, val, attr) => `<div class="chips">${L.map(([v, t]) => `<button ${attr}="${v}" class="${String(v) === String(val) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
      const vence = pago ? vencePrevio(diasDeMeses(N.meses)) : vencePrevio(N.dias);
      const tiempoPago = N.otro ? 'otro' : N.meses;
      const der = pago ? `<div class="sub-t">3 · Tiempo pagado</div>${chips(TIEMPO_PAGO, tiempoPago, 'data-mes')}
        ${N.otro ? `<label class="otro-m">Meses pagados (1 a 24)<input class="campo" id="nd-meses" inputmode="numeric" value="${N.meses}"></label>` : ''}
        <div class="sub-t">4 · Pago recibido</div>${chips(MEDIOS.map(m => [m, m]), N.medio, 'data-medio')}
        <div class="fila2" style="margin-top:8px"><input class="campo" id="nd-monto" inputmode="numeric" aria-label="Valor recibido" value="${esc(pesos(N.monto))}"><input class="campo" id="nd-comp" maxlength="40" placeholder="Comprobante (opcional)" value="${esc(N.comp)}"></div>
        <div class="resumen"><div class="r1"><span>Plan <b>${esc(pl ? pl.nombre : '—')}</b> · ${N.meses === 12 ? '1 año' : N.meses === 1 ? '1 mes' : N.meses + ' meses'} · vence <b>${esc(vence)}</b></span><span class="tot">${esc(pesos(N.monto))}</span></div>Queda en Ventas y en el libro de ingresos. Al titular le llega por correo el enlace para crear su contraseña.</div>`
        : `<div class="sub-t">4 · Tiempo de prueba</div>${chips(TIEMPO_PRUEBA, N.dias, 'data-dias')}
        <div class="resumen"><div class="r1"><span>Prueba gratis · plan <b>${esc(pl ? pl.nombre : '—')}</b> · ${vence ? `vence <b>${esc(vence)}</b>` : '<b>sin fecha de vencimiento</b>'}</span><span class="tot">$0</span></div>${textoIa}. ${vence ? 'Al vencer se detiene hasta que compre un plan. ' : ''}Al titular le llega por correo el enlace para crear su contraseña.</div>`;
      caja.innerHTML = `<div class="hdr"><h4>Nuevo despacho</h4></div>
        <div class="tipo"><button data-tipo="prueba" class="${pago ? '' : 'on'}">${ic('flask', 'dt', 30)}<span><b>De prueba</b><em>Sin cobro</em></span></button><button data-tipo="pago" class="${pago ? 'on' : ''}">${ic('credit-card', 'dt', 30)}<span><b>De pago</b><em>Pagó por fuera</em></span></button></div>
        <div class="cols"><div><div class="sub-t">1 · Datos del despacho</div>
          <input class="campo" id="nd-nom" maxlength="150" placeholder="Nombre del despacho" value="${esc(N.nombre)}">
          <input class="campo" id="nd-tit" maxlength="150" placeholder="Nombre del titular" value="${esc(N.titular)}">
          <input class="campo" id="nd-cor" type="email" maxlength="200" autocomplete="off" placeholder="Correo del titular" value="${esc(N.correo)}">
          <div class="sub-t">2 · Plan</div>${planes}
          <div class="fila2 extras" style="margin-top:8px">${mas('ue', 'users', 'Usuarios extra')}${mas('pe', 'folders', 'Procesos extra')}</div>${ia}</div>
          <div>${der}</div></div>
        <div class="nd-err" id="nd-err" role="alert"></div>
        <div class="acc"><button class="btn az" data-cerrar>Cancelar</button><button class="btn oro" id="nd-crear"><span class="cir">${ic('plus', 'bold', 15)}</span>Crear despacho</button></div>`;
      caja.querySelectorAll('[data-cerrar]').forEach(x => x.onclick = cerrar);
      caja.querySelectorAll('[data-tipo]').forEach(x => x.onclick = () => { leer(); N.tipo = x.dataset.tipo; N.monto = null; pintarNd(); });
      caja.querySelectorAll('[data-pl]').forEach(x => x.onclick = () => { leer(); if (N.tipo === 'pago') { N.planPago = Number(x.dataset.pl); N.monto = null; } else N.planPrueba = Number(x.dataset.pl); pintarNd(); });
      caja.querySelectorAll('[data-mas]').forEach(x => x.onclick = () => { leer(); const k = x.dataset.mas; N[k] = Math.max(k === 'cupo' ? 10 : 0, Math.min(k === 'ue' ? 500 : k === 'cupo' ? 2000 : 100000, N[k] + Number(x.dataset.d) * (k === 'pe' ? 50 : k === 'cupo' ? 10 : 1))); pintarNd(); });
      caja.querySelectorAll('[data-ia]').forEach(x => x.onclick = () => { leer(); N.ia = x.dataset.ia === '1'; pintarNd(); });
      caja.querySelectorAll('[data-dias]').forEach(x => x.onclick = () => { leer(); N.dias = Number(x.dataset.dias); pintarNd(); });
      caja.querySelectorAll('[data-mes]').forEach(x => x.onclick = () => { leer(); if (x.dataset.mes === 'otro') { N.otro = true; } else { N.otro = false; N.meses = Number(x.dataset.mes); } N.monto = null; pintarNd(); });
      caja.querySelectorAll('[data-medio]').forEach(x => x.onclick = () => { leer(); N.medio = x.dataset.medio; pintarNd(); });
      const mi = caja.querySelector('#nd-meses'); if (mi) mi.onchange = () => { leer(); N.monto = null; pintarNd(); };
      const mo = caja.querySelector('#nd-monto'); if (mo) mo.oninput = () => { const n = Number(mo.value.replace(/\D/g, '')) || 0; N.monto = n; const t = caja.querySelector('.resumen .tot'); if (t) t.textContent = pesos(n); };
      caja.querySelector('#nd-crear').onclick = crear;
    };
    let creado = null;
    const crear = async () => {
      leer();
      const err = caja.querySelector('#nd-err'), btn = caja.querySelector('#nd-crear');
      const decir = t => { err.textContent = t || ''; };
      const nombre = N.nombre.trim(), titular = N.titular.trim(), correo = N.correo.trim().toLowerCase();
      if (!creado) {
        if (!nombre) return decir('Escriba el nombre del despacho.');
        if (!titular) return decir('Escriba el nombre del titular.');
        if (!CORREO_OK.test(correo)) return decir('El correo del titular no es válido.');
      }
      if (N.tipo === 'pago' && !(N.monto > 0)) return decir('Escriba el valor que le pagaron.');
      btn.disabled = true; btn.lastChild.textContent = 'Creando…'; decir('');
      try {
        if (!creado) creado = await funcion('alta-despacho', { nombre, titular, correo, dias: N.tipo === 'prueba' ? N.dias : 0 });
        const r = await rpc('dcsoporte_despacho_configurar_transaccional', { despacho_id: creado.despacho_id, tipo: N.tipo, plan_id: N.tipo === 'pago' ? N.planPago : N.planPrueba,
          usuarios_extra: N.ue, procesos_extra: N.pe, dias: N.dias, meses: N.meses, monto: N.monto, medio: N.medio, comprobante: N.comp,
          doc_dai_cupo: N.tipo === 'prueba' ? (N.ia ? N.cupo : 0) : null });
        E.despachos = null; E.tablero && cargar('tablero', () => rpc('dcsoporte_tablero_transaccional')).then(ok => ok && E.vista === 'inicio' && !document.querySelector('.hoja') && render());
        cerrar();
        setTimeout(() => despachoListo({ id: creado.despacho_id, nombre, correo, enlace: creado.enlace, tipo: N.tipo, plan: r.plan, hasta: r.vigente_hasta, monto: r.monto, meses: N.meses, dias: N.dias, cupo: N.ia ? N.cupo : 0 }), 240);
      } catch (e) {
        if (e.message === 'SIN_SESION') return salir();
        btn.disabled = false; btn.lastChild.textContent = creado ? 'Terminar de configurar' : 'Crear despacho';
        decir(creado ? `El despacho «${nombre}» quedó creado, pero falta ponerle el plan: ${e.message} Toque «Terminar de configurar».` : e.message);
      }
    };
    pintarNd();
  });
}
/** Ventana «¡Listo!»: enlace corto para que el titular cree su contraseña, enviado también por correo, con «Reenviar». */
async function despachoListo(R) {
  const tiempo = R.tipo === 'pago' ? (R.meses === 12 ? '1 año' : R.meses === 1 ? '1 mes' : R.meses + ' meses') : ((TIEMPO_PRUEBA.find(x => x[0] === R.dias) || [0, ''])[1] + ' de prueba');
  const detalle = R.tipo === 'pago' ? `Plan ${R.plan} · ${tiempo} · vence ${fecha(R.hasta)} · ${pesos(R.monto)} registrado en Ventas` : `Plan ${R.plan} · ${tiempo}${R.hasta ? ' · vence ' + fecha(R.hasta) : ''} · sin cobro · ${R.cupo ? `Doc Dai con ${R.cupo} consultas pagas al mes` : 'Doc Dai con IA gratuita'}`;
  hojaSoporte(`<div id="nd-ok"></div>`, (h, cerrar) => {
    h.classList.add('nd');
    const caja = h.querySelector('#nd-ok');
    caja.innerHTML = `<div class="ok-g"><div class="c">${ic('check', 'bold', 38)}</div><h4>¡Listo! ${esc(R.nombre)} quedó creado</h4><small>${esc(detalle)}</small></div>` + bloqueEnlace(R.id, R.nombre, R.enlace, true) +
      `<div class="acc"><button class="btn az" data-cerrar>Cerrar</button><button class="btn oro" id="nd-ver"><span class="cir">${ic('buildings', 'bold', 15)}</span>Ver el despacho</button></div>`;
    caja.querySelector('[data-cerrar]').onclick = cerrar;
    caja.querySelector('#nd-ver').onclick = () => { cerrar(); abrirDespacho(R.id); };
    enlazarEnlace(caja, R.id, R.nombre, R.enlace, true);
  });
}
function bloqueEnlace() {
  return `<div class="enl">${ic('link', 'regular', 18)}<span id="enl-txt">Preparando el enlace…</span></div>
    <div class="tres"><button id="enl-copiar" disabled>${ic('copy', 'regular', 22)}Copiar enlace</button><button id="enl-wa" disabled>${ic('whatsapp-logo', 'regular', 22)}WhatsApp</button><button id="enl-correo" disabled>${ic('envelope-simple', 'regular', 22)}Correo</button></div>
    <div class="nota" id="enl-nota" style="text-align:center"></div>
    <button class="reenv" id="enl-reenv">${ic('arrows-clockwise', 'bold', 20)}<span><b>Reenviar enlace nuevo</b><em>Si se le venció o no le llegó: sale uno nuevo y el anterior deja de servir</em></span></button>`;
}
function enlazarEnlace(caja, id, nombre, largo, enviarCorreo) {
  let corto = '';
  const txt = caja.querySelector('#enl-txt'), nota = caja.querySelector('#enl-nota');
  const bCop = caja.querySelector('#enl-copiar'), bWa = caja.querySelector('#enl-wa'), bCo = caja.querySelector('#enl-correo'), bRe = caja.querySelector('#enl-reenv');
  const vence = () => { const d = new Date(Date.now() + 12 * 3600000); return `vence ${fecha(new Date().toISOString()) === fecha(d.toISOString()) ? 'hoy' : 'mañana'} a las ${hora(d.toISOString())}`; };
  const correo = async (auto) => {
    bCo.disabled = true; const antes = nota.textContent;
    try { const r = await funcion('enlace-corto', { operacion: 'correo', despacho_id: id, enlace: corto }); nota.textContent = `Sirve 12 horas · ${vence()} · enviado a ${r.correo}`; }
    catch (e) { nota.textContent = auto ? `Sirve 12 horas · ${vence()} · no se pudo enviar por correo: envíelo por WhatsApp.` : (e.message || 'No se pudo enviar el correo.'); if (!auto && antes) setTimeout(() => { nota.textContent = antes; }, 5000); }
    bCo.disabled = false;
  };
  const preparar = async (l, auto) => {
    [bCop, bWa, bCo, bRe].forEach(b => b.disabled = true); txt.textContent = 'Preparando el enlace…';
    try { const r = await funcion('enlace-corto', { operacion: 'acortar', url: l }); corto = r.enlace; } catch (e) { corto = l; }
    txt.textContent = corto.replace(/^https:\/\//, ''); nota.textContent = `Sirve 12 horas para que el titular cree su contraseña · ${vence()}`;
    [bCop, bWa, bCo, bRe].forEach(b => b.disabled = false);
    if (corto === l) bCo.disabled = true;
    if (auto && corto !== l) correo(true);
  };
  bCop.onclick = async () => { try { await navigator.clipboard.writeText(corto); toast('Enlace copiado'); } catch (e) { const r = document.createRange(); r.selectNodeContents(txt); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Enlace seleccionado: cópielo'); } };
  bWa.onclick = () => { const w = window.open('https://wa.me/?text=' + encodeURIComponent(`Hola. Este es su enlace para crear su contraseña en DC Gestión Jurídica (vale 12 horas): ${corto}`), '_blank'); if (w) w.opener = null; };
  bCo.onclick = () => correo(false);
  bRe.onclick = async () => {
    bRe.disabled = true;
    try { const r = await funcion('alta-despacho', { operacion: 'enlace', despacho_id: id }); await preparar(r.enlace, true); toast('Enlace nuevo listo'); }
    catch (e) { if (e.message === 'SIN_SESION') return salir(); nota.textContent = e.message; bRe.disabled = false; }
  };
  if (largo) preparar(largo, enviarCorreo);
  else { txt.textContent = 'Toque «Reenviar enlace nuevo» para generar uno.'; bRe.disabled = false; }
}
/** Desde el detalle del despacho, mientras el titular no haya entrado nunca. */
function reenviarEnlace(id, nombre) {
  hojaSoporte(`<div id="nd-re"></div>`, (h, cerrar) => {
    h.classList.add('nd');
    const caja = h.querySelector('#nd-re');
    const T = E.titular || {};
    caja.innerHTML = `<div class="hdr"><h4>Enlace de acceso</h4></div><small>${esc(nombre)} · ${esc(T.nombre || '')} · ${esc(T.correo || '')}<br>El titular todavía no ha entrado. Genere un enlace nuevo para que cree su contraseña.</small>` + bloqueEnlace() +
      `<div class="acc"><button class="btn az" data-cerrar>Cerrar</button></div>`;
    caja.querySelector('[data-cerrar]').onclick = cerrar;
    enlazarEnlace(caja, id, nombre, null, false);
  });
}
async function cargarCaso(silencio) {
  const id = E.casoId;
  try { const r = await rpc('dcsoporte_caso_transaccional', { id }); if (E.casoId !== id) return;
    const cambio = !E.caso || E.caso.mensajes.length !== r.mensajes.length || E.caso.estado !== r.estado; E.caso = r;
    if (E.vista === 'soporte' && (cambio || !silencio) && !document.querySelector('.hoja')) vistaCaso(); }
  catch (e) { if (e.message === 'SIN_SESION') return salir(); if (!silencio) toast('No se pudo cargar: ' + e.message); }
}
function vistaCaso() {
  const C = E.caso && E.caso.id === E.casoId ? E.caso : null;
  const volver = `<button class="vol" id="volver-caso" aria-label="Volver">${ic('caret-left', 'bold', 20)}</button>`;
  if (!relojVivo) { cargarCaso(); relojVivo = setInterval(() => cargarCaso(true), 15000); }
  if (!C) { pintar(`<header class="top2">${volver}<div><b>Caso</b></div></header><div class="cuerpo"><div class="cargando"></div></div>`); enlazarCaso(); return; }
  const [icono, col, et, cl] = tipoCaso(C.tipo);
  const borrador = (document.getElementById('resp') || {}).value || E.borrador || '';
  const cab = `<header class="top2">${volver}<div style="min-width:0"><b class="tit1">${numCaso(C.id)} · ${esc(C.asunto)}</b><small class="sub2">${esc(C.despacho)}${C.modulo ? ' · ' + esc(nomMod(C.modulo)[0]) : ''}${C.version ? ' · v' + esc(C.version) : ''}</small></div>
    <span class="et ${C.estado === 'cerrado' ? 'e-gris' : cl}" style="margin-left:auto">${C.estado === 'cerrado' ? 'CERRADO' : et}</span></header>`;
  const dias = C.vence_en && C.estado !== 'cerrado' ? Math.ceil((new Date(C.vence_en) - Date.now()) / 864e5) : null;
  const avisos = dias != null ? `<div class="aviso">${ic('hourglass-medium', 'dt', 22)}<div>${dias > 0 ? `Debe responder este caso en los próximos <b>${dias} ${dias === 1 ? 'día' : 'días'}</b>.` : '<b>El plazo para responder este caso ya venció.</b> Respóndalo cuanto antes.'}</div></div>` : '';
  let ultDia = '';
  const burbujas = C.mensajes.map(m => {
    const dia = fecha(m.fecha), sep = dia !== ultDia ? `<div class="dia">${esc(dia === fecha(new Date()) ? 'Hoy' : dia)}</div>` : ''; ultDia = dia;
    return `${sep}<div class="msj ${m.autor === 'soporte' ? 'yo' : ''}"><div class="bur"><b>${esc(m.nombre || '')}</b>${esc(m.texto).replace(/\n/g, '<br>')}<small>${esc(hora(m.fecha))}${m.autor === 'soporte' ? (m.leido ? ' · Leído' : ' · Enviado') : ''}</small></div></div>`;
  }).join('');
  const chat = `<div class="tar chat"><h4>${ic(icono, 'dt', 22).replace('class="ico"', `class="ico" style="color:${col}"`)}Chat del caso<a>${C.estado === 'cerrado' ? 'Cerrado' : 'Se actualiza solo'}</a></h4><div class="msjs" id="msjs">${burbujas}</div></div>`;
  const escribir = `<div class="escribir"><textarea id="resp" rows="2" maxlength="2000" placeholder="Escriba su respuesta…">${esc(borrador)}</textarea><button id="enviar" aria-label="Enviar">${ic('paper-plane-tilt', 'dt', 24)}</button></div>`;
  const acc = `<div class="acc">${C.soporte ? `<button class="btn oro" data-modo="${Number(C.despacho_id)}"><span class="cir">${ic('headset', 'bold', 15)}</span>Dar soporte</button>` : `<button class="btn oro" data-pronto="${esc(C.despacho)} no le ha dado permiso de soporte. Pídaselo en el chat: Configuración › Soporte técnico."><span class="cir">${ic('headset', 'bold', 15)}</span>Dar soporte</button>`}
    <button class="btn az" id="cerrar-caso">${ic(C.estado === 'cerrado' ? 'arrow-u-up-left' : 'check-circle', C.estado === 'cerrado' ? 'regular' : 'dt', 20)}${C.estado === 'cerrado' ? 'Reabrir' : 'Cerrar caso'}</button></div>`;
  pintar(cab + `<div class="cuerpo"><div class="ventas-cols caso-cols"><div>${avisos}${chat}</div><div>${escribir}${acc}</div></div></div>`);
  const ms = document.getElementById('msjs'); if (ms) ms.scrollTop = ms.scrollHeight;
  enlazarCaso();
}
function enlazarCaso() {
  const v = document.getElementById('volver-caso'); if (v) v.onclick = () => { pararVivo(); E.casoId = null; E.caso = null; E.buzon = null; E.borrador = ''; vistaSoporte(); };
  const ta = document.getElementById('resp'); if (ta) ta.oninput = () => { E.borrador = ta.value; };
  const en = document.getElementById('enviar'); if (en) en.onclick = async () => {
    const t = ta.value.trim(); if (!t) { ta.focus(); return; }
    en.disabled = true;
    try { await rpc('dcsoporte_caso_responder_transaccional', { id: E.casoId, texto: t }); E.borrador = ''; ta.value = ''; await cargarCaso(); toast('Respuesta enviada. El despacho la ve en su app.'); }
    catch (e) { en.disabled = false; toast('No se pudo enviar: ' + e.message); }
  };
  const cc = document.getElementById('cerrar-caso'); if (cc) cc.onclick = async () => {
    const cerrar = E.caso.estado !== 'cerrado', t = (ta && ta.value.trim()) || '';
    cc.disabled = true;
    try { await rpc('dcsoporte_caso_responder_transaccional', { id: E.casoId, texto: t, estado: cerrar ? 'cerrado' : 'abierto' }); E.borrador = ''; await cargarCaso(); toast(cerrar ? 'Caso cerrado.' : 'Caso reabierto.'); }
    catch (e) { cc.disabled = false; toast('No se pudo: ' + e.message); }
  };
}
function forzarVersion(id, nombre) {
  hojaSoporte(`<h4>¿Forzar la versión nueva?</h4><small>En el próximo minuto, la app de <b>${esc(nombre)}</b> se recarga sola con la versión nueva en todos sus equipos abiertos. No se cierra la sesión. Úselo solo si es urgente: la app ya se actualiza sola cuando cada persona sale y vuelve a entrar.</small>
    <button class="hb" id="h-forzar">${ic('arrows-clockwise', 'dt', 30).replace('class="ico"', 'class="ico" style="color:#c58a12"')}<span><b>Sí, forzar ahora</b><em>Queda anotado en el historial del despacho</em></span>${ic('caret-right', 'bold', 16)}</button>
    <button class="cancelar" data-cerrar>Cancelar</button>`, (h, cerrar) => {
    h.querySelector('#h-forzar').onclick = async () => {
      try { const r = await rpc('dcsoporte_forzar_version_transaccional', { id }); cerrar(); toast(r.conectados ? `Listo. ${r.conectados} ${r.conectados === 1 ? 'equipo se recarga' : 'equipos se recargan'} en el próximo minuto.` : 'Listo. Nadie está conectado ahora; entrarán ya con la versión nueva.'); }
      catch (e) { toast('No se pudo: ' + e.message); }
    };
  });
}

function vistaPronto(v) {
  pintar(`<header class="top2">${logoHtml()}<div><b>DC Soporte</b><small>Pantalla no encontrada</small></div></header><div class="cuerpo">
    <div class="tar" style="text-align:center;padding:28px 18px">${ic('compass', 'dt', 56).replace('class="ico"', 'class="ico" style="color:#0f1e3d;margin:0 auto 10px"')}<div class="nota" style="font-size:13px">Esta pantalla no existe. Toque Inicio para volver.</div></div></div>`);
}

/* ---------- arranque ---------- */
/* ---------- logo propio (se guarda en el servidor y se ve en cualquier equipo) ---------- */
let LOGO = null; try { LOGO = localStorage.getItem('dcsoporte-logo'); } catch (e) { }
function logoHtml() { return `<button class="logo${LOGO ? ' con-img' : ''}" data-logo aria-label="Cambiar la imagen del logo">${LOGO ? `<img src="${esc(LOGO)}" alt="">` : 'DC'}</button>`; }
function ponerLogo(v) {
  LOGO = v || null;
  try { LOGO ? localStorage.setItem('dcsoporte-logo', LOGO) : localStorage.removeItem('dcsoporte-logo'); } catch (e) { }
  document.querySelectorAll('[data-logo]').forEach(b => b.outerHTML = logoHtml());
}
function cargarLogo() { rpc('dcsoporte_logo_transaccional').then(r => { if (r && (r.logo || null) !== LOGO) ponerLogo(r.logo); }).catch(() => { }); }
function prepararLogo(archivo) {
  return new Promise((ok, mal) => {
    if (!/^image\/(png|jpeg)$/.test(archivo.type)) return mal(new Error('Solo se permiten imágenes PNG o JPG.'));
    if (archivo.size > 3 * 1024 * 1024) return mal(new Error('La imagen pesa más de 3 MB. Elija una más liviana.'));
    const lector = new FileReader(), im = new Image();
    im.onload = () => {
      const L = 256, c = document.createElement('canvas'); c.width = c.height = L;
      const lado = Math.min(im.naturalWidth, im.naturalHeight);
      c.getContext('2d').drawImage(im, (im.naturalWidth - lado) / 2, (im.naturalHeight - lado) / 2, lado, lado, 0, 0, L, L);
      ok(archivo.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9));
    };
    im.onerror = lector.onerror = () => mal(new Error('No se pudo leer esa imagen.'));
    lector.onload = () => { im.src = lector.result; };
    lector.readAsDataURL(archivo);
  });
}
function elegirLogo() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg';
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    try { const img = await prepararLogo(f); const r = await rpc('dcsoporte_logo_guardar_transaccional', { imagen: img }); ponerLogo(r.logo); toast('Listo. El logo nuevo se verá en todos sus equipos.'); }
    catch (e) { toast(e.message === 'NO_PLATAFORMA' ? 'Su sesión terminó. Entre de nuevo.' : e.message); }
  };
  inp.click();
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-logo]'); if (!b) return;
  if (!LOGO) return elegirLogo();
  hojaSoporte(`<h4>Logo de DC Soporte</h4><small>PNG o JPG de hasta 3 MB. Se recorta en cuadrado.</small>
    <div class="logo-prev"><img src="${esc(LOGO)}" alt=""></div>
    <div class="acc"><button class="btn oro" id="lg-cambiar"><span class="cir">${ic('image', 'bold', 15)}</span>Elegir otra imagen</button>
    <button class="btn az" id="lg-quitar">Volver al logo DC</button></div>`, (h, cerrar) => {
    h.querySelector('#lg-cambiar').onclick = () => { cerrar(); elegirLogo(); };
    h.querySelector('#lg-quitar').onclick = async () => { cerrar(); try { await rpc('dcsoporte_logo_guardar_transaccional', { imagen: null }); ponerLogo(null); toast('Volvió el logo DC.'); } catch (x) { toast(x.message); } };
  });
});
/* ---------- huella (igual que en la app del celular) ---------- */
let HUELLA_OK = false;
DCHuella.disponible().then(ok => { HUELLA_OK = !!ok; });
const NOMBRE_DUENO = 'Darío Carvajal';
const circHuella = () => `<div class="hb-circ hb-mini">${ic('fingerprint', 'regular', 46)}</div>`;
/** Después de entrar con la contraseña: «¿Quiere entrar con su huella?» (una sola vez por equipo). */
async function ofrecerHuella() {
  if (!await DCHuella.disponible() || DCHuella.activaAqui() || DCHuella.yaRespondio() || document.querySelector('.hoja')) return;
  hojaSoporte(`<div class="hb-oferta">${circHuella()}<h4>¿Quiere entrar con su huella?</h4>
    <p>La próxima vez entra con solo tocar la pantalla, sin escribir la contraseña. Su huella se queda en su equipo; ni nosotros ni la aplicación la vemos.</p>
    <div id="hb-err" class="hb-err" role="alert"></div>
    <div class="acc"><button class="btn az" id="hb-no">Ahora no</button><button class="btn oro" id="hb-si"><span class="cir">${ic('fingerprint', 'bold', 15)}</span>Sí, usar mi huella</button></div></div>`, (h, cerrar) => {
    h.onclick = null; // solo se cierra con los botones
    h.querySelector('#hb-no').onclick = () => { DCHuella.noQuiere(); cerrar(); };
    const si = h.querySelector('#hb-si');
    si.onclick = async () => {
      si.disabled = true; h.querySelector('#hb-err').textContent = '';
      try { if (await activarHuella()) { cerrar(); setTimeout(huellaListo, 240); } }
      catch (e) { h.querySelector('#hb-err').textContent = e.message || 'No se pudo activar la huella.'; }
      si.disabled = false;
    };
  });
}
async function activarHuella() { const t = await token(); const s = leerSesion() || {}; return DCHuella.activar(t, NOMBRE_DUENO, s.correo); }
function huellaListo() {
  hojaSoporte(`<div class="hb-oferta"><div class="hb-circ hb-mini hb-ok">${ic('check', 'bold', 40)}</div><h4>¡Listo, ${esc(NOMBRE_DUENO.split(' ')[0])}!</h4>
    <p>Su huella quedó activada en este equipo. La próxima vez que abra DC Soporte, solo tóquela para entrar.</p>
    <div class="acc"><button class="btn oro" data-cerrar><span class="cir">${ic('house', 'bold', 15)}</span>Ir al inicio</button></div>
    <div class="nota" style="text-align:center">Puede apagarla cuando quiera en Ajustes › Seguridad</div></div>`);
}
async function cambiarHuella(btn) {
  btn.disabled = true;
  try {
    if (DCHuella.activaAqui()) { await DCHuella.quitar(await token()); toast('Huella apagada en este equipo'); }
    else if (await activarHuella()) { toast('Huella activada en este equipo'); }
  } catch (e) { if (e.message === 'SIN_SESION') return salir(); toast(e.message || 'No se pudo cambiar la huella'); }
  if (E.vista === 'ajustes') vistaAjustes();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && document.getElementById('hb-tocar')) DCHuella.prepararReto(); });

async function iniciar() {
  E.vista = 'inicio'; render();
  cargarLogo();
  vigilarInactividad();
  const ok = await cargar('tablero', () => rpc('dcsoporte_tablero_transaccional'));
  if (ok && E.vista === 'inicio') render();
  if (ok && E.via === 'clave') ofrecerHuella();
  E.via = null;
  cargar('despachos', () => rpc('dcsoporte_despachos_transaccional')).then(r => r && E.vista === 'despachos' && !E.det && vistaDespachos());
}
matchMedia('(prefers-color-scheme: light)').addEventListener && matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => {
  let m = 'auto'; try { m = localStorage.getItem('dcsoporte-tema') || 'auto'; } catch (x) { }
  if (m === 'auto') document.documentElement.setAttribute('data-tema', e.matches ? 'claro' : 'oscuro');
});
let anchoPrevio = innerWidth >= 900;
addEventListener('resize', () => { const a = innerWidth >= 900; if (a !== anchoPrevio) { anchoPrevio = a; if (leerSesion()) render(); } });
if (leerSesion() && ultimoUso() && Date.now() - ultimoUso() >= INACTIVIDAD_MIN * 60000) salir('Se cerró la sesión por 15 minutos sin uso.');
else if (leerSesion()) iniciar(); else pintarEntrada();

// Permite instalar DC Soporte como aplicación (tableta, celular o computador).
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

