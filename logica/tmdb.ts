import type { Pedir } from './buscar';
import { peso, type Vecina } from './gustos';
import { CATALOGO } from './catalogo';
import { clave, normal, type Ficha, type Obra } from './tipos';

const GENERO: Record<number, string[]> = { 28: ['acción'], 12: ['aventura'], 16: ['animación'], 35: ['comedia'], 80: ['crimen'], 99: ['documental'], 18: ['drama'], 10751: ['familiar'], 14: ['fantasía'],
  36: ['histórico'], 27: ['terror'], 10402: ['música'], 9648: ['misterio'], 10749: ['romance'], 878: ['ciencia ficción'], 53: ['suspense'], 10752: ['bélico'], 37: ['western'],
  10759: ['acción', 'aventura'], 10762: ['familiar'], 10765: ['ciencia ficción', 'fantasía'], 10766: ['drama'], 10768: ['bélico', 'política'] };

export function deTmdb(x: any, tipo: 'peli' | 'serie'): Obra & { original?: string } {
  const titulo = x.title ?? x.name, original = x.original_title ?? x.original_name, ids: number[] = x.genre_ids ?? [];
  const generos = [...new Set([...ids.flatMap(g => GENERO[g] ?? []), ...(x.original_language === 'ja' && ids.includes(16) ? ['anime'] : [])])];
  return { tipo, tmdb: x.id, titulo, ...(original && original !== titulo && { original }), anio: Number((x.release_date ?? x.first_air_date)?.slice(0, 4)) || undefined, generos,
    portada: x.poster_path ? 'https://image.tmdb.org/t/p/w342' + x.poster_path : undefined };
}

/** «Old Boy» y «Oldboy», «Hunter × Hunter» y «Hunter x Hunter» son lo mismo. */
const junto = (t: string) => normal(t.replace(/×/g, 'x')).replace(/ /g, '');
/** Cuál es en TMDB, o 0 si no la tiene. Entre dos que se llaman igual manda el año. */
export async function idTmdb(o: Obra & { original?: string }, pedir: Pedir): Promise<number> {
  if (o.tmdb) return o.tmdb;
  const tipo = o.tipo as 'peli' | 'serie', original = o.original ?? CATALOGO.find(c => clave(c) === clave(o))?.original;
  const cerca = (x: Obra, n = 1) => !o.anio || !x.anio || Math.abs(o.anio - x.anio) <= n;
  for (const t of new Set([o.titulo, original].filter(x => x !== undefined))) {
    const xs = (await pedir(`tmdb:search/${tipo === 'peli' ? 'movie' : 'tv'}?texto=${encodeURIComponent(t)}`)).results.map((x: any) => ({ ...deTmdb(x, tipo), votos: x.vote_count ?? 0 })) as (Obra & { original?: string; votos: number })[];
    const mios = [o.titulo, original].filter(x => x !== undefined).map(junto), suyos = (x: typeof xs[0]) => [x.titulo, x.original].filter(y => y !== undefined).map(junto).filter(Boolean);
    // el año baila de una web a otra: entre las cercanas pesa el año justo, pero gana la conocida
    const peso = (x: typeof xs[0]) => (x.votos + 1) * (cerca(x, 0) ? 20 : 1);
    const va = xs.filter(x => cerca(x) && suyos(x).some(y => mios.includes(y))).sort((a, b) => peso(b) - peso(a))[0]
      ?? (o.anio ? xs.find(x => x.anio === o.anio && suyos(x).some(y => mios.some(m => y.startsWith(m)))) ?? (xs[0]?.anio === o.anio ? xs[0] : undefined) : undefined);   // también conoce los títulos de otros países
    if (va) return va.tmdb!;
  }
  return 0;
}

/** Lo que TMDB dice de cada obra tuya. Se guarda una semana, para no preguntar lo mismo cada vez. */
export type Memoria = Record<string, { id: number; dia: number; vecinas: Vecina['obra'][] }>;
const SEMANA = 7, cuantas = 12;

/** De tus series y pelis preferidas, las que gustan a la misma gente. Devuelve si ha aprendido algo nuevo. */
export async function aprender(fichas: Ficha[], memoria: Memoria, pedir: Pedir, hoy = Math.floor(Date.now() / 864e5)): Promise<boolean> {
  const mejores = fichas.filter(f => (f.tipo === 'peli' || f.tipo === 'serie') && peso(f) > 0.15).sort((a, b) => peso(b) - peso(a) || b.mod - a.mod).slice(0, cuantas);
  let nuevo = false;
  for (const k of Object.keys(memoria)) if (hoy - memoria[k].dia > SEMANA * 4) delete memoria[k];
  for (const f of mejores) {
    const k = clave(f), tipo = f.tipo as 'peli' | 'serie', ruta = tipo === 'peli' ? 'movie' : 'tv';
    if (memoria[k] && hoy - memoria[k].dia < SEMANA) continue;
    const id = memoria[k]?.id || await idTmdb(f, pedir);
    const r = id ? await pedir(`tmdb:${ruta}/${id}/recommendations`) : { results: [] };
    memoria[k] = { id, dia: hoy, vecinas: r.results.filter((x: any) => x.vote_count >= 100 && x.vote_average >= 6).map((x: any) => deTmdb(x, tipo)).filter((o: Obra) => o.generos.length) };
    nuevo = true;
  }
  return nuevo;
}

export function vecinas(memoria: Memoria): Vecina[] {
  const m = new Map<string, Vecina>();
  for (const [de, { vecinas }] of Object.entries(memoria)) for (const obra of vecinas) {
    const k = clave(obra), v = m.get(k);
    if (v) v.de.push(de); else m.set(k, { obra, de: [de] });
  }
  return [...m.values()];
}
