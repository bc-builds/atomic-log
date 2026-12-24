import { afinar } from './buscar';
import { mismaObra } from './almacen';
import { clave, type Ficha, type Obra } from './tipos';

/** Lo que llega de Steam, Letterboxd o Goodreads, antes de decidir qué se queda. */
export type Traida = Obra & Pick<Ficha, 'estado' | 'nota' | 'avance' | 'total' | 'comentario' | 'fin'>;

export function csv(texto: string): Record<string, string>[] {
  const filas: string[][] = [[]];
  let campo = '', dentro = false;
  const t = texto.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (dentro) { if (c !== '"') campo += c; else if (t[i + 1] === '"') { campo += c; i++; } else dentro = false; }
    else if (c === '"') dentro = true;
    else if (c === ',' || c === '\n') { filas.at(-1)!.push(campo); campo = ''; if (c === '\n') filas.push([]); }
    else if (c !== '\r') campo += c;
  }
  filas.at(-1)!.push(campo);
  const [titulos, ...resto] = filas;
  return resto.filter(f => f.length > 1).map(f => Object.fromEntries(titulos.map((n, i) => [n.trim(), f[i] ?? ''])));
}

/** Los archivos de un zip, sin librerías. */
export async function abrirZip(datos: ArrayBuffer): Promise<{ nombre: string; texto: string }[]> {
  const v = new DataView(datos), dec = new TextDecoder(), salen = [];
  let fin = datos.byteLength - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw Error('No es un zip');
  let p = v.getUint32(fin + 16, true);
  for (let n = v.getUint16(fin + 10, true); n--;) {
    const metodo = v.getUint16(p + 10, true), largo = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), donde = v.getUint32(p + 42, true);
    const nombre = dec.decode(new Uint8Array(datos, p + 46, nl));
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (!nombre.endsWith('.csv')) continue;
    const trozo = new Blob([new Uint8Array(datos, donde + 30 + v.getUint16(donde + 26, true) + v.getUint16(donde + 28, true), largo)]);
    salen.push({ nombre, texto: await new Response(metodo ? trozo.stream().pipeThrough(new DecompressionStream('deflate-raw')) : trozo).text() });
  }
  return salen;
}

const num = (s?: string) => Number(s) || undefined;
const doble = (s?: string) => { const n = Math.round(Number(s) * 2); return n >= 1 && n <= 10 ? n : undefined; };   // de 5 estrellas a 10

export function deArchivos(archivos: { nombre: string; texto: string }[]): Traida[] {
  const m = new Map<string, Traida>();
  const mete = (t: Traida) => {
    const o = afinar(t), k = clave(o) + (o.anio ?? ''), y = m.get(k);
    const dicho = Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
    m.set(k, y ? { ...y, ...dicho, estado: y.estado === 'terminado' ? y.estado : o.estado } : o);
  };
  for (const { nombre, texto } of archivos) {
    if (nombre.includes('/') && /^(deleted|orphaned|likes|lists)\//.test(nombre.replace(/^letterboxd-[^/]*\//, ''))) continue;
    const filas = csv(texto), c = filas[0];
    if (!c) continue;
    if ('Exclusive Shelf' in c) for (const f of filas) mete({ tipo: 'libro', titulo: f.Title.replace(/ \([^()]*#[^()]*\)$/, '').trim(), autor: f.Author.replace(/\s+/g, ' ').trim() || undefined,
      anio: num(f['Original Publication Year']) ?? num(f['Year Published']), generos: [], nota: doble(f['My Rating']), total: num(f['Number of Pages']), comentario: f['My Review']?.replace(/<br\s*\/?>/g, '\n') || undefined,
      estado: f['Exclusive Shelf'] === 'read' ? 'terminado' : f['Exclusive Shelf'] === 'currently-reading' ? 'curso' : 'pendiente', fin: /^\d{4}\/\d\d\/\d\d$/.test(f['Date Read'] ?? '') ? f['Date Read'].replaceAll('/', '-') : undefined });
    else if ('Letterboxd URI' in c && 'Name' in c) for (const f of filas) mete({ tipo: 'peli', titulo: f.Name, anio: num(f.Year), generos: [], nota: doble(f.Rating), comentario: f.Review || undefined,
      estado: /watchlist/i.test(nombre) ? 'pendiente' : 'terminado', fin: /^\d{4}-\d\d-\d\d$/.test(f['Watched Date'] ?? '') ? f['Watched Date'] : undefined });
  }
  return [...m.values()].filter(t => t.titulo);
}

/** «Jugado» es lo más que se sabe por las horas: si está terminado o no, lo dices tú. */
export function deSteam(juegos: { id: number; nombre: string; minutos: number; recientes: number }[]): Traida[] {
  return juegos.filter(j => j.nombre).sort((a, b) => b.minutos - a.minutos).map(j => afinar({ tipo: 'juego', titulo: j.nombre.replace(/[™®©]/g, '').trim(), generos: [],
    portada: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${j.id}/library_600x900.jpg`, avance: Math.round(j.minutos / 60) || undefined,
    estado: j.recientes ? 'curso' : j.minutos ? 'terminado' : 'pendiente' }));
}

/** Aparta lo que ya está en tu lista tal cual y deja lo nuevo y lo que le añade algo (nota, horas). */
export function novedades(traidas: Traida[], mias: Ficha[]): { t: Traida; ya?: Ficha }[] {
  const por = new Map<string, Ficha[]>();
  for (const f of mias) por.set(clave(f), [...por.get(clave(f)) ?? [], f]);
  return traidas.map(t => ({ t, ya: por.get(clave(t))?.find(f => mismaObra(f, t)) }))
    .filter(({ t, ya }) => !ya || (t.nota && !ya.nota) || (t.tipo === 'juego' && (t.avance ?? 0) > (ya.avance ?? 0)));
}
/** Lo que ya habías puesto tú no se pisa; solo suben las horas. */
export const completada = (ya: Ficha, t: Traida): Ficha => ({ ...ya, nota: ya.nota ?? t.nota, comentario: ya.comentario ?? t.comentario, fin: ya.fin ?? t.fin,
  portada: ya.portada || t.portada, avance: t.tipo === 'juego' ? Math.max(ya.avance ?? 0, t.avance ?? 0) || undefined : ya.avance });
