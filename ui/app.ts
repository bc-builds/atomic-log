import { descartes, juntar, leer, mismaObra, vacio, vivas } from '../logica/almacen';
import { buscar, encontrar, enCatalogo, ordenar } from '../logica/buscar';
import { CATALOGO } from '../logica/catalogo';
import { llaveDonde, mirarDonde, PAISES, plataformas, resumen, tuyas, type Donde } from '../logica/donde';
import { casillas, cuales, diaDe, fechaDe, otroMes, salidas, type Salida } from '../logica/calendario';
import { conVistos, cuenta, de, encontrarSerie, traerGuia, type Cuenta, type Guia } from '../logica/episodios';
import { GENEROS } from '../logica/generos';
import { recomendar, type Consejo } from '../logica/gustos';
import { elegir, encaja, GANAS, RATOS, type Ganas, type Rato } from '../logica/hoy';
import { codigoNuevo, limpiar, Nube, SinCopia } from '../logica/nube';
import { coma, perfil } from '../logica/perfil';
import { AUTOR, clave, EN_CURSO, ESTADO, ESTADOS, HECHO, NOMBRE, normal, PLURAL, TIPOS, type Datos, type Estado, type Ficha, type Obra, type Tipo } from '../logica/tipos';
import { aprender, vecinas, type Memoria } from '../logica/tmdb';
import { abrirZip, completada, deArchivos, deSteam, novedades, type Traida } from '../logica/traer';
import { datosDemo } from './demo';
import { NOVEDADES, porContar } from './novedades';
import * as puente from './puente';
import * as red from './red';

type Vista = 'inicio' | 'calendario' | 'coleccion' | 'consejos' | 'perfil' | 'ajustes';
const VISTAS: [Vista, string][] = [['inicio', 'Inicio'], ['coleccion', 'Lista'], ['consejos', 'Para ti'], ['perfil', 'Perfil'], ['ajustes', 'Ajustes']];
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const e = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const hoy = () => new Date().toLocaleDateString('sv');   // AAAA-MM-DD, en hora local

let datos: Datos = vacio();
let vista: Vista = 'inicio';
let filtro = { tipo: '' as Tipo | '', estado: '' as Estado | '', texto: '', orden: 'mod', puedo: false };
let tipoConsejo: Tipo | '' = '';
let consejos: Consejo[] = [];
let halladas: Obra[] = [];
let tipoNuevo: Tipo | '' = '';
const recien = new Set<string>();   // añadidas sin cerrar el buscador: se pueden quitar con otro toque
let abierta: { obra: Obra; ficha?: Ficha } | null = null;
let busqueda = 0;

/* ---- datos ---- */
let cola = Promise.resolve();
function guardar() {
  if (puente.demo) return;
  const json = JSON.stringify(datos);
  cola = cola.then(() => puente.guardar(json)).catch(() => avisar('No se ha podido guardar. ¿Queda sitio en el disco?'));
  clearTimeout(luego);
  luego = window.setTimeout(() => void sincronizar(), 2000);
}
let luego = 0;
function poner(f: Ficha) {
  f.mod = Date.now();
  const i = datos.fichas.findIndex(x => x.id === f.id);
  if (i < 0) datos.fichas.push(f); else datos.fichas[i] = f;
  guardar();
}
function conFechas(f: Ficha): Ficha {
  if (f.estado === 'curso' && !f.inicio) f.inicio = hoy();
  if (f.estado === 'terminado' && !f.fin) f.fin = hoy();
  return f;
}
const nueva = (o: Obra, estado: Estado): Ficha => conFechas({ tipo: o.tipo, titulo: o.titulo, anio: o.anio, autor: o.autor, generos: o.generos,
  portada: o.portada ?? fotos[clave(o)], tvmaze: o.tvmaze, tmdb: o.tmdb, id: crypto.randomUUID(), estado, creada: Date.now(), mod: 0 });

/* ---- sincronizar: al abrir, al volver, al cambiar algo y cada dos minutos ---- */
let nube: Nube | null = null, estadoNube = '', enMarcha: Promise<void> | null = null, otraVez = false;
function ponerNube(n: Nube | null) {
  nube = n;
  estadoNube = '';
  if (n) localStorage.setItem('nube', n.codigo); else localStorage.removeItem('nube');
}
function sincronizar(): Promise<void> {
  if (!nube || puente.demo) return Promise.resolve();
  if (enMarcha) { otraVez = true; return enMarcha; }
  const n = nube;
  return enMarcha = (async () => {
    try {
      await n.sincronizar(() => datos, d => { if (nube !== n) return; datos = d; const json = JSON.stringify(d); cola = cola.then(() => puente.guardar(json)).catch(() => {}); refrescar(); });
      estadoNube = `Al día a las ${new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}.`;
    } catch (err) {
      if (err instanceof SinCopia && nube === n) { ponerNube(null); refrescar(); avisar('La copia de la nube se ha borrado desde otro aparato. Tu lista sigue aquí.'); }
      else estadoNube = 'Ahora no hay conexión con la nube. Se guarda aquí y lo vuelvo a intentar solo.';
    }
    if ($('estadoNube')) $('estadoNube').textContent = estadoNube;
    enMarcha = null;
    if (otraVez) { otraVez = false; void sincronizar(); }
  })();
}
/** Pinta lo que ha llegado de fuera sin quitarte lo que estés escribiendo. */
function refrescar() {
  if (dialogo.open) return;   // al cerrarlo ya se pinta
  if (document.activeElement?.id === 'busca') $('resultado').innerHTML = resultado();
  else if (vista === 'calendario') { const a = document.activeElement as HTMLElement | null; pintarCalendario(a?.dataset.d ? `[data-d="${a.dataset.d}"]` : a?.dataset.id ? `[data-id="${CSS.escape(a.dataset.id)}"]` : '[data-nada]'); }
  else if (!document.activeElement?.matches('#vista input')) pintar();
}

/* ---- lo que TMDB sabe de lo que te gusta ---- */
const memoria: Memoria = JSON.parse(localStorage.getItem('tmdb') ?? '{}');
let aprendiendo = false;
async function aprenderGustos() {
  if (aprendiendo || puente.demo) return;
  aprendiendo = true;
  try { if (await aprender(vivas(datos), memoria, puente.pedir)) { localStorage.setItem('tmdb', JSON.stringify(memoria)); if (vista === 'consejos') refrescar(); } } catch { /* sin conexión o sin clave: queda el catálogo */ }
  aprendiendo = false;
}
function aconsejar(x: { tipo?: Tipo; cuantas?: number } = {}) {
  const con = { ...x, vecinas: vecinas(memoria) }, donde = vista;
  // de las mejores se mira dónde están; al saberlo se reordena, si no has empezado ya a bajar
  if (mias.size) void completar(recomendar(vivas(datos), descartes(datos), { ...con, cuantas: 3 * (x.cuantas ?? 12) }).map(c => c.obra), hubo => { if (hubo && vista === donde && scrollY < 200) refrescar(); });
  return recomendar(vivas(datos), descartes(datos), { ...con, aMano });
}

/* ---- portadas y géneros que faltan: se buscan de uno en uno y se recuerdan ---- */
const fotos: Record<string, string> = JSON.parse(localStorage.getItem('portadas') ?? '{}');
let buscandoFotos = false;
async function traerFotos() {
  if (buscandoFotos) return;
  buscandoFotos = true;
  const probadas = new Set<string>();
  for (let el; (el = [...document.querySelectorAll<HTMLElement>('[data-foto]')].find(x => !probadas.has(x.dataset.foto!)));) {
    const k = el.dataset.foto!;
    probadas.add(k);
    const mia = vivas(datos).find(f => clave(f) === k), obra = consejos.find(c => clave(c.obra) === k)?.obra ?? mia;
    if (!obra || k in fotos) continue;
    let fallo = false;
    const va = await encontrar(obra, u => puente.pedir(u).catch(err => { if (!u.startsWith('tmdb:')) fallo = true; throw err; }));
    if (!va && fallo) break;   // sin conexión o vamos muy rápido: otro día
    const url = obra.portada ? undefined : va?.portada;
    fotos[k] = obra.portada || va?.portada || '';
    const ahora = mia && vivas(datos).find(f => f.id === mia.id);
    if (ahora && !ahora.generos.length && va?.generos.length) {   // sin géneros no cuenta para el perfil ni las recomendaciones
      Object.assign(ahora, { generos: va.generos, autor: ahora.autor ?? va.autor, anio: ahora.anio ?? va.anio, mod: ahora.mod + 1 });
      guardar();
    }
    localStorage.setItem('portadas', JSON.stringify(fotos));
    if (url) for (const x of document.querySelectorAll<HTMLElement>('[data-foto]')) if (x.dataset.foto === k) x.insertAdjacentHTML('beforeend', imagen(url));
    await new Promise(r => setTimeout(r, 400));
  }
  buscandoFotos = false;
}

