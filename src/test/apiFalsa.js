// APIs falsas en memoria para que las pruebas no dependan de la red ni del backend:
// - el backend Spring Boot (/api/...) con los datos de src/test/db.seed.json. Imita sus reglas:
//   login/registro con token, usuarios sin contraseña en las respuestas, y el pago (POST /ordenes)
//   que valida stock, calcula el total y descuenta el inventario en el "servidor".
// - API de Magic (https://api.magicthegathering.io/v1/cards) con un set de cartas de prueba
// Se instalan como mock de window.fetch en setup.js y se reinician antes de cada prueba.
import semilla from './db.seed.json';
import { cartaAProducto, MTG_URL, STOCK_INICIAL, tipoDeCategoria } from '../api/mtg';
import { precioFinal } from '../utils/formato';

let db = structuredClone(semilla);

/** Cartas de la API de Magic simulada: las del inventario + algunas que la tienda no tiene en inventario. */
export const CARTAS_MTG = [
  ...semilla.productos.map((p) => ({
    id: p.id,
    name: p.nombre,
    type: p.tipo,
    types: [tipoDeCategoria(p.categoria)],
    rarity: p.rareza,
    setName: p.edicion,
    text: `Texto de ${p.nombre}.`,
    imageUrl: p.imagen,
  })),
  ...['Dragón de Prueba', 'Dragón Anciano', 'Dragón Bebé'].map((name, i) => ({
    id: `carta-extra-${i + 1}`,
    name,
    type: 'Creature — Dragon',
    types: ['Creature'],
    rarity: 'Rare',
    setName: 'Edición de Prueba',
    text: 'Vuela.',
    imageUrl: '/img/logo.png',
  })),
];

export function reiniciarApi() {
  db = structuredClone(semilla);
}

function responderMtg(url) {
  const { pathname, searchParams } = url;
  const [, , , id] = pathname.split('/'); // /v1/cards/:id
  if (id) {
    const carta = CARTAS_MTG.find((c) => c.id === decodeURIComponent(id));
    return carta ? responder(200, { card: carta }) : responder(404, { error: 'Not Found' });
  }
  const nombre = (searchParams.get('name') || '').toLowerCase();
  const tipo = searchParams.get('types');
  const filtradas = CARTAS_MTG.filter((c) => (!nombre || c.name.toLowerCase().includes(nombre)) && (!tipo || c.types.includes(tipo)));
  const pagina = Number(searchParams.get('page')) || 1;
  const porPagina = Number(searchParams.get('pageSize')) || 100;
  const cards = filtradas.slice((pagina - 1) * porPagina, pagina * porPagina);
  return new Response(JSON.stringify({ cards }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Total-Count': String(filtradas.length) },
  });
}

/** Acceso directo a los datos de la API falsa (para preparar o verificar en las pruebas). */
export function datosApi() {
  return db;
}

