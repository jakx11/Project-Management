// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fakeClient, ok } from '../../../renderer/test-utils';
import { useDraft } from './useDraft';

// T033 (CA-16): cerrar la ventana a menos de 400 ms de teclear no pierde el texto.

const saved = { name: 'Original' };
const setup = (save: (key: string, values: unknown) => unknown, delay = 60_000) => {
  const client = fakeClient({
    drafts: { get: () => ok(null), save: save as never, discard: () => ok(null) },
  });
  return renderHook(() => useDraft(client, 'P-014', 'general', saved, delay));
};

describe('T033: vaciado del borrador pendiente al cerrar la ventana', () => {
  it('pagehide con texto tecleado antes de que venza la espera guarda el borrador una vez, en el mismo tick', () => {
    const save = vi.fn(() => ok(null));
    const { result } = setup(save);
    act(() => result.current.set('name', 'Escrito justo antes de cerrar'));
    expect(save).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('pagehide'));
    // Sin esperar ninguna promesa: el envío al proceso principal sale dentro del propio evento.
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('P-014:general', { name: 'Escrito justo antes de cerrar' });
  });

  it('visibilitychange a hidden también vacía lo pendiente; a visible no hace nada', () => {
    const save = vi.fn(() => ok(null));
    const { result } = setup(save);
    act(() => result.current.set('name', 'X'));
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(save).not.toHaveBeenCalled();
    visibility.mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(save).toHaveBeenCalledTimes(1);
    visibility.mockRestore();
  });

  it('sin cambios pendientes no se guarda nada, y pagehide más visibilitychange no duplican el guardado', () => {
    const save = vi.fn(() => ok(null));
    const { result } = setup(save);
    window.dispatchEvent(new Event('pagehide'));
    expect(save).not.toHaveBeenCalled();
    act(() => result.current.set('name', 'Y'));
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new Event('pagehide'));
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('con un guardado anterior en vuelo, el vaciado respeta la cola y va después', async () => {
    let release: () => void = () => undefined;
    const save = vi
      .fn()
      .mockImplementationOnce(() => new Promise((resolve) => (release = () => resolve(ok(null)))))
      .mockImplementation(() => ok(null));
    const { result } = setup(save, 10);
    act(() => result.current.set('name', 'primero'));
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    act(() => result.current.set('name', 'segundo'));
    window.dispatchEvent(new Event('pagehide'));
    expect(save).toHaveBeenCalledTimes(1);
    release();
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save).toHaveBeenLastCalledWith('P-014:general', { name: 'segundo' });
  });

  it('al desmontar se quitan los listeners: pagehide después ya no guarda', () => {
    const save = vi.fn(() => ok(null));
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { result, unmount } = setup(save);
    act(() => result.current.set('name', 'Z'));
    unmount(); // el desmontaje guarda lo pendiente: una vez
    expect(save).toHaveBeenCalledTimes(1);
    const added = add.mock.calls.filter(([type]) => type === 'pagehide');
    const removed = remove.mock.calls.filter(([type]) => type === 'pagehide');
    expect(added.length).toBeGreaterThan(0);
    expect(removed.length).toBe(added.length);
    window.dispatchEvent(new Event('pagehide'));
    expect(save).toHaveBeenCalledTimes(1);
    add.mockRestore();
    remove.mockRestore();
  });
});

describe('descartar no pisa lo tecleado mientras el descarte está en vuelo', () => {
  it('un cambio hecho antes de que vuelva drafts.discard se conserva y se vuelve a guardar', async () => {
    let release: () => void = () => undefined;
    const save = vi.fn(() => ok(null));
    const client = fakeClient({
      drafts: {
        get: () => ok(null),
        save: save as never,
        discard: () => new Promise((resolve) => (release = () => resolve(ok(null)))) as never,
      },
    });
    const { result } = renderHook(() => useDraft(client, 'P-014', 'general', saved, 10));
    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.discard();
    });
    // El descarte ya llegó al proceso principal (espera la cola y luego el IPC).
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => result.current.set('name', 'Reabierto durante el descarte'));
    await act(async () => {
      release();
      await pending;
    });
    expect(result.current.values).toEqual({ name: 'Reabierto durante el descarte' });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    expect(save).toHaveBeenLastCalledWith('P-014:general', { name: 'Reabierto durante el descarte' });
  });
});
