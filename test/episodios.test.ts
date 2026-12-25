import assert from 'node:assert/strict';
import { test } from 'node:test';
import { igual, juntar, leer, vacio } from '../logica/almacen';
import { abrir, cerrar, conVistos, cuenta, encontrarSerie, type Guia } from '../logica/episodios';
import type { Ficha } from '../logica/tipos';

const DIA = 86400, AHORA = 1000 * DIA;
const g = (x: Partial<Guia> = {}): Guia => ({ id: 1, dia: 0, acabada: false, eps: [[1, 1, 'a', 10 * DIA], [1, 2, 'b', 20 * DIA], [2, 1, 'c', 500 * DIA], [2, 2, 'd', 0], [2, 3, 'e', 900 * DIA], [2, 4, 'f', 1005 * DIA], [2, 5, 'g', 0]], ...x });
const f = (x: Partial<Ficha> = {}): Ficha => ({ id: '1', tipo: 'serie', titulo: 'S', generos: [], estado: 'curso', creada: 1, mod: 1, ...x });

test('los vistos se guardan en tramos y vuelven igual', () => {
  const s = new Set(['1x1', '1x2', '1x3', '1x5', '10x2', '2x1']);
  assert.deepEqual(cerrar(s), { 1: '1-3,5', 2: '1', 10: '2' });
  assert.deepEqual(abrir(cerrar(s)), s);
});
test('cuenta solo lo emitido y sabe cuál toca', () => {
  let c = cuenta(f({ temporada: 1, avance: 2 }), g(), AHORA);
  assert.deepEqual([c.fuera.length, c.quedan, c.siguiente![2], c.proximo![2]], [5, 3, 'c', 'f']);
  c = cuenta(f({ vistos: { 1: '2', 2: '1' } }), g(), AHORA);
  assert.equal(c.siguiente![2], 'd', 'lo saltado no es lo que toca');
  assert.equal(c.quedan, 3);
  assert.equal(cuenta(f({ estado: 'pendiente' }), g(), AHORA).quedan, 5);
  assert.equal(cuenta(f({ estado: 'terminado', fin: '1970-02-01' }), g(), AHORA).quedan, 3, 'terminada antes de la temporada 2');
});
test('en curso, al día y terminada', () => {
  const todos = new Set(['1x1', '1x2', '2x1', '2x2', '2x3']);
  let n = conVistos(f({ estado: 'pendiente' }), g(), new Set(['1x1']), AHORA);
  assert.deepEqual([n.estado, n.temporada, n.avance], ['curso', 1, 1]);
  assert.equal(conVistos(f(), g(), todos, AHORA).estado, 'curso', 'saldrán más');
  n = conVistos(f(), g({ acabada: true, eps: g().eps.slice(0, 5) }), todos, AHORA);
  assert.equal(n.estado, 'terminado');
  n = conVistos({ ...n, fin: '2024-01-01' }, g({ acabada: true, eps: g().eps.slice(0, 5) }), new Set(['1x1']), AHORA);
  assert.deepEqual([n.estado, n.fin], ['curso', undefined]);
  assert.equal(conVistos(f({ estado: 'pendiente' }), g(), new Set(), AHORA).estado, 'pendiente');
});
test('una app vieja que sincroniza no borra los episodios', () => {
  const d = (x: Partial<Ficha>) => ({ ...vacio(), fichas: [f(x)] });
  const mia = d({ vistos: { 1: '1-2' }, tvmaze: 7 }), suya = d({}), tocada = d({ mod: 9, nota: 8 });
  for (const [a, b] of [[mia, suya], [suya, mia], [mia, tocada], [tocada, mia]]) assert.deepEqual(juntar(a, b).fichas[0].vistos, { 1: '1-2' });
  assert.equal(juntar(mia, tocada).fichas[0].nota, 8);
  assert.deepEqual(juntar(mia, d({ mod: 9, vistos: {} })).fichas[0].vistos, {}, 'quitarlos todos sí vale');
  assert.ok(igual(leer(JSON.stringify(mia)), mia));
  assert.equal(leer(JSON.stringify(d({ vistos: { 1: '<b>' } as any }))).fichas[0].vistos!['1'], undefined);
});
test('encuentra la serie aunque esté en español, y si duda pregunta', async () => {
  const s = (id: number, name: string, premiered: string) => ({ show: { id, name, premiered } });
  const pedir = async (u: string) => u.startsWith('tmdb:') ? { results: [{ name: 'Cadáveres', original_name: 'Bodies', first_air_date: '2023-10-19' }] }
    : u.includes('Bodies') ? [s(1, 'Bodies', '2004-01-01'), s(2, 'Bodies', '2023-10-19')] : u.includes('tronos') ? [s(3, 'Game of Thrones', '2011-04-17')] : u.includes('Raro') ? [s(4, 'Raro uno', '2000'), s(5, 'Raro dos', '2001')] : [];
  assert.equal(await encontrarSerie({ tipo: 'serie', titulo: 'Cadáveres', anio: 2023, generos: [] }, pedir), 2);
  assert.equal(await encontrarSerie({ tipo: 'serie', titulo: 'Juego de los tronos', anio: 2011, generos: [] }, pedir), 3);
  assert.equal((await encontrarSerie({ tipo: 'serie', titulo: 'Raro', generos: [] }, pedir) as any[]).length, 2);
});
