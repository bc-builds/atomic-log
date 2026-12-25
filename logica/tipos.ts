export const TIPOS = ['serie', 'peli', 'libro', 'juego'] as const;
export type Tipo = typeof TIPOS[number];
export const ESTADOS = ['curso', 'pendiente', 'terminado', 'abandonado'] as const;
export type Estado = typeof ESTADOS[number];

export interface Obra { tipo: Tipo; titulo: string; anio?: number; autor?: string; generos: string[]; portada?: string; tvmaze?: number; tmdb?: number }
export interface Ficha extends Obra {
  id: string;
  estado: Estado;
  nota?: number;        // 1 a 10
  temporada?: number;   // solo series
  avance?: number;      // episodio, página u horas
  vistos?: Record<string, string>;   // episodios vistos por temporada: { 1: '1-10' }
  total?: number;       // páginas del libro
  comentario?: string;
  inicio?: string;      // AAAA-MM-DD
  fin?: string;
  creada: number;
  mod: number;          // al juntar dos copias gana la más nueva
  borrada?: boolean;    // se guarda la marca para que no reviva al juntar
}
export interface Descarte { clave: string; mod: number; borrada?: boolean }
export interface Datos { version: 1; fichas: Ficha[]; descartes: Descarte[] }

export const NOMBRE: Record<Tipo, string> = { serie: 'Serie', peli: 'Película', libro: 'Libro', juego: 'Juego' };
export const PLURAL: Record<Tipo, string> = { serie: 'Series', peli: 'Películas', libro: 'Libros', juego: 'Juegos' };
export const AUTOR: Record<Tipo, string> = { serie: 'Creador', peli: 'Dirección', libro: 'Autor', juego: 'Estudio' };
export const ESTADO: Record<Estado, string> = { curso: 'En curso', pendiente: 'Pendiente', terminado: 'Terminado', abandonado: 'Abandonado' };
export const EN_CURSO: Record<Tipo, string> = { serie: 'Viendo', peli: 'Viendo', libro: 'Leyendo', juego: 'Jugando' };

export const HECHO: Record<Tipo, string> = { serie: 'Vista', peli: 'Vista', libro: 'Leído', juego: 'Jugado' };

const llano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const normal = (s: string) => llano(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const clave = (o: { tipo: Tipo; titulo: string }) => o.tipo + '|' + normal(o.titulo);
