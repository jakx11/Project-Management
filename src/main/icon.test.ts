import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { windowIconPath } from './icon';

const ROOT = path.resolve(__dirname, '..', '..');
const ICO = path.join(ROOT, 'assets', 'icon', 'icon.ico');
const PNG_SIGNATURE = '89504e470d0a1a0a';

describe('windowIconPath', () => {
  it('en desarrollo apunta al PNG del repositorio, que existe', () => {
    const icon = windowIconPath(ROOT, false);
    expect(icon).toBeDefined();
    expect(existsSync(icon as string)).toBe(true);
  });

  it('empaquetada no fija ruta: Windows usa el icono del ejecutable', () => {
    expect(windowIconPath(ROOT, true)).toBeUndefined();
  });
});

describe('assets/icon/icon.ico', () => {
  const ico = readFileSync(ICO);
  const count = ico.readUInt16LE(4);
  const entries = Array.from({ length: count }, (_, i) => {
    const e = 6 + i * 16;
    const width = ico.readUInt8(e) || 256;
    const length = ico.readUInt32LE(e + 8);
    const offset = ico.readUInt32LE(e + 12);
    return { width, height: ico.readUInt8(e + 1) || 256, length, offset };
  });

  it('es un icono (tipo 1) con los 7 tamaños que usa Windows', () => {
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(entries.map((e) => e.width)).toEqual([16, 24, 32, 48, 64, 128, 256]);
    expect(entries.every((e) => e.width === e.height)).toBe(true);
  });

  it('cada entrada apunta a un PNG completo dentro del archivo', () => {
    for (const e of entries) {
      expect(e.offset + e.length).toBeLessThanOrEqual(ico.length);
      expect(ico.subarray(e.offset, e.offset + 8).toString('hex')).toBe(PNG_SIGNATURE);
      // El ancho del PNG (IHDR) coincide con el declarado en el directorio.
      expect(ico.readUInt32BE(e.offset + 16)).toBe(e.width);
    }
  });
});

describe('configuración del empaquetado', () => {
  const forge = readFileSync(path.join(ROOT, 'forge.config.mts'), 'utf8');

  it('el ejecutable y el instalador usan el icono, y los archivos existen', () => {
    expect(forge).toContain("icon: 'assets/icon/icon'");
    expect(forge).toContain("setupIcon: 'assets/icon/icon.ico'");
    expect(existsSync(path.join(ROOT, 'assets', 'icon', 'icon.ico'))).toBe(true);
  });
});
