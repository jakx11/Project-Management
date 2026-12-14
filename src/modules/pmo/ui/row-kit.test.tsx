// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AddRowButton, RowActions } from './row-kit';

describe('AddRowButton (CA-15)', () => {
  it('muestra «+» y el texto, y su nombre accesible es solo el texto', async () => {
    const onClick = vi.fn();
    render(<AddRowButton label="Agregar punto" onClick={onClick} />);
    const b = screen.getByRole('button', { name: 'Agregar punto' });
    expect(b.textContent).toContain('+');
    await userEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('RowActions (CA-16)', () => {
  it('lápiz y papelera con nombre accesible y title', async () => {
    const onEdit = vi.fn();
    const onRemove = vi.fn();
    render(<RowActions what="punto T-01" onEdit={onEdit} onRemove={onRemove} />);
    const edit = screen.getByRole('button', { name: 'Editar punto T-01' });
    const del = screen.getByRole('button', { name: 'Eliminar punto T-01' });
    expect(edit.getAttribute('title')).toBe('Editar punto T-01');
    expect(del.getAttribute('title')).toBe('Eliminar punto T-01');
    await userEvent.click(edit);
    await userEvent.click(del);
    expect(onEdit).toHaveBeenCalledOnce();
    expect(onRemove).toHaveBeenCalledOnce();
  });
  it('sin onRemove no hay papelera', () => {
    render(<RowActions what="hito" onEdit={() => undefined} />);
    expect(screen.queryByRole('button', { name: /Eliminar/ })).toBeNull();
  });
});
