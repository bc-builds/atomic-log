/** El servidor de Atomic Log en Supabase. Esta clave es pública: solo deja llamar a lo que hay en nube/. */
const URL_NUBE = 'https://uttihavydivovuwltnds.supabase.co';
const CLAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV0dGloYXZ5ZGl2b3Z1d2x0bmRzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgwNjQzOTMsImV4cCI6MjExMzY0MDM5M30.nvPVCfjtqeqHDT1iLFe7Tyx16zWwzAs42hJ_wnXO7gA';

async function manda(ruta: string, datos: object): Promise<any> {
  const r = await fetch(URL_NUBE + ruta, { method: 'POST', headers: { apikey: CLAVE, Authorization: 'Bearer ' + CLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(datos), signal: AbortSignal.timeout(20000) });
  const t = await r.text();
  if (!r.ok) { let m = ''; try { m = JSON.parse(t).error; } catch { /* no era JSON */ } throw Error(m || 'HTTP ' + r.status); }
  return t ? JSON.parse(t) : null;
}
export const llamar = (funcion: string, datos: object) => manda('/rest/v1/rpc/' + funcion, datos);
export const steam = (usuario: string) => manda('/functions/v1/web', { que: 'steam', usuario });

let sinClave = false;   // si el servidor no tiene la clave de TMDB, no se le pregunta más hasta reabrir
export async function tmdb(direccion: string): Promise<any> {
  if (sinClave) throw Error('sin clave');
  const [ruta, busca] = direccion.slice(5).split('?'), datos = Object.fromEntries(new URLSearchParams(busca));
  try { return await manda('/functions/v1/web', { que: 'tmdb', ruta, ...datos }); }
  catch (err) { if ((err as Error).message === 'sin clave') sinClave = true; throw err; }
}
