// web-contador · recibe los eventos anónimos de dcgestionjuridica.com (visitas, clics, hasta dónde bajan).
// Sin cookies ni datos personales. La página manda texto JSON con navigator.sendBeacon o fetch keepalive.
const PERMITIDOS = ['https://dcgestionjuridica.com', 'https://www.dcgestionjuridica.com'];
const URL_SB = Deno.env.get('SUPABASE_URL')!;
const LLAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ROBOT = /bot|crawl|spider|slurp|headless|lighthouse|pingdom|curl|wget|python|axios|node-fetch/i;

function cors(origen: string | null) {
  return {
    'Access-Control-Allow-Origin': origen && PERMITIDOS.includes(origen) ? origen : PERMITIDOS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Vary': 'Origin',
  };
}

Deno.serve(async (req) => {
  const origen = req.headers.get('origin');
  const h = cors(origen);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: h });
  // Solo cuenta lo que llega desde la página; lo demás se ignora en silencio.
  if (!origen || !PERMITIDOS.includes(origen) || ROBOT.test(req.headers.get('user-agent') || '')) return new Response(null, { status: 204, headers: h });
  try {
    const texto = await req.text();
    if (texto.length > 4000) return new Response(null, { status: 204, headers: h });
    const datos = JSON.parse(texto);
    const lista = Array.isArray(datos) ? datos.slice(0, 10) : [datos];
    for (const d of lista) {
      if (!d || typeof d !== 'object') continue;
      await fetch(`${URL_SB}/rest/v1/rpc/web_registrar_transaccional`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: LLAVE, Authorization: `Bearer ${LLAVE}` },
        body: JSON.stringify({ datos: d }),
      });
    }
  } catch (_) { /* nunca molesta a la página */ }
  return new Response(null, { status: 204, headers: h });
});
