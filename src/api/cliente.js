// Cliente HTTP de la API REST (backend Spring Boot).
// En desarrollo Vite reenvía /api → http://localhost:8080 (ver vite.config.js).
// En producción se define VITE_API_URL (ej: http://mi-servidor/api) al hacer el build.
export const API_URL = import.meta.env?.VITE_API_URL ?? '/api';

const CLAVE_TOKEN = 'magicshop_token';

/** Token JWT de la sesión: se guarda al iniciar sesión y se envía en cada petición. */
export const tokenStorage = {
  get: () => localStorage.getItem(CLAVE_TOKEN),
  set: (token) => localStorage.setItem(CLAVE_TOKEN, token),
  clear: () => localStorage.removeItem(CLAVE_TOKEN),
};

// El AuthContext registra aquí qué hacer cuando el backend responde 401 con un token guardado (sesión vencida).
let alNoAutorizado = null;
export const setManejadorNoAutorizado = (fn) => {
  alNoAutorizado = fn;
};

/** Nombre del evento que se emite cuando la API cambia datos (crear, editar, eliminar). */
export const EVENTO_CAMBIO = 'magicshop:api';

export class ErrorApi extends Error {
  constructor(mensaje, status) {
    super(mensaje);
    this.status = status;
  }
}

/** Mensaje de error del backend: { status, message, errors: { campo: mensaje } } */
function mensajeDeError(cuerpo, status) {
  if (!cuerpo?.message) return `La API respondió con error ${status}.`;
  const detalle = cuerpo.errors ? ` ${Object.values(cuerpo.errors).join(' ')}` : '';
  return `${cuerpo.message}${detalle}`;
}

export async function solicitud(ruta, opciones = {}) {
  const token = tokenStorage.get();
  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      ...opciones,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...opciones.headers },
    });
  } catch {
    throw new ErrorApi('No se pudo conectar con la API. ¿Está corriendo el backend (Spring Boot en el puerto 8080)?', 0);
  }
  if (!respuesta.ok) {
    const cuerpo = await respuesta.json().catch(() => null);
    if (respuesta.status === 401 && token) alNoAutorizado?.();
    throw new ErrorApi(mensajeDeError(cuerpo, respuesta.status), respuesta.status);
  }
  return respuesta.status === 204 ? null : respuesta.json();
}

export function notificarCambio(recurso) {
  window.dispatchEvent(new CustomEvent(EVENTO_CAMBIO, { detail: recurso }));
}

/** Convierte { categoria: 'x', stock_lte: 3 } en "?categoria=x&stock_lte=3" */
function queryString(filtros = {}) {
  const limpios = Object.entries(filtros).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return limpios.length ? `?${new URLSearchParams(limpios).toString()}` : '';
}

/**
 * Crea las operaciones CRUD de un recurso REST del backend.
 *   GET    /recurso?filtros   → listar
 *   GET    /recurso/:id       → obtener
 *   POST   /recurso           → crear
 *   PATCH  /recurso/:id       → actualizar
 *   DELETE /recurso/:id       → eliminar
 */
export function crearRecurso(nombre) {
  return {
    nombre,

    listar(filtros) {
      return solicitud(`/${nombre}${queryString(filtros)}`);
    },

    /** Devuelve el registro o null si no existe (404). */
    async obtener(id) {
      try {
        return await solicitud(`/${nombre}/${id}`);
      } catch (error) {
        if (error.status === 404) return null;
        throw error;
      }
    },

    async crear(datos) {
      const creado = await solicitud(`/${nombre}`, { method: 'POST', body: JSON.stringify(datos) });
      notificarCambio(nombre);
      return creado;
    },

    async actualizar(id, cambios) {
      const actualizado = await solicitud(`/${nombre}/${id}`, { method: 'PATCH', body: JSON.stringify(cambios) });
      notificarCambio(nombre);
      return actualizado;
    },

    async eliminar(id) {
      await solicitud(`/${nombre}/${id}`, { method: 'DELETE' });
      notificarCambio(nombre);
    },
  };
}
