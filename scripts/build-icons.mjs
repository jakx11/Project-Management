// Genera assets/icon/icon.ico e icon.png a partir de la imagen original del logo.
// Uso: npx electron scripts/build-icons.mjs
// Sin dependencias nuevas: rasteriza con el propio Electron (canvas de una ventana oculta) y arma el .ico a mano.
// Tamaños 16-48: trazo vectorial grueso y sin brillo (el halo se vuelve mancha a ese tamaño).
// Tamaños 64-256: la imagen original recortada al latido.
import { app, BrowserWindow } from 'electron';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(root, '02-DOCS', 'raw', 'logo', 'pulse-logo-original.jpg');
const OUT = path.join(root, 'assets', 'icon');

const VECTOR_SIZES = [16, 24, 32, 48];
const PHOTO_SIZES = [64, 128, 256];

// Recorte cuadrado de la imagen de 1254 px que deja el latido centrado y sin bordes vacíos.
const CROP = { x: 190, y: 170, size: 870 };
// Trazo del latido, medido sobre la imagen original (coordenadas de origen).
const POLYLINE = [
  [0, 630],
  [330, 630],
  [400, 545],
  [445, 620],
  [490, 620],
  [520, 745],
  [620, 310],
  [725, 905],
  [765, 625],
  [830, 625],
  [880, 530],
  [950, 625],
  [1254, 630],
];

const drawInPage = `(async (jpgBase64, sizes, photoSizes, crop, polyline) => {
  const img = new Image();
  await new Promise((ok, fail) => { img.onload = ok; img.onerror = fail; img.src = 'data:image/jpeg;base64,' + jpgBase64; });
  const out = {};
  for (const size of sizes) {
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#0a0705'; g.fillRect(0, 0, size, size);
    if (photoSizes.includes(size)) {
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, crop.x, crop.y, crop.size, crop.size, 0, 0, size, size);
    } else {
      const k = size / crop.size;
      g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = '#ff9a33';
      g.lineWidth = Math.max(1.5, 95 * k);
      g.beginPath();
      polyline.forEach(([x, y], i) => { const px = (x - crop.x) * k, py = (y - crop.y) * k; i ? g.lineTo(px, py) : g.moveTo(px, py); });
      g.stroke();
    }
    out[size] = c.toDataURL('image/png').split(',')[1];
  }
  return out;
})`;

/** Arma un .ico con una imagen PNG por tamaño (formato aceptado por Windows desde Vista). */
function buildIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2); // tipo: icono
  header.writeUInt16LE(entries.length, 4);
  const dir = Buffer.alloc(16 * entries.length);
  let offset = header.length + dir.length;
  entries.forEach(({ size, png }, i) => {
    const e = i * 16;
    dir.writeUInt8(size === 256 ? 0 : size, e); // 0 significa 256
    dir.writeUInt8(size === 256 ? 0 : size, e + 1);
    dir.writeUInt16LE(1, e + 4); // planos
    dir.writeUInt16LE(32, e + 6); // bits por píxel
    dir.writeUInt32LE(png.length, e + 8);
    dir.writeUInt32LE(offset, e + 12);
    offset += png.length;
  });
  return Buffer.concat([header, dir, ...entries.map((e) => e.png)]);
}

// Sin await en el nivel superior: Electron esperaría a que termine el módulo antes de lanzar `ready`.
const main = async () => {
  await app.whenReady();
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
  await win.loadURL('data:text/html,<html></html>');
  const sizes = [...VECTOR_SIZES, ...PHOTO_SIZES];
  const call = `${drawInPage}(${JSON.stringify(readFileSync(SOURCE).toString('base64'))}, ${JSON.stringify(sizes)}, ${JSON.stringify(PHOTO_SIZES)}, ${JSON.stringify(CROP)}, ${JSON.stringify(POLYLINE)})`;
  const pngs = await win.webContents.executeJavaScript(call);

  mkdirSync(OUT, { recursive: true });
  const entries = sizes.map((size) => ({ size, png: Buffer.from(pngs[size], 'base64') }));
  writeFileSync(path.join(OUT, 'icon.ico'), buildIco(entries));
  writeFileSync(path.join(OUT, 'icon.png'), entries.find((e) => e.size === 256).png);
  for (const e of entries) writeFileSync(path.join(OUT, `preview-${e.size}.png`), e.png);
  console.log('Iconos generados en', OUT);
  app.quit();
};

main().catch((error) => {
  console.error(error);
  app.exit(1);
});
