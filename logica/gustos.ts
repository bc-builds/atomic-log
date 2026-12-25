import { CATALOGO } from './catalogo';
import { clave, normal, type Descarte, type Ficha, type Obra, type Tipo } from './tipos';

/** Cuánto dice una ficha de tus gustos: de -1 (la odias) a 1,3 (un diez). */
export function peso(f: Ficha): number {
  if (f.nota) return f.nota >= 6 ? 0.2 + (f.nota - 6) * 0.275 : (f.nota - 6) / 5;
  return { terminado: 0.4, curso: 0.4, pendiente: 0.15, abandonado: -0.5 }[f.estado];
}

// un género raro (metroidvania) dice más que uno que lleva medio catálogo (drama)
const veces = new Map<string, number>();
for (const o of CATALOGO) for (const g of o.generos) veces.set(g, (veces.get(g) ?? 0) + 1);
const rareza = (g: string) => Math.log(1 + CATALOGO.length / (1 + (veces.get(g) ?? 0)));

export function gustos(fichas: Ficha[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const f of fichas) {
    const norma = Math.sqrt(f.generos.length) || 1;
    for (const g of f.generos) m.set(g, (m.get(g) ?? 0) + peso(f) * rareza(g) / norma);
  }
  return m;
}

/** Si puedes verlo ya en tus plataformas. Sin respuesta: no se sabe, o no es de ver. */
export type AMano = (o: Obra) => boolean | undefined;
export interface Consejo { obra: Obra; puntos: number; por: Ficha[]; comunes: string[]; mismoAutor: boolean; vecina?: boolean }
/** Algo de fuera del catálogo: TMDB dice que gusta a quien le gustan las obras de `de` (sus claves). */
export interface Vecina { obra: Obra & { original?: string }; de: string[] }

/** De -1 a 1: cuánto se parecen los géneros de algo a lo que te va. */
export function afinidad(o: Obra, g: Map<string, number>): number {
  const largo = Math.sqrt([...g.values()].reduce((s, v) => s + v * v, 0)), norma = Math.sqrt(o.generos.reduce((s, x) => s + rareza(x) ** 2, 0));
  return largo && norma ? o.generos.reduce((s, x) => s + (g.get(x) ?? 0) * rareza(x), 0) / (norma * largo) : 0;
}

const comparten = (a: Obra, b: Obra) => a.generos.filter(g => b.generos.includes(g));
const autor = (o: Obra) => normal(o.autor ?? '');

/** Lo que mejor encaja del catálogo y de TMDB, sin lo que ya tienes ni lo descartado, y sin repetir lo mismo diez veces. */
export function recomendar(fichas: Ficha[], descartes: Descarte[], { tipo, cuantas = 12, vecinas = [], aMano }: { tipo?: Tipo; cuantas?: number; vecinas?: Vecina[]; aMano?: AMano } = {}): Consejo[] {
  const g = gustos(fichas);
  if (![...g.values()].some(v => v > 0)) return [];
  const fuera = new Set([...fichas.map(clave), ...descartes.filter(d => !d.borrada).map(d => d.clave)]);
  const lista: Consejo[] = [];
  const deFuera = new Map(vecinas.map(v => [clave(v.obra), v]));
  const delCatalogo = new Set(CATALOGO.map(clave));
  for (const obra of [...CATALOGO, ...vecinas.map(v => v.obra).filter(o => !delCatalogo.has(clave(o)))]) {
    if (tipo && obra.tipo !== tipo) continue;
    if (fuera.has(clave(obra)) || (obra.original && fuera.has(clave({ tipo: obra.tipo, titulo: obra.original })))) continue;
    let puntos = afinidad(obra, g);
    const semillas = fichas.filter(f => peso(f) > 0 && deFuera.get(clave(obra))?.de.includes(clave(f)));
    puntos += Math.min(0.4, semillas.reduce((s, f) => s + 0.2 * peso(f), 0));
    const suyos = fichas.filter(f => autor(f) && autor(f) === autor(obra));
    puntos += 0.15 * Math.max(-1, Math.min(1, suyos.reduce((s, f) => s + peso(f), 0)));
    if (puntos <= 0) continue;
    const ya = aMano?.(obra);
    if (ya !== undefined) puntos += ya ? 0.3 : -0.1;
    const por = fichas.filter(f => peso(f) > 0.15)
      .map(f => ({ f, v: peso(f) * (comparten(f, obra).reduce((s, x) => s + rareza(x), 0) / Math.sqrt(f.generos.length || 1) + (suyos.includes(f) ? 3 : 0) + (semillas.includes(f) ? 6 : 0)) }))
      .filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 2).map(x => x.f);
    if (!por.length) continue;
    lista.push({ obra, puntos, por, comunes: comparten(por[0], obra).sort((a, b) => rareza(b) - rareza(a)).slice(0, 3), mismoAutor: suyos.includes(por[0]), vecina: semillas.includes(por[0]) });
  }
  const sale: Consejo[] = [], tope = Math.ceil(cuantas / 3);   // mezclado, ningún tipo tapa a los demás mientras quede de otro
  while (sale.length < cuantas && lista.length) {
    let mejor = 0, max = -Infinity;
    lista.forEach((c, i) => {
      const iguales = sale.filter(s => s.obra.tipo === c.obra.tipo).length;
      const parecido = Math.max(0, ...sale.map(s => comparten(s.obra, c.obra).length / Math.max(s.obra.generos.length, c.obra.generos.length)));
      const v = c.puntos - 0.15 * parecido - (tipo ? 0 : 0.04 * iguales + (iguales >= tope ? 9 : 0));
      if (v > max) { max = v; mejor = i; }
    });
    sale.push(...lista.splice(mejor, 1));
  }
  return sale;
}