/* ---- episodios: la guía de cada serie, de TVmaze, se guarda y se repasa cada día (o cada mes si ya acabó) ---- */
const guias: Record<string, Guia> = JSON.parse(localStorage.getItem('guias') ?? '{}');
const fallidas = new Set<string>();   // no se han encontrado o no hay conexión: en esta sesión no se insiste
const guiaDe = (f: Ficha): Guia | undefined => f.tipo === 'serie' && f.tvmaze ? guias[f.tvmaze] : undefined;
const cuentaDe = (f: Ficha): Cuenta | null => { const g = guiaDe(f); return g?.eps.length ? cuenta(f, g) : null; };
const vieja = (g?: Guia, dias = 1) => !g || Date.now() / 864e5 - g.dia > (g.acabada ? 30 : dias);
async function ponerGuia(id: number): Promise<Guia> {
  guias[id] = await traerGuia(id, puente.pedir);
  const mias = new Set(vivas(datos).map(f => f.tvmaze));
  for (const k of Object.keys(guias)) if (Number(k) !== id && !mias.has(Number(k))) delete guias[k];
  try { localStorage.setItem('guias', JSON.stringify(guias)); } catch { /* no cabe: se vuelve a pedir otro día */ }
  return guias[id];
}
/** Apunta cuál es en TVmaze sin que cuente como tocada por ti. */
function esLaSerie(f: Ficha, id: number) {
  const mia = vivas(datos).find(x => x.id === f.id);
  if (mia && mia.tvmaze !== id) { Object.assign(mia, { tvmaze: id, mod: mia.mod + 1 }); guardar(); }
}
let trayendo = false;
const dudosas = new Set<string>();   // las que TVmaze no aclara cuáles son: lo eliges tú
/** Primero las que estás viendo. Las demás solo hacen falta en el calendario, y se repasan cada semana. */
function porMirar(): Ficha[] {
  const falta = (f: Ficha) => f.tipo === 'serie' && (f.estado === 'curso' || (vista === 'calendario' && f.estado !== 'abandonado')) && !fallidas.has(f.id) && vieja(guiaDe(f), f.estado === 'curso' ? 1 : 7);
  return vivas(datos).filter(falta).sort((a, b) => Number(b.estado === 'curso') - Number(a.estado === 'curso'));
}
async function traerGuias() {
  if (trayendo || !porMirar().length) return;
  trayendo = true;
  let seguidas = 0;
  for (let f; seguidas < 3 && (f = porMirar()[0]);) {   // tres fallos seguidos: no hay conexión
    try {
      const id = f.tvmaze ?? await encontrarSerie(f, puente.pedir);
      if (typeof id === 'number') { await ponerGuia(id); esLaSerie(f, id); } else { fallidas.add(f.id); dudosas.add(f.id); }
      seguidas = 0;
      if (vista === 'calendario' || (f.estado === 'curso' && (vista === 'inicio' || vista === 'coleccion'))) refrescar();
    } catch { fallidas.add(f.id); seguidas++; }
    await new Promise(r => setTimeout(r, 900));
  }
  trayendo = false;
  if (vista === 'calendario') refrescar();
}

/* ---- dónde verlo: solo de lo que tienes delante, y se recuerda tres días ---- */
let pais = localStorage.getItem('pais') ?? navigator.languages.map(l => l.split('-')[1]).find(p => PAISES.includes(p)) ?? 'ES';
let sitios: Record<string, Donde> = JSON.parse(localStorage.getItem('sitios') ?? '{}');
localStorage.removeItem('donde');   // hasta la 0.2.10, con otros nombres
let mias = new Set<string>(JSON.parse(localStorage.getItem('mias') ?? '[]'));   // las plataformas que pagas
const seVe = (o: Obra) => o.tipo === 'serie' || o.tipo === 'peli';
const sitioDe = (o: Obra) => { const d = sitios[llaveDonde(o)]; return d && Date.now() / 864e5 - d.dia < 4 ? d : undefined; };
/** ¿Puedes verlo ya? Aunque el dato tenga unos días, vale para ordenar. */
const aMano = (o: Obra) => { const d = mias.size && seVe(o) ? sitios[llaveDonde(o)] : undefined; return d?.dia && d.id ? tuyas(d, mias).length > 0 : undefined; };
const claseDonde = (d?: Donde) => d && mias.size && !tuyas(d, mias).length ? 'donde ajena' : 'donde';
const pendientes = new Map<string, Obra>();   // lo que hay en pantalla y aún no se sabe
function dondeVer(o: Obra) {
  if (!seVe(o)) return '';
  const k = llaveDonde(o), d = sitioDe(o);
  if (!d) pendientes.set(k, o);
  return `<p class="${claseDonde(d)}"${d ? '' : ` data-donde="${e(k)}"`}>${d ? e(resumen(d, mias)) : 'Mirando dónde verla…'}</p>`;
}
const entero = (d: Donde) => `<p>${d.incluido.length || d.alquiler.length || d.compra.length ? [['La tienes en', tuyas(d, mias)], [tuyas(d, mias).length ? 'También en' : 'Incluida en', d.incluido.filter(n => !tuyas(d, mias).includes(n))], ['De alquiler en', d.alquiler], ['De compra en', d.compra]].filter(x => x[1].length).map(([t, xs]) => `${t}: <b>${e((xs as string[]).join(', '))}</b>`).join('<br>') : e(resumen(d))}</p>`;
async function preguntar(o: Obra) {
  const k = llaveDonde(o), en = pais, d = await mirarDonde(o, en, puente.pedir, sitios[k]?.id);
  if (en !== pais) return false;
  sitios[k] = d;
  pendientes.delete(k);
  try { localStorage.setItem('sitios', JSON.stringify(sitios)); } catch { sitios = { [k]: d }; }   // no cabe: se empieza de nuevo
  for (const x of document.querySelectorAll<HTMLElement>('[data-donde]')) if (x.dataset.donde === k) {
    if (x.dataset.entero) x.innerHTML = entero(d); else { x.textContent = resumen(d, mias); x.className = claseDonde(d); }
    delete x.dataset.donde;
  }
  return true;
}
/** Lo que hace falta saber aunque no esté en pantalla, para ordenar o filtrar. Solo si has dicho qué plataformas tienes. */
let tanda = 0;
async function completar(obras: Obra[], fin: (hubo: boolean) => void, paso?: (o: Obra) => void) {
  const yo = ++tanda, cola = mias.size && Date.now() - sitiosFallan > 60_000 ? obras.filter(o => seVe(o) && !sitioDe(o)) : [];
  let hubo = false;
  await Promise.all([1, 2, 3].map(async () => {
    for (let o; yo === tanda && (o = cola.shift());) try { await preguntar(o); hubo = true; if (yo === tanda) paso?.(o); } catch { sitiosFallan = Date.now(); cola.length = 0; }
  }));
  if (yo === tanda) fin(hubo);
}
let mirandoSitios = false, sitiosFallan = 0;
async function traerSitios() {
  if (mirandoSitios || Date.now() - sitiosFallan < 60_000) return quitarEspera();
  mirandoSitios = true;
  const cerca = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > -100 && r.top < innerHeight + 400; };
  const probadas = new Set<string>();
  for (let el; (el = [...document.querySelectorAll<HTMLElement>(dialogo.open ? 'dialog [data-donde]' : '[data-donde]')].find(x => !probadas.has(x.dataset.donde!) && cerca(x)));) {
    const k = el.dataset.donde!, o = pendientes.get(k);
    probadas.add(k);
    if (!o) continue;
    try {
      if (!await preguntar(o)) probadas.delete(k);
    } catch { sitiosFallan = Date.now(); break; }
  }
  mirandoSitios = false;
  if (Date.now() - sitiosFallan < 60_000) quitarEspera();
}
/** Sin conexión no se queda «mirando» para siempre. */
function quitarEspera() { if (!mirandoSitios) for (const x of document.querySelectorAll<HTMLElement>('[data-donde]')) x.textContent = 'No he podido mirar dónde verla'; }

/* ---- piezas ---- */
const imagen = (url: string) => `<span class="foto"><img src="${e(url)}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>`;
function tapa(o: Obra) {
  const url = o.portada ?? fotos[clave(o)];
  return `<div class="tapa" aria-hidden="true"${url === undefined || (!o.generos.length && !(clave(o) in fotos)) ? ` data-foto="${e(clave(o))}"` : ''}><span class="letra"><b>${e([...o.titulo.replace(/^[¡¿\s]+/, '')][0])}</b></span>${url ? imagen(url) : ''}</div>`;
}
const meta = (o: Obra) => e([NOMBRE[o.tipo], o.anio, o.autor].filter(Boolean).join(' · '));
const fecha = (s: number) => { const d = new Date(s * 1000); return d.toLocaleDateString('es', { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }); };
const quedan = (c: Cuenta) => c.quedan ? `Te queda${c.quedan > 1 ? 'n' : ''} ${c.quedan}` : c.proximo ? `Al día. El próximo, ${fecha(c.proximo[3])}` : 'Al día';
function avance(f: Ficha) {
  const c = f.estado === 'curso' || f.vistos ? cuentaDe(f) : null;
  if (c) return [c.ultimo && `T${c.ultimo[0]} · E${c.ultimo[1]}`, f.estado === 'terminado' && !c.quedan ? '' : quedan(c)].filter(Boolean).join(' · ');
  if (f.tipo === 'serie' && (f.temporada || f.avance)) return `T${f.temporada ?? 1} · E${f.avance ?? 0}`;
  if (f.tipo === 'libro' && f.avance) return `Pág. ${f.avance}${f.total ? ` de ${f.total}` : ''}`;
  if (f.tipo === 'juego' && f.avance) return `${f.avance} h`;
  return '';
}
const estadoDe = (f: Ficha) => f.estado === 'curso' ? EN_CURSO[f.tipo] : ESTADO[f.estado];
const MAS: Partial<Record<Tipo, [number, string]>> = { serie: [1, '+1 ep.'], libro: [10, '+10 pág.'], juego: [1, '+1 h'] };

function botonMas(f: Ficha) {
  const c = cuentaDe(f), t = c ? c.siguiente && `Visto T${c.siguiente[0]} E${c.siguiente[1]}` : MAS[f.tipo]?.[1];
  return t ? `<button data-a="mas" data-id="${e(f.id)}">${t}</button>` : '';
}
const tarjeta = (f: Ficha, botones = false) => `<li class="obra">${tapa(f)}<div class="cuerpo">
  <h2><button data-a="abrir" data-id="${e(f.id)}">${e(f.titulo)}</button></h2><p>${meta(f)}</p>${dondeVer(f)}
  <div class="pie">${f.nota ? `<span class="nota" aria-label="Nota: ${f.nota}">${f.nota}</span>` : ''}<span>${[botones ? '' : estadoDe(f), avance(f)].filter(Boolean).join(' · ')}</span>
  ${botones ? `<div class="grupo">${botonMas(f)}${f.tipo === 'serie' ? `<button data-a="episodios" data-id="${e(f.id)}">Episodios</button>` : ''}<button data-a="terminar" data-id="${e(f.id)}">Terminar</button></div>` : ''}</div>
</div></li>`;

