import { CATALOGO } from '../logica/catalogo';
import type { Datos, Estado, Ficha, Tipo } from '../logica/tipos';

const LISTA: [Tipo, string, Estado, number?, Partial<Ficha>?][] = [
  ['serie', 'Severance', 'curso', undefined, { temporada: 2, avance: 4 }], ['libro', 'Hyperion', 'curso', undefined, { avance: 212, total: 560 }],
  ['juego', 'Hollow Knight', 'curso', 9, { avance: 23 }], ['serie', 'Dark', 'terminado', 10], ['peli', 'Blade Runner 2049', 'terminado', 9], ['peli', 'La llegada', 'terminado', 9],
  ['libro', 'Dune', 'terminado', 10], ['libro', '1984', 'terminado', 8], ['juego', 'Outer Wilds', 'terminado', 10], ['juego', 'Dark Souls', 'terminado', 9],
  ['peli', 'Seven', 'terminado', 8], ['serie', 'Friends', 'abandonado', 4], ['peli', 'La La Land', 'terminado', 5], ['serie', 'Breaking Bad', 'terminado', 9],
  ['juego', 'Forza Horizon 5', 'abandonado', 4], ['peli', 'Akira', 'pendiente'], ['juego', 'Disco Elysium', 'pendiente'],
];
export function datosDemo(): Datos {
  const ahora = Date.now();
  return { version: 1, descartes: [], fichas: LISTA.map(([tipo, titulo, estado, nota, x], i) => {
    const { original: _, ...o } = CATALOGO.find(c => c.tipo === tipo && c.titulo === titulo)!;
    return { ...o, id: 'demo' + i, estado, nota, creada: ahora - i * 1000, mod: ahora - i * 1000, ...x };
  }) };
}
