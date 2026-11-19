import { fireEvent, render, screen } from '@testing-library/react';
import UsuarioForm from './UsuarioForm';

const escribir = (label, valor) => fireEvent.change(screen.getByLabelText(label), { target: { value: valor } });

const existente = {
  id: 7,
  run: '12345678-5',
  nombre: 'Felipe',
  apellidos: 'Palma',
  email: 'felipe@test.cl',
  rol: 'cliente',
  region: 'Región Metropolitana de Santiago',
  comuna: 'Providencia',
  direccion: 'Los Crisantemos 603',
};

describe('UsuarioForm (la contraseña solo es obligatoria al crear)', () => {
  it('al crear exige contraseña y no envía el formulario sin ella', () => {
    const onSubmit = jasmine.createSpy('onSubmit');
    render(<UsuarioForm inicial={{ ...existente, id: undefined }} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('La contraseña es obligatoria.')).toBeTruthy();
  });

  it('al editar permite dejar la contraseña vacía y no la envía (el backend mantiene la actual)', () => {
    const onSubmit = jasmine.createSpy('onSubmit');
    render(<UsuarioForm inicial={existente} onSubmit={onSubmit} />);
    expect(screen.getByLabelText(/^Contraseña/).placeholder).toContain('vacía');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.calls.mostRecent().args[0].password).toBeUndefined();
  });

  it('al editar con una contraseña nueva la valida y la envía', () => {
    const onSubmit = jasmine.createSpy('onSubmit');
    render(<UsuarioForm inicial={existente} onSubmit={onSubmit} />);

    escribir(/^Contraseña/, '123');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('La contraseña debe tener al menos 6 caracteres.')).toBeTruthy();

    escribir(/^Contraseña/, 'nueva123');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(onSubmit.calls.mostRecent().args[0].password).toBe('nueva123');
  });
});