function motivo(c: Consejo) {
  const [f, g] = c.por;
  const t = `<b>${e(f.titulo)}</b>`;
  const que = f.estado === 'curso' && !f.nota ? `Estás con ${t}` : f.nota ? `Le pusiste un ${f.nota} a ${t}` : `Terminaste ${t}`;
  return `${que}${g ? ` y te va <b>${e(g.titulo)}</b>` : ''}. ${c.vecina ? 'Suele gustar a la misma gente.' : c.mismoAutor ? `También de ${e(c.obra.autor)}.` : c.comunes.length ? `En común: ${e(c.comunes.join(', '))}.` : ''}`;
}
const consejo = (c: Consejo, i: number) => `<li class="obra">${tapa(c.obra)}<div class="cuerpo"><h2>${e(c.obra.titulo)}</h2><p>${meta(c.obra)}</p><p>${motivo(c)}</p>${dondeVer(c.obra)}
  <div class="pie"><div class="grupo"><button data-a="apuntar" data-i="${i}">Lo quiero</button><button data-a="conozco" data-i="${i}">Lo conozco</button><button data-a="descartar" data-i="${i}">Paso</button></div></div></div></li>`;

const radios = (nombre: string, xs: [string, string][], puesto: string, clase = '') =>
  `<div class="opciones ${clase}">${xs.map(([v, t]) => `<label><input type="radio" name="${nombre}" value="${v}"${v === puesto ? ' checked data-puesta="1"' : ''}><span>${t}</span></label>`).join('')}</div>`;
const tipos = (todos: string): [string, string][] => [['', todos], ...TIPOS.map(t => [t, PLURAL[t]] as [string, string])];
const titular = (t: string) => `<h1><span class="banda">${t}</span><span class="cursor"></span></h1>`;
const vacioCon = (t: string) => `<div class="vacio caja"><p>${t}</p><p><button data-a="anadir">+ Añadir</button></p></div>`;

/* ---- vistas ---- */
function inicio() {
  const fs = vivas(datos), curso = fs.filter(f => f.estado === 'curso').sort((a, b) => b.mod - a.mod);
  consejos = aconsejar({ cuantas: 3 });
  if (!fs.length) return titular('Apúntalo todo') + `<div class="vacio caja"><p>Series, pelis, libros y juegos: lo que has terminado, lo que tienes a medias y lo que quieres empezar.</p>
    <p>Ponles nota y con eso te hago un perfil y te recomiendo qué viene después.</p><div class="grupo"><button class="lleno" data-a="anadir">+ Añadir lo primero</button><button data-a="ir" data-v="ajustes">Ya tengo una lista</button></div></div>`;
  return titular('¿Seguimos?') +
    (fs.some(f => f.estado === 'pendiente' || f.estado === 'curso') ? `<p class="grandes"><button class="lleno grande" data-a="hoy">¿Qué hago hoy?</button>${fs.some(f => f.tipo === 'serie') ? '<button class="grande" data-a="ir" data-v="calendario">Calendario</button>' : ''}</p>` : fs.some(f => f.tipo === 'serie') ? '<p class="grandes"><button class="grande" data-a="ir" data-v="calendario">Calendario</button></p>' : '') +
    `<section><h2 class="titulo banda">Con esto estás ahora</h2>${curso.length ? `<ul class="lista">${curso.map(f => tarjeta(f, true)).join('')}</ul>` : vacioCon('No tienes nada a medias.')}</section>` +
    (consejos.length ? `<section><h2 class="titulo banda">Para ti</h2><ul class="lista">${consejos.map(consejo).join('')}</ul></section>` : '');
}

