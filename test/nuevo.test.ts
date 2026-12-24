import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { igual, juntar, vacio, vivas } from '../logica/almacen';
import { recomendar } from '../logica/gustos';
import { elegir } from '../logica/hoy';
import { abrir, cerrar, codigoNuevo, limpiar, Nube, SinCopia } from '../logica/nube';
import type { Datos, Ficha } from '../logica/tipos';
import { aprender, vecinas, type Memoria } from '../logica/tmdb';
import { esMasNueva, sumaDe } from '../logica/version';
import { porContar } from '../ui/novedades';
import { abrirZip, completada, csv, deArchivos, deSteam, novedades } from '../logica/traer';

const f = (id: string, x: Partial<Ficha> = {}): Ficha => ({ id, tipo: 'peli', titulo: 'Peli ' + id, generos: ['drama'], estado: 'terminado', creada: 1, mod: 1, ...x });
const con = (...fichas: Ficha[]): Datos => ({ ...vacio(), fichas });

function servidor() {
  const listas = new Map<string, { version: number; cuerpo: string }>();
  return { listas, llamar: async (fn: string, d: any) => {
    const l = listas.get(d.p_id);
    if (fn === 'traer_lista') return l ? [{ version: l.version, cuerpo: l.version === d.p_version ? null : l.cuerpo }] : [];
    if (fn === 'borrar_lista') { listas.delete(d.p_id); return null; }
    if ((l?.version ?? 0) !== d.p_version) return null;
    listas.set(d.p_id, { version: d.p_version + 1, cuerpo: d.p_cuerpo });
    return d.p_version + 1;
  } };
}
const aparato = (codigo: string, nueva: boolean, llamar: any, datos: Datos) => {
  const a = { datos, nube: new Nube(codigo, nueva, llamar), ya: () => a.nube.sincronizar(() => a.datos, d => { a.datos = d; }) };
  return a;
};

