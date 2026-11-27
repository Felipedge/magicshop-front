# Magic-Shop — Frontend (React + Bootstrap)

Proyecto de la asignatura DSY1104 Desarrollo Fullstack II — Evaluación Parcial 2.
Frontend en **React** con **React Router** y **Bootstrap 5**. Se publica como un proyecto independiente del backend:

```
magicshop/           ← este proyecto: React + Vite + Bootstrap
magicshop-backend/   ← proyecto aparte: Spring Boot + MySQL + JWT
```

Consume dos APIs:

- **API pública de Magic: The Gathering** (`api.magicthegathering.io`): el catálogo de cartas (nombre, tipo, rareza, texto, imagen), con búsqueda, filtro por tipo y paginación.
- **Backend propio (Spring Boot)**: precio, stock y ofertas del inventario, categorías, usuarios (login con JWT) y órdenes.

## Requisitos

- Node.js 20 o superior
- Conexión a internet (para la API de Magic)
- El **backend corriendo en http://localhost:8080** (ver el README de `magicshop-backend`)
- Google Chrome (solo para las pruebas con Karma)

## Cómo ejecutar

```bash
npm install     # instala dependencias
npm run dev     # app en http://localhost:5173 (reenvía /api al backend en el puerto 8080)
```

| Comando            | Qué hace |
|--------------------|----------|
| `npm run dev`      | Servidor de desarrollo (Vite). Las peticiones a `/api/...` se reenvían a `http://localhost:8080` |
| `npm test`         | Pruebas unitarias (Jasmine + Karma) con reporte de cobertura. **No necesitan el backend** |
| `npm run build`    | Build de producción en `dist/` |
| `npm run preview`  | Sirve el build de producción localmente |

**Para compilar contra otro servidor** (por ejemplo AWS), define la URL del backend al hacer el build:

```bash
VITE_API_URL=http://<ip-o-dominio-del-backend>/api npm run build    # Linux/Mac
$env:VITE_API_URL="http://<ip-o-dominio>/api"; npm run build        # PowerShell
```

Ver `.env.example`. Esa URL queda escrita dentro del JavaScript (es pública).

## Cuentas de prueba

Se crean al primer arranque del backend.

| Rol           | Correo                    | Contraseña     |
|---------------|---------------------------|----------------|
| Administrador | admin@magicshop.com       | admin123       |
| Cliente       | comprador@magicshop.com   | comprador123   |

## De dónde vienen los datos

```
                 ┌──────────────────────────────┐
  Cartas ───────▶│ api.magicthegathering.io/v1  │  GET /cards?name=&types=&page=&pageSize=  ·  GET /cards/:id
                 └──────────────────────────────┘
                                │  se combinan por id de carta (src/api/catalogo.js)
                 ┌──────────────────────────────┐
  Tienda ───────▶│ Backend Spring Boot (/api)   │  precio, stock, oferta · categorías · usuarios · órdenes · login
                 └──────────────────────────────┘
```

- Cada carta de la API de Magic se muestra con el precio, stock y % de oferta que la tienda tiene en su **inventario** (`/api/productos`, usando el id de la carta).
- Si la carta no está en el inventario se vende con un **precio por rareza** y **stock inicial de 10**. Al comprarla, el backend la agrega al inventario con el stock descontado.
- Al **pagar**, el front solo envía qué compra (id y cantidad). El backend calcula el total, valida el stock y descuenta el inventario.
- Las **ofertas** y los **productos críticos** salen del inventario.
- Cada **categoría** está asociada a un tipo de carta de la API (`Creature`, `Instant`, `Land`…).
- En el panel admin, **Nuevo producto** busca la carta en la API de Magic y la agrega al inventario con su precio y stock; **Eliminar** la quita de la tienda.

## Autenticación

- `POST /api/auth/login` y `POST /api/auth/registro` devuelven `{ token, usuario }`. El token JWT se guarda en `localStorage` y `src/api/cliente.js` lo envía en `Authorization: Bearer <token>` en cada petición.
- Al cargar la app se confirma la sesión con `GET /api/auth/me`. Si el token venció o es inválido, la sesión se cierra.
- **Renovación:** el front lee el vencimiento del token y, cuando le queda la mitad de su vida, pide uno nuevo con `POST /api/auth/refresh` (`AuthContext.jsx`). Así la sesión no se corta mientras la persona sigue en la tienda.
- El rol que vale es el que informa el servidor. `ProtectedRoute` solo cambia lo que se ve: cada endpoint del backend valida el rol por su cuenta.