function filtradas() {
  const t = normal(filtro.texto);
  return vivas(datos).filter(f => (!filtro.tipo || f.tipo === filtro.tipo) && (!filtro.estado || f.estado === filtro.estado)
    && (!filtro.puedo || aMano(f)) && (!t || normal([f.titulo, f.autor, ...f.generos].join(' ')).includes(t)))
    .sort((a, b) => filtro.orden === 'nota' ? (b.nota ?? 0) - (a.nota ?? 0) || b.mod - a.mod : filtro.orden === 'titulo' ? a.titulo.localeCompare(b.titulo, 'es') : filtro.orden === 'anio' ? (b.anio ?? 0) - (a.anio ?? 0) : b.mod - a.mod);
}
const porSaber = () => vivas(datos).filter(f => seVe(f) && !sitioDe(f) && aMano(f) === undefined);
/** Con «Lo puedo ver ya» hay que mirarlas todas; van saliendo según se sabe. */
function mirarTodas() {
  const repinta = () => { if (vista === 'coleccion' && filtro.puedo && !dialogo.open) $('resultado').innerHTML = resultado(); };
  void completar(vivas(datos), () => { repinta(); void traerFotos(); }, repinta);
}
const resultado = () => {
  const r = filtradas();
  const faltan = filtro.puedo && Date.now() - sitiosFallan > 60_000 ? porSaber().length : 0;
  const mira = `<p id="mira" role="status">${faltan ? `Mirando dónde ${faltan === 1 ? 'está la que falta' : `están las ${faltan} que faltan`}…` : filtro.puedo && porSaber().length ? 'No he podido mirar todas. Revisa tu conexión.' : ''}</p>`;
  if (filtro.puedo && (r.length || porSaber().length)) return mira + (r.length ? `<ul class="lista">${r.map(f => tarjeta(f)).join('')}</ul>` : '');
  return r.length ? `<ul class="lista">${r.map(f => tarjeta(f)).join('')}</ul>` : filtro.puedo ? '<div class="vacio caja"><p>Nada de esto está en tus plataformas ahora mismo.</p><p><button data-a="plataformas">Mis plataformas</button></p></div>' : vacioCon(vivas(datos).length ? 'Nada con esos filtros.' : 'Aquí irá todo lo que apuntes.');
};
const coleccion = () => titular('Tu lista') + `<div class="filtros">${radios('tipo', tipos('Todo'), filtro.tipo)}
  ${radios('estado', [['', 'Todos'], ...ESTADOS.map(s => [s, ESTADO[s]] as [string, string])], filtro.estado)}
  <input id="busca" type="search" placeholder="Busca en tu lista" aria-label="Busca en tu lista" value="${e(filtro.texto)}">
  <label><select id="orden" aria-label="Ordenar">${[['mod', 'Lo último tocado'], ['nota', 'Mejor nota'], ['titulo', 'De la A a la Z'], ['anio', 'Más nuevo']].map(([v, t]) => `<option value="${v}"${v === filtro.orden ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
  <div class="opciones"><label><input type="checkbox" id="puedo"${filtro.puedo ? ' checked' : ''}><span>Lo puedo ver ya</span></label></div></div>
  <div id="resultado">${resultado()}</div>`;

function paraTi() {
  consejos = aconsejar({ tipo: tipoConsejo || undefined });
  void aprenderGustos();
  return titular('Para ti') + `<div class="filtros">${radios('tipoConsejo', tipos('De todo'), tipoConsejo)}</div>` +
    (!mias.size && consejos.length ? '<p class="sub">Dime qué plataformas tienes y pondré primero lo que ya puedes ver.</p><p><button data-a="plataformas">Mis plataformas</button></p>' : '') +
    (consejos.length ? `<ul class="lista">${consejos.map(consejo).join('')}</ul>` : vacioCon('Apunta algo que te haya gustado y ponle nota: de ahí salen las recomendaciones.'));
}

const barras = (xs: [string, number, string | number][]) => `<ul class="barras">${xs.map(([n, p, v]) => `<li><span>${e(n)}</span><i style="--p:${Math.round(p * 100)}%"></i><span>${v}</span></li>`).join('')}</ul>`;
const torres = (xs: [string, number][]) => { const m = Math.max(...xs.map(x => x[1]), 1); return `<ol class="torres">${xs.map(([n, v]) => `<li><span>${v || ''}</span><div><i style="--p:${100 * v / m}%"></i></div><span>${n}</span></li>`).join('')}</ol>`; };
function miPerfil() {
  const p = perfil(vivas(datos));
  if (!p.total) return titular(p.apodo) + vacioCon('Tu perfil sale de lo que apuntes y de las notas que pongas.');
  return titular(e(p.apodo)) + `<ul class="cifras">${p.porTipo.map(t => `<li><b>${t.total}</b>${PLURAL[t.tipo]}<br>${t.media === null ? 'Sin notas' : `Media ${coma(t.media)}`}</li>`).join('')}</ul>
  <div class="dos"><section class="panel" style="margin:0"><h2>Así eres</h2><ul class="frases">${(p.frases.length ? p.frases : ['Aún te conozco poco: apunta más cosas y ponles nota.']).map(f => `<li>${e(f)}</li>`).join('')}</ul></section>
  ${p.generos.length ? `<section class="panel" style="margin:0"><h2>Lo que más te tira</h2>${barras(p.generos.map(g => [g.genero, g.fuerza, g.veces]))}</section>` : ''}
  ${p.media === null ? '' : `<section class="panel" style="margin:0"><h2>Tus notas <span class="inv">${coma(p.media)}</span></h2>${torres(p.notas.map((v, i) => [String(i + 1), v]))}</section>`}
  ${p.decadas.length > 1 ? `<section class="panel" style="margin:0"><h2>De qué época es</h2>${barras(p.decadas.slice(-8).map(([d, n]) => [d < 1900 ? `Hacia ${d}` : `Años ${d < 2000 ? d % 100 : d}`, n / Math.max(...p.decadas.map(x => x[1])), n]))}</section>` : ''}
  ${p.autores.length ? `<section class="panel" style="margin:0"><h2>Repites con</h2><ul class="frases">${p.autores.map(([a, n]) => `<li>${e(a)} · ${n}</li>`).join('')}</ul></section>` : ''}</div>
  ${p.mejores.length ? `<section><h2 class="titulo banda">Tus favoritos</h2><ul class="lista">${p.mejores.map(f => tarjeta(f)).join('')}</ul></section>` : ''}
  <div class="grupo"><button class="lleno" data-a="compartir">Pasar mi perfil a alguien</button></div>`;
}
function textoPerfil() {
  const p = perfil(vivas(datos));
  return [`Mi perfil en Atomic Log: ${p.apodo}`, p.porTipo.filter(t => t.total).map(t => `${t.total} ${(t.total === 1 ? NOMBRE : PLURAL)[t.tipo].toLowerCase()}`).join(' · '), ...p.frases,
    ...(p.mejores.length ? ['', 'Te recomiendo:', ...p.mejores.map(f => `- ${f.titulo} (${NOMBRE[f.tipo].toLowerCase()}): ${f.nota}`)] : [])].join('\n');
}

const panel = (t: string, dentro: string) => `<section class="panel caja"><h2>${t}</h2>${dentro}</section>`;
const ajustes = () => titular('Ajustes') + panel('Sincronizar PC y móvil', nube
    ? `<p>Pon este código en tu otro aparato y tendrás siempre la misma lista en los dos:</p><p class="codigo">${nube.codigo}</p>
      <p>Quien tenga el código puede ver y cambiar tu lista. Guárdalo: si lo pierdes, nadie lo puede recuperar.</p><p id="estadoNube" role="status">${e(estadoNube)}</p>
      <div class="grupo"><button data-a="copiarCodigo">Copiar código</button><button data-a="sincroAhora">Sincronizar ahora</button><button data-a="desconectar">Desconectar este aparato</button><button data-a="borrarNube">Borrar de la nube</button></div>`
    : `<p>Sin cuentas ni contraseñas: un código une tus aparatos. Tu lista viaja cifrada y solo se abre con él.</p>
      <div class="grupo"><button class="lleno" data-a="crearNube">Crear mi código</button></div>
      <form id="unir" class="enlinea"><label>¿Ya tienes uno?<input id="codigo" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"></label><button>Unir</button></form>`)
  + panel('Dónde verlo', `<label class="pais">Tu país<select id="pais">${PAISES.map(p => [p, nombrePais(p)]).sort((a, b) => a[1].localeCompare(b[1], 'es')).map(([p, n]) => `<option value="${p}"${p === pais ? ' selected' : ''}>${e(n)}</option>`).join('')}</select></label>
    <p>En qué plataformas está cada serie y peli. Los datos son de JustWatch, a través de TMDB, y cambian a menudo.</p>
    <p>${mias.size ? `Tienes: <b>${e([...mias].join(', '))}</b>` : 'Marca las que tienes y pondré primero lo que ya puedes ver.'}</p><button data-a="plataformas">Mis plataformas</button>`)
  + panel('Traer lo que ya tienes', `<form id="steam" class="enlinea"><label>Steam: tu nombre de perfil o su dirección<input id="usuario" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="steamcommunity.com/id/…"></label><button>Traer juegos</button></form>
    <p>En Steam, Perfil → Editar → Privacidad, «Detalles de los juegos» tiene que estar en público.</p>
    <p><b>Letterboxd:</b> Settings → Data → Export your data. <b>Goodreads:</b> My Books → Import and export → Export Library. Elige aquí el archivo tal cual, el .zip o el .csv.</p>
    <button data-a="elegirCsv">Elegir archivo</button><input type="file" id="csv" accept=".csv,.zip,text/csv,application/zip,text/comma-separated-values" multiple hidden>`)
  + panel('Copia de seguridad', `<p>Un archivo con toda tu lista. Al cargarlo no se pisa nada: se juntan las dos y de cada ficha se queda la última que tocaste.</p>
    <div class="grupo"><button data-a="exportar">Guardar copia</button><button data-a="importar">Cargar copia</button></div><input type="file" id="archivo" accept=".json,application/json" hidden>`)
  + panel('Descartes', `<p>${descartes(datos).length ? `Has pasado de ${descartes(datos).length}. Si los recuperas, pueden volver a salir.` : 'No has descartado ninguna recomendación.'}</p>${descartes(datos).length ? '<button data-a="recuperar">Recuperar descartes</button>' : ''}`)
  + (version ? panel(`Versión ${e(version)}`, '<p>Busca versiones nuevas sola.</p><button data-a="buscarVersion">Buscar ahora</button>') : '')
  + panel('De dónde sale todo', `<p>Tu lista se guarda en este aparato y, si creas un código, cifrada en la nube. Las búsquedas van a TVmaze (series), TMDB y Wikipedia (pelis), Open Library (libros) y Wikipedia (juegos).
    Para recomendarte, y para saber dónde ver cada cosa, a TMDB se le pregunta por los títulos de tus series y pelis, sin decir quién eres.</p>
    <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>`);

/* ---- calendario de próximos episodios ---- */
let mes = '', diaElegido = '';   // vacíos: el mes de hoy y todos sus días
const enLetra = (dia: string, x: Intl.DateTimeFormatOptions) => fechaDe(dia).toLocaleDateString('es', x);
function nombreDia(dia: string) {
  const hoy = new Date(), manana = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1), t = `${enLetra(dia, { weekday: 'long' })} ${Number(dia.slice(8))}`;
  return dia === diaDe(hoy) ? `Hoy, ${t}` : dia === diaDe(manana) ? `Mañana, ${t}` : t[0].toUpperCase() + t.slice(1);
}
const sale = (s: Salida) => `<li><h3><button data-a="episodios" data-id="${e(s.ficha.id)}">${e(s.ficha.titulo)}</button></h3><p>${e(cuales(s.eps))}${s.vistos === s.eps.length ? ' · Visto' : ''}</p>${dondeVer(s.ficha)}</li>`;
function calendario() {
  const hoy = diaDe(new Date()), este = hoy.slice(0, 7), todas = salidas(vivas(datos), guiaDe, este + '-01');
  mes ||= este;
  const suyas = todas.filter(s => s.dia.startsWith(mes)), quedan = todas.filter(s => s.dia >= hoy), ultimo = todas.at(-1)?.dia.slice(0, 7) ?? este;
  const ver = diaElegido ? suyas.filter(s => s.dia === diaElegido) : suyas.filter(s => s.dia >= hoy), dias = [...new Set(ver.map(s => s.dia))];
  const luego = quedan.find(s => s.dia.slice(0, 7) > mes), faltan = porMirar().length, dudas = vivas(datos).filter(f => dudosas.has(f.id) && !f.tvmaze);
  const nombre = `${enLetra(mes, { month: 'long' })} ${mes.slice(0, 4)}`, flecha = (n: number, t: string, s: string, si: boolean) => `<button data-a="mes" data-m="${otroMes(mes, n)}" aria-label="${t}"${si ? '' : ' disabled'}>${s}</button>`;
  return titular('Calendario') + `<div class="calendario"><section class="mes" aria-label="${e(nombre)}"><div class="cab">${flecha(-1, 'Mes anterior', '←', mes > este)}<h2>${e(nombre[0].toUpperCase() + nombre.slice(1))}</h2>${flecha(1, 'Mes siguiente', '→', mes < ultimo)}</div>
    <div class="dias">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => `<span aria-hidden="true">${d}</span>`).join('')}${casillas(mes).map(d => {
      if (!d) return '<span></span>';
      const s = suyas.filter(x => x.dia === d), n = Number(d.slice(8)), es = d === hoy ? ' aria-current="date"' : '';
      return s.length ? `<button data-a="dia" data-d="${d}" aria-pressed="${d === diaElegido}" aria-label="${e(nombreDia(d))}: ${e(s.map(x => x.ficha.titulo).join(', '))}"${es}>${n}</button>` : `<span${es}>${n}</span>`;
    }).join('')}</div></section>
    <div class="agenda">${dias.map(d => `<section><h2 class="titulo banda">${e(nombreDia(d))}</h2><ul class="lista">${ver.filter(s => s.dia === d).map(sale).join('')}</ul></section>`).join('')}
      ${dias.length ? '' : `<div class="vacio caja"><p>${luego ? `Este mes no sale nada${mes === este ? ' más' : ''}. Lo siguiente es ${e(luego.ficha.titulo)}, el ${e(enLetra(luego.dia, { day: 'numeric', month: 'long', year: 'numeric' }))}.` : faltan ? 'Aún no hay nada.' : 'Ninguna de tus series tiene más episodios con fecha. En cuanto la anuncien, saldrán aquí.'}</p>${luego ? `<p><button data-a="mes" data-m="${luego.dia.slice(0, 7)}" aria-label="Ir a ese mes">Ir a ese mes</button></p>` : ''}</div>`}
      ${diaElegido ? `<p><button data-a="dia" data-d="${diaElegido}">Ver todo el mes</button></p>` : ''}
      ${faltan ? `<p role="status">${trayendo || !fallidas.size ? `Mirando las fechas de tus series: ${faltan === 1 ? 'falta 1' : `faltan ${faltan}`}…` : 'No he podido mirar todas tus series. Revisa tu conexión y vuelve a abrir la app.'}</p>` : [...fallidas].some(id => !dudosas.has(id)) ? '<p role="status">No he podido mirar todas tus series. Revisa tu conexión y vuelve a abrir la app.</p>' : ''}
      ${dudas.length ? `<p>De estas no sé cuál es la tuya. Tócalas y dímelo:</p><div class="grupo">${dudas.map(f => `<button data-a="episodios" data-id="${e(f.id)}">${e(f.titulo)}</button>`).join('')}</div>` : ''}</div></div>`;
}
function pintarCalendario(foco: string) {
  pintar();
  document.querySelector<HTMLElement>(`.calendario ${foco}`)?.focus({ preventScroll: true });
}
function pintar(arriba = false) {
  $('nav').innerHTML = VISTAS.map(([v, t]) => `<button data-a="ir" data-v="${v}"${v === vista || (v === 'inicio' && vista === 'calendario') ? ' aria-current="page"' : ''}>${t}</button>`).join('');
  $('vista').innerHTML = { inicio, calendario, coleccion, consejos: paraTi, perfil: miPerfil, ajustes }[vista]();
  if (arriba) scrollTo(0, 0);
  void traerFotos();
  void traerGuias();
  void traerSitios();
  if (vista === 'coleccion' && filtro.puedo) mirarTodas();
}

