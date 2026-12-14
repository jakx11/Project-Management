// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LoadingScreen } from './LoadingScreen';

describe('LoadingScreen (CA-01)', () => {
  it('muestra el logo con texto alternativo, el mensaje y un estado accesible', () => {
    render(<LoadingScreen />);
    expect(screen.getByRole('img', { name: 'PULSE CMI' })).toBeTruthy();
    const status = screen.getByRole('status');
    expect(status.textContent).toContain('Abriendo la app…');
  });
});
