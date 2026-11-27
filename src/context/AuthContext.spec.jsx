import { act, renderHook, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext';
import { crearJwtFalso, datosApi } from '../test/apiFalsa';
import { vencimientoDe } from '../api/auth';
import { esperar } from '../test/utils';

const montar = () => renderHook(() => useAuth(), { wrapper: AuthProvider });

describe('AuthContext', () => {
  it('login correcto hace POST /auth/login, guarda el token y la sesión sin contraseña e identifica al admin', async () => {
    const { result } = montar();
    await act(() => result.current.login('ADMIN@magicshop.com', 'admin123'));

    const [url, opciones] = window.fetch.calls.mostRecent().args;
    expect(url).toBe('/api/auth/login');
    expect(opciones.method).toBe('POST');
    expect(JSON.parse(opciones.body)).toEqual({ email: 'admin@magicshop.com', password: 'admin123' });
    expect(result.current.usuario.email).toBe('admin@magicshop.com');
    expect(result.current.esAdmin).toBeTrue();
    expect(localStorage.getItem('magicshop_token')).toBe('token-falso-1');
    const sesion = JSON.parse(localStorage.getItem('magicshop_sesion'));
    expect(sesion.id).toBe(1);
    expect(sesion.password).toBeUndefined();
  });

  it('las siguientes peticiones envían el token en el header Authorization', async () => {
    const { result } = montar();
    await act(() => result.current.login('admin@magicshop.com', 'admin123'));
    await act(() => result.current.actualizarPerfil({ nombre: 'Admin 2' }));

    const [, opciones] = window.fetch.calls.mostRecent().args;
    expect(opciones.headers.Authorization).toBe('Bearer token-falso-1');
  });

  it('login incorrecto devuelve null y no inicia sesión', async () => {
    const { result } = montar();
    let respuesta;
    await act(async () => {
      respuesta = await result.current.login('admin@magicshop.com', 'malaclave');
    });
    expect(respuesta).toBeNull();
    expect(result.current.usuario).toBeNull();
    expect(localStorage.getItem('magicshop_token')).toBeNull();
  });

  it('al cargar con un token guardado confirma la sesión con GET /auth/me; si el token no sirve, cierra la sesión', async () => {
    localStorage.setItem('magicshop_token', 'token-invalido');
    localStorage.setItem('magicshop_sesion', JSON.stringify({ id: 1, nombre: 'Falso', email: 'falso@test.cl', rol: 'admin' }));
    const { result } = montar();
    await waitFor(() => {
      if (result.current.usuario !== null) throw new Error('La sesión sigue abierta');
    });
    expect(window.fetch.calls.allArgs().some(([url]) => url === '/api/auth/me')).toBeTrue();
    expect(localStorage.getItem('magicshop_token')).toBeNull();
    expect(localStorage.getItem('magicshop_sesion')).toBeNull();
  });

  it('un usuario sin token no tiene sesión aunque exista un usuario guardado (no se confía en localStorage)', () => {
    localStorage.setItem('magicshop_sesion', JSON.stringify({ id: 1, nombre: 'Admin', email: 'admin@magicshop.com', rol: 'admin' }));
    const { result } = montar();
    expect(result.current.usuario).toBeNull();
    expect(result.current.esAdmin).toBeFalse();
  });

  it('la sesión sobrevive a un "recargo" y logout la borra', async () => {
    const primero = montar();
    await act(() => primero.result.current.login('comprador@magicshop.com', 'comprador123'));
    primero.unmount();

    const { result } = montar(); // simula recargar la página
    expect(result.current.usuario.nombre).toBe('Felipe');

    act(() => result.current.logout());
    expect(result.current.usuario).toBeNull();
    expect(localStorage.getItem('magicshop_sesion')).toBeNull();
  });

  it('registrar crea un cliente (POST /auth/registro), guarda el token y rechaza correos repetidos', async () => {
    const { result } = montar();
    await act(() => result.current.registrar({ nombre: 'Nuevo', email: 'Nuevo@Test.cl', password: '123456' }));

    expect(window.fetch.calls.allArgs().some(([url]) => url === '/api/auth/registro')).toBeTrue();
    expect(result.current.usuario.rol).toBe('cliente');
    expect(result.current.usuario.password).toBeUndefined();
    expect(localStorage.getItem('magicshop_token')).toBeTruthy();
    expect(datosApi().usuarios.at(-1).email).toBe('nuevo@test.cl');
    await expectAsync(result.current.registrar({ email: 'NUEVO@test.cl' })).toBeRejectedWithError(/Ya existe/);
  });

  it('actualizarPerfil guarda los cambios en la API (PATCH /usuarios/:id)', async () => {
    const { result } = montar();
    await act(() => result.current.login('comprador@magicshop.com', 'comprador123'));
    await act(() => result.current.actualizarPerfil({ nombre: 'Felipe Andrés' }));

    expect(result.current.usuario.nombre).toBe('Felipe Andrés');
    expect(datosApi().usuarios.find((u) => u.id === 2).nombre).toBe('Felipe Andrés');
  });

  it('renueva el token (POST /auth/refresh) cuando le queda la mitad de su vida y sigue con la sesión abierta', async () => {
    const viejo = crearJwtFalso(2, 3600);
    localStorage.setItem('magicshop_token', viejo);
    localStorage.setItem('magicshop_sesion', JSON.stringify({ id: 2, nombre: 'Felipe', email: 'comprador@magicshop.com', rol: 'cliente' }));

    jasmine.clock().install();
    try {
      const { result } = montar();
      jasmine.clock().tick(1801 * 1000); // pasó más de la mitad de la hora de vida del token
      jasmine.clock().uninstall();

      await esperar(() => localStorage.getItem('magicshop_token') !== viejo, 'El token no se renovó');
      const llamadas = window.fetch.calls.allArgs().filter(([url]) => url === '/api/auth/refresh');
      expect(llamadas.length).toBe(1);
      expect(llamadas[0][1].headers.Authorization).toBe(`Bearer ${viejo}`);
      expect(vencimientoDe(localStorage.getItem('magicshop_token'))).toBeGreaterThan(vencimientoDe(viejo));
      expect(result.current.usuario.email).toBe('comprador@magicshop.com');
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('no programa ninguna renovación si el token no es un JWT con vencimiento', async () => {
    const { result } = montar();
    await act(() => result.current.login('admin@magicshop.com', 'admin123')); // token-falso-1: sin "exp"
    expect(window.fetch.calls.allArgs().some(([url]) => url === '/api/auth/refresh')).toBeFalse();
  });
});
