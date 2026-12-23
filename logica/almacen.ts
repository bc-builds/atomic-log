import { ESTADOS, TIPOS, type Datos, type Descarte, type Ficha } from './tipos';

export const vacio = (): Datos => ({ version: 1, fichas: [], descartes: [] });
export const vivas = (d: Datos) => d.fichas.filter(f => !f.borrada);

const texto = (v: unknown) => typeof v === 'string' && v ? v : undefined;
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined;
const dia = (v: unknown) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : undefined;

function ficha(x: any): Ficha | null {
  if (!x || !texto(x.id) || !texto(x.titulo) || !TIPOS.includes(x.tipo) || !ESTADOS.includes(x.estado)) return null;
  const nota = num(x.nota);
  return { id: x.id, tipo: x.tipo, titulo: x.titulo, estado: x.estado, anio: num(x.anio), autor: texto(x.autor),
    generos: Array.isArray(x.generos) ? x.generos.filter((g: unknown) => typeof g === 'string') : [],
    portada: /^https:\/\//.test(x.portada ?? '') ? x.portada : undefined,
    nota: nota && nota <= 10 ? nota : undefined, temporada: num(x.temporada), avance: num(x.avance), total: num(x.total),
    comentario: texto(x.comentario), inicio: dia(x.inicio), fin: dia(x.fin),
    creada: num(x.creada) ?? 0, mod: num(x.mod) ?? 0, ...(x.borrada === true && { borrada: true }) };
}

/** Lee una copia. Si el archivo no es nuestro, falla en vez de dejarte la lista vacía. */
export function leer(json: string): Datos {
  const x = JSON.parse(json);
  if (x?.version !== 1 || !Array.isArray(x.fichas)) throw Error('Ese archivo no es una copia de Atomic Log');
  return { version: 1, fichas: x.fichas.map(ficha).filter((f: Ficha | null) => f !== null),
    descartes: (Array.isArray(x.descartes) ? x.descartes : []).filter((d: any) => texto(d?.clave) && num(d?.mod) !== undefined) };
}

/** Junta dos copias (PC y móvil): de cada ficha se queda la tocada más tarde. */
export function juntar(a: Datos, b: Datos): Datos {
  const une = <T extends { mod: number }>(xs: T[], id: (x: T) => string) => {
    const m = new Map<string, T>();
    for (const x of xs) { const y = m.get(id(x)); if (!y || x.mod > y.mod) m.set(id(x), x); }
    return [...m.values()];
  };
  return { version: 1, fichas: une([...a.fichas, ...b.fichas], f => f.id), descartes: une<Descarte>([...a.descartes, ...b.descartes], d => d.clave) };
}
