/* DC Soporte 1.9.1 (cupo según el plan: 50/100/200) · Doc Dai: consultas, cupo de cada despacho, paquetes comprados, costo de la IA y saldo de Google.
   Solo la app comercial. Datos: dcsoporte_analitica_doc_dai_transaccional (servidor, hora de Colombia).
   El texto de las conversaciones nunca llega aquí: el servidor solo anota quién, cuándo, qué llave y cuánto costó. */
'use strict';
const DPER = [['mes', 'Mes'], ['anio', 'Año'], ['todo', 'Todo']];
const ddIni = s => String(s || '?').split(/\s+/).filter(w => w.length > 1).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
const ddHora = s => { const m = String(s || '').match(/T(\d{1,2}):(\d{2})/); if (!m) return ''; const h = Number(m[1]), mi = m[2]; return `${h % 12 || 12}:${mi} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
const ddFecha = (s, o) => { const f = fLocal(s); return new Date(f.y, f.m - 1, f.d || 1).toLocaleDateString('es-CO', o); };
function ddTitulo(D) {
  const i = fLocal(D.desde), cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const mes = n => new Date(2000, n - 1, 1).toLocaleDateString('es-CO', { month: 'long' });
  if (D.periodo === 'mes') { const c = fLocal(D.corte), hasta = D.atras === 0 ? `del 1 al ${c.d}` : 'mes completo';
    return [`${cap(mes(i.m))} de ${i.y}`, `${hasta} · hora de Colombia`]; }
  if (D.periodo === 'anio') return [String(i.y), `Por meses · hora de Colombia`];
  return ['Desde el comienzo', 'Por meses · todo lo que ha pasado'];
}
function ddGrafica(D) {
  const S = D.serie || [], n = Math.max(1, S.length), W = 600, H = 200, base = H - 4, alto = H - 16, bw = W / n;
  const mx = Math.max(1, ...S.map(s => (s.cupo || 0) + (s.paquete || 0)));
  let g = `<svg class="an-graf" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="gdO" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d27a"/><stop offset="1" stop-color="#c58a12"/></linearGradient></defs>`;
  for (let k = 1; k <= 3; k++) { const y = base - alto * k / 3; g += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="#e6eaf2" stroke-width="1" vector-effect="non-scaling-stroke"/>`; }
  S.forEach((s, k) => {
    const h1 = alto * (s.cupo || 0) / mx, h2 = alto * (s.paquete || 0) / mx, x = k * bw + bw * .15, w = bw * .7, r = Math.min(3, bw * .12);
    if (s.cupo) g += `<rect x="${x}" y="${base - Math.max(3, h1)}" width="${w}" height="${Math.max(3, h1)}" rx="${r}" fill="url(#gdO)"/>`;
    if (s.paquete) g += `<rect x="${x}" y="${base - h1 - Math.max(3, h2)}" width="${w}" height="${Math.max(3, h2)}" rx="${r}" fill="#2c56b8"/>`;
  });
  g += `<line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="#d5dce8" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
  const et = k => { const f = fLocal(S[k].f); return D.periodo === 'mes' ? String(f.d) : D.periodo === 'anio' ? MESES_C[f.m - 1] : `${MESES_C[f.m - 1]} ${String(f.y).slice(2)}`; };
  const L = S.length, idx = D.periodo === 'mes' ? [0, 7, 14, 21, L - 1] : D.periodo === 'anio' ? [0, 2, 4, 6, 8, 11] : [0, Math.round((L - 1) / 2), L - 1];
  const vacio = !S.some(s => s.cupo || s.paquete);
  return `<div class="an-llena an-gwrap">${g}${vacio ? `<div class="an-sobre">${icA('sparkle', '#9aa6bd', 26)}Todavía no hay consultas que descuenten en este periodo</div>` : ''}</div><div class="an-ejes">${[...new Set(idx)].filter(k => k >= 0 && k < L).map(k => `<span>${esc(et(k))}</span>`).join('')}</div>`;
}
function ddCupo(d) {
  const cupo = d.cupo || 50, base = Math.min(cupo, d.base || 0), p = Math.round(base * 100 / cupo), casi = Math.ceil(cupo * 0.8);
  const [t, cl] = d.prueba ? ['Prueba', 'g'] : d.saldo > 0 && d.compro ? ['Compró', 'v'] : base >= cupo ? ['Sin cupo', 'r'] : base >= casi ? ['Casi lleno', 'a'] : ['', ''];
  const col = d.saldo > 0 ? '#15803d' : base >= cupo ? '#c62828' : base >= casi ? '#d9a53a' : '#1d4ed8';
  return `<div class="dd-f"><span>${esc(d.nombre)}${t ? `<em class="dd-etq ${cl}">${t}</em>` : ''}</span><em><b>${base}</b>/${cupo}${d.saldo ? ` · +${d.saldo}` : ''}</em><i><u style="width:${p}%;background:${col}"></u></i></div>`;
}
function vistaDocDai() {
  const per = E.dper || 'mes', atras = E.datras || 0;
  const D = E.docdai && E.docdai.periodo === per && E.docdai.atras === atras ? E.docdai : null;
  const cab = `<header class="top2">${logoHtml()}<div><b>Ventas</b><small>Doc Dai: consultas y paquetes</small></div>
    <button class="vol" style="margin-left:auto" id="dd-como" aria-label="¿Cómo funciona?">${ic('question', 'dt', 22)}</button>
    <button class="vol" id="dd-bajar" aria-label="Descargar informe en PDF o Excel">${ic('download-simple', 'regular', 22)}</button></header>`;
  const seg = `<div class="seg">${DPER.map(([v, t]) => `<button data-dper="${v}" class="${per === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  if (!D) {
    pintar(cab + `<div class="cuerpo">${pestanasVentas()}${seg}<div class="cargando"></div></div>`); enlazarDocDai(null);
    cargar('docdai', () => rpc('dcsoporte_analitica_doc_dai_transaccional', { periodo: per, atras })).then(ok => ok && E.vista === 'ventas' && E.vtab === 'dd' && vistaDocDai());
    return;
  }
  const [tit, sub] = ddTitulo(D);
  const navp = D.periodo === 'todo' ? `<div class="nav-per solo"><div>${esc(tit)}<small>${esc(sub)}</small></div></div>`
    : `<div class="nav-per"><button id="dd-atras" aria-label="Periodo anterior">${ic('caret-left', 'bold', 16)}</button><div>${esc(tit)}<small>${esc(sub)}</small></div><button id="dd-adelante" aria-label="Periodo siguiente" ${atras === 0 ? 'disabled' : ''}>${ic('caret-right', 'bold', 16)}</button></div>`;
  const k = (icono, peso, n, l, [e, cl, fl]) => `<div class="k"><div class="l1">${ic(icono, peso, 24)}<b>${esc(n)}</b></div><span>${esc(l)}</span><em class="${cl}">${fl ? ic(fl, 'bold', 11) : ''}${esc(e)}</em></div>`;
  const mesAnt = D.periodo === 'mes' ? new Date(fLocal(D.desde).y, fLocal(D.desde).m - 2, 1).toLocaleDateString('es-CO', { month: 'long' }) : D.periodo === 'anio' ? String(fLocal(D.desde).y - 1) : '';
  const cmb = cambio(D.descontadas, D.descontadas_ant, true); if (D.descontadas_ant != null && cmb[0] !== 'igual') cmb[0] += ` vs. ${mesAnt}`;
  const pv = D.paquetes_valor || 0;
  const kpis = `<div class="kpis an-kpis">
    ${k('sparkle', 'regular', D.descontadas, D.descontadas === 1 ? 'Consulta descontada' : 'Consultas descontadas', cmb)}
    ${k('tag', 'regular', D.paquetes_n, D.paquetes_n === 1 ? 'Paquete comprado' : 'Paquetes comprados', [pesos(pv), pv ? 'up' : 'neu', pv ? 'trend-up' : ''])}
    ${k('coins', 'regular', pesos(D.costo), 'Costo de la IA (Google)', [`${D.pagas_n} ${D.pagas_n === 1 ? 'consulta paga' : 'consultas pagas'}`, 'neu', ''])}
    ${k('currency-circle-dollar', 'regular', pesos(D.limpio), 'Queda limpio', [pv ? `${pct(D.limpio, pv)} % de lo vendido` : 'sin paquetes aún', D.limpio > 0 ? 'up' : D.limpio < 0 ? 'down' : 'neu', D.limpio > 0 ? 'trend-up' : D.limpio < 0 ? 'trend-down' : ''])}</div>`;
  const tar = (icono, col, tt, cuerpo, pie, extra) => `<div class="tar an-c"><h4>${icA(icono, col, 22)}<span class="tt">${tt}</span>${extra || ''}</h4>${cuerpo}<div class="an-pie">${pie}</div></div>`;
  const vacio = (icono, txt) => `<div class="an-sobre">${icA(icono, '#9aa6bd', 26)}${esc(txt)}</div>`;
  // 1 · consultas por día (o mes)
  const tMejor = D.mejor ? (() => { const d = ddFecha(D.mejor.f, D.periodo === 'mes' ? { weekday: 'long', day: 'numeric' } : { month: 'long', year: 'numeric' });
    return `${D.periodo === 'mes' ? 'Día' : 'Mes'} con más consultas: <b>${esc(d)}</b> · ${D.mejor.n} ${D.mejor.n === 1 ? 'consulta' : 'consultas'}`; })() : 'Solo cuentan las consultas que descuentan';
  const c1 = tar('chart-line-up', '#c58a12', D.periodo === 'mes' ? 'Consultas por día' : 'Consultas por mes',
    `<div class="an-ley"><span><i style="background:#d9a53a"></i>Del cupo del mes (según el plan)</span><span><i style="background:#2c56b8"></i>De paquetes comprados</span></div>${ddGrafica(D)}`, tMejor);
  // 2 · cupo de cada despacho (mes del periodo, o el mes actual)
  const Ds = D.despachos || [], cerca = Ds.filter(d => !d.prueba && (d.base || 0) >= Math.ceil((d.cupo || 50) * 0.8) && (d.base || 0) < (d.cupo || 50) && !d.saldo).length;
  const mesC = ddFecha(D.mes_cupo + '-01', { month: 'long' });
  const c2 = tar('buildings', '#1d4ed8', 'Cupo de cada despacho',
    `<div class="an-llena dd-cupo">${Ds.length ? Ds.slice(0, 5).map(ddCupo).join('') : vacio('buildings', 'Todavía ningún despacho con plan pagado ha usado Doc Dai')}</div>`,
    Ds.length ? (cerca ? `<b>${cerca}</b> ${cerca === 1 ? 'despacho pasa' : 'despachos pasan'} del 80 % del cupo · posibles compradores` : `Cupo de <b>${esc(mesC)}</b> · ${Ds.length} ${Ds.length === 1 ? 'despacho' : 'despachos'}`) : 'Cupo al mes: Independiente 50, Despacho 100, Firma 200',
    Ds.length > 5 ? `<a id="dd-todos">Todos${ic('caret-right', 'bold', 12)}</a>` : '');
  // 3 · usuarios
  const U = D.usuarios || [], totU = U.reduce((s, x) => s + x.n, 0);
  const U6 = U.length > 6 ? U.slice(0, 5).concat([{ nombre: `Otros ${U.length - 5} usuarios`, despacho: '', n: U.slice(5).reduce((s, x) => s + x.n, 0), otros: true }]) : U;
  const c3 = tar('users-three', '#c58a12', '¿Quién más consulta?',
    `<div class="an-llena w-rk">${U.length ? U6.map(u => `<div class="w-f"><span class="w-ib">${u.otros ? '+' : esc(ddIni(u.nombre))}</span><div class="w-tx"><span>${esc(u.nombre)}${u.despacho ? ' · ' + esc(u.despacho) : ''}</span><i><u style="width:${Math.max(3, pct(u.n, totU))}%;background:linear-gradient(90deg,#d9a53a,#c58a12)"></u></i></div><em><b>${u.n}</b> · ${pct(u.n, totU)}%</em></div>`).join('') : vacio('users-three', 'Todavía nadie ha usado consultas en este periodo')}</div>`,
    U.length ? `<b>${D.usuarios_n}</b> ${D.usuarios_n === 1 ? 'usuario usó' : 'usuarios usaron'} Doc Dai · promedio <b>${Math.round(totU / Math.max(1, D.usuarios_n))}</b> c/u` : 'Las personas que más usan Doc Dai');
  // 4 · paquetes
  const P = D.paquetes || {}, nP = (P.p50 || 0) + (P.p100 || 0) + (P.p300 || 0);
  const mas = nP ? [[P.p300, '300'], [P.p100, '100'], [P.p50, '50']].sort((a, b) => b[0] - a[0])[0][1] : null;
  const c4 = tar('tag', '#1d4ed8', 'Paquetes comprados',
    `<div class="an-llena an-col">${nP ? `<div class="an-mix"><i style="width:${P.p50 * 100 / nP}%;background:#d9a53a"></i><i style="width:${P.p100 * 100 / nP}%;background:#2c56b8"></i><i style="width:${P.p300 * 100 / nP}%;background:#0f1e3d"></i></div>` : `<div class="an-sobre chico">${icA('tag', '#9aa6bd', 24)}Todavía no hay compras en este periodo</div>`}
    <div class="an-mixl"><div><i style="background:#d9a53a"></i>50 consultas · $15.000<b>${P.p50 || 0}</b></div><div><i style="background:#2c56b8"></i>100 consultas · $25.000<b>${P.p100 || 0}</b></div><div><i style="background:#0f1e3d"></i>300 consultas · $60.000<b>${P.p300 || 0}</b></div></div>
    <div class="an-fila"><span>Último</span><b>${P.ultimo ? `${esc(P.ultimo.despacho)} · ${P.ultimo.preguntas} · ${esc(ddFecha(P.ultimo.fecha, { day: 'numeric', month: 'short' }))}, ${esc(ddHora(P.ultimo.fecha))}` : '—'}</b></div>
    <div class="an-fila"><span>Sin pagar / anulados</span><b>${P.pendientes || 0} sin pagar · ${P.anulados || 0} ${P.anulados === 1 ? 'anulado' : 'anulados'}</b></div>
    <div class="an-fila"><span>Consultas compradas sin usar</span><b>${P.sin_usar || 0} (no vencen)</b></div></div>`,
    mas ? `El más vendido: <b>${mas} consultas</b>` : 'Se pagan por Bold y no vencen');
  // 5 · dinero
  const M = D.dinero || {}, menos = v => v ? `<b class="dd-neg">− ${pesos(v)}</b>` : `<b>$0</b>`;
  const c5 = tar('coins', '#15803d', '¿Cuánto queda?',
    `<div class="an-llena dd-din">
    <div class="an-fila"><span>Vendido en paquetes</span><b>${pesos(M.vendido)}</b></div>
    <div class="an-fila"><span>Comisión de Bold (aprox.)</span>${menos(M.bold)}</div>
    <div class="an-fila"><span>IA de los paquetes (ya usadas)</span>${menos(M.ia_paquetes)}</div>
    <div class="an-fila"><span>IA del cupo del plan (lo cubre el plan)</span>${menos(M.ia_cupo)}</div>
    <div class="an-fila"><span>IA de la vigilancia (avisos y procesos nuevos)</span>${menos(M.ia_vigilancia)}</div>
    ${M.ia_otros ? `<div class="an-fila"><span>IA de despachos sin límite</span>${menos(M.ia_otros)}</div>` : ''}
    <div class="an-fila dd-tot"><span>Queda limpio</span><b class="${D.limpio < 0 ? 'dd-neg' : ''}">${pesos(D.limpio)}</b></div></div>`,
    D.costo_prom ? `Cada consulta paga cuesta en promedio <b>${pesos(D.costo_prom)}</b>` : 'El costo sale de lo que Google cobra por cada consulta');
  // 6 · gratis y saldo de Google
  const G = D.gratis || {}, Sd = D.saldo || {};
  const pS = Sd.recargado ? Math.max(0, Math.min(100, Math.round(Sd.queda * 100 / Sd.recargado))) : 0;
  const colS = pS <= 15 ? 'linear-gradient(90deg,#b91c1c,#f87171)' : pS <= 35 ? 'linear-gradient(90deg,#c58a12,#f3d27a)' : 'linear-gradient(90deg,#15803d,#4ade80)';
  const recargar = Sd.dias != null && Sd.recargado ? new Date(Date.now() + Math.max(0, Sd.dias - 3) * 864e5).toLocaleDateString('es-CO', { timeZone: ZONA, day: 'numeric', month: 'long' }) : null;
  const saldo = Sd.recargado ? `<div class="dd-saldo"><b>Saldo en Google (estimado)</b><div class="bar"><u style="width:${pS}%;background:${colS}"></u></div>
      <small><span>Quedan <b>${pesos(Sd.queda)}</b> de ${pesos(Sd.recargado)}</span><span>${Sd.dias != null ? `alcanza ~<b>${Sd.dias} ${Sd.dias === 1 ? 'día' : 'días'}</b>` : 'sin gasto aún'}</span></small></div>`
    : `<button class="dd-saldo dd-anotar" id="dd-rec2">${ic('plus-circle', 'regular', 20)}<span><b>Anote su recarga de Google</b><small>Para saber cuánto le queda y cuándo recargar</small></span></button>`;
  const c6 = tar('flask', '#c58a12', 'Gratis y saldo de Google',
    `<div class="an-llena an-col">
    <div class="an-fila"><span>En prueba gratis (IA gratuita)</span><b>${G.prueba_desp || 0} ${G.prueba_desp === 1 ? 'despacho' : 'despachos'} · ${G.prueba_n || 0} · $0</b></div>
    <div class="an-fila"><span>En «modo básico» (sin cupo)</span><b>${G.basico_n || 0} · ${G.basico_desp || 0} ${G.basico_desp === 1 ? 'despacho' : 'despachos'}</b></div>
    <div class="an-fila"><span>Fallas de la llave paga</span><b class="${G.fallas ? 'dd-neg' : ''}">${G.fallas || 0}</b></div>
    ${saldo}</div>`,
    recargar ? (Sd.dias <= 7 ? `<b class="dd-neg">Recargue pronto:</b> antes del <b>${esc(recargar)}</b>` : `Recarga sugerida antes del <b>${esc(recargar)}</b>`) : Sd.recargado ? 'Aún no hay gasto para calcular cuánto alcanza' : 'Google cobra por adelantado: sin saldo, la IA paga se detiene',
    `<a id="dd-rec">Recargas${ic('caret-right', 'bold', 12)}</a>`);
  pintar(cab + `<div class="cuerpo">${pestanasVentas()}${seg}${navp}${kpis}<div class="an-cols">${c1}${c2}${c3}${c4}${c5}${c6}</div></div>`);
  enlazarDocDai(D);
}
function enlazarDocDai(D) {
  enlazarPestanas();
  $app.querySelectorAll('[data-dper]').forEach(b => b.onclick = () => { if ((E.dper || 'mes') === b.dataset.dper) return; E.dper = b.dataset.dper; E.datras = 0; vistaDocDai(); });
  const at = document.getElementById('dd-atras'); if (at) at.onclick = () => { E.datras = (E.datras || 0) + 1; vistaDocDai(); };
  const ad = document.getElementById('dd-adelante'); if (ad) ad.onclick = () => { if (!E.datras) return; E.datras--; vistaDocDai(); };
  const co = document.getElementById('dd-como'); if (co) co.onclick = comoDocDai;
  const bj = document.getElementById('dd-bajar'); if (bj) bj.onclick = () => D ? menuDescargaDocDai(D) : toast('Espere a que carguen los datos.');
  ['dd-rec', 'dd-rec2'].forEach(id => { const r = document.getElementById(id); if (r && D) r.onclick = () => hojaRecargas(D); });
  const td = document.getElementById('dd-todos'); if (td && D) td.onclick = () => hojaSoporte(`<h4>Cupo de cada despacho</h4><small>Consultas usadas del cupo del mes y saldo comprado (+)</small><div class="an-hoja-lista dd-cupo">${D.despachos.map(ddCupo).join('')}</div><button class="cancelar" data-cerrar>Cerrar</button>`);
}
function hojaRecargas(D) {
  const S = D.saldo || {}, R = S.recargas || [], hoy = new Date().toLocaleDateString('en-CA', { timeZone: ZONA });
  hojaSoporte(`<h4>Recargas de Google</h4><small>Anote aquí cada pago por adelantado que haga en Google (facturación «DC Gestión Jurídica»). DC Soporte le resta lo que gasta la IA paga de la app comercial.</small>
    <div class="dd-form"><label>Valor<input class="campo" id="rc-valor" inputmode="numeric" placeholder="$40.000"></label><label>Fecha<input class="campo" id="rc-fecha" type="date" value="${hoy}" max="${hoy}"></label></div>
    <input class="campo" id="rc-nota" maxlength="200" placeholder="Nota (opcional)">
    <div class="acc" style="margin:6px 0 10px"><button class="btn oro" id="rc-guardar"><span class="cir">${ic('plus', 'bold', 15)}</span>Anotar recarga</button></div>
    ${R.length ? `<div class="dd-recs">${R.map(r => `<div class="dd-rc"><span><b>${pesos(r.valor)}</b><small>${esc(new Date(r.fecha + 'T12:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }))}${r.nota ? ' · ' + esc(r.nota) : ''}</small></span><button data-quitar="${Number(r.id)}" aria-label="Quitar esta recarga">${ic('x', 'regular', 18)}</button></div>`).join('')}</div>
      <div class="nota">Recargado: <b>${pesos(S.recargado)}</b> · Gastado desde la primera recarga: <b>${pesos(S.gastado)}</b></div>` : ''}
    <button class="cancelar" data-cerrar>Cerrar</button>`, (h, cerrar) => {
    const v = h.querySelector('#rc-valor');
    v.oninput = () => { const n = v.value.replace(/\D/g, ''); v.value = n ? pesos(Number(n)) : ''; };
    const listo = () => { cerrar(); E.docdai = null; vistaDocDai(); };
    h.querySelector('#rc-guardar').onclick = async (ev) => {
      const n = Number(v.value.replace(/\D/g, ''));
      if (!n) { toast('Escriba el valor de la recarga.'); v.focus(); return; }
      ev.currentTarget.disabled = true;
      try { await rpc('dcsoporte_doc_dai_recarga_transaccional', { valor: n, fecha: h.querySelector('#rc-fecha').value, nota: h.querySelector('#rc-nota').value }); toast('Recarga anotada.'); listo(); }
      catch (e) { ev.currentTarget.disabled = false; toast('No se pudo anotar: ' + e.message); }
    };
    h.querySelectorAll('[data-quitar]').forEach(b => b.onclick = async () => {
      if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.classList.add('seguro'); b.innerHTML = 'Quitar'; return; }
      b.disabled = true;
      try { await rpc('dcsoporte_doc_dai_recarga_transaccional', { quitar: Number(b.dataset.quitar) }); toast('Recarga quitada.'); listo(); }
      catch (e) { b.disabled = false; toast('No se pudo quitar: ' + e.message); }
    });
  });
}
function comoDocDai() {
  const p = (i, t, d) => `<div class="an-como-f">${icA(i, '#c58a12', 26)}<div><b>${t}</b><span>${d}</span></div></div>`;
  hojaSoporte(`<h4>¿Cómo funciona «Doc Dai»?</h4><small>Le muestra cuánto usan Doc Dai los despachos de la app comercial, cuánto compran y cuánto cuesta, con la hora de Colombia.</small>
    <div class="an-como">
    ${p('sparkle', 'Consultas descontadas', 'Cada despacho tiene un cupo al mes según su plan: Independiente 50, Despacho 100 y Firma 200. Se reinicia el primer día de cada mes (también en el plan anual) y lo que no se usa se pierde. Solo se descuenta cuando Doc Dai responde bien. Primero se gasta el cupo del mes y luego el saldo de los paquetes comprados, que no vencen.')}
    ${p('buildings', 'Cupo de cada despacho', '«Casi lleno» es del 80 % del cupo en adelante; «Sin cupo», cuando ya usó todo el cupo del mes y no tiene saldo (Doc Dai le sigue respondiendo en modo básico, gratis). Así ve quién está cerca de comprar.')}
    ${p('tag', 'Paquetes', '50 consultas por $15.000, 100 por $25.000 y 300 por $60.000, pagados por Bold. «Sin pagar» son compras que alguien empezó y no terminó.')}
    ${p('coins', 'Costo y lo que queda', 'El servidor anota cuánto texto usó cada consulta con la llave paga y lo convierte a pesos con la tarifa de Google de esa fecha. A lo vendido se le resta la comisión aproximada de Bold (3,5 % + $900 + IVA) y todo el costo de la IA, incluida la vigilancia.')}
    ${p('flask', 'Gratis', 'Los despachos en prueba gratis y el modo básico usan solo la IA gratuita: no le cuestan nada. «Fallas de la llave paga» cuenta las veces que Google la rechazó, por ejemplo por falta de saldo.')}
    ${p('credit-card', 'Saldo de Google', 'Google cobra por adelantado. Anote cada recarga en «Recargas» y DC Soporte le resta lo que gasta la app comercial. Si la misma cuenta de Google también paga la IA de otra aplicación, el saldo real será menor.')}
    ${p('shield-check', 'Sin conversaciones', 'Aquí nunca llega lo que preguntan ni lo que Doc Dai responde. Solo quién, cuándo, con qué llave y cuánto costó. Los despachos internos de DC no se cuentan.')}
    </div><button class="cancelar" data-cerrar>Entendido</button>`);
}
function menuDescargaDocDai(D) {
  const [tit] = ddTitulo(D);
  hojaSoporte(`<h4>Descargar informe de Doc Dai</h4><small>${esc(tit)} · ${D.descontadas} consultas descontadas</small>
    <button data-fmt="pdf">${ic('file-pdf', 'dt', 34).replace('class="ico"', 'class="ico" style="color:#b91c1c"')}<span><b>PDF</b><em>Para ver, imprimir o enviar</em></span>${ic('caret-right', 'bold', 16)}</button>
    <button data-fmt="xlsx">${ic('microsoft-excel-logo', 'dt', 34).replace('class="ico"', 'class="ico" style="color:#15803d"')}<span><b>Excel</b><em>Todas las tablas, con filtros y totales</em></span>${ic('caret-right', 'bold', 16)}</button>
    <button class="cancelar" data-cerrar>Cancelar</button>`, (h, cerrar) => h.querySelectorAll('[data-fmt]').forEach(b => b.onclick = async () => {
    b.disabled = true; b.querySelector('em').textContent = 'Preparando el archivo…';
    try { await informeDocDai(D, b.dataset.fmt); cerrar(); toast(b.dataset.fmt === 'pdf' ? 'Listo: el PDF quedó en sus descargas.' : 'Listo: el Excel quedó en sus descargas.'); }
    catch (e) { console.error(e); b.disabled = false; b.querySelector('em').textContent = 'No se pudo crear. Toque para intentar de nuevo.'; }
  }));
}

