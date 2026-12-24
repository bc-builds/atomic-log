import type { Pedir } from './buscar';
import { peso, type Vecina } from './gustos';
import { clave, normal, type Ficha, type Obra } from './tipos';

const GENERO: Record<number, string[]> = { 28: ['acción'], 12: ['aventura'], 16: ['animación'], 35: ['comedia'], 80: ['crimen'], 99: ['documental'], 18: ['drama'], 10751: ['familiar'], 14: ['fantasía'],
  36: ['histórico'], 27: ['terror'], 10402: ['música'], 9648: ['misterio'], 10749: ['romance'], 878: ['ciencia ficción'], 53: ['suspense'], 10752: ['bélico'], 37: ['western'],
  10759: ['acción', 'aventura'], 10762: ['familiar'], 10765: ['ciencia ficción', 'fantasía'], 10766: ['drama'], 10768: ['bélico', 'política'] };

export function deTmdb(x: any, tipo: 'peli' | 'serie'): Obra & { original?: string } {
  const titulo = x.title ?? x.name, original = x.original_title ?? x.original_name, ids: number[] = x.genre_ids ?? [];
  const generos = [...new Set([...ids.flatMap(g => GENERO[g] ?? []), ...(x.original_language === 'ja' && ids.includes(16) ? ['anime'] : [])])];
  return { tipo, titulo, ...(original && original !== titulo && { original }), anio: Number((x.release_date ?? x.first_air_date)?.slice(0, 4)) || undefined, generos,
    portada: x.poster_path ? 'https://image.tmdb.org/t/p/w342' + x.poster_path : undefined };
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
    let id = memoria[k]?.id;
    if (!id) {
      const r = await pedir(`tmdb:search/${ruta}?texto=${encodeURIComponent(f.titulo)}`);
      const va = r.results.find((x: any) => { const o = deTmdb(x, tipo);
        return [o.titulo, o.original].some(t => t && normal(t) === normal(f.titulo)) && (!f.anio || !o.anio || Math.abs(f.anio - o.anio) <= 1); });
      id = va?.id ?? 0;
    }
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
