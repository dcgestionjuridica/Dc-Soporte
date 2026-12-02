// Resumen semanal de ventas y pruebas gratis (02/12/2026, pedido y modelo aprobados por Darío).
// Cada viernes a las 6:00 p. m. (hora de Colombia) le llega a dcgestionjuridicaco@gmail.com el resumen de los
// últimos 7 días (sábado a viernes): ingresos, ventas, pruebas creadas, día a día y a quién llamar.
// Lo dispara el cron dc-resumen-semanal (viernes 23:00 UTC) con la cabecera x-tareas-clave.
// ?prueba=1 lo envía ya, con «[Prueba]» en el asunto y sin anotarlo como enviado.
// No cuenta las compras ni pruebas internas (despachos.interno) ni el despacho principal.
import postgres from "npm:postgres@3.4.4";
import nodemailer from "npm:nodemailer@6.9.14";

const bd = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1, idle_timeout: 5 });
const PARA = "dcgestionjuridicaco@gmail.com";
const SOPORTE = "https://dcgestionjuridica.github.io/Dc-Soporte/";
const json = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { "Content-Type": "application/json" } });
const esc = (t: unknown) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const pesos = (n: unknown) => "$" + Math.round(Number(n) || 0).toLocaleString("es-CO").replace(/,/g, ".");
const DSEM = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const DSEM_L = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
// Las fechas que entrega la base ya vienen en hora de Colombia («2026-12-04T19:42:10»).
const partes = (s: string) => { const [d, h = "0"] = String(s).split("T"); const [y, m, dd] = d.split("-").map(Number); const [hh = 0, mi = 0] = h.split(":").map(Number); return { y, m, d: dd, hh, mi, dow: new Date(Date.UTC(y, m - 1, dd)).getUTCDay() }; };
const hora12 = (hh: number, mi: number) => `${hh % 12 === 0 ? 12 : hh % 12}:${String(mi).padStart(2, "0")} ${hh < 12 ? "a. m." : "p. m."}`;
const cuando = (s: string) => { const p = partes(s); return `${DSEM[p.dow]} ${p.d}, ${hora12(p.hh, p.mi)}`; };
const telefono = (c: string) => c.length === 10 ? `${c.slice(0, 3)} ${c.slice(3, 6)} ${c.slice(6)}` : c;

async function cuentaCorreo(): Promise<{ correo: string; clave: string }> {
  const f = await bd`select c.correo, coalesce(s.decrypted_secret,'') clave from public.correo_cuentas c left join vault.decrypted_secrets s on s.id = c.secreto_id where c.despacho_id = 1 and c.general limit 1`;
  if (!f.length || !f[0].clave) throw new Error("Falta la cuenta de correo del despacho principal.");
  return { correo: f[0].correo as string, clave: f[0].clave as string };
}
const transporte = (cta: { correo: string; clave: string }) => nodemailer.createTransport({ host: /^(outlook|hotmail|live|msn)\./.test(cta.correo.split("@")[1] ?? "") ? "smtp-mail.outlook.com" : "smtp.gmail.com", port: 587, secure: false, auth: { user: cta.correo, pass: cta.clave } });

