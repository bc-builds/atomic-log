import type { Pedir } from './buscar';
import { idTmdb } from './tmdb';
import { clave, type Obra } from './tipos';

export const PAISES = ['ES', 'AD', 'AR', 'BO', 'CL', 'CO', 'CR', 'DO', 'EC', 'GT', 'HN', 'MX', 'PA', 'PE', 'PY', 'SV', 'UY', 'VE', 'US', 'GB', 'IE', 'FR', 'BE', 'CH', 'IT', 'PT', 'BR', 'DE', 'AT', 'NL', 'SE', 'NO', 'DK', 'FI', 'PL', 'CA', 'AU', 'JP'];
/** `incluido`: con la suscripción, gratis o con anuncios. `id` a 0: TMDB no la tiene. */
export interface Donde { id: number; dia: number; incluido: string[]; alquiler: string[]; compra: string[] }

/** Cada plataforma tiene varios nombres (con anuncios, premium, con «Plus» o con «+»): se queda en uno. */
const NOMBRES: [RegExp, string][] = [[/ (Standard |Basic )?with Ads$/i, ''], [/^(Movistar Plus\+) .*/, '$1'], [/^Paramount( Plus|\+).*/, 'Paramount+'], [/^Peacock .*/, 'Peacock'], [/^Sky Showtime$/, 'SkyShowtime'],
  [/^(Disney|MGM|AMC|Acontra|Lionsgate|Discovery) Plus$/, '$1+'], [/^vix\b.*/i, 'ViX'], [/^Atres ?player$/i, 'Atresplayer'], [/^rtve$/i, 'RTVE Play'], [/^AcornTV$/, 'Acorn TV'], [/^CuriosityStream$/, 'Curiosity Stream'], [/^Discovery \+$/, 'Discovery+'], [/^Britbox$/, 'BritBox'],
  [/^Amazon Prime Video$/, 'Prime Video'], [/^Amazon Video$/, 'Amazon'], [/^Apple TV Store$/, 'Apple TV'], [/^Google Play Movies$/, 'Google Play']];
const limpio = (n: string) => NOMBRES.reduce((t, [de, a]) => t.replace(de, a), n.trim());
const CANAL = / (Amazon|Apple TV|Roku Premium) Channel$/i, EN: Record<string, string> = { amazon: 'Prime Video', 'apple tv': 'Apple TV', 'roku premium': 'Roku' };
type Una = { provider_name: string };
/** La misma plataforma viene varias veces (con anuncios, como canal de otra, con un paquete): sale una. */
export function limpios(xs: Una[] = []): string[] {
  const nombres = xs.map(x => x.provider_name.trim()), solos = nombres.filter(n => !CANAL.test(n)).map(limpio);
  const canales = nombres.filter(n => CANAL.test(n)).map(n => [limpio(n.replace(CANAL, '')), EN[n.match(CANAL)![1].toLowerCase()]]).filter(([n]) => !solos.includes(n)).map(([n, en]) => `${n} (canal de ${en})`);
  const todos = [...new Set([...solos, ...canales])];
  return todos.filter(n => !todos.some(m => m !== n && n.startsWith(m + ' ')));
}
/** «MGM+ (canal de Prime Video)» y «MGM+» son lo mismo a la hora de decir si la pagas. */
export const pelada = (n: string) => n.replace(/ \(canal de .*\)$/, '');
export const tuyas = (d: Donde, mias: Set<string>) => d.incluido.filter(n => mias.has(pelada(n)));

const TIENDAS = /^(Amazon Video|Apple TV Store|Google Play Movies|Rakuten TV|Fandango at Home|Microsoft Store|JustWatch TV.*)$/i;   // aquí se paga por peli
/** Las plataformas de un país para elegir las tuyas, las más conocidas primero. */
export async function plataformas(pais: string, pedir: Pedir): Promise<string[]> {
  const xs = (await Promise.all(['tv', 'movie'].map(t => pedir(`tmdb:watch/providers/${t}?pais=${pais}`)))).flat() as (Una & { orden: number })[];
  const buenas = xs.filter(x => !TIENDAS.test(x.provider_name.trim())).sort((a, b) => a.orden - b.orden).map(x => x.provider_name.trim());
  return [...new Set([...buenas.filter(n => !CANAL.test(n)), ...buenas.filter(n => CANAL.test(n)).map(n => n.replace(CANAL, ''))].map(limpio))];
}
export const llaveDonde = (o: Obra) => `${clave(o)}|${o.anio ?? ''}`;

export async function mirarDonde(o: Obra & { original?: string }, pais: string, pedir: Pedir, id?: number): Promise<Donde> {
  id ||= await idTmdb(o, pedir);
  const r = id ? await pedir(`tmdb:${o.tipo === 'peli' ? 'movie' : 'tv'}/${id}/watch/providers?pais=${pais}`) : {};
  return { id, dia: Math.floor(Date.now() / 864e5), incluido: limpios([...r.flatrate ?? [], ...r.free ?? [], ...r.ads ?? []]), alquiler: limpios(r.rent), compra: limpios(r.buy) };
}

const lista = (xs: string[], tope: number) => xs.slice(0, tope).join(', ') + (xs.length > tope ? ` y ${xs.length - tope} más` : '');
/** En una línea, lo que más interesa. */
export function resumen(d: Donde, mias = new Set<string>()): string {
  if (!d.id) return 'Sin datos de dónde verla';
  const ya = tuyas(d, mias);
  if (ya.length) return `La tienes en ${lista(ya, 3)}`;
  return d.incluido.length ? `En ${lista(d.incluido, 3)}` : d.alquiler.length ? `De alquiler: ${lista(d.alquiler, 2)}` : d.compra.length ? `De compra: ${lista(d.compra, 2)}` : 'Ahora en ninguna plataforma';
}
