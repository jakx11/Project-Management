import { APP_NAME } from './app-info';

describe('humo: esqueleto del proyecto', () => {
  it('expone el nombre de la app que se muestra en la ventana', () => {
    expect(APP_NAME).toBe('PULSE PMO');
  });
});
