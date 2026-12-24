import { app, net } from 'electron';
import { autoUpdater } from 'electron-updater';
import { createHash } from 'node:crypto';
import { appendFileSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { sumaDe } from '../logica/version';

const MINUTO = 60_000, INTENTOS = 2;
// solo para probar.ps1: una carpeta con latest.yml, release.json y el instalador
const PRUEBA = process.env.ATOMIC_LOG_VERSIONES;
// el portable no está instalado: no hay nada que sustituir
const instalada = () => app.isPackaged && !process.env.PORTABLE_EXECUTABLE_DIR;
const suma = (f: string) => createHash('sha256').update(readFileSync(f)).digest('hex');

export interface Lista { version: string; sola: boolean }
/** Baja las versiones nuevas de Releases por detrás y las instala al cerrar la app, o antes si lo pides. */
export class Actualizador {
  /** Lo que se enseña en el aviso. `sola`: ya está bajada y se pondrá al cerrar. */
  novedad: Lista | null = null;
  apagando = false;
  private bajada: { version: string; exe: string; sha256: string } | null = null;
  private enMarcha: Promise<void> | null = null;
  constructor(private cambia: () => void) {}

  private en = (f: string) => join(app.getPath('userData'), f);
  private apuntar = (x: unknown) => { try { appendFileSync(this.en('actualizar.log'), `${new Date().toISOString()} ${x instanceof Error ? x.message : x}\n`); } catch { /* sin registro se vive */ } };
  private intentos(version: string): number {
    try { const x = JSON.parse(readFileSync(this.en('intentos.json'), 'utf8')); return x.version === version ? x.n : 0; } catch { return 0; }
  }

  empezar() {
    if (!instalada()) return;
    try { if (statSync(this.en('actualizar.log')).size > 200_000) rmSync(this.en('actualizar.log')); } catch { /* aún no hay */ }
    this.apuntar(`Abierta la ${app.getVersion()}`);
    autoUpdater.logger = { info() {}, warn: this.apuntar, error: this.apuntar };
    autoUpdater.on('error', () => {});   // ya se apunta donde se espera
    autoUpdater.autoDownload = autoUpdater.autoInstallOnAppQuit = false;   // antes hay que comprobar la suma
    if (PRUEBA) autoUpdater.setFeedURL({ provider: 'generic', url: PRUEBA });
    const mirar = () => void this.mirar().then(() => 360, () => 10).then(minutos => setTimeout(mirar, minutos * MINUTO));
    mirar();
  }
  /** Una cada vez: el botón de Ajustes y el reloj pueden coincidir. */
  private mirar(aunqueFalle = false): Promise<void> {
    return this.enMarcha ??= this.buscarYBajar(aunqueFalle).catch(e => { this.apuntar(`No se ha podido: ${e.message}`); throw e; }).finally(() => { this.enMarcha = null; });
  }
  private async buscarYBajar(aunqueFalle: boolean) {
    const r = await autoUpdater.checkForUpdates();
    const version = r?.isUpdateAvailable ? r.updateInfo.version : '';
    this.apuntar(`Tengo la ${app.getVersion()}, ${version ? `hay una nueva: ${version}` : 'es la última'}`);
    if (!version || this.bajada?.version === version) return;
    this.bajada = null;
    const falla = this.intentos(version) >= INTENTOS;
    if (falla && !aunqueFalle) {
      this.apuntar(`La ${version} ha fallado ${INTENTOS} veces: no se instala sola`);
      this.poner({ version, sola: false });
      return;
    }
    const g = await net.fetch(PRUEBA ? `${PRUEBA}/release.json` : `https://api.github.com/repos/bc-builds/atomic-log/releases/tags/v${version}`, { signal: AbortSignal.timeout(20_000), credentials: 'omit' });
    if (!g.ok) throw Error('GitHub responde ' + g.status);
    const publicada = await g.json();
    const [exe] = await autoUpdater.downloadUpdate(r!.cancellationToken);
    const sha256 = sumaDe(publicada, basename(r!.updateInfo.files[0].url));
    if (!sha256 || suma(exe) !== sha256) {
      rmSync(exe, { force: true });
      throw Error(`El instalador de la ${version} no coincide con el SHA-256 publicado. Borrado`);
    }
    this.bajada = { version, exe, sha256 };
    this.apuntar(`La ${version} está lista`);
    this.poner({ version, sola: !falla });
  }
  private poner(n: Lista) { this.novedad = n; this.cambia(); }

  async buscar(): Promise<string> {
    if (!instalada()) return 'Solo se actualiza la app instalada.';
    try { await this.mirar(); } catch { throw Error('No he podido mirar si hay versión nueva. Revisa tu conexión y prueba otra vez.'); }
    return this.novedad ? `Hay versión nueva: ${this.novedad.version}.` : 'Tienes la última versión.';
  }
  /** Al cerrar: sin ventanas, sin volver a abrirla y nunca mientras se apaga Windows. */
  alCerrar(): boolean {
    if (!this.novedad?.sola || !this.bajada) return false;
    if (this.apagando) { this.apuntar('Windows se está apagando: se deja para otro día'); return false; }
    const { version } = this.bajada;
    try { writeFileSync(this.en('intentos.json'), JSON.stringify({ version, n: this.intentos(version) + 1 })); }
    catch (e) { this.apuntar(e); return false; }   // sin poder contar, no se arriesga a insistir siempre
    return this.instalar(false);
  }
  /** Con el botón: ahora mismo, y se vuelve a abrir. */
  async ya() {
    if (!this.bajada) await this.mirar(true);
    if (!this.instalar(true)) throw Error('No se ha podido instalar');
  }
  private instalar(reabrir: boolean): boolean {
    if (!this.bajada) return false;
    const { version, exe, sha256 } = this.bajada;
    try { if (suma(exe) !== sha256) throw Error('ha cambiado desde que se bajó'); }   // por si alguien lo ha tocado
    catch (e) { this.apuntar(`No se instala la ${version}: ${(e as Error).message}`); rmSync(exe, { force: true }); this.bajada = null; return false; }
    this.apuntar(`Instalando la ${version}`);
    this.bajada = null;
    autoUpdater.quitAndInstall(true, reabrir);
    return true;
  }
}
