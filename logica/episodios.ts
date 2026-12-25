import type { Pedir } from './buscar';
import { CATALOGO } from './catalogo';
import { clave, normal, type Ficha, type Obra } from './tipos';

/** Un episodio: temporada, número, nombre y cuándo se emite (en segundos; 0 si no se sabe). */
export type Episodio = [t: number, n: number, nombre: string, sale: number];
export interface Guia { id: number; dia: number; acabada: boolean; eps: Episodio[] }
/** Lo visto, por temporadas y en tramos: { 1: '1-10', 2: '1-4,6' }. Así una serie larga no ocupa nada. */
export type Vistos = Record<string, string>;

const TRAMOS = /^\d{1,5}(-\d{1,5})?(,\d{1,5}(-\d{1,5})?)*$/;
export function leerVistos(x: unknown): Vistos | undefined {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return;
  return Object.fromEntries(Object.entries(x).filter(([t, v]) => /^\d{1,5}$/.test(t) && typeof v === 'string' && TRAMOS.test(v)));
}
export const de = (e: Episodio) => `${e[0]}x${e[1]}`;
export function abrir(v: Vistos): Set<string> {
  const s = new Set<string>();
  for (const [t, tramos] of Object.entries(v)) for (const x of tramos.split(',')) { const [a, b = a] = x.split('-').map(Number); for (let n = a; n <= b; n++) s.add(`${t}x${n}`); }
  return s;
}
export function cerrar(s: Set<string>): Vistos {
  const por = new Map<number, number[]>();
  for (const k of s) { const [t, n] = k.split('x').map(Number); por.set(t, [...por.get(t) ?? [], n]); }
  return Object.fromEntries([...por].sort((a, b) => a[0] - b[0]).map(([t, ns]) => {
    const tramos: [number, number][] = [];
    for (const n of ns.sort((a, b) => a - b)) { const u = tramos.at(-1); if (u && n === u[1] + 1) u[1] = n; else tramos.push([n, n]); }
    return [t, tramos.map(([a, b]) => a === b ? a : `${a}-${b}`).join(',')];
  }));
}

/** Sin fecha cuenta como emitido si la serie ya acabó o si alguno posterior ya ha salido. */
export function emitidos(g: Guia, ahora = Date.now() / 1000): Episodio[] {
  const ultimo = g.eps.findLastIndex(e => e[3] > 0 && e[3] <= ahora);
  return g.eps.filter((e, i) => e[3] ? e[3] <= ahora : g.acabada || i < ultimo);
}
/** Lo visto de una ficha. Si aún no has marcado nada uno a uno, sale de por dónde ibas o de cuándo la terminaste. */
export function vistosDe(f: Ficha, g: Guia): Set<string> {
  if (f.vistos) return abrir(f.vistos);
  const hasta = f.fin ? Date.parse(f.fin + 'T23:59:59') / 1000 : f.creada / 1000;
  const van = f.estado === 'terminado' ? emitidos(g, hasta) : f.temporada || f.avance ? emitidos(g).filter(([t, n]) => t < (f.temporada ?? 1) || (t === (f.temporada ?? 1) && n <= (f.avance ?? 0))) : [];
  return new Set(van.map(de));
}
export interface Cuenta { vistos: Set<string>; fuera: Episodio[]; quedan: number; siguiente?: Episodio; ultimo?: Episodio; proximo?: Episodio }
export function cuenta(f: Ficha, g: Guia, ahora = Date.now() / 1000): Cuenta {
  const vistos = vistosDe(f, g), fuera = emitidos(g, ahora), i = fuera.findLastIndex(e => vistos.has(de(e))), faltan = fuera.filter(e => !vistos.has(de(e)));
  // si te saltaste alguno a posta, el siguiente es el de después del último que has visto
  return { vistos, fuera, quedan: faltan.length, siguiente: fuera.slice(i + 1).find(e => !vistos.has(de(e))) ?? faltan[0], ultimo: fuera[i], proximo: g.eps.find(e => e[3] > ahora) };
}
/** La ficha con otros episodios vistos. Lo demás (en curso, terminada, por dónde vas) va detrás. */
export function conVistos(f: Ficha, g: Guia, vistos: Set<string>, ahora = Date.now() / 1000): Ficha {
  const nueva: Ficha = { ...f, vistos: cerrar(vistos) }, c = cuenta(nueva, g, ahora);
  nueva.temporada = c.ultimo?.[0];
  nueva.avance = c.ultimo?.[1];
  if (!c.quedan && c.fuera.length && g.acabada) nueva.estado = 'terminado';
  else if (c.quedan && c.ultimo && f.estado !== 'curso') nueva.estado = 'curso';
  else if (!c.quedan && c.ultimo && f.estado !== 'terminado') nueva.estado = 'curso';   // al día, pero saldrán más
  if (nueva.estado === 'curso') nueva.fin = undefined;
  return nueva;
}

/** La serie en TVmaze. Si ninguna se llama igual, devuelve las candidatas para que elijas tú. */
export async function encontrarSerie(o: Obra & { original?: string }, pedir: Pedir): Promise<number | { id: number; titulo: string; anio?: number }[]> {
  const original = o.original ?? CATALOGO.find(c => clave(c) === clave(o))?.original;
  const dudas = new Map<number, { id: number; titulo: string; anio?: number }>();
  const mirar = async (t: string) => {
    const r = (await pedir(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(t)}`)).map(({ show: s }: any) => ({ id: s.id, titulo: s.name, anio: Number(s.premiered?.slice(0, 4)) || undefined }));
    for (const x of r) dudas.set(x.id, x);
    const cabe = r.filter((x: any) => !o.anio || !x.anio || Math.abs(x.anio - o.anio) <= 1);
    // busca también por los otros nombres de cada serie: si solo sale una y es de ese año, es esa
    return (cabe.find((x: any) => normal(x.titulo) === normal(t)) ?? (r.length === 1 && o.anio ? cabe[0] : undefined))?.id as number | undefined;
  };
  for (const t of new Set([original, o.titulo].filter(x => x !== undefined))) { const id = await mirar(t); if (id) return id; }
  const tm = await pedir(`tmdb:search/tv?texto=${encodeURIComponent(o.titulo)}`).catch(() => null);   // TMDB sabe cómo se llama de verdad
  const suya = tm?.results.find((x: any) => normal(x.name) === normal(o.titulo) && (!o.anio || Math.abs(Number(x.first_air_date?.slice(0, 4)) - o.anio) <= 1));
  if (suya && normal(suya.original_name) !== normal(o.titulo)) { const id = await mirar(suya.original_name); if (id) return id; }
  return [...dudas.values()].slice(0, 6);
}
export async function traerGuia(id: number, pedir: Pedir): Promise<Guia> {
  const s = await pedir(`https://api.tvmaze.com/shows/${id}?embed=episodes`);
  return { id, dia: Math.floor(Date.now() / 864e5), acabada: s.status === 'Ended',
    eps: s._embedded.episodes.filter((e: any) => e.number).map((e: any): Episodio => [e.season, e.number, e.name ?? '', Math.floor(Date.parse(e.airstamp ?? e.airdate) / 1000) || 0]) };
}
