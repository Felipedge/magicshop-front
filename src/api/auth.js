// Endpoints de autenticación del backend (JWT).
import { solicitud } from './cliente';

const enviar = (ruta, datos) => solicitud(ruta, { method: 'POST', body: JSON.stringify(datos) });

export const authApi = {
  /** POST /auth/login → { token, usuario }. Responde 401 si las credenciales no son válidas. */
  login: (email, password) => enviar('/auth/login', { email, password }),
  /** POST /auth/registro → { token, usuario }. Siempre crea un usuario con rol "cliente". */
  registro: (datos) => enviar('/auth/registro', datos),
  /** GET /auth/me → usuario de la sesión según el token. */
  yo: () => solicitud('/auth/me'),
  /** POST /auth/refresh → { token, usuario } con un token nuevo (requiere un token todavía válido). */
  renovar: () => enviar('/auth/refresh', {}),
};

/**
 * Fecha de vencimiento (en milisegundos) leída del claim "exp" del JWT, o null si el texto no es un JWT.
 * Solo sirve para saber cuándo renovar: la firma y el vencimiento los valida siempre el servidor.
 */
export function vencimientoDe(token) {
  try {
    const carga = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(carga));
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
}

const ESPERA_MINIMA_MS = 30 * 1000;
const ESPERA_MAXIMA_MS = 2_000_000_000; // setTimeout no admite más de ~24 días

/** Cuánto esperar antes de renovar: la mitad de la vida que le queda al token (mínimo 30 s). */
export function esperaParaRenovar(venceEn, ahora = Date.now()) {
  return Math.min(Math.max((venceEn - ahora) / 2, ESPERA_MINIMA_MS), ESPERA_MAXIMA_MS);
}
