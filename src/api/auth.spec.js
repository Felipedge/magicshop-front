import { authApi, esperaParaRenovar, vencimientoDe } from './auth';
import { crearJwtFalso } from '../test/apiFalsa';

describe('auth (API de autenticación)', () => {
  it('vencimientoDe lee el claim "exp" del JWT en milisegundos', () => {
    const token = crearJwtFalso(1, 3600);
    const ms = vencimientoDe(token);
    expect(ms).toBeGreaterThan(Date.now() + 3590 * 1000);
    expect(ms).toBeLessThan(Date.now() + 3610 * 1000);
  });

  it('vencimientoDe devuelve null si el texto no es un JWT o no trae "exp"', () => {
    expect(vencimientoDe('token-falso-1')).toBeNull();
    expect(vencimientoDe('')).toBeNull();
    expect(vencimientoDe('a.%%%.c')).toBeNull();
    expect(vencimientoDe(`a.${btoa('{"uid":1}')}.c`)).toBeNull();
  });

  it('esperaParaRenovar es la mitad de la vida que le queda al token, con un mínimo de 30 segundos', () => {
    const ahora = 1_000_000;
    expect(esperaParaRenovar(ahora + 7200 * 1000, ahora)).toBe(3600 * 1000);
    expect(esperaParaRenovar(ahora + 10 * 1000, ahora)).toBe(30 * 1000);
    expect(esperaParaRenovar(ahora - 5000, ahora)).toBe(30 * 1000);
  });

  it('renovar hace POST /auth/refresh con el token actual y devuelve un token nuevo', async () => {
    const viejo = crearJwtFalso(2, 600);
    localStorage.setItem('magicshop_token', viejo);

    const respuesta = await authApi.renovar();

    const [url, opciones] = window.fetch.calls.mostRecent().args;
    expect(url).toBe('/api/auth/refresh');
    expect(opciones.method).toBe('POST');
    expect(opciones.headers.Authorization).toBe(`Bearer ${viejo}`);
    expect(vencimientoDe(respuesta.token)).toBeGreaterThan(vencimientoDe(viejo));
    expect(respuesta.usuario.id).toBe(2);
    expect(respuesta.usuario.password).toBeUndefined();
  });

  it('renovar sin sesión válida responde 401', async () => {
    await expectAsync(authApi.renovar()).toBeRejectedWithError(/iniciar sesión/);
  });
});
