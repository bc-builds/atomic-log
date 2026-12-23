import { juntar, leer, vacio, vivas } from '../logica/almacen';
import { buscar, enCatalogo, ordenar, portada } from '../logica/buscar';
import { CATALOGO } from '../logica/catalogo';
import { GENEROS } from '../logica/generos';
import { recomendar, type Consejo } from '../logica/gustos';
import { coma, perfil } from '../logica/perfil';
import { AUTOR, clave, EN_CURSO, ESTADO, ESTADOS, HECHO, NOMBRE, normal, PLURAL, TIPOS, type Datos, type Estado, type Ficha, type Obra, type Tipo } from '../logica/tipos';
import { datosDemo } from './demo';
import * as puente from './puente';

type Vista = 'inicio' | 'coleccion' | 'consejos' | 'perfil' | 'ajustes';
const VISTAS: [Vista, string][] = [['inicio', 'Inicio'], ['coleccion', 'Lista'], ['consejos', 'Para ti'], ['perfil', 'Perfil'], ['ajustes', 'Ajustes']];
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const e = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const hoy = () => new Date().toLocaleDateString('sv');   // AAAA-MM-DD, en hora local

let datos: Datos = vacio();
let vista: Vista = 'inicio';
let filtro = { tipo: '' as Tipo | '', estado: '' as Estado | '', texto: '', orden: 'mod' };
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
}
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
  portada: o.portada ?? fotos[clave(o)], id: crypto.randomUUID(), estado, creada: Date.now(), mod: 0 });

/* ---- portadas de las recomendaciones: se buscan de una en una y se recuerdan ---- */
const fotos: Record<string, string> = JSON.parse(localStorage.getItem('portadas') ?? '{}');
let buscandoFotos = false;
async function traerFotos() {
  if (buscandoFotos) return;
  buscandoFotos = true;
  const probadas = new Set<string>();
  for (let el; (el = [...document.querySelectorAll<HTMLElement>('[data-foto]')].find(x => !probadas.has(x.dataset.foto!)));) {
    const k = el.dataset.foto!;
    probadas.add(k);
    const obra = consejos.find(c => clave(c.obra) === k)?.obra ?? vivas(datos).find(f => clave(f) === k);
    if (!obra || k in fotos) continue;
    let fallo = false;
    const url = await portada(obra, u => puente.pedir(u).catch(err => { fallo = true; throw err; }));
    if (!url && fallo) break;   // sin conexión o vamos muy rápido: otro día
    fotos[k] = url ?? '';
    localStorage.setItem('portadas', JSON.stringify(fotos));
    if (url) for (const x of document.querySelectorAll<HTMLElement>('[data-foto]')) if (x.dataset.foto === k) x.insertAdjacentHTML('beforeend', imagen(url));
    await new Promise(r => setTimeout(r, 400));
  }
  buscandoFotos = false;
}

/* ---- piezas ---- */
const imagen = (url: string) => `<span class="trama"><img src="${e(url)}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>`;
function tapa(o: Obra) {
  const url = o.portada ?? fotos[clave(o)];
  return `<div class="tapa" aria-hidden="true"${url === undefined ? ` data-foto="${e(clave(o))}"` : ''}><span class="letra"><b>${e([...o.titulo.replace(/^[¡¿\s]+/, '')][0])}</b></span>${url ? imagen(url) : ''}</div>`;
}
const meta = (o: Obra) => e([NOMBRE[o.tipo], o.anio, o.autor].filter(Boolean).join(' · '));
function avance(f: Ficha) {
  if (f.tipo === 'serie' && (f.temporada || f.avance)) return `T${f.temporada ?? 1} · E${f.avance ?? 0}`;
  if (f.tipo === 'libro' && f.avance) return `Pág. ${f.avance}${f.total ? ` de ${f.total}` : ''}`;
  if (f.tipo === 'juego' && f.avance) return `${f.avance} h`;
  return '';
}
const estadoDe = (f: Ficha) => f.estado === 'curso' ? EN_CURSO[f.tipo] : ESTADO[f.estado];
const MAS: Partial<Record<Tipo, [number, string]>> = { serie: [1, '+1 ep.'], libro: [10, '+10 pág.'], juego: [1, '+1 h'] };