/* ---- añadir ---- */
const dialogo = $<HTMLDialogElement>('dialogo');
const cab = (t: string) => `<div class="cab"><h2>${t}</h2><button type="button" data-a="cerrar" aria-label="Cerrar">✕</button></div>`;
function abrirBuscador() {
  recien.clear();
  dialogo.className = 'buscador';
  dialogo.innerHTML = `<div class="fijo">${cab('Añadir')}<div class="dentro"><input id="titulo" type="search" autocomplete="off" enterkeyhint="search" placeholder="Título, sin más" aria-label="Título" autofocus>
    ${radios('tipoNuevo', tipos('Todo'), tipoNuevo)}</div></div><div id="halladas"></div>`;
  if (!dialogo.open) dialogo.showModal();
  teclear();
}
const enLista = (o: Obra) => vivas(datos).find(f => mismaObra(f, o));
/** Una fila del buscador: un toque la apunta y otro le pone nota, sin salir de ahí. */
function fila(o: Obra, i: number) {
  const f = enLista(o);
  const boton = (s: Estado, t: string) => `<button data-a="marcar" data-i="${i}" data-s="${s}" aria-pressed="${f?.estado === s}">${t}</button>`;
  return `<li data-fila="${i}">${tapa(o)}<div><b><button class="nombre" data-a="elegir" data-i="${i}">${e(o.titulo)}</button></b><p>${meta(o)}</p>${dondeVer(o)}
    <div class="grupo">${boton('terminado', HECHO[o.tipo])}${boton('curso', EN_CURSO[o.tipo])}${boton('pendiente', 'Pendiente')}</div>
    ${f && f.estado !== 'pendiente' ? `<div class="grupo puntos" role="group" aria-label="Nota">${Array.from({ length: 10 }, (_, n) => `<button data-a="puntuar" data-i="${i}" data-n="${n + 1}" aria-pressed="${f.nota === n + 1}">${n + 1}</button>`).join('')}</div>` : ''}</div></li>`;
}
function repintarFila(i: string, foco: string) {
  document.querySelector(`[data-fila="${i}"]`)!.outerHTML = fila(halladas[Number(i)], Number(i));
  document.querySelector<HTMLElement>(`[data-fila="${i}"] ${foco}`)?.focus();
}
/** Sin escribir nada: títulos conocidos para llenar la lista a toques. */
function sugerir() {
  const libres = CATALOGO.filter(o => (!tipoNuevo || o.tipo === tipoNuevo) && !enLista(o)).map(o => ({ o, r: Math.random() })).sort((a, b) => a.r - b.r);
  halladas = libres.slice(0, 12).map(x => x.o);
  $('halladas').innerHTML = `<p class="estado">¿Cuáles conoces? Toca y listo.</p><ul class="halladas">${halladas.map(fila).join('')}</ul>${libres.length > 12 ? '<div class="dentro"><button data-a="otros">Enséñame otros</button></div>' : ''}`;
  void traerSitios();
}
let espera = 0;
function teclear() {
  clearTimeout(espera);
  const texto = $<HTMLInputElement>('titulo').value.trim(), mia = ++busqueda;
  const cuales = tipoNuevo ? [tipoNuevo] : [...TIPOS];
  dialogo.scrollTop = 0;
  if (!texto) return sugerir();
  const mias = ordenar(texto, cuales.flatMap(t => enCatalogo(texto, t)));
  halladas = mias.slice(0, 8);
  $('halladas').innerHTML = `<ul class="halladas">${halladas.map(fila).join('')}</ul><p class="estado" role="status"></p>
    <div class="dentro amano"><p>¿No sale? Añade «${e(texto)}» a mano:</p><div class="grupo">${cuales.map(t => `<button data-a="amano" data-t="${t}">${NOMBRE[t]}</button>`).join('')}</div></div>`;
  if (texto.length < 2) return;
  const dice = (t: string) => { dialogo.querySelector('.estado')!.textContent = t; };
  dice('Buscando…');
  espera = window.setTimeout(async () => {
    const fallan: Tipo[] = [];
    let llegadas: Obra[] = [];
    // lo que ya se ve no se mueve de sitio, para no tocar otra cosa sin querer: lo nuevo va debajo
    const soltar = () => {
      if (mia !== busqueda) return;
      for (const o of ordenar(texto, llegadas)) {
        const i = halladas.findIndex(x => mismaObra(x, o));
        if (i >= 0) halladas[i] = { ...halladas[i], tvmaze: halladas[i].tvmaze ?? o.tvmaze, tmdb: halladas[i].tmdb ?? o.tmdb };
        if (i < 0) { halladas.push(o); dialogo.querySelector('ul.halladas')!.insertAdjacentHTML('beforeend', fila(o, halladas.length - 1)); }
        else if (!halladas[i].portada && o.portada) { halladas[i] = { ...halladas[i], portada: o.portada }; dialogo.querySelector(`[data-fila="${i}"] .tapa`)!.outerHTML = tapa(halladas[i]); }
      }
      llegadas = [];
    };
    let abierto = false;
    const todas = Promise.all(cuales.map(t => buscar(texto, t, puente.pedir).then(r => { llegadas.push(...r.slice(0, tipoNuevo ? 12 : 5)); if (abierto) soltar(); }, () => { fallan.push(t); })));
    await Promise.race([todas, new Promise(r => setTimeout(r, 1500))]);   // las rápidas salen juntas y ordenadas
    abierto = true;
    soltar();
    await todas;
    if (mia !== busqueda) return;
    void traerSitios();
    dice(fallan.length ? `No he podido buscar ${fallan.map(t => PLURAL[t].toLowerCase()).join(', ')} en internet.` : halladas.length ? '' : 'No sale nada. Prueba con el título original.');
  }, 400);
}

/* ---- ficha ---- */
const nombrePais = (p: string) => new Intl.DisplayNames('es', { type: 'region' }).of(p) ?? p;
function dondeEntero(o: Obra) {
  const d = sitioDe(o);
  if (d) return entero(d);
  pendientes.set(llaveDonde(o), o);
  return `<div data-entero="1" data-donde="${e(llaveDonde(o))}"><p>Mirando…</p></div>`;
}
function abrirFicha(obra: Obra, ficha?: Ficha, estado?: Estado) {
  busqueda++;
  dialogo.className = '';
  abierta = { obra, ficha };
  const f: Partial<Ficha> = ficha ?? {}, t = obra.tipo;
  const campo = (n: string, texto: string, v: unknown, x = 'type="number" inputmode="numeric" min="0"') => `<label>${texto}<input name="${n}" value="${e(v)}" ${x}></label>`;
  const va = estado ?? ficha?.estado ?? 'terminado';
  dialogo.innerHTML = `<form>${cab(ficha ? 'Editar' : 'Añadir')}<div class="dentro">
    <label>Título<input name="titulo" required value="${e(obra.titulo)}"></label>
    <fieldset><legend>Cómo va</legend>${radios('estado', ESTADOS.map(s => [s, s === 'curso' ? EN_CURSO[t] : ESTADO[s]]), va)}</fieldset>
    <fieldset><legend>Nota (tócala otra vez para quitarla)</legend>${radios('nota', Array.from({ length: 10 }, (_, i) => [String(i + 1), String(i + 1)]), String(f.nota ?? ''), 'notas')}</fieldset>
    ${t === 'peli' ? '' : t === 'serie' && ficha && cuentaDe(ficha) ? `<fieldset><legend>${e(avance(ficha)) || 'Episodios'}</legend><button type="button" data-a="episodios" data-id="${e(ficha.id)}">Marcar episodios</button></fieldset>` : `<div class="campos">${t === 'serie' ? campo('temporada', 'Temporada', f.temporada) + campo('avance', 'Episodio', f.avance) : t === 'libro' ? campo('avance', 'Página', f.avance) + campo('total', 'Páginas en total', f.total) : campo('avance', 'Horas jugadas', f.avance)}</div>`}
    ${seVe(obra) ? `<fieldset><legend>Dónde verla (${e(nombrePais(pais))})</legend>${dondeEntero(obra)}</fieldset>` : ''}
    <label>Qué te ha parecido<textarea name="comentario">${e(f.comentario)}</textarea></label>
    <details${obra.generos.length ? '' : ' open'}><summary>Datos y géneros</summary><div class="dentro">
      <div class="campos">${campo('anio', 'Año', obra.anio)}${campo('autor', AUTOR[t], obra.autor, 'type="text"')}</div>
      <div class="campos">${campo('inicio', 'Empezado', f.inicio, 'type="date"')}${campo('fin', 'Terminado', f.fin, 'type="date"')}</div>
      <fieldset><legend>Géneros (de aquí salen tu perfil y las recomendaciones)</legend><div class="opciones generos">${GENEROS.map(g => `<label><input type="checkbox" name="generos" value="${g}"${obra.generos.includes(g) ? ' checked' : ''}><span>${g}</span></label>`).join('')}</div></fieldset>
    </div></details>
    <div class="final"><button class="lleno">Guardar</button>${ficha ? '<button type="button" data-a="borrar">Borrar</button>' : ''}</div></div></form>`;
  if (!dialogo.open) dialogo.showModal();
  dialogo.scrollTop = 0;
  void traerSitios();
}
/** Al darla por terminada, todo lo emitido queda visto. */
function acabar(f: Ficha, antes?: Ficha): Ficha {
  const g = guiaDe(f), c = cuentaDe(f);
  if (f.estado !== 'terminado' || antes?.estado === 'terminado' || !g || !c) return f;
  return { ...conVistos(f, g, new Set(c.fuera.map(de))), estado: 'terminado', fin: f.fin };
}
function guardarFicha(form: HTMLFormElement) {
  const d = new FormData(form), { obra, ficha } = abierta!;
  const s = (n: string) => String(d.get(n) ?? '').trim() || undefined;
  const n = (k: string) => { const v = s(k); return v === undefined ? undefined : Number(v); };
  const f: Ficha = conFechas({ ...(ficha ?? nueva(obra, 'pendiente')), titulo: s('titulo') ?? obra.titulo, estado: s('estado') as Estado, nota: n('nota'), 
    ...(d.has('avance') && { temporada: n('temporada'), avance: n('avance'), total: n('total') }),
    comentario: s('comentario'), anio: n('anio'), autor: s('autor'), inicio: s('inicio'), fin: s('fin'), generos: d.getAll('generos') as string[] });
  poner(acabar(f, ficha));
  dialogo.close();
  avisar(`${f.titulo}: guardado.`);
}

