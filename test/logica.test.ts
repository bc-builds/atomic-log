import assert from 'node:assert/strict';
import { test } from 'node:test';
import { juntar, leer, vacio } from '../logica/almacen';
import { buscar, encontrar, enCatalogo, ordenar } from '../logica/buscar';
import { CATALOGO } from '../logica/catalogo';
import { GENEROS, principales, traducir } from '../logica/generos';
import { recomendar } from '../logica/gustos';
import { perfil } from '../logica/perfil';
import { clave, type Ficha } from '../logica/tipos';
import { apkNuevo } from '../logica/version';

let n = 0;
const de = (tipo: string, titulo: string, x: Partial<Ficha> = {}): Ficha => {
  const o = CATALOGO.find(c => c.tipo === tipo && c.titulo === titulo);
  assert.ok(o, titulo);
  return { ...o, id: String(++n), estado: 'terminado', creada: n, mod: n, ...x };
};

test('el catálogo está bien escrito', () => {
  const claves = new Set<string>();
  for (const o of CATALOGO) {
    assert.ok(o.titulo && o.anio && o.autor && o.generos.length, o.titulo);
    for (const g of o.generos) assert.ok(GENEROS.includes(g), `${o.titulo}: ${g}`);
    assert.ok(!claves.has(clave(o)), 'repetida: ' + clave(o));
    claves.add(clave(o));
  }
});
test('traduce los géneros de las webs', () => {
  assert.deepEqual(traducir(['Science-Fiction', 'Thriller']), ['ciencia ficción', 'suspense']);
  assert.deepEqual(traducir(['videojuego de rol de acción', 'action role-playing game']), ['acción', 'rol']);
  assert.deepEqual(traducir(['Fantasy', 'Young adult fiction']), ['fantasía', 'juvenil']);
  for (const g of GENEROS) assert.ok(traducir([g]).includes(g), g);
});
test('recomienda por gustos, entre tipos y sin repetir lo tuyo', () => {
  const f = [de('libro', 'Dune', { nota: 10 }), de('peli', 'Interstellar', { nota: 9 }), de('serie', 'The Expanse', { nota: 9 }), de('serie', 'Friends', { nota: 2 })];
  const r = recomendar(f, []);
  assert.equal(r.length, 12);
  assert.ok(new Set(r.map(x => x.obra.tipo)).size >= 3);
  assert.ok(r.slice(0, 6).every(x => x.obra.generos.includes('ciencia ficción')));
  assert.ok(r.every(x => x.por.length && x.por.every(p => p.titulo !== 'Friends')));
  assert.ok(!r.some(x => f.some(y => clave(y) === clave(x.obra))));
  const quito = clave(r[0].obra);
  assert.ok(!recomendar(f, [{ clave: quito, mod: 1 }]).some(x => clave(x.obra) === quito));
  assert.ok(recomendar(f, [], { tipo: 'juego' }).every(x => x.obra.tipo === 'juego'));
});
test('lo que tienes con el título original tampoco se recomienda', () => {
  const f = [de('peli', 'Interstellar', { nota: 10 }), de('peli', 'La llegada', { nota: 10, titulo: 'Arrival' })];
  assert.ok(!recomendar(f, [], { cuantas: 400 }).some(x => x.obra.titulo === 'La llegada' && x.obra.tipo === 'peli'));
});
test('sin nada que te guste no se inventa recomendaciones', () => {
  assert.deepEqual(recomendar([], []), []);
  assert.deepEqual(recomendar([de('serie', 'Friends', { nota: 1 })], []), []);
});
test('perfil', () => {
  assert.equal(perfil([]).apodo, 'Página en blanco');
  const p = perfil([de('juego', 'Dark Souls', { nota: 10 }), de('juego', 'Hollow Knight', { nota: 10 }), de('juego', 'Bloodborne', { nota: 9 }),
    de('serie', 'Friends', { nota: 3 }), de('serie', 'The Office', { nota: 4 }), de('serie', 'Sherlock', { nota: 5, estado: 'abandonado' })]);
  assert.equal(p.apodo, 'Masoca con mando');
  assert.ok(p.evita.includes('comedia'));
  assert.ok(p.frases.some(f => f.includes('juegos (9,7 de media) que con series (4,0)')), p.frases.join('\n'));
  assert.deepEqual(p.notas, [0, 0, 1, 1, 1, 0, 0, 0, 1, 2]);
});
test('juntar dos copias: gana lo último y lo borrado no revive', () => {
  const a = de('libro', 'Dune', { mod: 10 }), b = de('libro', '1984', { mod: 10 });
  const pc = { ...vacio(), fichas: [{ ...a, mod: 20, nota: 9 }, b] };
  const movil = { ...vacio(), fichas: [a, { ...b, mod: 30, borrada: true }] };
  for (const r of [juntar(pc, movil), juntar(movil, pc)]) {
    assert.equal(r.fichas.length, 2);
    assert.equal(r.fichas.find(f => f.id === a.id)!.nota, 9);
    assert.equal(r.fichas.find(f => f.id === b.id)!.borrada, true);
  }
});
test('una copia rara no cuela', () => {
  assert.throws(() => leer('{"hola":1}'));
  const d = leer(JSON.stringify({ version: 1, fichas: [{ ...de('libro', 'Dune'), nota: 99, portada: 'javascript:1' }, { id: 'x' }] }));
  assert.equal(d.fichas.length, 1);
  assert.equal(d.fichas[0].nota, undefined);
  assert.equal(d.fichas[0].portada, undefined);
});
test('busca en el catálogo por título en español, original o autor', () => {
  assert.equal(enCatalogo('origen', 'peli')[0].titulo, 'Origen');
  assert.equal(enCatalogo('inception', 'peli')[0].titulo, 'Origen');
  assert.ok(enCatalogo('nolan', 'peli').length > 3);
});
test('las series de la web heredan los géneros finos del catálogo', async () => {
  const pedir = async () => [{ show: { name: 'Game of Thrones', premiered: '2011-04-17', genres: ['Drama'], type: 'Scripted', image: { medium: 'https://x/y.jpg' } } }];
  const [o] = await buscar('got', 'serie', pedir);
  assert.equal(o.titulo, 'Juego de tronos');
  assert.ok(o.generos.includes('política'));
  assert.equal((await encontrar(CATALOGO.find(c => c.titulo === 'Juego de tronos' && c.tipo === 'serie')!, pedir))?.portada, 'https://x/y.jpg');
});
test('pelis y juegos: de Wikipedia, con título en español, cartel y géneros por categorías', async () => {
  const pedir = async () => ({ query: { pages: [
    { index: 2, title: 'Volver (film)', description: '2006 film by Pedro Almodóvar', categories: ['2006 films', 'Spanish comedy-drama films', 'Films set in Madrid', 'War award winning films'].map(t => ({ title: 'Category:' + t })) },
    { index: 1, title: "Pan's Labyrinth", description: '2006 film by Guillermo del Toro', langlinks: [{ lang: 'es', title: 'El laberinto del fauno' }], thumbnail: { source: 'https://x/c.jpg' } }] } });
  const [a, b] = await buscar('x', 'peli', pedir);
  assert.equal(a.titulo, 'El laberinto del fauno');
  assert.equal(a.portada, 'https://x/c.jpg');
  assert.ok(a.generos.includes('bélico'));   // del catálogo
  assert.deepEqual(b, { tipo: 'peli', titulo: 'Volver', anio: 2006, autor: 'Pedro Almodóvar', generos: ['drama', 'comedia'], portada: undefined });
  assert.deepEqual(await buscar('x', 'juego', async () => ({ batchcomplete: true })), []);
});
test('de los temas de un libro se quedan los géneros que se repiten', () => {
  assert.deepEqual(principales(['Fantasy fiction', 'Novela fantástica', 'loss (psychology)', 'Adventure', 'Adventure stories']), ['fantasía', 'aventura']);
  assert.deepEqual(principales(['Horror tales']), ['terror']);
});
test('al buscar en todo, sale antes lo que se llama igual', () => {
  const o = (titulo: string, original?: string) => ({ tipo: 'peli' as const, titulo, generos: [], original });
  assert.deepEqual(ordenar('dune', [o('Lo de Dune'), o('Otra'), o('Dune: Parte dos'), o('Dune')]).map(x => x.titulo), ['Dune', 'Dune: Parte dos', 'Lo de Dune', 'Otra']);
  assert.equal(ordenar('inception', [o('Inception 2'), o('Origen', 'Inception')])[0].titulo, 'Origen');
});
test('versión nueva del móvil: solo si es más nueva y trae APK', () => {
  const de = (v: string, ...xs: string[]) => ({ tag_name: v, assets: xs.map(name => ({ name, browser_download_url: 'https://github.com/x/' + name })) });
  assert.deepEqual(apkNuevo(de('v0.1.10', 'a.exe', 'a.apk'), '0.1.9'), { version: '0.1.10', url: 'https://github.com/x/a.apk' });
  assert.equal(apkNuevo(de('v0.1.9', 'a.apk'), '0.1.9'), null);
  assert.equal(apkNuevo(de('v0.1.10', 'a.exe'), '0.1.9'), null);
  assert.equal(apkNuevo({ message: 'Not Found' }, '0.1.9'), null);
});