// deno-lint-ignore no-explicit-any
function armar(S: any, M: any, prueba: boolean) {
  const ini = partes(S.desde), fin = partes(S.ahora);
  const rango = ini.m === fin.m
    ? `${DSEM_L[ini.dow].replace(/^./, (c) => c.toUpperCase())} ${ini.d} al ${DSEM_L[fin.dow]} ${fin.d} de ${MES[fin.m - 1]} de ${fin.y}`
    : `${DSEM_L[ini.dow].replace(/^./, (c) => c.toUpperCase())} ${ini.d} de ${MES[ini.m - 1]} al ${DSEM_L[fin.dow]} ${fin.d} de ${MES[fin.m - 1]} de ${fin.y}`;
  const ant = Number(S.ingresos_ant) || 0, ing = Number(S.ingresos) || 0;
  const comp = !ant && !ing ? `<span style="color:#c9d3ea">Igual que la semana anterior</span>`
    : !ant ? `<span style="color:#4ade80">▲ La semana anterior no hubo ingresos</span>`
    : ing >= ant ? `<span style="color:#4ade80">▲ ${Math.round((ing - ant) * 100 / ant)}% más que la semana anterior (${pesos(ant)})</span>`
    : `<span style="color:#ff8a8a">▼ ${Math.round((ant - ing) * 100 / ant)}% menos que la semana anterior (${pesos(ant)})</span>`;
  const nV = S.ventas_n, nP = S.pruebas_n, E = S.embudo || {};
  const saludo = nV || nP
    ? `Hola, Darío. Esta semana ${nV ? `entraron <b style="color:#0f1e3d">${nV} ${nV === 1 ? "venta" : "ventas"}</b>` : "no hubo ventas"}${nP ? ` y se ${nP === 1 ? "creó" : "crearon"} <b style="color:#0f1e3d">${nP} ${nP === 1 ? "despacho" : "despachos"} en prueba gratis</b>` : " ni pruebas gratis nuevas"}. Aquí está el detalle.`
    : `Hola, Darío. Esta semana no hubo ventas ni pruebas gratis nuevas. Aquí le cuento cómo va todo.`;
  const caja = (n: unknown, t: string, col = "#0f1e3d", bg = "#f5f7fb", tc = "#5b6478") => `<td width="25%" style="background:${bg};border-radius:14px;padding:12px 6px;text-align:center"><div style="font-size:24px;font-weight:800;color:${col}">${n}</div><div style="font-size:11.5px;color:${tc}">${t}</div></td>`;
  // Día a día (barras hechas con tablas para que se vean en cualquier correo)
  const serie = S.serie || [], mi = Math.max(1, ...serie.map((x: { ingresos: number }) => Number(x.ingresos) || 0)), mp = Math.max(1, ...serie.map((x: { pruebas: number }) => x.pruebas || 0));
  const barra = (h: number, w: number, c: string, ml = 0) => `<div style="width:${w}px;height:${Math.max(4, h)}px;background:${h ? c : "#dfe5f0"};border-radius:4px 4px 0 0;display:inline-block;vertical-align:bottom${ml ? `;margin-left:${ml}px` : ""}"></div>`;
  const barras = serie.map((x: { ingresos: number; pruebas: number }) => `<td align="center" valign="bottom" style="height:120px">${barra(Math.round((Number(x.ingresos) || 0) / mi * 110), 16, "#d9a53a")}${barra(Math.round((x.pruebas || 0) / mp * 70), 10, "#2c56b8", 3)}</td>`).join("");
  const dias = serie.map((x: { f: string }) => `<td style="padding-top:6px;border-top:1px solid #e1e6f0">${DSEM[partes(x.f).dow].replace(/^./, (c) => c.toUpperCase())}</td>`).join("");
  const mejor = S.mejor ? ` &nbsp;·&nbsp; Mejor día: <b style="color:#0f1e3d">${DSEM_L[partes(S.mejor.f).dow]}</b> (${pesos(S.mejor.monto)})` : "";
  const fila = (izq: string, der: string, sub: string, borde = "1px solid #e1e6f0") => `<tr><td style="padding:10px 0;border-top:${borde}">${izq}<div style="font-size:12px;color:#5b6478">${sub}</div></td><td align="right" style="border-top:${borde};font-weight:800;white-space:nowrap">${der}</td></tr>`;
  // deno-lint-ignore no-explicit-any
  const ventas = (S.ventas || []).map((v: any) => fila(`<b>${esc(v.despacho)}</b>${v.tipo === "renovacion" ? ` <span style="font-size:10.5px;font-weight:800;background:#fbefd3;color:#8a5a00;border-radius:6px;padding:2px 6px">RENOVACIÓN</span>` : ""}`,
    pesos(v.monto), `${esc(v.plan)} · ${esc(String(v.modalidad).toLowerCase())} · ${esc(v.medio)} · ${cuando(v.fecha)}${v.de_prueba ? ` · <span style="color:#c58a12;font-weight:700">venía de prueba</span>` : ""}`)).join("");
  const tVentas = ventas ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13.5px">${ventas}${fila("<b>Total</b>", `<span style="font-size:15px">${pesos(ing)}</span>`, "", "2px solid #0f1e3d")}</table>`
    : `<div style="font-size:13.5px;color:#5b6478;padding:8px 0">No hubo ventas esta semana.</div>`;
  const etq = (t: string, bg: string, c: string) => `<span style="font-size:11px;font-weight:800;background:${bg};color:${c};border-radius:7px;padding:4px 8px;white-space:nowrap">${t}</span>`;
  const P = S.pruebas || [];
  // deno-lint-ignore no-explicit-any
  const pruebas = P.slice(0, 8).map((p: any) => `<tr><td style="padding:10px 0;border-top:1px solid #e1e6f0"><b>${esc(p.nombre)}</b><div style="font-size:12px;color:#5b6478">${[p.ciudad, p.personas ? `${esc(p.personas)} ${p.personas === "1" ? "persona" : "personas"}` : null, `creado ${cuando(p.inicio)}`, p.origen === "web" ? "desde la página" : "desde DC Soporte"].filter(Boolean).map(esc).join(" · ")}</div></td><td align="right" style="border-top:1px solid #e1e6f0">${p.compro ? etq("Ya compró", "#fbefd3", "#8a5a00") : p.entro ? etq("Ya entró", "#e4ecfb", "#1d4ed8") : etq("No ha entrado", "#eef1f6", "#5b6478")}</td></tr>`).join("");
  const ciudades = (S.ciudades || []).map((c: { t: string; n: number }) => `${esc(c.t)} ${c.n}`).join(", ");
  const tPruebas = pruebas ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13.5px">${pruebas}${P.length > 8 || ciudades ? `<tr><td colspan="2" style="padding:8px 0;border-top:1px solid #e1e6f0;font-size:12.5px;color:#5b6478">${P.length > 8 ? `… y ${P.length - 8} más.` : ""}${ciudades ? ` Ciudades: ${ciudades}.` : ""}</td></tr>` : ""}</table>`
    : `<div style="font-size:13.5px;color:#5b6478;padding:8px 0">No se crearon despachos en prueba esta semana.</div>`;
  // A quién llamar: pruebas que vencen en los próximos 7 días o que no han entrado
  // deno-lint-ignore no-explicit-any
  const llamar = (S.en_curso || []).filter((p: any) => !p.entro || (p.vence && new Date(p.vence).getTime() - Date.now() <= 7 * 86400_000)).slice(0, 6).map((p: any) => {
    const v = p.vence ? partes(new Date(new Date(p.vence).getTime() - 5 * 3600_000).toISOString().slice(0, 19)) : null;
    const motivo = p.vence && new Date(p.vence).getTime() - Date.now() <= 7 * 86400_000 ? `su prueba vence el ${DSEM_L[v!.dow]} ${v!.d}` : "creó la prueba y no ha entrado";
    return `• <b>${esc(p.nombre)}</b>${p.ciudad ? ` (${esc(p.ciudad)})` : ""}: ${motivo}${p.celular ? ` · ${telefono(p.celular)}` : ""}`;
  }).join("<br>");
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#eef1f6;font-family:Inter,'Segoe UI',Arial,sans-serif;color:#0f1e3d">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef1f6"><tr><td align="center" style="padding:16px 10px 30px">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="background:#0f1e3d;background-image:linear-gradient(160deg,#0c2257,#14306e 60%,#0f1e3d);padding:26px 28px 24px">
 <table role="presentation" width="100%"><tr><td style="width:52px"><div style="width:48px;height:48px;border-radius:13px;border:2px solid #e7b94a;color:#fff;font-weight:800;font-size:18px;line-height:48px;text-align:center">DC</div></td>
 <td style="padding-left:12px"><div style="color:#e7b94a;font-size:11px;letter-spacing:2.4px;font-weight:700;text-transform:uppercase">Resumen semanal</div>
 <div style="color:#fff;font-size:21px;font-weight:800;margin-top:2px">Ventas y pruebas gratis</div>
 <div style="color:#c9d3ea;font-size:13px;margin-top:3px">${rango}</div></td></tr></table>
 <div style="margin-top:20px;background:#1a2f5e;border:1px solid #b8913f;border-radius:16px;padding:16px 18px">
  <div style="color:#c9d3ea;font-size:13px">Ingresos de la semana</div>
  <div style="color:#fff;font-size:34px;font-weight:800;margin-top:2px">${pesos(ing)}</div>
  <div style="font-size:13px;font-weight:700;margin-top:2px">${comp}</div></div>
</td></tr>
<tr><td style="padding:22px 28px 6px;font-size:15px;line-height:1.55;color:#34446b">${saludo}</td></tr>
<tr><td style="padding:12px 22px 4px"><table role="presentation" width="100%" cellspacing="6" cellpadding="0"><tr>
 ${caja(S.nuevas_n + (S.manuales_n || 0), (S.nuevas_n + (S.manuales_n || 0)) === 1 ? "Venta nueva" : "Ventas nuevas")}${caja(S.renovaciones_n, S.renovaciones_n === 1 ? "Renovación" : "Renovaciones")}
 ${caja(nP, nP === 1 ? "Prueba nueva" : "Pruebas nuevas", "#1d4ed8")}${caja(E.compraron || 0, "Pruebas que compraron", "#8a5a00", "#fbefd3", "#8a5a00")}
</tr></table></td></tr>
<tr><td style="padding:16px 28px 4px"><div style="font-size:16px;font-weight:800;margin-bottom:10px">Día a día</div>
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>${barras}</tr><tr style="font-size:11.5px;color:#5b6478;text-align:center">${dias}</tr></table>
 <div style="font-size:12px;color:#5b6478;margin-top:8px"><span style="display:inline-block;width:10px;height:10px;background:#d9a53a;border-radius:3px"></span> Ingresos &nbsp;&nbsp; <span style="display:inline-block;width:10px;height:10px;background:#2c56b8;border-radius:3px"></span> Pruebas creadas${mejor}</div></td></tr>
<tr><td style="padding:22px 28px 4px"><div style="font-size:16px;font-weight:800;margin-bottom:6px">Ventas de la semana</div>${tVentas}</td></tr>
<tr><td style="padding:22px 28px 4px"><div style="font-size:16px;font-weight:800;margin-bottom:6px">Despachos creados en prueba gratis</div>${tPruebas}</td></tr>
${llamar ? `<tr><td style="padding:18px 28px 4px"><div style="background:#fdf6e3;border:1px solid #f0d89a;border-radius:14px;padding:14px 16px">
 <div style="font-size:14.5px;font-weight:800;color:#6b4e12">Para llamar la próxima semana</div><div style="font-size:13px;color:#6b4e12;line-height:1.6;margin-top:4px">${llamar}</div></div></td></tr>` : ""}
<tr><td style="padding:18px 28px 4px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;color:#34446b">
 <tr><td style="padding:6px 0">Despachos pagando hoy</td><td align="right"><b style="color:#0f1e3d">${S.pagando_n}</b></td></tr>
 <tr><td style="padding:6px 0;border-top:1px solid #e1e6f0">Pruebas en curso</td><td align="right" style="border-top:1px solid #e1e6f0"><b style="color:#0f1e3d">${S.en_curso_n}</b></td></tr>
 <tr><td style="padding:6px 0;border-top:1px solid #e1e6f0">Ingresos del mes hasta hoy</td><td align="right" style="border-top:1px solid #e1e6f0"><b style="color:#0f1e3d">${pesos(M.ingresos)}</b></td></tr>
 <tr><td style="padding:6px 0;border-top:1px solid #e1e6f0">Compras empezadas sin pagar</td><td align="right" style="border-top:1px solid #e1e6f0"><b style="color:#0f1e3d">${S.sin_pagar}</b></td></tr>
</table></td></tr>
<tr><td align="center" style="padding:22px 28px 26px"><a href="${SOPORTE}" style="display:inline-block;background:#d9a53a;color:#0f1e3d;text-decoration:none;font-weight:800;font-size:15px;padding:14px 26px;border-radius:14px">Ver la analítica completa en DC Soporte</a></td></tr>
<tr><td style="background:#0f1e3d;padding:16px 28px;text-align:center;color:#a9b6d6;font-size:11.5px;line-height:1.6">
 Este resumen le llega todos los viernes a las 6:00 p. m. (hora de Colombia).<br>No incluye las compras ni pruebas que usted hizo para ensayar.<br><span style="color:#e7b94a">Enviado con DC Gestión Jurídica</span></td></tr>
</table></td></tr></table></body></html>`;
  const asunto = `${prueba ? "[Prueba] " : ""}Resumen semanal: ${pesos(ing)} en ventas y ${nP} ${nP === 1 ? "prueba nueva" : "pruebas nuevas"}`;
  const texto = `Resumen semanal de ventas y pruebas gratis\n${rango}\n\nIngresos de la semana: ${pesos(ing)} (semana anterior: ${pesos(ant)})\nVentas: ${nV} · Pruebas nuevas: ${nP} · Pruebas que compraron: ${E.compraron || 0}\nDespachos pagando hoy: ${S.pagando_n} · Pruebas en curso: ${S.en_curso_n}\n\nVer la analítica completa: ${SOPORTE}\n\nEnviado con DC Gestión Jurídica`;
  return { asunto, html, texto };
}

Deno.serve(async (req) => {
  const clave = req.headers.get("x-tareas-clave") ?? "";
  const esperada = (await bd`select decrypted_secret s from vault.decrypted_secrets where name = 'tareas_diarias_clave' limit 1`)[0]?.s as string;
  if (!esperada || clave !== esperada) return json({ error: "no autorizado" }, 401);
  const prueba = new URL(req.url).searchParams.get("prueba") === "1";
  const S = (await bd`select app.analitica_ventas('{"periodo":"semana"}'::jsonb) r`)[0].r;
  const M = (await bd`select app.analitica_ventas('{"periodo":"mes"}'::jsonb) r`)[0].r;
  const semana = String(S.ahora).slice(0, 10);
  if (!prueba) {
    const ya = await bd`select 1 from public.resumenes_semanales where semana = ${semana}`;
    if (ya.length) return json({ enviado: false, nota: "ya se envió esta semana" });
  }
  const { asunto, html, texto } = armar(S, M, prueba);
  const cta = await cuentaCorreo();
  await transporte(cta).sendMail({ from: `DC Gestión Jurídica <${cta.correo}>`, to: PARA, subject: asunto, text: texto, html });
  if (!prueba) await bd`insert into public.resumenes_semanales (semana, para, datos) values (${semana}, ${PARA}, ${bd.json({ ingresos: S.ingresos, ventas: S.ventas_n, pruebas: S.pruebas_n })}) on conflict (semana) do nothing`;
  return json({ enviado: true, para: PARA, asunto });
});