/* ---- ventana de episodios ---- */
let mirando = '';   // la ficha abierta en ella
async function abrirEpisodios(f: Ficha) {
  busqueda++;
  mirando = f.id;
  dialogo.className = 'buscador';
  const marco = (dentro: string) => { dialogo.innerHTML = `<div class="fijo">${cab(e(f.titulo))}</div><div class="dentro">${dentro}</div>`; };
  if (!dialogo.open) dialogo.showModal();
  if (cuentaDe(f)) pintarEpisodios(true); else marco('<p role="status">Buscando los episodios…</p>');
  if (!vieja(guiaDe(f))) return;
  const sigue = () => dialogo.open && mirando === f.id;
  try {
    const id = f.tvmaze ?? await encontrarSerie(f, puente.pedir);
    if (!sigue()) return;
    if (typeof id !== 'number') return marco(id.length ? `<p>No sé cuál de estas es:</p><div class="grupo columna">${id.map(x => `<button data-a="esta" data-n="${x.id}">${e(x.titulo)}${x.anio ? ` (${x.anio})` : ''}</button>`).join('')}</div>`
      : '<p>No la encuentro en TVmaze. Prueba a cambiarle el título por el original.</p>');
    await elegirSerie(id);
  } catch { if (sigue() && !cuentaDe(f)) marco('<p>Ahora no puedo traer los episodios. Revisa tu conexión y prueba otra vez.</p>'); }
}
async function elegirSerie(id: number) {
  const ficha = mirando;
  await ponerGuia(id);
  esLaSerie(vivas(datos).find(f => f.id === ficha)!, id);
  if (dialogo.open && mirando === ficha) pintarEpisodios(true);
}
function pintarEpisodios(primera = false, anteriores = 0) {
  const f = vivas(datos).find(x => x.id === mirando), c = f && cuentaDe(f);
  if (!f || !c) { dialogo.querySelector('.dentro')!.innerHTML = '<p>TVmaze aún no tiene los episodios de esta serie.</p>'; return; }
  const g = guiaDe(f)!, fuera = new Set(c.fuera.map(de)), temporadas = [...new Set(g.eps.map(x => x[0]))].map(t => [t, g.eps.filter(x => x[0] === t)] as const);
  const abiertas = new Set(primera ? [String((c.siguiente ?? c.ultimo ?? g.eps[0])[0])] : [...dialogo.querySelectorAll<HTMLElement>('details[open]')].map(d => d.dataset.t));
  const baja = dialogo.scrollTop;
  dialogo.innerHTML = `<div class="fijo">${cab(e(f.titulo))}<div class="dentro cuenta"><p role="status"><b>${c.fuera.length - c.quedan} de ${c.fuera.length}</b> · ${e(quedan(c))}</p><i style="--p:${c.fuera.length ? 100 * (c.fuera.length - c.quedan) / c.fuera.length : 0}%"></i>
    ${anteriores ? `<button data-a="anteriores">Marcar también ${anteriores === 1 ? 'el anterior' : `los ${anteriores} anteriores`}</button>` : ''}</div></div>
    ${temporadas.map(([t, eps]) => {
      const han = eps.filter(x => fuera.has(de(x))), ve = han.filter(x => c.vistos.has(de(x))).length;
      return `<details class="temporada" data-t="${t}"${abiertas.has(String(t)) ? ' open' : ''}><summary><b>Temporada ${t}</b><span>${han.length ? `${ve}/${han.length}` : 'Sin estrenar'}</span></summary>
        ${han.length ? `<div class="toda"><button data-a="temporada" data-t="${t}">${ve === han.length ? 'Quitar toda' : 'Marcar toda'}</button></div>` : ''}
        <ul>${eps.map(x => `<li><label><input type="checkbox" name="episodio" value="${de(x)}"${c.vistos.has(de(x)) ? ' checked' : ''}${fuera.has(de(x)) || c.vistos.has(de(x)) ? '' : ' disabled'}><span>${x[1]}. ${e(x[2])}</span><span>${x[3] ? fecha(x[3]) : ''}</span></label></li>`).join('')}</ul></details>`;
    }).join('')}`;
  dialogo.scrollTop = primera ? 0 : baja;
}
let ultimoMarcado = '';
function marcarEpisodios(cambia: (v: Set<string>, c: Cuenta) => void, anteriores = 0) {
  const f = vivas(datos).find(x => x.id === mirando)!, c = cuentaDe(f)!, v = new Set(c.vistos);
  cambia(v, c);
  const n = conVistos(f, guiaDe(f)!, v);
  poner(conFechas(n));
  pintarEpisodios(false, anteriores);
  if (n.estado === 'terminado' && f.estado !== 'terminado') avisar(`${f.titulo}: terminada.`);
}
/** Los emitidos que van antes y siguen sin ver. */
const deAntes = (c: Cuenta, k: string) => c.fuera.slice(0, c.fuera.findIndex(x => de(x) === k)).filter(x => !c.vistos.has(de(x)));

/* ---- mis plataformas ---- */
async function abrirPlataformas() {
  dialogo.className = '';
  const marco = (dentro: string) => { dialogo.innerHTML = `${cab('Mis plataformas')}<div class="dentro" id="plataformas"><p>Marca las que tienes en ${e(nombrePais(pais))}. Lo que esté en ellas saldrá primero en «¿Qué hago hoy?» y en «Para ti».</p>${dentro}<p><button class="lleno" data-a="cerrar">Vale</button></p></div>`; };
  const chapas = (xs: string[]) => `<div class="opciones">${xs.map(n => `<label><input type="checkbox" name="plataforma" value="${e(n)}"${mias.has(n) ? ' checked' : ''}><span>${e(n)}</span></label>`).join('')}</div>`;
  const en = pais, guardada = JSON.parse(localStorage.getItem('plataformas') ?? 'null'), vale = guardada?.pais === en && Date.now() / 864e5 - guardada.dia < 30;
  let todas: string[] = vale ? guardada.lista : [], falla = '';
  if (!vale) {
    marco('<p role="status">Buscando las de tu país…</p>');
    if (!dialogo.open) dialogo.showModal();
    try {
      todas = await plataformas(en, puente.pedir);
      localStorage.setItem('plataformas', JSON.stringify({ pais: en, dia: Date.now() / 864e5, lista: todas }));
    } catch { falla = '<p>Ahora no puedo traer la lista. Revisa tu conexión y prueba otra vez.</p>'; }
    if (!dialogo.open || !document.getElementById('plataformas')) return;
  }
  const primeras = [...new Set([...mias, ...todas.slice(0, 16)])], resto = todas.filter(n => !primeras.includes(n));
  marco(falla + chapas(primeras) + (resto.length ? `<details><summary>Ver ${resto.length} más</summary>${chapas(resto)}</details>` : ''));
  if (!dialogo.open) dialogo.showModal();
}

/* ---- ¿qué hago hoy? ---- */
const plan = { rato: 'medio' as Rato, ganas: '' as Ganas, tipo: '' as Tipo | '' };
const yaSalidas = new Set<string>();
function abrirHoy() {
  yaSalidas.clear();
  dialogo.className = '';
  dialogo.innerHTML = `${cab('¿Qué hago hoy?')}<div id="toca" aria-live="polite"></div><div class="dentro"><fieldset><legend>Cuánto tiempo tienes</legend>${radios('rato', RATOS.map(x => [...x]), plan.rato)}</fieldset>
    <fieldset><legend>Qué te apetece</legend>${radios('ganas', GANAS.map(x => [...x]), plan.ganas)}</fieldset><fieldset><legend>De qué</legend>${radios('tipoHoy', tipos('De todo'), plan.tipo)}</fieldset></div>`;
  if (!dialogo.open) dialogo.showModal();
  sortear();
  void completar(vivas(datos).filter(f => f.estado === 'pendiente' || f.estado === 'curso'), () => {});
}
function sortear() {
  const f = elegir(vivas(datos), plan, yaSalidas, Math.random, aMano);
  if (!f) {
    $('toca').innerHTML = `<div class="dentro"><p>${yaSalidas.size ? 'No te queda nada más así.' : 'No tienes nada pendiente que encaje.'}</p><div class="grupo">${yaSalidas.size ? '<button data-a="repetir">Volver a empezar</button>' : ''}<button data-a="anadir">+ Añadir</button></div></div>`;
    return;
  }
  yaSalidas.add(f.id);
  const van = encaja(f, plan.ganas), porque = [f.estado === 'curso' ? `Lo tienes a medias${avance(f) ? `: ${avance(f)}` : ''}.` : 'Lo tenías pendiente.', van.length ? `Tiene ${van.join(' y ')}.` : ''].join(' ');
  $('toca').innerHTML = `<div class="toca">${tapa(f)}<div><h2>${e(f.titulo)}</h2><p>${meta(f)}</p><p>${e(porque)}</p>${dondeVer(f)}
    <div class="grupo"><button class="lleno" data-a="empezar" data-id="${e(f.id)}">Venga, este</button><button data-a="otro">Otro</button></div></div></div>`;
  void traerFotos();
  void traerSitios();
}