const tarjeta = (f: Ficha, botones = false) => `<li class="obra">${tapa(f)}<div class="cuerpo">
  <h2><button data-a="abrir" data-id="${e(f.id)}">${e(f.titulo)}</button></h2><p>${meta(f)}</p>
  <div class="pie">${f.nota ? `<span class="nota" aria-label="Nota: ${f.nota}">${f.nota}</span>` : ''}<span>${[botones ? '' : estadoDe(f), avance(f)].filter(Boolean).join(' · ')}</span>
  ${botones ? `<div class="grupo">${MAS[f.tipo] ? `<button data-a="mas" data-id="${e(f.id)}">${MAS[f.tipo]![1]}</button>` : ''}<button data-a="terminar" data-id="${e(f.id)}">Terminar</button></div>` : ''}</div>
</div></li>`;

function motivo(c: Consejo) {
  const [f, g] = c.por;
  const t = `<b>${e(f.titulo)}</b>`;
  const que = f.estado === 'curso' && !f.nota ? `Estás con ${t}` : f.nota ? `Le pusiste un ${f.nota} a ${t}` : `Terminaste ${t}`;
  return `${que}${g ? ` y te va <b>${e(g.titulo)}</b>` : ''}. ${c.mismoAutor ? `También de ${e(c.obra.autor)}.` : c.comunes.length ? `En común: ${e(c.comunes.join(', '))}.` : ''}`;
}
const consejo = (c: Consejo, i: number) => `<li class="obra">${tapa(c.obra)}<div class="cuerpo"><h2>${e(c.obra.titulo)}</h2><p>${meta(c.obra)}</p><p>${motivo(c)}</p>
  <div class="pie"><div class="grupo"><button data-a="apuntar" data-i="${i}">Lo quiero</button><button data-a="conozco" data-i="${i}">Lo conozco</button><button data-a="descartar" data-i="${i}">Paso</button></div></div></div></li>`;

const radios = (nombre: string, xs: [string, string][], puesto: string, clase = '') =>
  `<div class="opciones ${clase}">${xs.map(([v, t]) => `<label><input type="radio" name="${nombre}" value="${v}"${v === puesto ? ' checked data-puesta="1"' : ''}><span>${t}</span></label>`).join('')}</div>`;
const tipos = (todos: string): [string, string][] => [['', todos], ...TIPOS.map(t => [t, PLURAL[t]] as [string, string])];
const titular = (t: string) => `<h1><span class="banda">${t}</span><span class="cursor"></span></h1>`;
const vacioCon = (t: string) => `<div class="vacio caja"><p>${t}</p><p><button data-a="anadir">+ Añadir</button></p></div>`;

/* ---- vistas ---- */
function inicio() {
  const fs = vivas(datos), curso = fs.filter(f => f.estado === 'curso').sort((a, b) => b.mod - a.mod);
  consejos = recomendar(fs, datos.descartes, { cuantas: 3 });
  if (!fs.length) return titular('Apúntalo todo') + `<div class="vacio caja"><p>Series, pelis, libros y juegos: lo que has terminado, lo que tienes a medias y lo que quieres empezar.</p>
    <p>Ponles nota y con eso te hago un perfil y te recomiendo qué viene después.</p><p><button class="lleno" data-a="anadir">+ Añadir lo primero</button></p></div>`;
  return titular('¿Seguimos?') +
    `<section><h2 class="titulo banda">Con esto estás ahora</h2>${curso.length ? `<ul class="lista">${curso.map(f => tarjeta(f, true)).join('')}</ul>` : vacioCon('No tienes nada a medias.')}</section>` +
    (consejos.length ? `<section><h2 class="titulo banda">Para ti</h2><ul class="lista">${consejos.map(consejo).join('')}</ul></section>` : '');
}

