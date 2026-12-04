/* DC Soporte 1.8.0 · informe de visitas a la página web en Excel (.xlsx con diseño) y PDF.
   Usa lo común de informes.js (colores, logo, librerías que se cargan solo al descargar). */
'use strict';
function datosInformeWeb(W) {
  const t = W.tot || {}, a = W.ant || {}, L = W.listas || {}, [tit, sub] = wTitulo(W);
  const pv = t.vistas || 0, vis = t.visitas || 0, pers = t.personas || 0;
  const camb = (x, y) => !y ? (x ? 'Nuevo en este periodo' : 'Sin cambio') : `${x >= y ? '+' : ''}${Math.round((x - y) * 100 / y)}% vs. periodo anterior`;
  const resumen = [
    ['Personas', String(pers), camb(pers, a.personas || 0)],
    ['Visitas', String(vis), camb(vis, a.visitas || 0)],
    ['Páginas vistas', String(pv), vis ? `${(pv / vis).toLocaleString('es-CO', { maximumFractionDigits: 1 })} por visita` : 'Sin visitas'],
    ['Pidieron prueba gratis', String(t.pruebas || 0), pers ? `${((t.pruebas || 0) * 100 / pers).toLocaleString('es-CO', { maximumFractionDigits: 1 })}% de las personas` : 'Sin visitas'],
    ['Tiempo promedio', t.seg_n ? wSeg(t.seg_suma / t.seg_n) : '—', 'En cada página']
  ];
  const serie = (W.serie || []).map(s => { const f = fLocal(s.f);
    const et = W.gran === 'hora' ? `${String(f.d).padStart(2, '0')}/${String(f.m).padStart(2, '0')}/${f.y} · ${hora12(f.h)}` : W.gran === 'dia' ? `${String(f.d).padStart(2, '0')}/${String(f.m).padStart(2, '0')}/${f.y}` : new Date(f.y, f.m - 1, 1).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
    return [et, s.v || 0, s.p || 0]; });
  const tabla = (L2, fmt, total) => { const T = total || L2.reduce((s, x) => s + x.n, 0) || 1; return L2.map(x => [fmt(x.t), x.n, Math.round(x.n * 1000 / T) / 10]); };
  const B = {}; (L.baja || []).forEach(x => B[x.t] = x.n);
  const tablas = [
    ['¿De qué país?', 'País', 'Personas', tabla(L.pais || [], nomPais)],
    ['¿Cómo llegaron?', 'Origen', 'Visitas', tabla(L.origen || [], wOrig, vis)],
    ['¿Qué páginas ven?', 'Página', 'Veces vista', tabla(L.ruta || [], wRuta, pv)],
    ['¿Dónde hacen clic?', 'Botón o enlace', 'Clics', tabla(L.clic || [], x => x)],
    ['Secciones del inicio que ven', 'Sección', 'Personas', tabla(L.seccion || [], s => W_SECC[s] || s, B.n || 1)],
    ['Hasta dónde bajan en el inicio', 'Punto', 'Personas', B.n ? [['Ven el inicio', B.n, 100], ['Bajan a la mitad', B.mitad || 0, pct(B.mitad || 0, B.n)], ['Ven los planes', B.planes || 0, pct(B.planes || 0, B.n)], ['Llegan al final', B.final || 0, pct(B.final || 0, B.n)]] : []],
    ['¿Desde qué equipo?', 'Equipo', 'Personas', tabla(L.equipo || [], e => W_EQ[e] || e)],
    ['Navegador', 'Navegador', 'Personas', tabla(L.navegador || [], x => x)],
    ['Sistema', 'Sistema', 'Personas', tabla(L.sistema || [], x => x)]
  ];
  return { tit, sub, resumen, serie, tablas, gran: W.gran === 'hora' ? 'Hora' : W.gran === 'dia' ? 'Día' : 'Mes' };
}
const nombreInformeWeb = (D, ext) => `Visitas a la página DC ${D.tit.toLowerCase()} ${new Date().toLocaleDateString('en-CA', { timeZone: ZONA })}.${ext}`;