/* ---- traer de otros sitios ---- */
let traidas: ReturnType<typeof novedades> = [];
function revisar(ts: Traida[], de: string) {
  traidas = novedades(ts, vivas(datos));
  if (!ts.length) return avisar(`No he encontrado nada en ${de}.`);
  if (!traidas.length) return avisar(`Ya tienes todo lo de ${de}.`);
  dialogo.className = 'buscador';
  const como = (t: Traida) => t.estado === 'terminado' ? HECHO[t.tipo] : t.estado === 'curso' ? EN_CURSO[t.tipo] : 'Pendiente';
  // de Steam, lo que casi no has tocado sale sin marcar
  const puesta = (t: Traida) => t.tipo !== 'juego' || t.estado === 'curso' || (t.avance ?? 0) >= 1;
  dialogo.innerHTML = `<div class="fijo">${cab(`De ${de}`)}<div class="dentro"><p>${ts.length} en total${ts.length > traidas.length ? `, ${ts.length - traidas.length} ya las tienes` : ''}. Quita lo que no quieras.</p>
    <div class="grupo"><button class="lleno" data-a="quedar" id="quedar"></button><button data-a="todas">Marcar todo</button><button data-a="ninguna">Nada</button></div></div></div>
    <ul class="traidas">${traidas.map(({ t, ya }, i) => `<li><label><input type="checkbox" name="traida" value="${i}"${puesta(t) ? ' checked' : ''}><span><b>${e(t.titulo)}</b> ${e([ya ? 'Completar la tuya' : como(t), t.anio, t.avance && `${t.avance} h`, t.nota && `Nota ${t.nota}`].filter(Boolean).join(' · '))}</span></label></li>`).join('')}</ul>`;
  contar();
  if (!dialogo.open) dialogo.showModal();
  dialogo.scrollTop = 0;
}
const marcadas = () => [...document.querySelectorAll<HTMLInputElement>('[name=traida]:checked')].map(x => traidas[Number(x.value)]);
const contar = () => { $('quedar').textContent = `Añadir ${marcadas().length}`; };
function quedar() {
  const van = marcadas(), ahora = Date.now();
  van.forEach(({ t, ya }, i) => {
    const vieja = ya && datos.fichas.findIndex(f => f.id === ya.id && !f.borrada);
    // sin fecha de fin inventada: solo la que venga de allí
    if (vieja !== undefined && vieja >= 0) datos.fichas[vieja] = { ...completada(datos.fichas[vieja], t), mod: ahora - i };
    else datos.fichas.push({ ...nueva(t, 'pendiente'), ...t, creada: ahora - i, mod: ahora - i });
  });
  guardar();
  dialogo.close();
  avisar(`Listo: ${van.length} en tu lista.`);
}
const FALLOS: Record<string, string> = { usuario: 'Steam no encuentra ese perfil. Prueba a pegar la dirección entera.', privado: 'Steam no enseña tus juegos: pon «Detalles de los juegos» en público y prueba otra vez.', 'sin clave': 'Steam todavía no está conectado.' };
async function traerSteam(usuario: string) {
  if (!usuario) return;
  avisar('Preguntando a Steam…');
  try { revisar(deSteam((await red.steam(usuario)).juegos), 'Steam'); } catch (err) { avisar(FALLOS[(err as Error).message] ?? 'Steam no responde. Prueba más tarde.'); }
}
async function unir(texto: string) {
  const codigo = limpiar(texto);
  if (!codigo) return avisar('Ese código no está completo: son 20 letras y números.');
  const n = new Nube(codigo, false, red.llamar);
  avisar('Uniendo…');
  try { await n.sincronizar(() => datos, d => { datos = d; guardar(); }); } catch (err) { return avisar(err instanceof SinCopia ? 'Ese código no existe. Mira que esté bien copiado.' : 'No hay conexión con la nube. Prueba más tarde.'); }
  ponerNube(n);
  estadoNube = 'Al día.';
  pintar();
  avisar(`Unidos. Tienes ${vivas(datos).length} en tu lista.`);
}
/** Lo que no tiene vuelta atrás pide un segundo toque. */
function seguro(el: HTMLElement, pregunta: string) {
  if (el.dataset.seguro) return true;
  el.dataset.seguro = '1';
  el.textContent = pregunta;
  return false;
}

let reloj = 0;
function avisar(t: string) {
  // un <dialog> abierto tapa lo de fuera: el aviso se mete dentro
  (dialogo.open ? dialogo : document.body).append($('aviso'));
  $('aviso').textContent = t;
  $('aviso').hidden = false;
  clearTimeout(reloj);
  reloj = window.setTimeout(() => { $('aviso').hidden = true; }, 4000);
}

let novedad: puente.Novedad | null = null, version = '';
function hayNovedad(n: puente.Novedad) {
  novedad = n;
  $('novedad').innerHTML = `<p>${e(n.texto)}</p><button data-a="actualizar">${n.boton}</button>`;
  $('novedad').hidden = false;
}

/** Tras actualizarse, una sola vez: lo que ha cambiado. */
function contarNovedades(yaLaUsaba: boolean) {
  if (puente.demo) return;
  const xs = porContar(localStorage.getItem('novedades'), yaLaUsaba, puente.donde);
  localStorage.setItem('novedades', String(NOVEDADES[0].n));
  if (!xs.length) return;
  $('cambios').innerHTML = `<h2>Novedades</h2><ul class="frases">${xs.map(x => `<li>${e(x)}</li>`).join('')}</ul><button class="lleno" data-a="vale">Vale</button>`;
  $('cambios').hidden = false;
}

