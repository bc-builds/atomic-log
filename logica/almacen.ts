import { leerVistos } from './episodios';
import { clave, ESTADOS, TIPOS, type Datos, type Descarte, type Ficha, type Obra } from './tipos';

export const vacio = (): Datos => ({ version: 1, fichas: [], descartes: [] });
export const vivas = (d: Datos) => d.fichas.filter(f => !f.borrada);
export const descartes = (d: Datos) => d.descartes.filter(x => !x.borrada);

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
    vistos: leerVistos(x.vistos), tvmaze: num(x.tvmaze), tmdb: num(x.tmdb),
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

const plano = (x: object) => JSON.stringify(Object.entries(x).filter(([, v]) => v !== undefined && v !== '').sort(([a], [b]) => a < b ? -1 : 1));
const todo = (d: Datos) => [...d.fichas, ...d.descartes].map(plano).sort().join();
export const igual = (a: Datos, b: Datos) => todo(a) === todo(b);

/** Una app sin actualizar (hasta la 0.2.6) devuelve las series sin los episodios: que no se pierdan. */
function conserva<T>(gana: T, pierde: T): T {
  const falta = Object.fromEntries((['vistos', 'tvmaze', 'tmdb'] as const).filter(c => (gana as any)[c] === undefined && (pierde as any)[c] !== undefined).map(c => [c, (pierde as any)[c]]));
  return Object.keys(falta).length ? { ...gana, ...falta } : gana;
}

/** Junta dos copias (PC y móvil): de cada ficha se queda la tocada más tarde. Da lo mismo en qué orden se junten. */
export function juntar(a: Datos, b: Datos): Datos {
  const une = <T extends { mod: number }>(xs: T[], id: (x: T) => string) => {
    const m = new Map<string, T>();
    for (const x of xs) { const y = m.get(id(x)); m.set(id(x), !y ? x : x.mod > y.mod || (x.mod === y.mod && plano(x) > plano(y)) ? conserva(x, y) : conserva(y, x)); }
    return [...m.values()];
  };
  return { version: 1, fichas: sinRepetir(une([...a.fichas, ...b.fichas], f => f.id)), descartes: une<Descarte>([...a.descartes, ...b.descartes], d => d.clave) };
}

export const mismaObra = (a: Obra, b: Obra) => clave(a) === clave(b) && (!a.anio || !b.anio || Math.abs(a.anio - b.anio) <= 1);
/** Lo mismo apuntado en dos aparatos queda en una ficha: la última tocada, con lo que le falte de la otra. */
function sinRepetir(fichas: Ficha[]): Ficha[] {
  const salen: Ficha[] = [], vistas = new Map<string, number[]>();
  for (const f of [...fichas].sort((x, y) => y.mod - x.mod || (x.id < y.id ? -1 : 1))) {
    const k = clave(f), i = f.borrada ? undefined : vistas.get(k)?.find(n => mismaObra(salen[n], f));
    if (i === undefined) {
      if (!f.borrada) vistas.set(k, [...vistas.get(k) ?? [], salen.length]);
      salen.push(f);
      continue;
    }
    const g = salen[i], falta: Partial<Ficha> = {};
    for (const c of ['anio', 'autor', 'portada', 'nota', 'comentario', 'inicio', 'fin', 'vistos', 'tvmaze', 'tmdb'] as const) if (!g[c] && f[c]) (falta as any)[c] = f[c];
    if (!g.generos.length && f.generos.length) falta.generos = f.generos;
    if (Object.keys(falta).length) salen[i] = { ...g, ...falta, mod: g.mod + 1 };
    salen.push({ ...f, borrada: true, mod: f.mod + 1 });
  }
  return salen;
}
