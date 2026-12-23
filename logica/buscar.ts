import { CATALOGO, type DeCatalogo } from './catalogo';
import { principales, traducir } from './generos';
import { clave, normal, type Obra, type Tipo } from './tipos';

export type Pedir = (url: string) => Promise<any>;
const q = encodeURIComponent;
const anio = (s?: string) => Number(s?.match(/\d{4}/)?.[0]) || undefined;

/** Lo que haya en el catálogo de la app: sale al momento y sin conexión. */
export function enCatalogo(texto: string, tipo: Tipo): DeCatalogo[] {
  const t = normal(texto);
  if (!t) return [];
  return CATALOGO.filter(o => o.tipo === tipo && [o.titulo, o.original ?? '', o.autor ?? ''].some(x => (' ' + normal(x)).includes(' ' + t))).slice(0, 6);
}

/** Si la conocemos, el título en español y los géneros salen del catálogo: son mejores que los de las webs. */
function afinar(o: Obra): Obra {
  const mio = CATALOGO.find(c => c.tipo === o.tipo && [c.titulo, c.original].some(t => t && normal(t) === normal(o.titulo))
    && (!c.anio || !o.anio || Math.abs(c.anio - o.anio) <= 1));
  return mio ? { ...o, titulo: mio.titulo, generos: mio.generos, autor: mio.autor ?? o.autor } : o;
}

async function series(texto: string, pedir: Pedir): Promise<Obra[]> {
  const r = await pedir(`https://api.tvmaze.com/search/shows?q=${q(texto)}`);
  return r.map(({ show: s }: any) => ({ tipo: 'serie', titulo: s.name, anio: anio(s.premiered), autor: s.network?.name ?? s.webChannel?.name,
    generos: traducir([...s.genres, s.type]), portada: s.image?.medium }));
}

async function libros(texto: string, pedir: Pedir): Promise<Obra[]> {
  const r = await pedir(`https://openlibrary.org/search.json?lang=es&limit=12&fields=title,author_name,first_publish_year,cover_i,subject,editions,editions.title,editions.cover_i&q=${q(texto)}`);
  return r.docs.map((l: any) => {
    const ed = l.editions?.docs?.[0], foto = ed?.cover_i ?? l.cover_i;
    return { tipo: 'libro', titulo: ed?.title ?? l.title, anio: l.first_publish_year, autor: l.author_name?.[0],
      generos: principales((l.subject ?? []).slice(0, 80)), portada: foto > 0 ? `https://covers.openlibrary.org/b/id/${foto}-M.jpg` : undefined };
  });
}

/** Pelis y juegos, de Wikipedia en una sola petición: título en español, año, dirección, géneros (por sus categorías) y cartel. */
async function wikipedia(texto: string, tipo: 'juego' | 'peli', pedir: Pedir): Promise<Obra[]> {
  // el asterisco es para que salga algo sin acabar de escribir la palabra
  const busca = `${normal(texto)}* hastemplate:"${tipo === 'juego' ? 'Infobox video game' : 'Infobox film'}"`;
  const r = await pedir(`https://en.wikipedia.org/w/api.php?origin=*&format=json&formatversion=2&action=query&generator=search&gsrlimit=12&gsrsearch=${q(busca)}`
    + `&prop=${q('pageimages|description|langlinks|categories')}&piprop=thumbnail&pithumbsize=330&pilimit=50&pilicense=any&lllang=es&lllimit=500&clshow=!hidden&cllimit=500`);
  const pelado = (t: string) => t.replace(/ \([^)]*\)$/, '');   // «Oldboy (2003 film)»
  return (r.query?.pages ?? []).sort((a: any, b: any) => a.index - b.index).map((p: any) => {
    const cats: string[] = (p.categories ?? []).map((c: any) => c.title.replace(/^Category:/, ''));
    const genero = cats.filter(c => /(films|games)$/.test(c) && !/award|winning|nominated|\bset in\b|\bshot in\b|produced|multiplayer/i.test(c));
    return { tipo, titulo: pelado(p.langlinks?.[0]?.title ?? p.title), anio: anio(p.description) ?? anio(cats.find(c => /^\d{4} (films|video games)$/.test(c))),
      autor: p.description?.match(/ film (?:directed )?by (.+)$/)?.[1], generos: traducir([p.description, ...genero]), portada: p.thumbnail?.source } as Obra;
  });
}

export async function buscar(texto: string, tipo: Tipo, pedir: Pedir): Promise<Obra[]> {
  const r = tipo === 'serie' ? await series(texto, pedir) : tipo === 'libro' ? await libros(texto, pedir) : await wikipedia(texto, tipo, pedir);
  const vistas = new Set<string>();
  return r.map(o => afinar({ ...o, titulo: o.titulo.replace(/\s+/g, ' ').trim() })).filter(o => { const k = clave(o) + (o.anio ?? ''); return !vistas.has(k) && vistas.add(k); });
}

/** Portada para algo del catálogo, que no las lleva dentro. */
export async function portada(o: DeCatalogo | Obra, pedir: Pedir): Promise<string | undefined> {
  const nombres = [o.titulo, (o as DeCatalogo).original].filter(Boolean).map(t => normal(t!));
  for (const t of [...new Set([(o as DeCatalogo).original ?? o.titulo, o.titulo])]) {
    const r = await buscar(o.tipo === 'libro' && o.autor ? `${t} ${o.autor}` : t, o.tipo, pedir).catch(() => []);
    const va = r.find(x => x.portada && nombres.includes(normal(x.titulo)) && (o.tipo === 'libro' || !o.anio || !x.anio || Math.abs(x.anio - o.anio) <= 1));
    if (va) return va.portada;
  }
}

/** Primero lo que se llama igual, luego lo que empieza igual y luego lo que lo contiene; a igualdad, como venía. */
export function ordenar<T extends Obra & { original?: string }>(texto: string, obras: T[]): T[] {
  const t = normal(texto);
  const v = (o: T) => Math.max(...[o.titulo, o.original ?? ''].map(x => { const n = normal(x); return n === t ? 3 : n.startsWith(t) ? 2 : (' ' + n).includes(' ' + t) ? 1 : 0; }));
  return obras.map(o => ({ o, v: v(o) })).sort((a, b) => b.v - a.v).map(x => x.o);
}
