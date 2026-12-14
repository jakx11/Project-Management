import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { VitePlugin } from '@electron-forge/plugin-vite';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
    name: 'PULSE PMO',
    // Icono del .exe (sin extensión: Forge añade .ico en Windows).
    icon: 'assets/icon/icon',
    // Sin carpeta temporal: el antivirus corporativo bloquea el renombrado de la plantilla copiada (EPERM).
    tmpdir: false,
  },
  rebuildConfig: {},
  // Solo Windows: instalador por usuario (Squirrel), sin permisos de administrador (plan R-3).
  makers: [
    new MakerSquirrel({
      name: 'pulse_pmo',
      setupIcon: 'assets/icon/icon.ico',
      // Pantalla de instalación con la marca (sin ella Squirrel muestra su spinner verde de fábrica).
      loadingGif: 'assets/icon/loading.gif',
    }),
  ],
  plugins: [
    new VitePlugin({
      build: [
        { entry: 'src/main/main.ts', config: 'vite.main.config.mts', target: 'main' },
        { entry: 'src/preload/preload.ts', config: 'vite.preload.config.mts', target: 'preload' },
      ],
      renderer: [{ name: 'main_window', config: 'vite.renderer.config.mts' }],
    }),
    // Fusibles de Electron: se fijan al empaquetar (constitución 16).
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