/* Informe: usa el mismo diseño del informe de «Página web» (informes_web.js) con los datos de Doc Dai. */
function datosInformeDocDai(D) {
  const [tit, sub] = ddTitulo(D), M = D.dinero || {}, P = D.paquetes || {}, G = D.gratis || {}, S = D.saldo || {};
  const resumen = [
    ['Consultas descontadas', String(D.descontadas), D.descontadas_ant == null ? 'En total' : `Antes: ${D.descontadas_ant}`],
    ['Paquetes comprados', String(D.paquetes_n), pesos(D.paquetes_valor)],
    ['Costo de la IA', pesos(D.costo), `${D.pagas_n} consultas pagas`],
    ['Queda limpio', pesos(D.limpio), D.paquetes_valor ? `${pct(D.limpio, D.paquetes_valor)} % de lo vendido` : 'Sin paquetes'],
    ['Saldo en Google', S.recargado ? pesos(S.queda) : '—', S.recargado ? `de ${pesos(S.recargado)} recargados` : 'Sin recargas anotadas']
  ];
  const serie = (D.serie || []).map(s => [D.periodo === 'mes' ? ddFecha(s.f, { day: '2-digit', month: '2-digit', year: 'numeric' }) : ddFecha(s.f, { month: 'long', year: 'numeric' }), (s.cupo || 0) + (s.paquete || 0), s.paquete || 0]);
  const totU = (D.usuarios || []).reduce((s, x) => s + x.n, 0) || 1, nP = (P.p50 || 0) + (P.p100 || 0) + (P.p300 || 0) || 1;
  const tablas = [
    ['Cupo de cada despacho', 'Despacho', 'Usadas del cupo', (D.despachos || []).map(d => [d.nombre + (d.saldo ? ` (+${d.saldo})` : '') + ` · cupo ${d.cupo || 50}`, Math.min(d.cupo || 50, d.base || 0), Math.min(100, Math.round((d.base || 0) * 100 / (d.cupo || 50)))])],
    ['¿Quién más consulta?', 'Usuario', 'Consultas', (D.usuarios || []).map(u => [`${u.nombre} · ${u.despacho}`, u.n, Math.round(u.n * 1000 / totU) / 10])],
    ['Paquetes comprados', 'Paquete', 'Cantidad', [['50 consultas · $15.000', P.p50 || 0, pct(P.p50 || 0, nP)], ['100 consultas · $25.000', P.p100 || 0, pct(P.p100 || 0, nP)], ['300 consultas · $60.000', P.p300 || 0, pct(P.p300 || 0, nP)]]],
    ['¿Cuánto queda? (pesos)', 'Concepto', 'Valor', [['Vendido en paquetes', M.vendido || 0, 100], ['Comisión de Bold (aprox.)', -(M.bold || 0), -pct(M.bold || 0, M.vendido)], ['IA de los paquetes', -(M.ia_paquetes || 0), -pct(M.ia_paquetes || 0, M.vendido)], ['IA del cupo del plan', -(M.ia_cupo || 0), -pct(M.ia_cupo || 0, M.vendido)], ['IA de la vigilancia', -(M.ia_vigilancia || 0), -pct(M.ia_vigilancia || 0, M.vendido)], ['Queda limpio', D.limpio || 0, pct(D.limpio || 0, M.vendido)]]],
    ['Uso gratis y fallas', 'Concepto', 'Cantidad', [['Consultas en prueba gratis', G.prueba_n || 0, 0], ['Consultas en modo básico', G.basico_n || 0, 0], ['Consultas de vigilancia', G.vigilancia_n || 0, 0], ['Fallas de la llave paga', G.fallas || 0, 0], ['Sin respuesta de Google', G.sin_respuesta || 0, 0]]],
    ['Recargas de Google', 'Fecha', 'Valor', (S.recargas || []).map(r => [r.fecha, r.valor, pct(r.valor, S.recargado)])]
  ];
  return { tit, sub, resumen, serie, tablas, gran: D.periodo === 'mes' ? 'Día' : 'Mes' };
}
async function informeDocDai(D, fmt) {
  const datos = datosInformeDocDai(D);
  const X = { datos, titulo: 'Doc Dai: consultas y paquetes', serieTit: 'Consultas', cols: ['Consultas descontadas', 'De paquetes'],
    pie: 'Datos de la app comercial, sin el texto de las conversaciones', piePdf: 'App comercial, sin el texto de las conversaciones',
    nombre: ext => `Doc Dai consultas y paquetes ${datos.tit.toLowerCase()} ${new Date().toLocaleDateString('en-CA', { timeZone: ZONA })}.${ext}` };
  await (fmt === 'pdf' ? informeWebPDF(D, X) : informeWebExcel(D, X));
}