async function informeWebExcel(W, X) {
  await cargarScript('vendor/exceljs-4.4.0.min.js?v=1');
  const logo = await logoInforme(), D = X ? X.datos : datosInformeWeb(W), TIT = X ? X.titulo : 'Visitas a la página web';
  const wb = new ExcelJS.Workbook(); wb.creator = 'DC Soporte'; wb.company = 'DC Gestión Jurídica'; wb.created = new Date();
  const fill = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + c } });
  const fuente = o => Object.assign({ name: 'Calibri', size: 11, color: { argb: 'FF1D2740' } }, o);
  const hoja = (nombre, cols) => {
    const ws = wb.addWorksheet(nombre, { views: [{ showGridLines: false }], pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: .4, right: .4, top: .5, bottom: .6, header: .2, footer: .3 } },
      headerFooter: { oddFooter: `&L&8&K5B6478${INF.pie}&R&8&K5B6478Página &P de &N` } });
    ws.columns = cols.map(w => ({ width: w }));
    const n = cols.length;
    for (let r = 1; r <= 2; r++) for (let c = 1; c <= n; c++) ws.getCell(r, c).fill = fill(INF.navy);
    ws.getRow(1).height = 34; ws.getRow(2).height = 22;
    ws.mergeCells(1, 2, 1, n); ws.mergeCells(2, 2, 2, n);
    ws.getCell('B1').value = 'DC Gestión Jurídica  ·  ' + TIT; ws.getCell('B1').font = fuente({ size: 17, bold: true, color: { argb: 'FFFFFFFF' } }); ws.getCell('B1').alignment = { vertical: 'bottom', indent: 1 };
    ws.getCell('B2').value = `${D.tit}  ·  Generado el ${fCol(new Date(), { day: '2-digit', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' })} (hora de Colombia)`;
    ws.getCell('B2').font = fuente({ size: 10.5, color: { argb: 'FF' + INF.oro } }); ws.getCell('B2').alignment = { vertical: 'top', indent: 1 };
    for (let c = 1; c <= n; c++) ws.getCell(3, c).fill = fill(INF.oro);
    ws.getRow(3).height = 4;
    if (logo) ws.addImage(wb.addImage({ base64: logo, extension: 'png' }), { tl: { col: 0.25, row: 0.2 }, ext: { width: 46, height: 46 } });
    return ws;
  };
  const titulo = (ws, r, txt, n) => { ws.getCell(r, 1).value = txt.toUpperCase(); ws.getCell(r, 1).font = fuente({ size: 10, bold: true, color: { argb: 'FF' + INF.oroOsc } }); ws.getRow(r).height = 24; ws.getCell(r, 1).alignment = { vertical: 'bottom' }; };
  const encab = (ws, r, vals) => { const h = ws.getRow(r); h.values = vals; h.height = 22; h.eachCell(c => { c.fill = fill(INF.navy); c.font = fuente({ bold: true, size: 10.5, color: { argb: 'FFFFFFFF' } }); c.alignment = { vertical: 'middle', horizontal: 'center' }; }); };
  const fila = (ws, r, vals, i, fmtPct) => { const row = ws.getRow(r); row.values = vals; row.height = 20;
    row.eachCell({ includeEmpty: true }, (c, k) => { if (k > vals.length) return; c.fill = fill(i % 2 ? INF.cebra : 'FFFFFF'); c.border = { bottom: { style: 'thin', color: { argb: 'FFE6EBF3' } } }; c.font = fuente({ size: 10.5, bold: k === 1 }); c.alignment = { vertical: 'middle', horizontal: k === 1 ? 'left' : 'center', indent: k === 1 ? 1 : 0 }; });
    if (fmtPct) row.getCell(fmtPct).numFmt = '0.0"%"'; };
  // Hoja 1: resumen y tablas
  const ws = hoja('Resumen', [34, 14, 12, 4, 34, 14, 12]);
  titulo(ws, 5, 'Resumen del periodo · ' + D.sub);
  D.resumen.forEach(([l, v, s], i) => { const r = 6 + i; ws.getCell(r, 1).value = l; ws.getCell(r, 1).font = fuente({ bold: true, color: { argb: 'FF' + INF.gris } });
    ws.getCell(r, 2).value = /^\d+$/.test(v) ? Number(v) : v; ws.getCell(r, 2).font = fuente({ bold: true, size: 13, color: { argb: 'FF' + INF.navy } }); ws.getCell(r, 2).alignment = { horizontal: 'center' };
    ws.mergeCells(r, 3, r, 7); ws.getCell(r, 3).value = s; ws.getCell(r, 3).font = fuente({ size: 10, color: { argb: 'FF' + INF.gris } });
    for (let c = 1; c <= 7; c++) ws.getCell(r, c).fill = fill(i % 2 ? INF.claro : 'FFF8E6'); ws.getRow(r).height = 22; });
  let r = 13, izq = true, rIzq = 13, rDer = 13;
  D.tablas.forEach(([tt, c1, c2, filas]) => {
    const col = izq ? 1 : 5, y = izq ? rIzq : rDer;
    const set = (rr, vals) => vals.forEach((v, k) => { ws.getCell(rr, col + k).value = v; });
    ws.getCell(y, col).value = tt.toUpperCase(); ws.getCell(y, col).font = fuente({ size: 10, bold: true, color: { argb: 'FF' + INF.oroOsc } }); ws.getRow(y).height = 24;
    set(y + 1, [c1, c2, '%']); [0, 1, 2].forEach(k => { const c = ws.getCell(y + 1, col + k); c.fill = fill(INF.navy); c.font = fuente({ bold: true, size: 10.5, color: { argb: 'FFFFFFFF' } }); c.alignment = { horizontal: 'center', vertical: 'middle' }; });
    const F = filas.length ? filas : [['Sin datos en este periodo', null, null]];
    F.forEach((f, i) => { const rr = y + 2 + i; set(rr, f); [0, 1, 2].forEach(k => { const c = ws.getCell(rr, col + k); c.fill = fill(i % 2 ? INF.cebra : 'FFFFFF'); c.font = fuente({ size: 10.5, bold: k === 0, italic: !filas.length }); c.alignment = { horizontal: k ? 'center' : 'left', indent: k ? 0 : 1, vertical: 'middle' }; c.border = { bottom: { style: 'thin', color: { argb: 'FFE6EBF3' } } }; });
      if (filas.length) ws.getCell(rr, col + 2).numFmt = '0.0"%"'; });
    const fin = y + 2 + F.length + 1;
    if (izq) rIzq = fin; else rDer = fin; izq = !izq;
  });
  r = Math.max(rIzq, rDer) + 1;
  ws.mergeCells(r, 1, r, 7); ws.getCell(r, 1).value = `${INF.pie} · ${X ? X.pie : 'Contador propio de dcgestionjuridica.com, sin cookies ni datos personales'} · Hora de Colombia.`; ws.getCell(r, 1).font = fuente({ size: 9, italic: true, color: { argb: 'FF' + INF.gris } });
  // Hoja 2: movimiento
  const w2 = hoja('Movimiento', [30, 18, 18]);
  titulo(w2, 5, `${X ? X.serieTit : 'Visitas'} por ${D.gran.toLowerCase()}`);
  encab(w2, 6, [D.gran].concat(X ? X.cols : ['Páginas vistas', 'Personas']));
  D.serie.forEach((f, i) => fila(w2, 7 + i, f, i));
  const rt = 7 + D.serie.length; w2.getRow(rt).values = ['TOTAL', { formula: `SUM(B7:B${rt - 1})`, result: D.serie.reduce((s, f) => s + f[1], 0) }, { formula: `SUM(C7:C${rt - 1})`, result: D.serie.reduce((s, f) => s + f[2], 0) }];
  w2.getRow(rt).eachCell(c => { c.fill = fill(INF.navy); c.font = fuente({ bold: true, color: { argb: 'FF' + INF.oro } }); c.alignment = { horizontal: 'center' }; }); w2.getRow(rt).height = 24;
  if (D.serie.length) w2.autoFilter = { from: { row: 6, column: 1 }, to: { row: rt - 1, column: 3 } };
  const buf = await wb.xlsx.writeBuffer();
  bajarArchivo(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), X ? X.nombre('xlsx') : nombreInformeWeb(D, 'xlsx'));
}

