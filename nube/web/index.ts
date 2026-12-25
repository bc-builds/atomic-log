// Guarda las claves de TMDB y Steam fuera de la app, que es pública. Solo deja pasar lo que la app necesita.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const di = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const RUTAS = /^(search\/(movie|tv)|(movie|tv)\/\d{1,9}\/(recommendations|watch\/providers)|watch\/providers\/(movie|tv))$/;

async function json(url: string, headers: Record<string, string> = {}) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
  if (!r.ok) { await r.body?.cancel(); throw new Error(String(r.status)); }
  return r.json();
}

async function tmdb(x: any) {
  const clave = Deno.env.get('TMDB_CLAVE')?.trim();
  if (!clave) return di({ error: 'sin clave' }, 503);
  if (!RUTAS.test(x.ruta)) return di({ error: 'ruta' }, 400);
  const u = new URL('https://api.themoviedb.org/3/' + x.ruta), todas = x.ruta.startsWith('watch/');
  u.searchParams.set('language', 'es-ES');
  if (x.texto) u.searchParams.set('query', String(x.texto).slice(0, 200));
  if (todas) u.searchParams.set('watch_region', String(x.pais).slice(0, 2));
  // vale tanto la clave corta (v3) como el token largo (v4)
  if (clave.length <= 60) u.searchParams.set('api_key', clave);
  const r = await json(u.href, clave.length > 60 ? { Authorization: 'Bearer ' + clave } : {});
  // las plataformas de un país, con su orden allí
  if (todas) return di((r.results ?? []).map((p: any) => ({ provider_name: p.provider_name, orden: p.display_priorities?.[String(x.pais)] ?? 999 })));
  // dónde verlo viene con todos los países: solo va el tuyo
  return di(x.ruta.endsWith('/providers') ? r.results?.[String(x.pais)] ?? {} : r);
}

async function steam(x: any) {
  const clave = Deno.env.get('STEAM_CLAVE')?.trim();
  if (!clave) return di({ error: 'sin clave' }, 503);
  const API = 'https://api.steampowered.com/', m = String(x.usuario ?? '').trim().match(/^(?:https?:\/\/)?(?:steamcommunity\.com\/(?:id|profiles)\/)?([\w-]{2,64})\/?$/);
  if (!m) return di({ error: 'usuario' }, 404);
  let id = m[1];
  if (!/^\d{17}$/.test(id)) {
    const r = await json(`${API}ISteamUser/ResolveVanityURL/v1/?key=${clave}&vanityurl=${encodeURIComponent(id)}`);
    if (!r.response?.steamid) return di({ error: 'usuario' }, 404);
    id = r.response.steamid;
  }
  const r = await json(`${API}IPlayerService/GetOwnedGames/v1/?key=${clave}&steamid=${id}&include_appinfo=true&include_played_free_games=true`);
  if (!r.response?.games) return di({ error: 'privado' }, 403);
  return di({ juegos: r.response.games.map((g: any) => ({ id: g.appid, nombre: g.name, minutos: g.playtime_forever ?? 0, recientes: g.playtime_2weeks ?? 0 })) });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return di({ error: 'metodo' }, 405);
  try {
    const x = await req.json();
    return x.que === 'tmdb' ? await tmdb(x) : x.que === 'steam' ? await steam(x) : di({ error: 'que' }, 400);
  } catch (e) {
    // sin detalles: la dirección que falla lleva la clave dentro
    return di({ error: 'fallo', codigo: /^\d{3}$/.test((e as Error).message) ? Number((e as Error).message) : 0 }, 502);
  }
});
