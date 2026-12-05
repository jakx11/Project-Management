import { describe, expect, it } from 'vitest';
import { userDataPath } from './paths';

const APPDATA = 'C:\\Users\\ana\\AppData\\Roaming';

describe('userDataPath', () => {
  it('sin interruptor (vacío) usa la carpeta fija de %LOCALAPPDATA%', () => {
    expect(userDataPath('', APPDATA, 'PULSE PMO')).toMatch(/AppData[\\/]Local[\\/]PULSE PMO$/);
  });

  it('con --user-data-dir absoluto usa esa carpeta tal cual (perfil temporal de las pruebas e2e)', () => {
    expect(userDataPath('C:\\Temp\\perfil-1', APPDATA, 'PULSE PMO')).toBe('C:\\Temp\\perfil-1');
  });

  it('ignora una ruta relativa', () => {
    expect(userDataPath('perfil-1', APPDATA, 'PULSE PMO')).toMatch(/AppData[\\/]Local[\\/]PULSE PMO$/);
    expect(userDataPath('..\\perfil', APPDATA, 'PULSE PMO')).toMatch(/AppData[\\/]Local[\\/]PULSE PMO$/);
  });

  it.each([
    'C:\\Users\\ana\\OneDrive\\perfil',
    'C:\\Users\\ana\\onedrive\\perfil',
    'C:\\Users\\ana\\OneDrive - CMI\\perfil',
    'C:\\Users\\ana\\ONEDRIVE - CMI TI\\x',
    'C:\\Users\\ana\\SharePoint\\perfil',
    'D:/sharepoint/perfil',
  ])('ignora una carpeta sincronizada: %s', (synced) => {
    expect(userDataPath(synced, APPDATA, 'PULSE PMO')).toMatch(/AppData[\\/]Local[\\/]PULSE PMO$/);
  });

  it('una carpeta que solo contiene el texto (no es un segmento) sí vale', () => {
    expect(userDataPath('C:\\Temp\\MiOneDriveNo\\p', APPDATA, 'PULSE PMO')).toBe('C:\\Temp\\MiOneDriveNo\\p');
  });
});
