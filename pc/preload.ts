import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('pc', {
  leer: () => ipcRenderer.invoke('leer'), guardar: (json: string) => ipcRenderer.invoke('guardar', json), apartar: () => ipcRenderer.invoke('apartar'),
  pedir: (url: string) => ipcRenderer.invoke('pedir', url), exportar: (nombre: string, json: string) => ipcRenderer.invoke('exportar', nombre, json),
  version: () => ipcRenderer.invoke('version'), novedad: () => ipcRenderer.invoke('novedad'), buscarVersion: () => ipcRenderer.invoke('buscarVersion'), instalar: () => ipcRenderer.invoke('instalar'),
  alHaberNovedad: (f: (n: unknown) => void) => { ipcRenderer.on('novedad', (_, n) => f(n)); },
  demo: process.argv.includes('--demo'),
});
