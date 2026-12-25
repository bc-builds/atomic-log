import { afinidad, gustos, type AMano } from './gustos';
import type { Ficha, Tipo } from './tipos';

export const RATOS = [['corto', 'Un ratito'], ['medio', 'Un par de horas'], ['largo', 'Toda la tarde']] as const;
export const GANAS = [['', 'Me da igual'], ['ligero', 'Algo ligero'], ['intenso', 'Algo intenso'], ['pensar', 'Darle al coco']] as const;
export type Rato = typeof RATOS[number][0];
export type Ganas = typeof GANAS[number][0];

const CABE: Record<Rato, Record<Tipo, number>> = { corto: { serie: 1, libro: 1, juego: 0.4, peli: 0 }, medio: { peli: 1, serie: 0.8, libro: 0.7, juego: 0.8 }, largo: { juego: 1, peli: 0.7, serie: 0.8, libro: 0.8 } };
const PIDE: Record<Exclude<Ganas, ''>, string[]> = {
  ligero: ['comedia', 'romance', 'familiar', 'animación', 'aventura', 'plataformas', 'música', 'deporte', 'carreras', 'simulación'],
  intenso: ['terror', 'suspense', 'acción', 'crimen', 'bélico', 'soulslike', 'disparos', 'supervivencia', 'psicológico', 'lucha'],
  pensar: ['misterio', 'filosofía', 'ciencia ficción', 'puzle', 'estrategia', 'ensayo', 'documental', 'política', 'distopía', 'narrativo'] };

/** De lo pendiente y lo que tienes a medias, algo para hoy. Al azar, pero lo que mejor encaja tiene más papeletas. */
export function elegir(fichas: Ficha[], { rato, ganas, tipo }: { rato: Rato; ganas: Ganas; tipo?: Tipo | '' }, vistas: Set<string>, azar = Math.random, aMano: AMano = () => undefined): Ficha | null {
  const g = gustos(fichas);
  const caben = fichas.filter(f => (f.estado === 'pendiente' || f.estado === 'curso') && (!tipo || f.tipo === tipo) && !vistas.has(f.id) && (CABE[rato][f.tipo] > 0 || tipo));
  const pide = (f: Ficha) => ganas ? f.generos.filter(x => PIDE[ganas].includes(x)).length : 0;
  const van = caben.some(pide) ? caben.filter(pide) : caben;   // si nada va con esas ganas, mejor algo que nada
  const papeletas = van.map(f => (0.2 + CABE[rato][f.tipo]) * (1 + pide(f)) * (1.2 + Math.max(-1, afinidad(f, g))) * (f.estado === 'curso' ? 1.3 : 1) * ({ true: 3, false: 0.15 }[String(aMano(f))] ?? 1));   // lo que ya pagas, por delante
  let n = azar() * papeletas.reduce((a, b) => a + b, 0);
  for (let i = 0; i < van.length; i++) if ((n -= papeletas[i]) <= 0) return van[i];
  return van.at(-1) ?? null;
}
export const encaja = (f: Ficha, ganas: Ganas) => ganas ? f.generos.filter(x => PIDE[ganas].includes(x)) : [];
