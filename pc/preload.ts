import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('pc', {
  leer: () => ipcRenderer.invoke('leer'), guardar: (json: string) => ipcRenderer.invoke('guardar', json), apartar: () => ipcRenderer.invoke('apartar'),
  pedir: (url: string) => ipcRenderer.invoke('pedir', url), exportar: (nombre: string, json: string) => ipcRenderer.invoke('exportar', nombre, json),
  demo: process.argv.includes('--demo'),
});
