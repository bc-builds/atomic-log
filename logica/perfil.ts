import { gustos, peso } from './gustos';
import { PLURAL, TIPOS, type Ficha, type Tipo } from './tipos';

export interface Perfil {
  total: number; terminadas: number; media: number | null; notas: number[]; // notas[0] = cuántos unos
  porTipo: { tipo: Tipo; total: number; terminadas: number; media: number | null }[];
  apodo: string; frases: string[];
  generos: { genero: string; fuerza: number; veces: number }[]; // fuerza de 0 a 1
  evita: string[]; decadas: [number, number][]; autores: [string, number][]; mejores: Ficha[];
}

const media = (fs: Ficha[]) => {
  const n = fs.filter(f => f.nota);
  return n.length ? n.reduce((s, f) => s + f.nota!, 0) / n.length : null;
};
export const coma = (n: number) => n.toFixed(1).replace('.', ',');

const APODOS: [string[], string][] = [
  [['metroidvania', 'soulslike', 'roguelike'], 'Masoca con mando'],
  [['ciencia ficción', 'espacio', 'ciberpunk'], 'Piloto de otros mundos'],
  [['distopía', 'postapocalíptico', 'supervivencia'], 'Superviviente del fin del mundo'],
  [['terror', 'sobrenatural'], 'Criatura de la noche'],
  [['psicológico', 'filosofía'], 'Rompecabezas mental'],
  [['crimen', 'misterio', 'suspense'], 'Detective de sofá'],
  [['fantasía', 'rol'], 'Aventurero de tomo y espada'],
  [['anime', 'animación'], 'Protagonista de opening'],
  [['superhéroes', 'acción', 'lucha', 'disparos'], 'Adrenalina pura'],
  [['histórico', 'bélico', 'western', 'biografía', 'política'], 'Viajero del pasado'],
  [['comedia', 'familiar'], 'Cazador de risas'],
  [['romance', 'drama', 'juvenil', 'música'], 'Corazón blandito'],
  [['estrategia', 'puzle', 'simulación'], 'Mente de tablero'],
  [['ensayo', 'documental', 'clásico'], 'Rata de biblioteca'],
  [['aventura', 'mundo abierto', 'plataformas', 'sigilo'], 'Explorador sin mapa'],
];

export function perfil(fs: Ficha[]): Perfil {
  const hechas = fs.filter(f => f.estado === 'terminado');
  const m = media(fs);
  const g = [...gustos(fs)].sort((a, b) => b[1] - a[1]);
  const tope = g[0]?.[1] ?? 0;
  const generos = g.filter(x => x[1] > 0).slice(0, 8)
    .map(([genero, v]) => ({ genero, fuerza: v / tope, veces: fs.filter(f => f.generos.includes(genero)).length }));
  const evita = g.filter(x => x[1] < -0.3).reverse().slice(0, 3).map(x => x[0]);
  const porTipo = TIPOS.map(tipo => {
    const suyas = fs.filter(f => f.tipo === tipo);
    return { tipo, total: suyas.length, terminadas: suyas.filter(f => f.estado === 'terminado').length, media: media(suyas) };
  });
  const notas = Array(10).fill(0);
  for (const f of fs) if (f.nota) notas[Math.round(f.nota) - 1]++;
  const cuenta = <T>(xs: T[]) => [...xs.reduce((c, x) => c.set(x, (c.get(x) ?? 0) + 1), new Map<T, number>())];
  const decadas = cuenta(fs.filter(f => f.anio).map(f => Math.floor(f.anio! / 10) * 10)).sort((a, b) => a[0] - b[0]);
  const autores = cuenta(fs.filter(f => f.autor && peso(f) > 0.15).map(f => f.autor!)).filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const mapa = new Map(g);
  const apodo = !tope ? 'Página en blanco' : APODOS.map(([gs, n]) => ({ n, v: gs.reduce((s, x) => s + Math.max(0, mapa.get(x) ?? 0), 0) }))
    .reduce((a, b) => b.v > a.v ? b : a).n;

  const frases: string[] = [];
  if (generos.length) frases.push(`Lo tuyo es ${lista(generos.slice(0, 3).map(x => x.genero))}.`);
  const conMedia = porTipo.filter(t => t.media !== null && fs.filter(f => f.tipo === t.tipo && f.nota).length >= 3).sort((a, b) => b.media! - a.media!);
  if (conMedia.length > 1 && conMedia[0].media! - conMedia.at(-1)!.media! >= 0.5)
    frases.push(`Disfrutas más con ${PLURAL[conMedia[0].tipo].toLowerCase()} (${coma(conMedia[0].media!)} de media) que con ${PLURAL[conMedia.at(-1)!.tipo].toLowerCase()} (${coma(conMedia.at(-1)!.media!)}).`);
  if (m !== null && fs.filter(f => f.nota).length >= 5)
    frases.push(m >= 8 ? `Pones notas altas: un ${coma(m)} de media. O eliges muy bien o eres un blando.` : m < 6 ? `Cuesta contentarte: un ${coma(m)} de media.` : `Puntúas con cabeza: un ${coma(m)} de media.`);
  const dejadas = fs.filter(f => f.estado === 'abandonado').length;
  if (hechas.length + dejadas >= 5) {
    const pct = Math.round(100 * dejadas / (hechas.length + dejadas));
    frases.push(pct >= 25 ? `Si algo no te engancha, lo dejas: abandonas el ${pct} %.` : pct ? `Casi siempre llegas al final: solo abandonas el ${pct} %.` : 'Todo lo que empiezas, lo acabas.');
  }
  const pend = fs.filter(f => f.estado === 'pendiente').length;
  if (pend >= 5 && pend > hechas.length) frases.push(`Tienes más cosas pendientes (${pend}) que terminadas (${hechas.length}).`);
  if (evita.length) frases.push(`No te va mucho ${lista(evita, 'ni')}.`);

  return { total: fs.length, terminadas: hechas.length, media: m, notas, porTipo, apodo, frases, generos, evita, decadas, autores,
    mejores: fs.filter(f => (f.nota ?? 0) >= 8).sort((a, b) => b.nota! - a.nota! || b.mod - a.mod).slice(0, 5) };
}

function lista(xs: string[], y = 'y') {
  const u = xs.at(-1)!;
  return xs.length < 2 ? u : `${xs.slice(0, -1).join(', ')} ${y === 'y' && /^h?i(?!e)/i.test(u) ? 'e' : y} ${u}`;
}