function filtradas() {
  const t = normal(filtro.texto);
  return vivas(datos).filter(f => (!filtro.tipo || f.tipo === filtro.tipo) && (!filtro.estado || f.estado === filtro.estado)
    && (!t || normal([f.titulo, f.autor, ...f.generos].join(' ')).includes(t)))
    .sort((a, b) => filtro.orden === 'nota' ? (b.nota ?? 0) - (a.nota ?? 0) || b.mod - a.mod : filtro.orden === 'titulo' ? a.titulo.localeCompare(b.titulo, 'es') : filtro.orden === 'anio' ? (b.anio ?? 0) - (a.anio ?? 0) : b.mod - a.mod);
}
const resultado = () => {
  const r = filtradas();
  return r.length ? `<ul class="lista">${r.map(f => tarjeta(f)).join('')}</ul>` : vacioCon(vivas(datos).length ? 'Nada con esos filtros.' : 'Aquí irá todo lo que apuntes.');
};
const coleccion = () => titular('Tu lista') + `<div class="filtros">${radios('tipo', tipos('Todo'), filtro.tipo)}
  ${radios('estado', [['', 'Todos'], ...ESTADOS.map(s => [s, ESTADO[s]] as [string, string])], filtro.estado)}
  <input id="busca" type="search" placeholder="Busca en tu lista" aria-label="Busca en tu lista" value="${e(filtro.texto)}">
  <label><select id="orden" aria-label="Ordenar">${[['mod', 'Lo último tocado'], ['nota', 'Mejor nota'], ['titulo', 'De la A a la Z'], ['anio', 'Más nuevo']].map(([v, t]) => `<option value="${v}"${v === filtro.orden ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
  <div id="resultado">${resultado()}</div>`;

function paraTi() {
  consejos = recomendar(vivas(datos), datos.descartes, { tipo: tipoConsejo || undefined });
  return titular('Para ti') + `<div class="filtros">${radios('tipoConsejo', tipos('De todo'), tipoConsejo)}</div>` +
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

const ajustes = () => titular('Ajustes') + `<section class="panel caja"><h2>Pasar tu lista entre el PC y el móvil</h2>
  <p>Guarda una copia aquí, mándatela y cárgala en el otro. No se pisa nada: se juntan las dos y de cada ficha se queda la última que tocaste.</p>
  <div class="grupo"><button data-a="exportar">Guardar copia</button><button data-a="importar">Cargar copia</button></div><input type="file" id="archivo" accept=".json,application/json" hidden></section>
  <section class="panel caja"><h2>Descartes</h2><p>${datos.descartes.length ? `Has pasado de ${datos.descartes.length}. Si los recuperas, pueden volver a salir.` : 'No has descartado ninguna recomendación.'}</p>
  ${datos.descartes.length ? '<button data-a="recuperar">Recuperar descartes</button>' : ''}</section>
  ${version ? `<section class="panel caja"><h2>Versión ${e(version)}</h2><p>Busca versiones nuevas al abrirse y cada hora.</p><button data-a="buscarVersion">Buscar ahora</button></section>` : ''}
  <section class="panel caja"><h2>De dónde sale todo</h2><p>Tu lista se guarda solo en este aparato. Las búsquedas van a TVmaze (series), Open Library (libros) y Wikipedia (pelis y juegos). Las recomendaciones se calculan aquí mismo.</p></section>`;

function pintar(arriba = false) {
  $('nav').innerHTML = VISTAS.map(([v, t]) => `<button data-a="ir" data-v="${v}"${v === vista ? ' aria-current="page"' : ''}>${t}</button>`).join('');
  $('vista').innerHTML = { inicio, coleccion, consejos: paraTi, perfil: miPerfil, ajustes }[vista]();
  if (arriba) scrollTo(0, 0);
  void traerFotos();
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
const enLista = (o: Obra) => vivas(datos).find(f => clave(f) === clave(o) && (!f.anio || !o.anio || Math.abs(f.anio - o.anio) <= 1));
/** Una fila del buscador: un toque la apunta y otro le pone nota, sin salir de ahí. */
function fila(o: Obra, i: number) {
  const f = enLista(o);
  const boton = (s: Estado, t: string) => `<button data-a="marcar" data-i="${i}" data-s="${s}" aria-pressed="${f?.estado === s}">${t}</button>`;
  return `<li data-fila="${i}">${tapa(o)}<div><b><button class="nombre" data-a="elegir" data-i="${i}">${e(o.titulo)}</button></b><p>${meta(o)}</p>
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
        const i = halladas.findIndex(x => clave(x) === clave(o) && (!x.anio || !o.anio || Math.abs(x.anio - o.anio) <= 1));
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
    dice(fallan.length ? `No he podido buscar ${fallan.map(t => PLURAL[t].toLowerCase()).join(', ')} en internet.` : halladas.length ? '' : 'No sale nada. Prueba con el título original.');
  }, 400);
}

