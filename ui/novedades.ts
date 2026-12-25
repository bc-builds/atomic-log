/** Lo que se cuenta una sola vez al actualizar. Lo más nuevo, arriba, con el número siguiente. */
export const NOVEDADES: { n: number; pc: string[]; movil: string[] }[] = [
  { n: 5,
    pc: ['Mis plataformas: marca las que tienes en Ajustes y las recomendaciones ponen primero lo que ya puedes ver.', 'En tu lista, «Lo puedo ver ya» deja solo lo que está en ellas.'],
    movil: ['Mis plataformas: marca las que tienes en Ajustes y las recomendaciones ponen primero lo que ya puedes ver.', 'En tu lista, «Lo puedo ver ya» deja solo lo que está en ellas.'] },
  { n: 4,
    pc: ['Calendario: qué episodios de tus series salen cada día. Está en Inicio.'],
    movil: ['Calendario: qué episodios de tus series salen cada día. Está en Inicio.'] },
  { n: 3,
    pc: ['Cada serie y cada peli dice dónde verla: Netflix, Prime Video… El país se cambia en Ajustes.'],
    movil: ['Cada serie y cada peli dice dónde verla: Netflix, Prime Video… El país se cambia en Ajustes.'] },
  { n: 2,
    pc: ['En las series marcas cada episodio, por temporadas, y ves cuántos te quedan.', 'Cuando estás al día, te dice qué día sale el próximo.'],
    movil: ['En las series marcas cada episodio, por temporadas, y ves cuántos te quedan.', 'Cuando estás al día, te dice qué día sale el próximo.'] },
  { n: 1,
    pc: ['La app se actualiza sola al cerrarla. No hay que volver a bajar el instalador.', 'Un código en Ajustes une el PC y el móvil: la misma lista en los dos.', '«¿Qué hago hoy?» elige algo de tus pendientes.'],
    movil: ['Un código en Ajustes une el PC y el móvil: la misma lista en los dos.', '«¿Qué hago hoy?» elige algo de tus pendientes.', 'Cuando haya versión nueva te sale aquí, con un botón para bajarla.'] },
];
/** Qué contar, o nada. A quien acaba de instalarla todo le es nuevo, así que no se le cuenta. */
export function porContar(vista: string | null, yaLaUsaba: boolean, donde: 'pc' | 'movil', lista = NOVEDADES): string[] {
  if (vista === null && !yaLaUsaba) return [];
  return lista.filter(x => x.n > Number(vista ?? 0)).slice(0, 3).flatMap(x => x[donde]);
}
