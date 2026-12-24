// Para probar.ps1: ejecuta algo dentro de la ventana abierta con --remote-debugging-port=9333 y enseña lo que devuelve. Con un segundo dato, hace una captura
import { writeFileSync } from 'node:fs';
const [, , codigo, captura] = process.argv;
const pagina = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(p => p.type === 'page');
const ws = new WebSocket(pagina.webSocketDebuggerUrl);
await new Promise((si, no) => { ws.onopen = si; ws.onerror = no; });
let n = 0;
const manda = (method, params) => new Promise(si => { const id = ++n; ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id === id) si(m.result); }); ws.send(JSON.stringify({ id, method, params })); });
const r = await manda('Runtime.evaluate', { expression: codigo, returnByValue: true });
if (captura) writeFileSync(captura, Buffer.from((await manda('Page.captureScreenshot', {})).data, 'base64'));
console.log(String(r.result.value));
process.exit(0);