function responder(status, cuerpo) {
  return new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const leerCampo = (obj, ruta) => ruta.split('.').reduce((valor, clave) => valor?.[clave], obj);

function cumpleFiltro(item, clave, valor) {
  const [, campo, operador] = clave.match(/^(.+?)(?:_(gte|lte|ne|like))?$/);
  const actual = leerCampo(item, campo);
  switch (operador) {
    case 'gte': return Number(actual) >= Number(valor);
    case 'lte': return Number(actual) <= Number(valor);
    case 'ne': return String(actual) !== valor;
    case 'like': return new RegExp(valor, 'i').test(String(actual));
    default: return String(actual) === valor;
  }
}

function listar(lista, params) {
  let resultado = lista.filter((item) =>
    [...params.entries()].every(([clave, valor]) => {
      if (clave.startsWith('_')) return true;
      if (clave === 'q') return JSON.stringify(item).toLowerCase().includes(valor.toLowerCase());
      return cumpleFiltro(item, clave, valor);
    }),
  );
  const campoOrden = params.get('_sort');
  if (campoOrden) {
    const signo = params.get('_order') === 'desc' ? -1 : 1;
    resultado = [...resultado].sort((a, b) => (a[campoOrden] > b[campoOrden] ? 1 : a[campoOrden] < b[campoOrden] ? -1 : 0) * signo);
  }
  if (params.get('_limit')) resultado = resultado.slice(0, Number(params.get('_limit')));
  return resultado;
}

const sinPassword = ({ password, ...publico }) => publico; // eslint-disable-line no-unused-vars
const errorApi = (status, message) => responder(status, { status, message });
const tokenDe = (id) => `token-falso-${id}`;

const base64url = (texto) => btoa(texto).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

/** JWT de mentira con el id del usuario ("uid") y su vencimiento dentro de `segundos`. Sirve para probar la renovación. */
export function crearJwtFalso(uid, segundos = 7200) {
  const exp = Math.floor(Date.now() / 1000) + segundos;
  return `${base64url('{"alg":"HS256"}')}.${base64url(JSON.stringify({ uid, exp }))}.firma-falsa`;
}

/**
 * Id del usuario que envía la petición, o null. Acepta "Bearer token-falso-<id>" y un JWT falso
 * (crearJwtFalso) que todavía no haya vencido.
 */
function usuarioDelToken(opciones) {
  const cabecera = opciones.headers?.Authorization ?? '';
  const simple = cabecera.match(/^Bearer token-falso-(\d+)$/);
  if (simple) return Number(simple[1]);
  const jwt = cabecera.match(/^Bearer ([\w-]+)\.([\w-]+)\.[\w-]+$/);
  if (!jwt) return null;
  try {
    const { uid, exp } = JSON.parse(atob(jwt[2].replace(/-/g, '+').replace(/_/g, '/')));
    return exp * 1000 > Date.now() ? uid : null;
  } catch {
    return null;
  }
}

/** /api/auth/login, /api/auth/registro, /api/auth/refresh y /api/auth/me */
function responderAuth(accion, metodo, cuerpo, opciones) {
  if (accion === 'login' && metodo === 'POST') {
    const usuario = db.usuarios.find((u) => u.email.toLowerCase() === cuerpo.email.toLowerCase());
    if (!usuario || usuario.password !== cuerpo.password) return errorApi(401, 'Correo o contraseña incorrectos.');
    return responder(200, { token: tokenDe(usuario.id), usuario: sinPassword(usuario) });
  }
  if (accion === 'registro' && metodo === 'POST') {
    const email = cuerpo.email.toLowerCase();
    if (db.usuarios.some((u) => u.email.toLowerCase() === email)) return errorApi(409, 'Ya existe una cuenta con ese correo.');
    const siguiente = db.usuarios.reduce((max, u) => Math.max(max, u.id), 0) + 1;
    const nuevo = { ...cuerpo, email, id: siguiente, rol: 'cliente' };
    db.usuarios.push(nuevo);
    return responder(201, { token: tokenDe(nuevo.id), usuario: sinPassword(nuevo) });
  }
  if (accion === 'refresh' && metodo === 'POST') {
    const usuario = db.usuarios.find((u) => u.id === usuarioDelToken(opciones));
    return usuario ? responder(200, { token: crearJwtFalso(usuario.id), usuario: sinPassword(usuario) }) : errorApi(401, 'Debes iniciar sesión.');
  }
  if (accion === 'me' && metodo === 'GET') {
    const usuario = db.usuarios.find((u) => u.id === usuarioDelToken(opciones));
    return usuario ? responder(200, sinPassword(usuario)) : errorApi(401, 'Debes iniciar sesión.');
  }
  return responder(404, {});
}

/** POST /api/ordenes: el "servidor" valida stock, calcula el total y descuenta el inventario. */
function responderPago(cuerpo, opciones) {
  const cantidades = new Map();
  for (const { id, cantidad } of cuerpo.items ?? []) cantidades.set(id, (cantidades.get(id) ?? 0) + cantidad);
  if (!cantidades.size) return errorApi(400, 'El carrito está vacío.');

  const lineas = [];
  for (const [id, cantidad] of cantidades) {
    let producto = db.productos.find((p) => String(p.id) === String(id));
    if (!producto) {
      const carta = CARTAS_MTG.find((c) => c.id === id);
      if (!carta) return errorApi(404, `La carta ${id} no existe.`);
      const { texto, tiposApi, ...base } = cartaAProducto(carta); // eslint-disable-line no-unused-vars
      producto = { ...base, stock: STOCK_INICIAL, oferta: 0, eliminado: false };
      db.productos.push(producto);
    }
    lineas.push({ producto, cantidad });
  }

  const sinStock = lineas.filter(({ producto, cantidad }) => producto.eliminado || producto.stock < cantidad);
  let motivo = '';
  if (sinStock.length) motivo = `Stock insuficiente para: ${sinStock.map(({ producto }) => producto.nombre).join(', ')}.`;
  else if (cuerpo.simularRechazo) motivo = 'El medio de pago fue rechazado por el banco.';

  const items = lineas.map(({ producto, cantidad }) => {
    const precioUnitario = precioFinal(producto);
    return { id: producto.id, nombre: producto.nombre, imagen: producto.imagen, categoria: producto.categoria, precioUnitario, cantidad, subtotal: precioUnitario * cantidad };
  });
  const siguiente = db.ordenes.reduce((max, o) => Math.max(max, Number(o.id)), 0) + 1;
  const orden = {
    id: siguiente,
    numero: `20260101${String(siguiente).padStart(4, '0')}`,
    fecha: new Date().toISOString(),
    usuarioId: usuarioDelToken(opciones),
    cliente: cuerpo.cliente,
    despacho: cuerpo.despacho,
    items,
    total: items.reduce((suma, i) => suma + i.subtotal, 0),
    estado: motivo ? 'rechazada' : 'pagada',
    motivo,
  };
  if (!motivo) lineas.forEach(({ producto, cantidad }) => { producto.stock -= cantidad; });
  db.ordenes.push(orden);
  return responder(201, orden);
}

/** Reemplazo de fetch: atiende /api/<recurso>[/<id>] con GET, POST, PATCH y DELETE. */
export async function fetchFalso(url, opciones = {}) {
  if (url.startsWith(MTG_URL)) return responderMtg(new URL(url));
  const { pathname, searchParams } = new URL(url, 'http://localhost');
  const [, prefijo, recurso, id] = pathname.split('/');
  const metodo = (opciones.method || 'GET').toUpperCase();
  const lista = db[recurso];
  if (prefijo === 'api' && recurso === 'auth') {
    return responderAuth(id, metodo, opciones.body ? JSON.parse(opciones.body) : undefined, opciones);
  }
  if (prefijo !== 'api' || !lista) return responder(404, {});

  const cuerpo = opciones.body ? JSON.parse(opciones.body) : undefined;
  const publico = (dato) => (recurso === 'usuarios' ? sinPassword(dato) : dato); // el backend nunca devuelve contraseñas

  if (id === undefined) {
    if (metodo === 'GET') return responder(200, structuredClone(listar(lista, searchParams)).map(publico));
    if (recurso === 'ordenes' && metodo === 'POST') return responderPago(cuerpo, opciones);
    if (metodo === 'POST') {
      if (recurso === 'usuarios' && lista.some((u) => u.email.toLowerCase() === String(cuerpo.email).toLowerCase())) {
        return errorApi(409, 'Ya existe una cuenta con ese correo.');
      }
      // Igual que json-server: respeta el id enviado o asigna el siguiente número.
      const siguiente = lista.reduce((max, x) => (Number.isFinite(Number(x.id)) ? Math.max(max, Number(x.id)) : max), 0) + 1;
      const nuevo = { ...cuerpo, id: cuerpo.id ?? siguiente };
      lista.push(nuevo);
      return responder(201, publico(nuevo));
    }
    return responder(405, {});
  }

  const indice = lista.findIndex((x) => String(x.id) === id);
  if (indice === -1) return responder(404, {});
  if (metodo === 'GET') return responder(200, publico(structuredClone(lista[indice])));
  if (metodo === 'PATCH' || metodo === 'PUT') {
    lista[indice] = metodo === 'PUT' ? { ...cuerpo, id: lista[indice].id } : { ...lista[indice], ...cuerpo, id: lista[indice].id };
    return responder(200, publico(lista[indice]));
  }
  if (metodo === 'DELETE') {
    lista.splice(indice, 1);
    return responder(200, {});
  }
  return responder(405, {});
}
