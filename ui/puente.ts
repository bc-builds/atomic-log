import { App } from '@capacitor/app';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { apkNuevo } from '../logica/version';
import { tmdb } from './red';

interface Lista { version: string; sola: boolean }
/** Lo que cambia entre el PC (Electron), el móvil (Capacitor) y un navegador. El resto de la app no lo sabe. */
interface Pc { leer(): Promise<string | null>; guardar(json: string): Promise<void>; apartar(): Promise<void>; pedir(url: string): Promise<any>; exportar(nombre: string, json: string): Promise<boolean>; version(): Promise<string>; novedad(): Promise<Lista | null>; buscarVersion(): Promise<string>; instalar(): Promise<void>; alHaberNovedad(f: (n: Lista) => void): void; demo: boolean }
const pc = (window as any).pc as Pc | undefined;
const movil = Capacitor.isNativePlatform();
export const donde = movil ? 'movil' : 'pc';
export const demo = pc?.demo ?? new URLSearchParams(location.search).has('demo');

export const leer = async () => pc ? pc.leer() : localStorage.getItem('datos');
export const guardar = async (json: string) => pc ? pc.guardar(json) : localStorage.setItem('datos', json);
/** Unos datos que no se entienden no se pisan: se dejan a un lado. */
export const apartar = async () => pc ? pc.apartar() : localStorage.setItem('datos-rotos', localStorage.getItem('datos') ?? '');

/** Si la web dice que vamos muy rápido, se espera y se repite, pocas veces. */
export async function pedir(url: string): Promise<any> {
  for (let i = 1; ; i++) {
    try { return await una(url); } catch (err) {
      if (i > 2 || !/HTTP (429|5\d\d)/.test(String(err))) throw err;
      await new Promise(r => setTimeout(r, i * 2000));
    }
  }
}
async function una(url: string): Promise<any> {
  if (url.startsWith('tmdb:')) return tmdb(url);
  if (pc) return pc.pedir(url);
  if (movil) {
    const r = await CapacitorHttp.get({ url, headers: { 'User-Agent': 'AtomicLog/0.1 (Android)' }, connectTimeout: 12000, readTimeout: 12000 });
    if (r.status !== 200) throw Error('HTTP ' + r.status);
    return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
  }
  const r = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw Error('HTTP ' + r.status);
  return r.json();
}

/** Devuelve si se ha llegado a guardar. */
export async function exportar(nombre: string, json: string): Promise<boolean> {
  if (pc) return pc.exportar(nombre, json);
  if (movil) {
    const { uri } = await Filesystem.writeFile({ path: nombre, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
    return Share.share({ title: nombre, files: [uri] }).then(() => true, () => false);
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}

export const compartir = async (text: string): Promise<'compartido' | 'copiado' | 'nada'> => {
  if (movil) return Share.share({ text }).then(() => 'compartido', () => 'nada');
  await navigator.clipboard.writeText(text);
  return 'copiado';
};

/** Cada vez que se vuelve a la app. */
export const alMirar = (f: () => void) => { document.addEventListener('visibilitychange', () => { if (!document.hidden) f(); }); addEventListener('focus', f); };
export const alVolver = (f: () => boolean) => { if (movil) App.addListener('backButton', () => { if (!f()) App.exitApp(); }); };

/* ---- versiones nuevas: en Windows se baja sola y se pone al cerrar; Android obliga a que la instales tú ---- */
export interface Novedad { texto: string; version: string; boton: string; poner: () => unknown }
export const version = async () => pc ? pc.version() : movil ? (await App.getInfo()).version : '';
const enPc = ({ version, sola }: Lista): Novedad => ({ version, texto: `Hay versión nueva: ${version}.${sola ? ' Se instala sola al cerrar' : ''}`, boton: 'Actualizar', poner: () => pc!.instalar() });
async function enMovil(): Promise<Novedad | null> {
  const n = apkNuevo(await una('https://api.github.com/repos/bc-builds/atomic-log/releases/latest'), await version());
  return n && { version: n.version, texto: `Hay versión nueva: ${n.version}`, boton: 'Bajar', poner: () => { window.open(n.url, '_blank'); } };   // lo baja el navegador del móvil
}
export function vigilar(f: (n: Novedad) => void) {
  if (demo) return;
  if (pc) {
    pc.alHaberNovedad(n => f(enPc(n)));
    void pc.novedad().then(n => { if (n) f(enPc(n)); });
  } else if (movil) {
    let ultima = 0;
    const mirar = () => { if (Date.now() - ultima > 3_600_000) { ultima = Date.now(); enMovil().then(n => { if (n) f(n); }, () => { ultima = 0; }); } };
    mirar();
    App.addListener('resume', mirar);
  }
}
/** Lo que se dice al pulsar «Buscar ahora». */
export async function buscarVersion(f: (n: Novedad) => void): Promise<string> {
  if (pc) return pc.buscarVersion();
  if (!movil) return 'Solo se actualiza la app instalada.';
  try {
    const n = await enMovil();
    if (n) f(n);
    return n ? `Hay una nueva: la ${n.version}.` : 'Tienes la última versión.';
  } catch { return 'No he podido mirar si hay versión nueva. Prueba más tarde.'; }
}