async function informeWebPDF(W, X) {
  await cargarScript('vendor/jspdf-2.5.2.umd.min.js?v=1');
  await cargarScript('vendor/jspdf-autotable-3.8.4.min.js?v=1');
  const logo = await logoInforme(), D = X ? X.datos : datosInformeWeb(W), TIT = X ? X.titulo : 'Visitas a la página web';
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const Wp = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 12;
  const rgb = h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  doc.setProperties({ title: TIT + ' · DC Gestión Jurídica', author: 'DC Soporte', creator: 'DC Gestión Jurídica' });
  const cab = (primera) => { const alto = primera ? 30 : 15; doc.setFillColor(...rgb(INF.navy)); doc.rect(0, 0, Wp, alto, 'F'); doc.setFillColor(...rgb(INF.oro)); doc.rect(0, alto, Wp, 1.1, 'F');
    if (primera) { if (logo) doc.addImage(logo, 'PNG', M, 6, 18, 18);
      doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.text(TIT, M + 24, 14);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(...rgb(INF.oro)); doc.text(D.tit, M + 24, 21);
      doc.setTextColor(205, 214, 232); doc.setFontSize(8.3); doc.text((X ? 'DC Soporte · ' : 'dcgestionjuridica.com · ') + fCol(new Date(), { day: '2-digit', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' (hora de Colombia)', M + 24, 26);
    } else { if (logo) doc.addImage(logo, 'PNG', M, 2.5, 10, 10); doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text(TIT, M + 14, 9.3);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...rgb(INF.oro)); doc.text(D.tit, Wp - M, 9.3, { align: 'right' }); } };
  cab(true);
  const g = 3.5, cw = (Wp - 2 * M - g * 4) / 5, y0 = 37, ch = 23;
  D.resumen.forEach(([l, v, s], i) => { const x = M + i * (cw + g);
    doc.setFillColor(...rgb(i === 0 ? 'FFF8E6' : INF.claro)); doc.setDrawColor(...rgb(i === 0 ? INF.oro : INF.linea)); doc.setLineWidth(.3); doc.roundedRect(x, y0, cw, ch, 2.2, 2.2, 'FD');
    doc.setFillColor(...rgb(INF.oro)); doc.rect(x, y0 + 4, 1.1, ch - 8, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(6.6); doc.setTextColor(...rgb(INF.gris)); doc.text(doc.splitTextToSize(l.toUpperCase(), cw - 6)[0], x + 4, y0 + 6.5);
    doc.setFontSize(14); doc.setTextColor(...rgb(INF.navy)); doc.text(v, x + 4, y0 + 14);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6.6); doc.setTextColor(...rgb(INF.gris)); doc.text(doc.splitTextToSize(s, cw - 6).slice(0, 2), x + 4, y0 + 18.3); });
  // gráfica de barras sencilla
  let y = y0 + ch + 10;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...rgb(INF.navy)); doc.text(`${X ? X.serieTit : 'Visitas'} por ${D.gran.toLowerCase()}`, M, y);
  const gh = 34, gw = Wp - 2 * M, mx = Math.max(1, ...D.serie.map(s => s[1])), bw = gw / Math.max(1, D.serie.length);
  y += 4; doc.setDrawColor(...rgb(INF.linea)); doc.setLineWidth(.2); for (let k = 0; k <= 3; k++) doc.line(M, y + gh * k / 3, M + gw, y + gh * k / 3);
  D.serie.forEach((s, i) => { if (!s[1]) return; const h = gh * s[1] / mx; doc.setFillColor(...rgb('D9A53A')); doc.rect(M + i * bw + bw * .15, y + gh - h, bw * .7, h, 'F'); });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(6.8); doc.setTextColor(...rgb(INF.gris));
  if (D.serie.length) { doc.text(D.serie[0][0], M, y + gh + 4); doc.text(D.serie[D.serie.length - 1][0], M + gw, y + gh + 4, { align: 'right' }); }
  y += gh + 11;
  // tablas en dos columnas
  const colW = (Wp - 2 * M - 6) / 2; let yI = y, yD = y, izq = true;
  const estilo = { theme: 'plain', styles: { font: 'helvetica', fontSize: 8, cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 }, textColor: rgb('1D2740'), lineColor: rgb('E6EBF3'), lineWidth: { bottom: .2 } },
    headStyles: { fillColor: rgb(INF.navy), textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center', lineWidth: { bottom: .6 }, lineColor: rgb(INF.oro) }, alternateRowStyles: { fillColor: rgb(INF.cebra) },
    columnStyles: { 0: { fontStyle: 'bold' }, 1: { halign: 'center', cellWidth: 20 }, 2: { halign: 'center', cellWidth: 16 } } };
  const pie = () => { doc.setDrawColor(...rgb(INF.linea)); doc.setLineWidth(.3); doc.line(M, H - 11, Wp - M, H - 11); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.4); doc.setTextColor(...rgb(INF.gris)); doc.text(INF.pie + ' · ' + (X ? X.piePdf : 'Contador propio, sin cookies ni datos personales'), M, H - 6.5); };
  D.tablas.forEach(([tt, c1, c2, filas]) => {
    let yy = izq ? yI : yD; const x = izq ? M : M + colW + 6;
    const alto = 12 + 6.2 * Math.max(1, filas.length);
    if (yy + alto > H - 16) { if (!izq) { izq = true; yy = Math.max(yI, yD); } if (yy + alto > H - 16) { pie(); doc.addPage(); cab(false); yI = yD = yy = 24; } }
    const xx = izq ? M : M + colW + 6;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...rgb(INF.oroOsc)); doc.text(tt, xx, yy);
    doc.autoTable(Object.assign({}, estilo, { startY: yy + 2, margin: { left: xx, right: Wp - xx - colW, top: 24, bottom: 16 }, tableWidth: colW,
      head: [[c1, c2, '%']], body: filas.length ? filas.map(f => [f[0], typeof f[1] === 'number' ? f[1].toLocaleString('es-CO') : f[1], f[2].toLocaleString('es-CO') + '%']) : [[{ content: 'Sin datos en este periodo', colSpan: 3, styles: { fontStyle: 'italic', halign: 'center', textColor: rgb(INF.gris) } }]] }));
    const fin = doc.lastAutoTable.finalY + 8;
    if (izq) yI = fin; else yD = fin; izq = !izq;
  });
  pie();
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); if (i > 1) pie(); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.4); doc.setTextColor(...rgb(INF.gris)); doc.text(`Página ${i} de ${n}`, Wp - M, H - 6.5, { align: 'right' }); }
  bajarArchivo(doc.output('blob'), X ? X.nombre('pdf') : nombreInformeWeb(D, 'pdf'));
}
