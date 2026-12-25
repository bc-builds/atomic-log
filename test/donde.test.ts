import assert from 'node:assert/strict';
import { test } from 'node:test';
import { limpios, llaveDonde, mirarDonde, resumen } from '../logica/donde';
import { idTmdb } from '../logica/tmdb';

const p = (...xs: string[]) => xs.map(provider_name => ({ provider_name }));
test('cada plataforma sale una vez y con su nombre corto', () => {
  assert.deepEqual(limpios(p('Netflix', 'Netflix Standard with Ads')), ['Netflix']);
  assert.deepEqual(limpios(p('Amazon Prime Video', 'Movistar Plus+', 'Movistar Plus+ Ficción Total ', 'Amazon Prime Video with Ads')), ['Prime Video', 'Movistar Plus+']);
  assert.deepEqual(limpios(p('Apple TV', 'Apple TV Amazon Channel')), ['Apple TV']);
  assert.deepEqual(limpios(p('MGM+ Amazon Channel')), ['MGM+ (canal de Prime Video)']);
  assert.deepEqual(limpios(p('Movistar Plus+ Ficción Total ')), ['Movistar Plus+']);
  assert.deepEqual(limpios(), []);
});
test('entre dos Dune manda el año, y vale el título de otro país', async () => {
  const pedir = async (u: string) => ({ results: u.includes('Heist') ? [{ id: 5, name: 'La casa de papel', original_name: 'La casa de papel', first_air_date: '2017-05-02' }]
    : u.includes('Dune') ? [{ id: 1, title: 'Dune', release_date: '2021-09-15' }, { id: 2, title: 'Dune', release_date: '1984-12-14' }] : [{ id: 9, title: 'Otra', release_date: '1999-01-01' }] });
  assert.equal(await idTmdb({ tipo: 'peli', titulo: 'Dune', anio: 1984, generos: [] }, pedir), 2);
  assert.equal(await idTmdb({ tipo: 'serie', titulo: 'Money Heist', anio: 2017, generos: [] }, pedir), 5);
  assert.equal(await idTmdb({ tipo: 'peli', titulo: 'Nada', anio: 2020, generos: [] }, pedir), 0);
  assert.notEqual(llaveDonde({ tipo: 'peli', titulo: 'Dune', anio: 1984, generos: [] }), llaveDonde({ tipo: 'peli', titulo: 'Dune', anio: 2021, generos: [] }));
});
test('resume lo que más interesa', async () => {
  const con = async (r: object) => resumen(await mirarDonde({ tipo: 'peli', titulo: 'X', tmdb: 3, generos: [] }, 'ES', async u => { assert.equal(u, 'tmdb:movie/3/watch/providers?pais=ES'); return r; }));
  assert.equal(await con({ flatrate: p('A', 'B', 'C', 'D', 'E'), buy: p('Z') }), 'En A, B, C y 2 más');
  assert.equal(await con({ rent: p('Amazon Video') }), 'De alquiler: Amazon');
  assert.equal(await con({}), 'Ahora en ninguna plataforma');
});
test('gana la conocida aunque el año baile, y da igual cómo se escriba', async () => {
  const con = (titulo: string, anio: number, ...xs: [number, string, number, number][]) => idTmdb({ tipo: 'peli', titulo, anio, generos: [] }, async () => ({ results: xs.map(([id, title, a, vote_count]) => ({ id, title, release_date: a + '-01-01', vote_count })) }));
  assert.equal(await con('Perfect Blue', 1997, [7, 'Perfect Blue', 1997, 0], [8, 'Perfect Blue', 1998, 3000]), 8);
  assert.equal(await con('Oldboy', 2003, [1, 'Oldboy', 2013, 2000], [2, 'Old Boy', 2003, 9000]), 2);
  assert.equal(await con('Hunter x Hunter', 2011, [3, 'Hunter × Hunter', 2011, 1000]), 3);
  assert.equal(await con('Berserk', 1997, [4, 'Berserk', 2016, 900], [5, 'Berserk: La Historia de la Espada Feroz', 1997, 500]), 5);
});
