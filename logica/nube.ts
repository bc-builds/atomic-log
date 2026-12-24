import { igual, juntar, leer } from './almacen';
import type { Datos } from './tipos';

/** Sincronizar sin cuentas: un código que solo tienes tú. De él salen la huella con la que se guarda y la clave que cifra; al servidor nunca llega. */
export type Llamar = (funcion: string, datos: object) => Promise<any>;
const LETRAS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // sin I, L, O ni U, que se confunden
export const codigoNuevo = () => bonito([...crypto.getRandomValues(new Uint8Array(20))].map(n => LETRAS[n % 32]).join(''));
export const bonito = (c: string) => c.match(/.{1,4}/g)!.join('-');
/** Lo que se escriba a mano, puesto bien; null si no puede ser un código. */
export function limpiar(texto: string): string | null {
  const c = texto.toUpperCase().replace(/[\s-]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
  return c.length === 20 && [...c].every(l => LETRAS.includes(l)) ? bonito(c) : null;
}

const huella = async (t: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
export const idDe = async (codigo: string) => [...await huella('atomic-log id|' + codigo)].map(b => b.toString(16).padStart(2, '0')).join('');
const claveDe = async (codigo: string) => crypto.subtle.importKey('raw', await huella('atomic-log clave|' + codigo), 'AES-GCM', false, ['encrypt', 'decrypt']);
const pasar = async (b: Uint8Array<ArrayBuffer>, por: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(por)).arrayBuffer());

export async function cerrar(json: string, codigo: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await claveDe(codigo), await pasar(new TextEncoder().encode(json), new CompressionStream('gzip'))));
  let s = '';
  for (const b of [iv, c]) for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
}
export async function abrir(cuerpo: string, codigo: string): Promise<string> {
  const b = Uint8Array.from(atob(cuerpo), c => c.charCodeAt(0));
  const claro = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await claveDe(codigo), b.slice(12)));
  return new TextDecoder().decode(await pasar(claro, new DecompressionStream('gzip')));
}

export class SinCopia extends Error {}
export class Nube {
  private version = 0;
  private subido: Datos | null = null;   // lo último que sabemos que hay allí
  /** `nueva`: todavía no hay nada en el servidor con este código. */
  constructor(readonly codigo: string, private nueva: boolean, private llamar: Llamar) {}

  /** Trae, junta y sube lo que falte. `mios` se lee cada vez: puede cambiar mientras se espera a la red. */
  async sincronizar(mios: () => Datos, poner: (d: Datos) => void): Promise<void> {
    const id = await idDe(this.codigo);
    for (let i = 0; i < 5; i++) {
      const [hay] = await this.llamar('traer_lista', { p_id: id, p_version: this.version });
      if (!hay && !this.nueva) throw new SinCopia();
      if (hay?.cuerpo) {
        const suyos = leer(await abrir(hay.cuerpo, this.codigo));
        this.subido = suyos;
        this.version = hay.version;
        const juntos = juntar(mios(), suyos);
        if (!igual(juntos, mios())) poner(juntos);
      }
      const van = structuredClone(mios());
      if (this.subido && igual(van, this.subido)) return;
      const v = await this.llamar('guardar_lista', { p_id: id, p_version: hay ? this.version : 0, p_cuerpo: await cerrar(JSON.stringify(van), this.codigo) });
      this.nueva = false;
      if (v) { this.version = v; this.subido = van; return; }
      // otro aparato ha guardado entre medias: otra vuelta
    }
    throw Error('Demasiados cambios a la vez');
  }
  borrar = async () => this.llamar('borrar_lista', { p_id: await idDe(this.codigo) });
}