## API que consume

| Recurso       | Uso en la app |
|---------------|---------------|
| `/api/productos`  | Inventario (id = id de la carta): precio/stock en catálogo y detalle, ofertas (`?oferta_gte=1&_sort=oferta&_order=desc`), críticos (`?stock_lte=3`), admin |
| `/api/categorias` | Menú, vista de categorías (`tipoApi` → filtro `types` de la API de Magic), CRUD del admin |
| `/api/usuarios`   | CRUD del admin y perfil (las respuestas nunca incluyen la contraseña) |
| `/api/ordenes`    | Checkout (`POST`), boletas, historial de compras, reportes |
| `/api/auth/*`     | Login, registro y sesión |

La tabla completa de endpoints, filtros permitidos y permisos está en el README del backend.

## Estructura

```
src/
├── main.jsx               Punto de entrada (BrowserRouter + contextos)
├── App.jsx                Rutas de React Router (tienda y panel admin)
├── api/
│   ├── cliente.js         Cliente fetch genérico: listar, obtener, crear, actualizar, eliminar (+ token JWT)
│   ├── auth.js            login, registro, sesión y renovación del token (/auth/*)
│   ├── recursos.js        productosApi, categoriasApi, usuariosApi, ordenesApi
│   ├── mtg.js             Cliente de la API de Magic: buscarCartas, obtenerCarta, precio por rareza
│   ├── catalogo.js        Combina cartas + inventario: useCatalogo, useProducto, guardarEnInventario
│   ├── useApi.js          Hooks useApi / useColeccion (carga, error y refresco automático)
│   └── pagos.js           Pago: POST /ordenes (el backend valida stock y calcula el total)
├── context/               Sesión (AuthContext) y carrito (CartContext)
├── components/            Componentes reutilizables (Navbar, ProductCard, CartTable, CheckoutForm…)
├── pages/tienda/          Home, Productos, Detalle, Categorías, Ofertas, Nosotros, Contacto,
│                          Login, Registro, Carrito, Checkout, Pago exitoso / con error
├── pages/admin/           Dashboard, Órdenes, Productos, Categorías, Usuarios, Reportes, Perfil
├── data/regiones.js       Regiones y comunas (dato estático)
├── utils/                 Formato de moneda y validaciones (RUN, correo, contraseña…)
└── test/                  Configuración de pruebas y backend falso en memoria (apiFalsa.js, db.seed.json)
estatico/                  Versión HTML/CSS/JS estática de la Parcial 1 (no es parte de la app React)
docs/COBERTURA_TESTING.md  Documento de cobertura de testing
```

## Rutas (React Router)

**Tienda:** `/` · `/productos` · `/productos/:id` · `/categorias` · `/categorias/:slug` · `/ofertas` ·
`/nosotros` · `/contacto` · `/login` · `/registro` · `/carrito` · `/checkout` ·
`/compra/exito/:id` · `/compra/error/:id`

**Administrador (requiere rol admin):** `/admin` · `/admin/ordenes` · `/admin/ordenes/:id` ·
`/admin/productos` · `/admin/productos/nuevo` · `/admin/productos/:id` · `/admin/productos/:id/editar` ·
`/admin/productos/criticos` · `/admin/categorias` · `/admin/usuarios` · `/admin/usuarios/nuevo` ·
`/admin/usuarios/:id` · `/admin/usuarios/:id/editar` · `/admin/reportes` · `/admin/perfil`

## Despliegue en S3

Paso a paso (compilar con `VITE_API_URL`, bucket, sitio estático y política de solo lectura) en [`DEPLOY.md`](DEPLOY.md). El backend se despliega primero (ver `DEPLOY.md` de `magicshop-back`); `CORS_ORIGINS` debe ser la URL exacta del sitio de S3.

## Notas

- Solo la sesión (usuario sin contraseña y token) y el carrito se recuerdan en el navegador (localStorage); todos los demás datos vienen de las APIs.
- En el checkout hay una casilla **"Simular pago rechazado"** para demostrar el flujo de pago con error.
- La API de Magic puede tardar 1-3 segundos en responder; mientras tanto se muestra un indicador de carga.
- La carpeta `estatico/` (`main.html`, `login.html`, `admin.html`, `comprador.html` y `style.css`) guarda la versión HTML/CSS/JS estática de la Evaluación Parcial 1; no forma parte de la app React. Está fuera de la raíz a propósito: si estuvieran junto a `index.html`, Vite serviría `login.html` y `admin.html` al recargar `/login` o `/admin` en lugar de la app React.
