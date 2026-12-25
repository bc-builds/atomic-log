import { de, vistosDe, type Episodio, type Guia } from './episodios';
import type { Ficha } from './tipos';

/** Lo que sale de una serie en un día. Si sueltan la temporada entera, va todo junto. */
export interface Salida { ficha: Ficha; dia: string; eps: Episodio[]; vistos: number }

const dos = (n: number) => String(n).padStart(2, '0');
/** El día en tu zona: lo que se emite de noche en América aquí es ya mañana. */
export const diaDe = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const fechaDe = (dia: string) => { const [a, m, d] = dia.split('-').map(Number); return new Date(a, m - 1, d ?? 1); };
export const otroMes = (mes: string, n: number) => { const [a, m] = mes.split('-').map(Number); return diaDe(new Date(a, m - 1 + n, 1)).slice(0, 7); };

/** Todo lo que tiene fecha a partir de un día, en orden. Lo que abandonaste no sale. */
export function salidas(fichas: Ficha[], guiaDe: (f: Ficha) => Guia | undefined, desde: string): Salida[] {
  const inicio = fechaDe(desde).getTime() / 1000;
  return fichas.flatMap(ficha => {
    const g = ficha.estado === 'abandonado' ? undefined : guiaDe(ficha), eps = g?.eps.filter(x => x[3] >= inicio) ?? [];
    if (!g || !eps.length) return [];
    const vistos = vistosDe(ficha, g), por = new Map<string, Episodio[]>();
    for (const x of eps) { const d = diaDe(new Date(x[3] * 1000)); por.set(d, [...por.get(d) ?? [], x]); }
    return [...por].map(([dia, eps]) => ({ ficha, dia, eps, vistos: eps.filter(x => vistos.has(de(x))).length }));
  }).sort((a, b) => a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : a.ficha.titulo.localeCompare(b.ficha.titulo, 'es'));
}
/** Las casillas de un mes, de lunes a domingo; null son los huecos de antes del día 1. */
export function casillas(mes: string): (string | null)[] {
  const uno = fechaDe(mes), cuantos = new Date(uno.getFullYear(), uno.getMonth() + 1, 0).getDate();
  return [...Array<null>((uno.getDay() + 6) % 7).fill(null), ...Array.from({ length: cuantos }, (_, i) => `${mes}-${dos(i + 1)}`)];
}
/** «T3 · E4 · Nombre», «T3 · E1 a E8» o, si se mezclan temporadas, cuántos son. */
export function cuales(eps: Episodio[]): string {
  const a = eps[0], b = eps.at(-1)!;
  if (eps.length === 1) return `T${a[0]} · E${a[1]}${a[2] ? ` · ${a[2]}` : ''}`;
  return a[0] === b[0] && b[1] - a[1] === eps.length - 1 ? `T${a[0]} · E${a[1]} a E${b[1]}` : `${eps.length} episodios`;
}
