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

export interface Consejo { obra: Obra; puntos: number; por: Ficha[]; comunes: string[]; mismoAutor: boolean }

const comparten = (a: Obra, b: Obra) => a.generos.filter(g => b.generos.includes(g));
const autor = (o: Obra) => normal(o.autor ?? '');

/** Lo que mejor encaja del catálogo, sin lo que ya tienes ni lo descartado, y sin repetir lo mismo diez veces. */
export function recomendar(fichas: Ficha[], descartes: Descarte[], { tipo, cuantas = 12 }: { tipo?: Tipo; cuantas?: number } = {}): Consejo[] {
  const g = gustos(fichas);
  if (![...g.values()].some(v => v > 0)) return [];
  const fuera = new Set([...fichas.map(clave), ...descartes.map(d => d.clave)]);
  const largo = Math.sqrt([...g.values()].reduce((s, v) => s + v * v, 0));
  const lista: Consejo[] = [];
  for (const obra of CATALOGO) {
    if (tipo && obra.tipo !== tipo) continue;
    if (fuera.has(clave(obra)) || (obra.original && fuera.has(clave({ tipo: obra.tipo, titulo: obra.original })))) continue;
    const norma = Math.sqrt(obra.generos.reduce((s, x) => s + rareza(x) ** 2, 0));
    let puntos = obra.generos.reduce((s, x) => s + (g.get(x) ?? 0) * rareza(x), 0) / (norma * largo);
    const suyos = fichas.filter(f => autor(f) && autor(f) === autor(obra));
    puntos += 0.15 * Math.max(-1, Math.min(1, suyos.reduce((s, f) => s + peso(f), 0)));
    if (puntos <= 0) continue;
    const por = fichas.filter(f => peso(f) > 0.15)
      .map(f => ({ f, v: peso(f) * (comparten(f, obra).reduce((s, x) => s + rareza(x), 0) / Math.sqrt(f.generos.length || 1) + (suyos.includes(f) ? 3 : 0)) }))
      .filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 2).map(x => x.f);
    if (!por.length) continue;
    lista.push({ obra, puntos, por, comunes: comparten(por[0], obra).sort((a, b) => rareza(b) - rareza(a)).slice(0, 3), mismoAutor: suyos.includes(por[0]) });
  }
  const sale: Consejo[] = [];
  while (sale.length < cuantas && lista.length) {
    let mejor = 0, max = -Infinity;
    lista.forEach((c, i) => {
      const iguales = sale.filter(s => s.obra.tipo === c.obra.tipo).length;
      const parecido = Math.max(0, ...sale.map(s => comparten(s.obra, c.obra).length / Math.max(s.obra.generos.length, c.obra.generos.length)));
      const v = c.puntos - 0.15 * parecido - (tipo ? 0 : 0.04 * iguales);
      if (v > max) { max = v; mejor = i; }
    });
    sale.push(...lista.splice(mejor, 1));
  }
  return sale;
}
