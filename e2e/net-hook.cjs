'use strict';
// Detector de red del proceso principal (T027, CA-31). Solo lo carga el e2e: `NODE_OPTIONS=--require <este archivo>`
// (la app sin empaquetar no tiene el fusible que lo prohíbe). Registra, una línea JSON por intento en el archivo
// `PULSE_NET_LOG`, todo intento de conexión a un destino que no sea local. No cambia ninguna respuesta: solo observa.
// Cubre: fetch global, http/https request y get, net.Socket.connect (net y tls), dns.lookup, `net.request`/`net.fetch`
// de Electron y `webRequest.onBeforeRequest` de la sesión por defecto (también ve lo que pide la página).

const fs = require('node:fs');
const log = process.env.PULSE_NET_LOG;
if (log && (process.type === 'browser' || process.type === undefined)) install();

function isLocalHost(host) {
  if (host === undefined || host === null || host === '') return true;
  const h = String(host)
    .toLowerCase()
    .replace(/^\[|\]$/g, '');
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h.endsWith('.localhost');
}

function note(kind, target) {
  try {
    fs.appendFileSync(log, JSON.stringify({ kind, target: String(target) }) + '\n');
  } catch {
    // Nunca romper la app por el detector.
  }
}

function hostOfUrl(input) {
  try {
    const url = new URL(
      typeof input === 'object' && input !== null && 'url' in input ? input.url : String(input),
    );
    if (url.protocol === 'file:' || url.protocol === 'data:' || url.protocol === 'blob:') return null;
    return url.hostname;
  } catch {
    return null;
  }
}

function checkUrl(kind, input) {
  const host = hostOfUrl(input);
  if (host !== null && !isLocalHost(host))
    note(kind, typeof input === 'object' && input !== null && 'url' in input ? input.url : input);
}

function checkRequestArgs(kind, args) {
  const first = args[0];
  if (typeof first === 'string' || first instanceof URL) return checkUrl(kind, first);
  if (first && typeof first === 'object') {
    const host = first.hostname || first.host;
    if (host && !isLocalHost(String(host).split(':')[0])) note(kind, host);
  }
}

function wrap(object, name, before) {
  const original = object[name];
  if (typeof original !== 'function') return;
  try {
    object[name] = function (...args) {
      before(args);
      return original.apply(this, args);
    };
  } catch {
    // Propiedad no escribible: no se puede observar por aquí.
  }
}

function install() {
  wrap(globalThis, 'fetch', (args) => checkUrl('fetch', args[0]));

  for (const mod of ['http', 'https']) {
    const m = require('node:' + mod);
    wrap(m, 'request', (args) => checkRequestArgs(mod + '.request', args));
    wrap(m, 'get', (args) => checkRequestArgs(mod + '.get', args));
  }

  const net = require('node:net');
  wrap(net.Socket.prototype, 'connect', (args) => {
    const first = args[0];
    if (first && typeof first === 'object' && !Array.isArray(first)) {
      if (first.path) return;
      if (first.host && !isLocalHost(first.host)) note('net.connect', first.host);
    } else if (typeof first === 'number' || (typeof first === 'string' && /^\d+$/.test(first))) {
      if (typeof args[1] === 'string' && !isLocalHost(args[1])) note('net.connect', args[1]);
    }
  });

  const dns = require('node:dns');
  wrap(dns, 'lookup', (args) => {
    if (typeof args[0] === 'string' && !isLocalHost(args[0])) note('dns.lookup', args[0]);
  });
  wrap(dns.promises, 'lookup', (args) => {
    if (typeof args[0] === 'string' && !isLocalHost(args[0])) note('dns.promises.lookup', args[0]);
  });

  const electron = require('electron');
  if (electron.net) {
    wrap(electron.net, 'request', (args) => checkRequestArgs('electron.net.request', args));
    wrap(electron.net, 'fetch', (args) => checkUrl('electron.net.fetch', args[0]));
  }
  if (electron.app) {
    void electron.app.whenReady().then(() => {
      electron.session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
        const host = hostOfUrl(details.url);
        if (host !== null && !isLocalHost(host)) note('webRequest', details.url);
        callback({});
      });
    });
  }
}
