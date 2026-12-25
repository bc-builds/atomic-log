import type { Pedir } from './buscar';
import { idTmdb } from './tmdb';
import { clave, type Obra } from './tipos';

export const PAISES = ['ES', 'AD', 'AR', 'BO', 'CL', 'CO', 'CR', 'DO', 'EC', 'GT', 'HN', 'MX', 'PA', 'PE', 'PY', 'SV', 'UY', 'VE', 'US', 'GB', 'IE', 'FR', 'BE', 'CH', 'IT', 'PT', 'BR', 'DE', 'AT', 'NL', 'SE', 'NO', 'DK', 'FI', 'PL', 'CA', 'AU', 'JP'];
/** `incluido`: con la suscripción, gratis o con anuncios. `id` a 0: TMDB no la tiene. */
export interface Donde { id: number; dia: number; incluido: string[]; alquiler: string[]; compra: string[] }

const CORTO: Record<string, string> = { 'Amazon Prime Video': 'Prime Video', 'Amazon Video': 'Amazon', 'Apple TV Store': 'Apple TV', 'Google Play Movies': 'Google Play' };
/** La misma plataforma viene varias veces (con anuncios, como canal de otra, con un paquete): sale una. */
export function limpios(xs: { provider_name: string }[] = []): string[] {
  const canal = / (Amazon|Apple TV) Channel$/, nombres = xs.map(x => x.provider_name.trim().replace(/ (Standard |Basic )?with Ads$/i, '').replace(/^(Movistar Plus\+) .*/, '$1'));
  const solos = nombres.filter(n => !canal.test(n));
  const canales = nombres.filter(n => canal.test(n)).map(n => [n.replace(canal, '').trim(), n.includes('Amazon Channel') ? 'Prime Video' : 'Apple TV']).filter(([n]) => !solos.includes(n)).map(([n, en]) => `${n} (canal de ${en})`);
  const todos = [...new Set([...solos, ...canales])];
  return todos.filter(n => !todos.some(m => m !== n && n.startsWith(m + ' '))).map(n => CORTO[n] ?? n);
}
export const llaveDonde = (o: Obra) => `${clave(o)}|${o.anio ?? ''}`;

export async function mirarDonde(o: Obra & { original?: string }, pais: string, pedir: Pedir, id?: number): Promise<Donde> {
  id ||= await idTmdb(o, pedir);
  const r = id ? await pedir(`tmdb:${o.tipo === 'peli' ? 'movie' : 'tv'}/${id}/watch/providers?pais=${pais}`) : {};
  return { id, dia: Math.floor(Date.now() / 864e5), incluido: limpios([...r.flatrate ?? [], ...r.free ?? [], ...r.ads ?? []]), alquiler: limpios(r.rent), compra: limpios(r.buy) };
}

const lista = (xs: string[], tope: number) => xs.slice(0, tope).join(', ') + (xs.length > tope ? ` y ${xs.length - tope} más` : '');
/** En una línea, lo que más interesa. */
export function resumen(d: Donde): string {
  if (!d.id) return 'Sin datos de dónde verla';
  return d.incluido.length ? `En ${lista(d.incluido, 3)}` : d.alquiler.length ? `De alquiler: ${lista(d.alquiler, 2)}` : d.compra.length ? `De compra: ${lista(d.compra, 2)}` : 'Ahora en ninguna plataforma';
}