/* ---- acciones ---- */
const deId = (el: HTMLElement) => vivas(datos).find(f => f.id === el.dataset.id)!;
const ACCIONES: Record<string, (el: HTMLElement) => unknown> = {
  dia: el => { diaElegido = diaElegido === el.dataset.d ? '' : el.dataset.d!; pintarCalendario(`[data-d="${el.dataset.d}"]`); },
  mes: el => { mes = el.dataset.m!; diaElegido = ''; pintarCalendario(`[data-a=mes][aria-label="${el.getAttribute('aria-label')}"]:not(:disabled)`); },
  ir: el => { mes = diaElegido = ''; vista = el.dataset.v as Vista; pintar(true); },
  anadir: abrirBuscador,
  cerrar: () => dialogo.close(),
  abrir: el => abrirFicha(deId(el), deId(el)),
  terminar: el => abrirFicha(deId(el), deId(el), 'terminado'),
  episodios: el => abrirEpisodios(deId(el)),
  esta: el => elegirSerie(Number(el.dataset.n)),
  temporada: el => marcarEpisodios((v, c) => {
    const suyos = c.fuera.filter(x => x[0] === Number(el.dataset.t)).map(de), todos = suyos.every(k => v.has(k));
    for (const k of suyos) if (todos) v.delete(k); else v.add(k);
  }),
  anteriores: () => marcarEpisodios((v, c) => { for (const x of deAntes(c, ultimoMarcado)) v.add(de(x)); }),
  mas: el => {
    const f = { ...deId(el) }, c = cuentaDe(f);
    if (c?.siguiente) {
      const n = conFechas(conVistos(f, guiaDe(f)!, new Set(c.vistos).add(de(c.siguiente))));
      poner(n);
      pintar();
      document.querySelector<HTMLElement>(`[data-a=mas][data-id="${CSS.escape(f.id)}"]`)?.focus();
      return avisar(n.estado === 'terminado' ? `${f.titulo}: terminada.` : `${f.titulo}: ${avance(n)}`);
    }
    f.avance = (f.avance ?? 0) + MAS[f.tipo]![0];
    if (f.tipo === 'serie') f.temporada ??= 1;
    if (f.total) f.avance = Math.min(f.avance, f.total);
    poner(f);
    pintar();
    document.querySelector<HTMLElement>(`[data-a=mas][data-id="${CSS.escape(f.id)}"]`)?.focus();
    avisar(`${f.titulo}: ${avance(f)}`);
  },
  elegir: el => { const o = halladas[Number(el.dataset.i)], ya = enLista(o); abrirFicha(ya ?? o, ya); },
  otros: () => { sugerir(); dialogo.scrollTop = 0; },
  marcar: el => {
    const { i, s } = el.dataset, o = halladas[Number(i)], ya = enLista(o);
    if (ya?.estado === s) {
      if (!recien.has(ya!.id)) return;
      poner({ ...ya!, borrada: true });
    } else if (ya) poner(acabar(conFechas({ ...ya, estado: s as Estado }), ya));
    else { const f = nueva(o, s as Estado); recien.add(f.id); poner(f); }
    repintarFila(i!, `[data-s=${s}]`);
  },
  puntuar: el => {
    const { i, n } = el.dataset, f = enLista(halladas[Number(i)])!;
    poner({ ...f, nota: f.nota === Number(n) ? undefined : Number(n) });
    repintarFila(i!, `[data-n="${n}"]`);
  },
  amano: el => abrirFicha({ tipo: el.dataset.t as Tipo, titulo: $<HTMLInputElement>('titulo').value.trim(), generos: [] }),
  borrar: el => {
    if (!seguro(el, '¿Seguro? Borrar')) return;
    poner({ ...abierta!.ficha!, borrada: true });
    dialogo.close();
    avisar(`${abierta!.ficha!.titulo}: fuera de tu lista.`);
  },
  apuntar: el => { const o = consejos[Number(el.dataset.i)].obra; poner(nueva(o, 'pendiente')); pintar(); avisar(`${o.titulo}: en pendientes.`); },
  conozco: el => abrirFicha(consejos[Number(el.dataset.i)].obra),
  descartar: el => {
    const o = consejos[Number(el.dataset.i)].obra;
    datos.descartes = [...datos.descartes.filter(d => d.clave !== clave(o)), { clave: clave(o), mod: Date.now() }];
    guardar();
    pintar();
    avisar(`${o.titulo}: no vuelve a salir.`);
  },
  recuperar: () => { datos.descartes = datos.descartes.map(d => d.borrada ? d : { clave: d.clave, mod: Date.now(), borrada: true }); guardar(); pintar(); avisar('Recuperados.'); },
  compartir: async () => { if (await puente.compartir(textoPerfil()) === 'copiado') avisar('Copiado. Pégalo donde quieras.'); },
  exportar: async () => { if (await puente.exportar(`atomic-log-${hoy()}.json`, JSON.stringify(datos))) avisar('Copia guardada.'); },
  vale: () => { $('cambios').hidden = true; },
  actualizar: async () => {
    if (puente.donde === 'pc') avisar('Actualizando. Se vuelve a abrir sola.');
    await cola;   // nada a medio guardar
    try { await novedad?.poner(); } catch { avisar('No he podido actualizar. Prueba más tarde.'); }
  },
  buscarVersion: async () => avisar(await puente.buscarVersion(hayNovedad)),
  importar: () => $('archivo').click(),
  elegirCsv: () => $('csv').click(),
  hoy: abrirHoy,
  plataformas: () => abrirPlataformas(),
  otro: sortear,
  repetir: () => { yaSalidas.clear(); sortear(); },
  empezar: el => { const f = deId(el); poner(conFechas({ ...f, estado: 'curso' })); dialogo.close(); avisar(`${f.titulo}: a disfrutar.`); },
  quedar,
  todas: () => { for (const x of document.querySelectorAll<HTMLInputElement>('[name=traida]')) x.checked = true; contar(); },
  ninguna: () => { for (const x of document.querySelectorAll<HTMLInputElement>('[name=traida]')) x.checked = false; contar(); },
  crearNube: async () => {
    if (puente.demo) return avisar('En la demo no se sincroniza.');
    const n = new Nube(codigoNuevo(), true, red.llamar);
    try { await n.sincronizar(() => datos, d => { datos = d; guardar(); }); } catch { return avisar('No hay conexión con la nube. Prueba más tarde.'); }
    ponerNube(n);
    estadoNube = 'Al día.';
    pintar();
  },
  copiarCodigo: async () => { await navigator.clipboard.writeText(nube!.codigo); avisar('Copiado.'); },
  sincroAhora: async () => { await sincronizar(); avisar(estadoNube || 'Hecho.'); },
  desconectar: el => { if (!seguro(el, '¿Has guardado el código? Desconectar')) return; ponerNube(null); pintar(); avisar('Desconectado. Tu lista sigue aquí.'); },
  borrarNube: async el => {
    if (!seguro(el, '¿Seguro? Borrar de la nube')) return;
    const n = nube!;
    ponerNube(null);
    await enMarcha;
    try { await n.borrar(); } catch (err) { ponerNube(n); throw err; }
    pintar();
    avisar('Borrada de la nube. Tu lista sigue en tus aparatos.');
  },
};
addEventListener('click', async ev => {
  const t = ev.target as HTMLElement;
  if (t === dialogo) { dialogo.close(); return; }
  if (t instanceof HTMLInputElement && t.name === 'nota' && t.dataset.puesta) { t.checked = false; delete t.dataset.puesta; return; }
  if (t instanceof HTMLInputElement && t.name === 'nota') { for (const x of document.querySelectorAll<HTMLElement>('[name=nota]')) delete x.dataset.puesta; t.dataset.puesta = '1'; return; }
  const el = t.closest<HTMLElement>('[data-a]');
  if (!el) return;
  try { await ACCIONES[el.dataset.a!](el); } catch (err) { console.error(err); avisar('Eso no ha salido. Prueba otra vez.'); }
});
let bajando = 0;
addEventListener('scroll', () => { clearTimeout(bajando); bajando = window.setTimeout(() => void traerSitios(), 200); }, { capture: true, passive: true });
addEventListener('submit', ev => {
  ev.preventDefault();
  const f = ev.target as HTMLFormElement;
  if (f.id === 'unir') void unir($<HTMLInputElement>('codigo').value);
  else if (f.id === 'steam') void traerSteam($<HTMLInputElement>('usuario').value.trim());
  else guardarFicha(f);
});
addEventListener('keydown', ev => { if (ev.key === 'Enter' && (ev.target as HTMLElement).id === 'titulo') (ev.target as HTMLElement).blur(); });   // esconde el teclado del móvil
addEventListener('input', ev => {
  const t = ev.target as HTMLInputElement;
  if (t.id === 'titulo') teclear();
  if (t.id === 'busca') { filtro.texto = t.value; $('resultado').innerHTML = resultado(); void traerFotos(); void traerSitios(); }
});
addEventListener('change', async ev => {
  const t = ev.target as HTMLInputElement;
  if (t.id === 'pais') { pais = t.value; localStorage.setItem('pais', pais); for (const d of Object.values(sitios)) d.dia = 0; sitiosFallan = 0; localStorage.setItem('sitios', JSON.stringify(sitios)); avisar(`Listo: ${nombrePais(pais)}.`); }
  if (t.name === 'plataforma') { if (t.checked) mias.add(t.value); else mias.delete(t.value); localStorage.setItem('mias', JSON.stringify([...mias])); if (!mias.size) filtro.puedo = false; }
  if (t.id === 'puedo') {
    filtro.puedo = t.checked && mias.size > 0;
    if (t.checked && !mias.size) { t.checked = false; void abrirPlataformas(); }
    else { $('resultado').innerHTML = resultado(); void traerFotos(); void traerSitios(); if (filtro.puedo) mirarTodas(); }
  }
  if (t.name === 'tipoNuevo') { tipoNuevo = t.value as Tipo; teclear(); }
  if (t.name === 'tipoConsejo') { tipoConsejo = t.value as Tipo; pintar(); foco(t); }
  if (t.closest('#vista .filtros') && (t.name === 'tipo' || t.name === 'estado')) { (filtro as any)[t.name] = t.value; $('resultado').innerHTML = resultado(); void traerFotos(); void traerSitios(); }
  if (t.id === 'orden') { filtro.orden = t.value; $('resultado').innerHTML = resultado(); void traerSitios(); }
  if (t.name === 'traida') contar();
  if (t.name === 'episodio') {
    const k = ultimoMarcado = t.value, antes = t.checked ? deAntes(cuentaDe(vivas(datos).find(f => f.id === mirando)!)!, k).length : 0;
    marcarEpisodios(v => { if (t.checked) v.add(k); else v.delete(k); }, antes);
    document.querySelector<HTMLElement>(`[name=episodio][value="${k}"]`)?.focus({ preventScroll: true });
  }
  if (t.name === 'rato' || t.name === 'ganas' || t.name === 'tipoHoy') { (plan as any)[t.name === 'tipoHoy' ? 'tipo' : t.name] = t.value; yaSalidas.clear(); sortear(); }
  if (t.id === 'csv' && t.files?.length) {
    try {
      const archivos = (await Promise.all([...t.files].map(async f => /\.zip$/i.test(f.name) || f.type.includes('zip') ? abrirZip(await f.arrayBuffer()) : [{ nombre: f.name, texto: await f.text() }]))).flat();
      revisar(deArchivos(archivos), archivos.some(a => a.texto.includes('Exclusive Shelf')) ? 'Goodreads' : 'Letterboxd');
    } catch (err) { console.error(err); avisar('No he podido leer ese archivo.'); }
    t.value = '';
  }
  if (t.id === 'archivo' && t.files?.[0]) {
    try {
      const antes = vivas(datos).length;
      datos = juntar(datos, leer(await t.files[0].text()));
      guardar();
      pintar();
      avisar(`Listo: tenías ${antes} fichas y ahora hay ${vivas(datos).length}.`);
    } catch { avisar('Ese archivo no es una copia de Atomic Log.'); }
    t.value = '';
  }
});
const foco = (t: HTMLInputElement) => document.querySelector<HTMLElement>(`[name="${t.name}"][value="${t.value}"]`)?.focus();
// una portada que no carga deja ver la letra de debajo
addEventListener('error', ev => { const t = ev.target; if (t instanceof HTMLImageElement) t.closest(".foto")?.remove(); }, true);
dialogo.addEventListener('close', () => { busqueda++; document.body.append($('aviso')); pintar(); });
puente.alVolver(() => {
  if (dialogo.open) dialogo.close();
  else if (vista !== 'inicio') { vista = 'inicio'; pintar(true); }
  else return false;
  return true;
});

(async () => {
  let roto = false, yaLaUsaba = false;
  if (puente.demo) datos = datosDemo();
  else {
    const json = await puente.leer();
    yaLaUsaba = !!json;
    if (json) try { datos = leer(json); } catch { roto = true; await puente.apartar(); }
  }
  version = await puente.version();
  pintar();
  contarNovedades(yaLaUsaba);
  puente.vigilar(hayNovedad);
  const codigo = localStorage.getItem('nube');
  if (codigo && !puente.demo) nube = new Nube(codigo, false, red.llamar);
  void sincronizar();
  puente.alMirar(() => void sincronizar());
  setInterval(() => { if (!document.hidden) void sincronizar(); }, 120_000);
  setTimeout(() => void aprenderGustos(), 3000);
  if (roto) avisar('No he podido leer tu lista. La he dejado aparte sin tocarla y empiezas con una vacía.');
})();