/* ---- ficha ---- */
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
    ${t === 'peli' ? '' : `<div class="campos">${t === 'serie' ? campo('temporada', 'Temporada', f.temporada) + campo('avance', 'Episodio', f.avance) : t === 'libro' ? campo('avance', 'Página', f.avance) + campo('total', 'Páginas en total', f.total) : campo('avance', 'Horas jugadas', f.avance)}</div>`}
    <label>Qué te ha parecido<textarea name="comentario">${e(f.comentario)}</textarea></label>
    <details${obra.generos.length ? '' : ' open'}><summary>Datos y géneros</summary><div class="dentro">
      <div class="campos">${campo('anio', 'Año', obra.anio)}${campo('autor', AUTOR[t], obra.autor, 'type="text"')}</div>
      <div class="campos">${campo('inicio', 'Empezado', f.inicio, 'type="date"')}${campo('fin', 'Terminado', f.fin, 'type="date"')}</div>
      <fieldset><legend>Géneros (de aquí salen tu perfil y las recomendaciones)</legend><div class="opciones generos">${GENEROS.map(g => `<label><input type="checkbox" name="generos" value="${g}"${obra.generos.includes(g) ? ' checked' : ''}><span>${g}</span></label>`).join('')}</div></fieldset>
    </div></details>
    <div class="final"><button class="lleno">Guardar</button>${ficha ? '<button type="button" data-a="borrar">Borrar</button>' : ''}</div></div></form>`;
  if (!dialogo.open) dialogo.showModal();
  dialogo.scrollTop = 0;
}
function guardarFicha(form: HTMLFormElement) {
  const d = new FormData(form), { obra, ficha } = abierta!;
  const s = (n: string) => String(d.get(n) ?? '').trim() || undefined;
  const n = (k: string) => { const v = s(k); return v === undefined ? undefined : Number(v); };
  const f: Ficha = conFechas({ ...(ficha ?? nueva(obra, 'pendiente')), titulo: s('titulo') ?? obra.titulo, estado: s('estado') as Estado, nota: n('nota'), temporada: n('temporada'), avance: n('avance'), total: n('total'),
    comentario: s('comentario'), anio: n('anio'), autor: s('autor'), inicio: s('inicio'), fin: s('fin'), generos: d.getAll('generos') as string[] });
  poner(f);
  dialogo.close();
  avisar(`${f.titulo}: guardado.`);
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
  $('novedad').innerHTML = `<p>Hay versión nueva: ${e(n.version)}</p><button data-a="actualizar">${n.boton}</button>`;
  $('novedad').hidden = false;
}

/* ---- acciones ---- */
const deId = (el: HTMLElement) => vivas(datos).find(f => f.id === el.dataset.id)!;
const ACCIONES: Record<string, (el: HTMLElement) => unknown> = {
  ir: el => { vista = el.dataset.v as Vista; pintar(true); },
  anadir: abrirBuscador,
  cerrar: () => dialogo.close(),
  abrir: el => abrirFicha(deId(el), deId(el)),
  terminar: el => abrirFicha(deId(el), deId(el), 'terminado'),
  mas: el => {
    const f = { ...deId(el) };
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
    } else if (ya) poner(conFechas({ ...ya, estado: s as Estado }));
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
    if (!el.dataset.seguro) { el.dataset.seguro = '1'; el.textContent = '¿Seguro? Borrar'; return; }
    poner({ ...abierta!.ficha!, borrada: true });
    dialogo.close();
    avisar(`${abierta!.ficha!.titulo}: fuera de tu lista.`);
  },
  apuntar: el => { const o = consejos[Number(el.dataset.i)].obra; poner(nueva(o, 'pendiente')); pintar(); avisar(`${o.titulo}: en pendientes.`); },
  conozco: el => abrirFicha(consejos[Number(el.dataset.i)].obra),
  descartar: el => {
    const o = consejos[Number(el.dataset.i)].obra;
    datos.descartes.push({ clave: clave(o), mod: Date.now() });
    guardar();
    pintar();
    avisar(`${o.titulo}: no vuelve a salir.`);
  },
  recuperar: () => { datos.descartes = []; guardar(); pintar(); avisar('Recuperados.'); },
  compartir: async () => { if (await puente.compartir(textoPerfil()) === 'copiado') avisar('Copiado. Pégalo donde quieras.'); },
  exportar: async () => { if (await puente.exportar(`atomic-log-${hoy()}.json`, JSON.stringify(datos))) avisar('Copia guardada.'); },
  actualizar: () => novedad?.poner(),
  buscarVersion: async () => avisar(await puente.buscarVersion(hayNovedad)),
  importar: () => $('archivo').click(),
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
addEventListener('submit', ev => { ev.preventDefault(); guardarFicha(ev.target as HTMLFormElement); });
addEventListener('keydown', ev => { if (ev.key === 'Enter' && (ev.target as HTMLElement).id === 'titulo') (ev.target as HTMLElement).blur(); });   // esconde el teclado del móvil
addEventListener('input', ev => {
  const t = ev.target as HTMLInputElement;
  if (t.id === 'titulo') teclear();
  if (t.id === 'busca') { filtro.texto = t.value; $('resultado').innerHTML = resultado(); void traerFotos(); }
});
addEventListener('change', async ev => {
  const t = ev.target as HTMLInputElement;
  if (t.name === 'tipoNuevo') { tipoNuevo = t.value as Tipo; teclear(); }
  if (t.name === 'tipoConsejo') { tipoConsejo = t.value as Tipo; pintar(); foco(t); }
  if (t.closest('#vista .filtros') && (t.name === 'tipo' || t.name === 'estado')) { (filtro as any)[t.name] = t.value; $('resultado').innerHTML = resultado(); void traerFotos(); }
  if (t.id === 'orden') { filtro.orden = t.value; $('resultado').innerHTML = resultado(); }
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
addEventListener('error', ev => { const t = ev.target; if (t instanceof HTMLImageElement) t.closest('.trama')?.remove(); }, true);
dialogo.addEventListener('close', () => { busqueda++; document.body.append($('aviso')); pintar(); });
puente.alVolver(() => {
  if (dialogo.open) dialogo.close();
  else if (vista !== 'inicio') { vista = 'inicio'; pintar(true); }
  else return false;
  return true;
});

(async () => {
  let roto = false;
  if (puente.demo) datos = datosDemo();
  else {
    const json = await puente.leer();
    if (json) try { datos = leer(json); } catch { roto = true; await puente.apartar(); }
  }
  version = await puente.version();
  pintar();
  puente.vigilar(hayNovedad);
  if (roto) avisar('No he podido leer tu lista. La he dejado aparte sin tocarla y empiezas con una vacía.');
})();
