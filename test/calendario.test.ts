import assert from 'node:assert/strict';
import { test } from 'node:test';
import { casillas, cuales, diaDe, otroMes, salidas } from '../logica/calendario';
import type { Episodio, Guia } from '../logica/episodios';
import type { Ficha } from '../logica/tipos';

const s = (a: number, m: number, d: number, h = 12) => new Date(a, m - 1, d, h).getTime() / 1000;
const f = (id: string, x: Partial<Ficha> = {}): Ficha => ({ id, tipo: 'serie', titulo: id, generos: [], estado: 'curso', creada: 1, mod: 1, ...x });
test('el mes empieza en lunes y tiene sus días', () => {
  assert.deepEqual([casillas('2026-12').length, casillas('2026-12')[0], casillas('2026-12')[1]], [32, null, '2026-12-01']);
  assert.equal(casillas('2027-02').indexOf('2027-02-01'), 0);
  assert.equal(casillas('2028-02').at(-1), '2028-02-29');
  assert.deepEqual([otroMes('2026-12', 1), otroMes('2027-01', -1)], ['2027-01', '2026-12']);
});
test('sale lo que tiene fecha, en orden, junto por día y sin lo abandonado', () => {
  const g = (...eps: Episodio[]): Guia => ({ id: 1, dia: 0, acabada: false, eps });
  const guias: Record<string, Guia> = { B: g([1, 1, 'ayer', s(2026, 12, 1)], [2, 1, 'a', s(2026, 12, 25, 0)], [2, 2, 'b', s(2026, 12, 25, 23)], [2, 3, 'c', 0]), A: g([5, 9, 'fin', s(2026, 12, 25)], [6, 1, 'x', s(2027, 1, 3)]), C: g([1, 1, 'no', s(2026, 12, 26)]) };
  const r = salidas([f('B', { vistos: { 2: '1' } }), f('A', { estado: 'terminado', fin: '2026-01-01' }), f('C', { estado: 'abandonado' }), f('D')], x => guias[x.id], '2026-12-25');
  assert.deepEqual(r.map(x => [x.ficha.id, x.dia, x.eps.length, x.vistos]), [['A', '2026-12-25', 1, 0], ['B', '2026-12-25', 2, 1], ['A', '2027-01-03', 1, 0]]);
  assert.equal(diaDe(new Date(2026, 0, 5)), '2026-01-05');
});
test('dice cuáles salen', () => {
  assert.equal(cuales([[3, 4, 'Uno', 0]]), 'T3 · E4 · Uno');
  assert.equal(cuales([[3, 1, '', 0], [3, 2, '', 0], [3, 3, '', 0]]), 'T3 · E1 a E3');
  assert.equal(cuales([[3, 9, '', 0], [4, 1, '', 0]]), '2 episodios');
});
