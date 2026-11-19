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
};