test('el código se entiende escrito de cualquier manera y lo de la nube va cifrado', async () => {
  const c = codigoNuevo();
  assert.match(c, /^([0-9A-Z]{4}-){4}[0-9A-Z]{4}$/);
  assert.equal(limpiar(' ' + c.toLowerCase().replaceAll('-', ' ')), c);
  assert.equal(limpiar('hola'), null);
  const x = await cerrar('{"ñ":"secreto"}', c);
  assert.ok(!atob(x).includes('secreto'));
  assert.equal(await abrir(x, c), '{"ñ":"secreto"}');
  await assert.rejects(abrir(x, codigoNuevo()));
});
test('dos aparatos acaban con la misma lista, también si guardan a la vez', async () => {
  const s = servidor(), c = codigoNuevo();
  const pc = aparato(c, true, s.llamar, con(f('a'), f('b')));
  await pc.ya();
  const movil = aparato(c, false, s.llamar, con(f('z')));
  await movil.ya(); await pc.ya();
  assert.deepEqual(vivas(pc.datos).map(x => x.id).sort(), ['a', 'b', 'z']);
  pc.datos = con(...pc.datos.fichas.map(x => x.id === 'a' ? { ...x, nota: 9, mod: 5 } : x));
  movil.datos = con(...movil.datos.fichas.map(x => x.id === 'b' ? { ...x, borrada: true, mod: 6 } : x));
  await Promise.all([pc.ya(), movil.ya()]);
  await pc.ya(); await movil.ya();
  assert.ok(igual(pc.datos, movil.datos));
  assert.equal(vivas(pc.datos).find(x => x.id === 'a')!.nota, 9);
  assert.ok(!vivas(movil.datos).some(x => x.id === 'b'));
  const v = [...s.listas.values()][0].version;
  await pc.ya(); await movil.ya(); await pc.ya();
  assert.equal([...s.listas.values()][0].version, v, 'sin cambios no se sube nada');
  await pc.nube.borrar();
  await assert.rejects(movil.ya(), SinCopia);
  assert.equal(vivas(movil.datos).length, 2);
});
test('lo cambiado mientras se espera a la red no se pierde', async () => {
  const s = servidor(), c = codigoNuevo();
  await aparato(c, true, s.llamar, con(f('a'))).ya();
  const m = aparato(c, false, async (fn: string, d: any) => { const r = await s.llamar(fn, d); if (fn === 'traer_lista' && !m.datos.fichas.some(x => x.id === 'n')) m.datos = con(...m.datos.fichas, f('n')); return r; }, vacio());
  await m.ya();
  assert.deepEqual(vivas(m.datos).map(x => x.id).sort(), ['a', 'n']);
});
test('juntar no repite obras ni depende del orden', () => {
  const a = con(f('1', { titulo: 'Dune', anio: 2021, nota: 9, mod: 1 }), f('3', { titulo: 'Dune', anio: 1984 })), b = con(f('2', { titulo: 'Dune', anio: 2021, mod: 5 }));
  const x = juntar(a, b), y = juntar(b, a);
  assert.ok(igual(x, y) && igual(juntar(x, a), x) && igual(juntar(b, x), x));
  assert.equal(vivas(x).length, 2);
  assert.equal(vivas(x).find(o => o.id === '2')!.nota, 9);
  const p = con(f('1', { nota: 3 })), q = con(f('1', { nota: 4 }));
  assert.ok(igual(juntar(p, q), juntar(q, p)), 'a igualdad de hora, los dos eligen la misma');
});
test('TMDB añade obras de fuera del catálogo y dice por cuál', async () => {
  const pedidas: string[] = [];
  const pedir = async (u: string) => { pedidas.push(u); return u.includes('/recommendations')
    ? { results: [{ id: 2, title: 'Rara y buena', original_title: 'Odd', release_date: '2019-01-01', genre_ids: [878, 18], vote_count: 900, vote_average: 7.5, poster_path: '/x.jpg' }, { id: 3, title: 'Mala', genre_ids: [18], vote_count: 900, vote_average: 3 }] }
    : { results: [{ id: 7, title: 'Otra' }, { id: 1, title: 'La llegada', original_title: 'Arrival', release_date: '2016-11-10' }] }; };
  const mia = f('m', { titulo: 'Arrival', anio: 2016, nota: 10, generos: ['ciencia ficción', 'drama'] }), m: Memoria = {};
  assert.equal(await aprender([mia, f('mala', { nota: 2 })], m, pedir), true);
  assert.ok(pedidas.at(-1)!.includes('movie/1/recommendations'));
  assert.equal(await aprender([mia], m, pedir), false, 'se acuerda');
  const r = recomendar([mia], [], { vecinas: vecinas(m) }), c = r.find(x => x.obra.titulo === 'Rara y buena')!;
  assert.ok(c.vecina && c.por[0] === mia && c.obra.portada);
  assert.ok(!r.some(x => x.obra.titulo === 'Mala'));
  assert.ok(!recomendar([mia, f('o', { titulo: 'Odd' })], [], { vecinas: vecinas(m) }).some(x => x.obra.titulo === 'Rara y buena'));
});
test('lo de TMDB no tapa los libros ni los juegos', () => {
  const mia = f('m', { titulo: 'Arrival', nota: 10, generos: ['ciencia ficción', 'drama'] });
  const muchas = (['peli', 'serie'] as const).flatMap(tipo => Array.from({ length: 20 }, (_, i) => ({ obra: { tipo, titulo: `${tipo} ${i}`, generos: ['ciencia ficción', 'drama'] }, de: ['peli|arrival'] })));
  const r = recomendar([mia], [], { vecinas: muchas });
  for (const t of ['peli', 'serie']) assert.ok(r.filter(x => x.obra.tipo === t).length <= 4, t);
  assert.ok(r.filter(x => x.obra.tipo === 'libro' || x.obra.tipo === 'juego').length >= 4);
});
test('lee Letterboxd, Goodreads y zips', async () => {
  assert.deepEqual(csv('a,b\r\n"x, ""y""\nz",2\r\n'), [{ a: 'x, "y"\nz', b: '2' }]);
  const nombre = 'letterboxd-yo/ratings.csv', texto = 'Date,Name,Year,Letterboxd URI,Rating\n2024-01-02,Arrival,2016,https://boxd.it/a,4.5\n', b = deflateRawSync(texto), n = Buffer.from(nombre);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(8, 8); local.writeUInt16LE(n.length, 26);
  const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50); cen.writeUInt16LE(8, 10); cen.writeUInt32LE(b.length, 20); cen.writeUInt16LE(n.length, 28);
  const fin = Buffer.alloc(22); fin.writeUInt32LE(0x06054b50); fin.writeUInt16LE(1, 10); fin.writeUInt32LE(30 + n.length + b.length, 16);
  const zip = new Uint8Array(Buffer.concat([local, n, b, cen, n, fin]));
  const l = deArchivos([...await abrirZip(zip.buffer), { nombre: 'watched.csv', texto: 'Date,Name,Year,Letterboxd URI\n2024-01-02,Arrival,2016,u\n' },
    { nombre: 'watchlist.csv', texto: 'Date,Name,Year,Letterboxd URI\n2024-01-02,Nueva,2020,u\n' }]);
  assert.equal(l.length, 2);
  assert.equal(l[0].titulo, 'La llegada'); assert.equal(l[0].nota, 9); assert.ok(l[0].generos.length);
  assert.equal(l[1].estado, 'pendiente');
  const [g] = deArchivos([{ nombre: 'goodreads_library_export.csv', texto: 'Title,Author,My Rating,Number of Pages,Year Published,Original Publication Year,Date Read,Exclusive Shelf,My Review\n"Algo (Saga, #1)",Ana  Pérez,4,300,2010,1999,2023/05/06,read,\n' }]);
  assert.deepEqual([g.titulo, g.autor, g.nota, g.anio, g.fin, g.total, g.estado], ['Algo', 'Ana Pérez', 8, 1999, '2023-05-06', 300, 'terminado']);
});
test('Steam: horas, estados y sin pisar lo tuyo', () => {
  const t = deSteam([{ id: 1, nombre: 'Hollow Knight', minutos: 1500, recientes: 0 }, { id: 2, nombre: 'Raro™', minutos: 0, recientes: 0 }, { id: 3, nombre: 'Ahora', minutos: 90, recientes: 30 }]);
  assert.deepEqual(t.map(x => x.estado), ['terminado', 'curso', 'pendiente']);
  assert.ok(t[0].generos.includes('metroidvania'));
  const mia = f('h', { tipo: 'juego', titulo: 'Hollow Knight', estado: 'abandonado', nota: 3, avance: 5 }), n = novedades(t, [mia]);
  assert.equal(n[0].ya, mia);
  const c = completada(mia, t[0]);
  assert.deepEqual([c.estado, c.nota, c.avance], ['abandonado', 3, 25]);
  assert.equal(novedades(t, [c]).length, 2);
});
test('qué hago hoy: cabe en el rato y no repite', () => {
  const fs = [f('p', { estado: 'pendiente' }), f('s', { tipo: 'serie', estado: 'pendiente' }), f('l', { tipo: 'libro', estado: 'curso', generos: ['terror'] }), f('t')], vistas = new Set<string>();
  for (let i = 0; i < 50; i++) assert.ok(['s', 'l'].includes(elegir(fs, { rato: 'corto', ganas: '' }, vistas)!.id));
  assert.equal(elegir(fs, { rato: 'largo', ganas: 'intenso' }, vistas)!.id, 'l');
  vistas.add('s').add('l');
  assert.equal(elegir(fs, { rato: 'corto', ganas: '' }, vistas), null);
  assert.equal(elegir(fs, { rato: 'medio', ganas: '' }, vistas)!.id, 'p');
});
test('versiones por números y suma publicada por GitHub', () => {
  assert.ok(esMasNueva('1.9.10', '1.9.9') && !esMasNueva('1.9.9', '1.9.10') && !esMasNueva('0.2.4', '0.2.4'));
  const a = 'a'.repeat(64), r = { assets: [{ name: 'x.apk', digest: 'sha256:' + 'b'.repeat(64) }, { name: 'x.exe', digest: 'sha256:' + a }, { name: 'y.exe' }] };
  assert.equal(sumaDe(r, 'x.exe'), a);
  assert.equal(sumaDe(r, 'y.exe'), null);
  assert.equal(sumaDe({}, 'x.exe'), null);
});
test('novedades: una vez, y no a quien acaba de llegar', () => {
  const l = [{ n: 3, pc: ['c'], movil: ['m'] }, { n: 2, pc: ['b'], movil: [] }, { n: 1, pc: ['a'], movil: [] }];
  assert.deepEqual(porContar(null, false, 'pc', l), []);
  assert.deepEqual(porContar(null, true, 'pc', l), ['c', 'b', 'a']);
  assert.deepEqual(porContar('2', true, 'movil', l), ['m']);
  assert.deepEqual(porContar('3', true, 'pc', l), []);
});
