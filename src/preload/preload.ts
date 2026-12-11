import { contextBridge, ipcRenderer } from 'electron';
import { createPulseApi } from './api';

// Única puerta de la interfaz al proceso principal (plan §3.2): `window.pulse`. Solo reenvía; el proceso
// principal valida cada argumento.
contextBridge.exposeInMainWorld(
  'pulse',
  createPulseApi((channel, ...args) => ipcRenderer.invoke(channel, ...args)),
);
