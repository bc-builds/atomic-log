import { normal } from './tipos';

/** Una sola lista para los cuatro tipos: así un libro puede llevarte a un juego. Se traduce lo que mandan las webs. */
const REGLAS: [string, RegExp][] = [
  ['ciencia ficción', /science fiction|sci fi|ciencia ficcion/],
  ['espacio', /space|espacial|espacio|extraterrestr|alien/],
  ['ciberpunk', /c[yi]berpunk/],
  ['distopía', /dystop|distop/],
  ['postapocalíptico', /apocal/],
  ['fantasía', /(?<!science )fantas(y|ia|tic)/],
  ['sobrenatural', /supernatural|sobrenatural|paranormal|vampir|ghost|fantasmas/],
  ['superhéroes', /super ?h[eé]?ro/],
  ['terror', /horror|terror/],
  ['psicológico', /psycholog|psicolog/],
  ['suspense', /thriller|suspens/],
  ['misterio', /myster|misterio|detective|policiac|policial/],
  ['crimen', /crime|crimen|criminal|gangster|mafia|noir|cine negro/],
  ['drama', /drama/],
  ['comedia', /comed|humor|satir/],
  ['romance', /roman(ce|tic)|amor|love stor/],
  ['acción', /\baction\b|\baccion\b|hack and slash|beat em up/],
  ['aventura', /adventur|aventura/],
  ['histórico', /histor(ical|ic)|historic[oa]|\bhistory\b|epoca/],
  ['bélico', /\bwar\b|belic|guerra/],
  ['western', /western/],
  ['política', /politic/],
  ['biografía', /biogra|biopic|memoir|memorias/],
  ['ensayo', /essay|ensayo|nonfiction|non fiction|divulgacion/],
  ['filosofía', /philosoph|filosof/],
  ['documental', /documenta/],
  ['anime', /anime|manga|shonen|seinen/],
  ['animación', /animat|animacion|dibujos/],
  ['familiar', /family|familiar|kids|children|infantil/],
  ['juvenil', /young adult|juvenil|teen|coming of age/],
  ['música', /music/],
  ['deporte', /sport|deport|futbol|boxing/],
  ['clásico', /classic|clasico/],
  ['rol', /role play|\brpg\b|\brol\b|jrpg/],
  ['estrategia', /strateg|estrategia|tactic/],
  ['disparos', /shooter|disparos|\bfps\b/],
  ['plataformas', /platform|plataformas/],
  ['metroidvania', /metroidvania/],
  ['roguelike', /rogue ?li[kt]e/],
  ['soulslike', /souls ?like/],
  ['puzle', /puzz?le|rompecabezas/],
  ['simulación', /simulat|simulacion|simulador|city build|construccion/],
  ['supervivencia', /surviv|supervivencia/],
  ['sigilo', /stealth|sigilo/],
  ['mundo abierto', /open world|mundo abierto|sandbox/],
  ['lucha', /fighting|\blucha\b/],
  ['carreras', /racing|carreras/],
  ['narrativo', /narrativ|visual novel|novela visual|interactive (film|drama|fiction)|story rich/],
  ['multijugador', /multiplayer|multijugador|\bmoba\b|\bmmo|battle royale|co ?op/],
];
export const GENEROS = REGLAS.map(r => r[0]);

/** Géneros nuestros a partir de los textos sueltos de cualquier web (inglés o español). */
export function traducir(textos: (string | undefined)[]): string[] {
  const ts = textos.filter(Boolean).map(t => normal(t!));
  return REGLAS.filter(([, r]) => ts.some(t => r.test(t))).map(r => r[0]);
}

/** Cuando mandan decenas de temas sueltos (los libros), valen los géneros que más se repiten. */
export function principales(textos: string[], cuantos = 5): string[] {
  const n = new Map<string, number>();
  for (const t of textos) for (const g of traducir([t])) n.set(g, (n.get(g) ?? 0) + 1);
  const xs = [...n].sort((a, b) => b[1] - a[1]), tope = xs[0]?.[1] ?? 0;
  return xs.filter(x => x[1] >= Math.min(2, tope)).slice(0, cuantos).map(x => x[0]);
}
