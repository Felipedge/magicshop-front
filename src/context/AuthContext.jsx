import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/auth';
import { setManejadorNoAutorizado, tokenStorage } from '../api/cliente';
import { usuariosApi } from '../api/recursos';

const AuthContext = createContext(null);
const CLAVE_SESION = 'magicshop_sesion';

/** La sesión (usuario conectado, sin contraseña) y el token JWT se recuerdan en localStorage. */
function leerSesion() {
  try {
    return tokenStorage.get() ? JSON.parse(localStorage.getItem(CLAVE_SESION)) : null;
  } catch {
    return null;
  }
}

function guardarSesion(usuario) {
  localStorage.setItem(CLAVE_SESION, JSON.stringify(usuario));
  return usuario;
}

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(leerSesion);

  const logout = useCallback(() => {
    tokenStorage.clear();
    localStorage.removeItem(CLAVE_SESION);
    setUsuario(null);
  }, []);

  // Al cargar la app se confirma la sesión con el backend (GET /auth/me): si el token venció o el
  // usuario fue eliminado, se cierra la sesión. El rol que vale es siempre el que informa el servidor.
  useEffect(() => {
    setManejadorNoAutorizado(logout);
    if (tokenStorage.get()) {
      authApi
        .yo()
        .then((actual) => setUsuario(guardarSesion(actual)))
        .catch((error) => {
          if (error.status === 401 || error.status === 404) logout();
        });
    }
    return () => setManejadorNoAutorizado(null);
  }, [logout]);

  function abrirSesion({ token, usuario: datos }) {
    tokenStorage.set(token);
    const sesion = guardarSesion(datos);
    setUsuario(sesion);
    return sesion;
  }

  /** POST /auth/login. Devuelve el usuario o null si las credenciales son incorrectas. */
  async function login(email, password) {
    try {
      return abrirSesion(await authApi.login(email.trim().toLowerCase(), password));
    } catch (error) {
      if (error.status === 401) return null;
      throw error;
    }
  }

  /** POST /auth/registro. Lanza Error si el correo ya existe o los datos no son válidos. */
  async function registrar(datos) {
    const email = datos.email.trim().toLowerCase();
    return abrirSesion(await authApi.registro({ ...datos, email }));
  }

  /** Actualiza los datos del usuario conectado (PATCH /usuarios/:id) */
  async function actualizarPerfil(cambios) {
    const actualizado = await usuariosApi.actualizar(usuario.id, cambios);
    const sesion = guardarSesion(actualizado);
    setUsuario(sesion);
    return sesion;
  }

  const valor = { usuario, esAdmin: usuario?.rol === 'admin', login, logout, registrar, actualizarPerfil };
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
