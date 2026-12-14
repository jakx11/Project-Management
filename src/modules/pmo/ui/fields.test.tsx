// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { NumberField, TextField } from './fields';

function Num({ negative }: { negative?: boolean }) {
  const [v, setV] = useState('');
  return (
    <NumberField
      id="n"
      label="Monto"
      unit="USD"
      value={v}
      onChange={setV}
      onBlur={() => undefined}
      {...(negative ? { negative } : {})}
    />
  );
}
function Name() {
  const [v, setV] = useState('');
  return <TextField id="p" label="Gerente" kind="name" value={v} onChange={setV} onBlur={() => undefined} />;
}

describe('CA-14 filtros en los campos', () => {
  it('numérico: letras y símbolos tecleados o pegados no entran', async () => {
    const user = userEvent.setup();
    render(<Num />);
    const input = screen.getByLabelText('Monto') as HTMLInputElement;
    await user.type(input, '12ab$3,5');
    expect(input.value).toBe('123,5');
    await user.clear(input);
    await user.click(input);
    await user.paste('USD 4.200');
    expect(input.value).toBe('4.200');
  });
  it('numérico: el signo solo entra si el campo lo admite', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Num />);
    await user.type(screen.getByLabelText('Monto'), '-5');
    expect((screen.getByLabelText('Monto') as HTMLInputElement).value).toBe('5');
    unmount();
    render(<Num negative />);
    await user.type(screen.getByLabelText('Monto'), '-5');
    expect((screen.getByLabelText('Monto') as HTMLInputElement).value).toBe('-5');
  });
  it('nombre: los dígitos y símbolos no entran, las tildes sí', async () => {
    const user = userEvent.setup();
    render(<Name />);
    const input = screen.getByLabelText('Gerente') as HTMLInputElement;
    await user.type(input, "Ana2 Núñez#-O'Neil");
    expect(input.value).toBe("Ana Núñez-O'Neil");
  });
});
