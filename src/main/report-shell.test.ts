import { describe, expect, it } from 'vitest';
import { BASE_STYLE, PRINT_BASE } from './report-shell';

describe('logo de los reportes HTML (2.7.1)', () => {
  it('en el tema oscuro va sobre la superficie oscura, con borde fino y el PNG invertido, sin placa blanca', () => {
    const rule = /:root\[data-theme=dark\] \.logo\{([^}]*)\}/.exec(BASE_STYLE)?.[1] ?? '';
    expect(rule).toContain('background:var(--card)');
    expect(rule).toContain('border:1px solid #857c6b');
    expect(rule).toContain('filter:invert(1) hue-rotate(180deg)');
  });

  it('en papel vuelve a claro, y con la misma especificidad que la regla oscura para ganarle', () => {
    const rule = /:root\[data-theme=dark\] \.logo,\.logo\{([^}]*)\}/.exec(PRINT_BASE)?.[1] ?? '';
    expect(rule).toContain('background:#fff');
    expect(rule).toContain('border:0');
    expect(rule).toContain('filter:none');
  });
});
