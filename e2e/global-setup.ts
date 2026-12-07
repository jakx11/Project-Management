import { buildApp } from './build';
import { killStragglers } from './harness';

/** Se compila una vez por corrida; los recorridos lanzan Electron contra ese compilado. */
export default async function setup(): Promise<() => void> {
  killStragglers();
  await buildApp();
  // Al terminar, nada de Electron de esta suite queda vivo aunque una prueba haya muerto a medias.
  return killStragglers;
}
