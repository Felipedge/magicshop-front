# Guion de presentación — Magic-Shop (EFT)
### DSY1104 Desarrollo Fullstack II — Presentación y defensa individual (15 min + 5 min de preguntas)

Orden de los 8 puntos de la pauta. Tiempos sugeridos: **total 15 min**. Ten abiertos **antes** de empezar: el sitio en S3, Swagger (`SWAGGER_ENABLED=true`), ambos repos en GitHub, el editor con el código y una terminal con `npm test` ya ejecutado.

| # | Tema de la pauta | Tiempo | Qué abrir |
|---|------------------|--------|-----------|
| 0 | Introducción | 0:30 | Sitio en S3 |
| 1 | HTML y CSS | 1:30 | `index.html`, componentes JSX, `src/styles.css` |
| 2 | Validación de formularios | 1:30 | Registro + `utils/validaciones` |
| 3 | Colaboración en Git | 1:30 | GitHub: commits, ramas, Issues/PR |
| 4 | React + Bootstrap responsivo | 2:00 | Sitio con F12 modo móvil |
| 5 | Testing Jasmine/Karma | 1:30 | Terminal `npm test` + cobertura |
| 6 | Spring Boot + base de datos | 2:00 | Entidades, repositorios, MySQL |
| 7 | Integración REST y Swagger | 2:00 | Swagger UI + `src/api/` |
| 8 | Autenticación y roles | 2:00 | Login, JWT, renovación, `/admin` |
| — | Cierre | 0:30 | — |

---

## 0. Introducción (30 s)

> "Magic-Shop es una tienda web de cartas de Magic: The Gathering. Tiene un frontend en React con Bootstrap, un backend en Spring Boot con MySQL y autenticación con JWT. Está publicado en AWS: el front en S3 y el backend con la base de datos en una EC2 con Docker. El catálogo de cartas viene de una API pública y la tienda agrega precio, stock y ofertas."

Muestra la URL pública y el diagrama de arquitectura (Documento APIs e Integración, figura 1).

## 1. HTML y CSS (1:30)

- **HTML semántico:** `header`, `nav`, `main`, `section`, `article`, `footer`; `aria-label` en navegación y búsqueda; `alt` en las imágenes; encabezados jerárquicos (`h1`, `h2`...). En React se escribe como JSX, que se compila a HTML.
- **CSS:** Bootstrap 5 para la grilla y componentes, más estilos propios (`src/styles.css`) con variables CSS (`--ms-*`) para la paleta. Las páginas estáticas de la primera versión se conservan en `estatico/`.
- **Mostrar:** inspecciona una tarjeta de carta (`ProductCard`) y señala la etiqueta `article`, las clases de Bootstrap y las propias.

> Si preguntan: "¿Por qué JSX y no HTML puro?" — Porque separa la interfaz en componentes reutilizables (ProductCard, Navbar, CampoFormulario) y el HTML final sigue siendo semántico.

## 2. Validación de formularios (1:30)

- Formularios: registro, login, checkout, contacto, productos, categorías y usuarios.
- Reglas: correo con formato, contraseña de 6 a 20 caracteres, **RUN chileno con dígito verificador**, campos obligatorios, regiones y comunas dependientes, stock y precio no negativos.
- Los mensajes aparecen junto a cada campo (componente `CampoFormulario`) y se bloquea el envío mientras haya errores. Además usamos `autoComplete` para ayudar al navegador.
- **Defensa en profundidad:** el backend vuelve a validar con Bean Validation (`@NotBlank`, `@Email`, `@Size`, `@Min`) y responde `400` con el error por campo.
- **Mostrar:** en `/registro` escribe un RUN inválido y un correo mal formado; luego muestra el mismo `400` desde Swagger.

## 3. Colaboración en Git (1:30)

- Dos repositorios públicos: `magicshop-front` y `magicshop-back`.
- Mostrar: historial de commits con mensajes descriptivos (`feat:`, `fix:`, `docs:`), ramas por funcionalidad, Pull Requests o Issues, los commits **de mi compañero/a** y los míos.
- Explica el flujo: `git pull` → rama → commits pequeños → `git push` → Pull Request → revisión → merge; cómo resolviste (o resolverías) un conflicto de merge.
- `.gitignore` y secretos: `.env`, `.env.prod` y `labsuser.pem` nunca se suben.

> **Completa antes de la defensa:** nombre del compañero/a, qué parte hizo cada uno y un Pull Request o conflicto real que puedas mostrar.

## 4. React + Bootstrap responsivo (2:00)

- Estructura: `components/` (reutilizables), `pages/tienda` y `pages/admin`, `context/` (Auth y Carrito), `api/` (acceso al backend), `utils/`.
- React Router: rutas públicas, `/admin/*` protegido con `ProtectedRoute`.
- Hooks: `useState`, `useEffect`, `useContext`, y hooks propios (`useApi`, `useColeccion`, `useCatalogo`).
- **Responsivo:** grilla `row`/`col-*` con puntos de quiebre, navbar colapsable, tablas con `table-responsive`, imágenes con `img-fluid`.
- **Mostrar:** abre F12, modo móvil (375 px): catálogo en una columna, menú hamburguesa; vuelve a escritorio y cambia a tablet.

## 5. Testing con Jasmine y Karma (1:30)

- 165 pruebas en 28 archivos `*.spec.js(x)`, todas exitosas; cobertura: **95,3 % sentencias, 91,5 % ramas, 93,7 % funciones, 96,3 % líneas** (`docs/COBERTURA_TESTING.md`).
- Herramientas: Jasmine (casos), Karma (ejecuta en Chrome Headless), React Testing Library (componentes), Istanbul (cobertura). Un backend falso en memoria (`apiFalsa.js`) sigue el mismo contrato que el real.
- Incluye pruebas de la renovación del token con `jasmine.clock()`.
- **Mostrar:** ejecuta `npm test` en vivo y abre un `.spec` (por ejemplo `CheckoutForm.spec.jsx`) explicando un `describe`, un `it` y un `expect`.
- Backend: `MagicshopApiTest` (MockMvc + H2) y `JwtServiceTest` con JUnit 5 (`mvn test`).

## 6. Spring Boot y base de datos (2:00)

- Arquitectura por capas: `controller` → `service` → `repository` → `entity`; DTOs para entrada/salida.
- MySQL 8.4 con Spring Data JPA; tablas `usuarios`, `categorias`, `productos`, `ordenes`, `orden_items` (Anexo A del ERS). Filtros con `Specification` y lista blanca de campos.
- La compra se hace en una **transacción con bloqueo de stock** (`SELECT ... FOR UPDATE`) y el precio se calcula en el servidor.
- Configuración por variables de entorno (`application.yml`); Docker Compose para MySQL en desarrollo y producción.
- **Mostrar:** una entidad, un repositorio y `OrdenService`; luego `SHOW TABLES;` o una consulta en MySQL tras una compra.

## 7. Integración REST y Swagger (2:00)

- CRUD completo con `GET`, `POST`, `PATCH`, `DELETE` sobre `/api/productos`, `/categorias`, `/usuarios` y `/ordenes`; errores uniformes `{status, message, errors}`.
- **Mostrar en Swagger UI** (`/swagger-ui.html`): ejecutar `POST /auth/login`, copiar el token, **Authorize**, y ejecutar un `POST /productos` (201), el mismo con precio negativo (400) y un `DELETE` sin token (401).
- En el frontend: `src/api/cliente.js` (fetch, token, errores), `recursos.js` (CRUD genérico) y cómo una pantalla (`ProductosAdmin`) llama al endpoint. Muestra la pestaña *Network* de F12 viendo la petición real con `Authorization: Bearer`.
- API externa: `buscarCartas()` consume `api.magicthegathering.io` y el catálogo combina carta + inventario.

## 8. Autenticación y roles (2:00)

- **Roles:** `admin` y `cliente`. El registro siempre crea `cliente`.
- **JWT:** se **genera** en el login (HS256, claims `sub`, `uid`, `rol`, `exp`), se **verifica** en cada petición con `JwtAuthFilter` (firma + vencimiento + usuario aún existente) y se **renueva** con `POST /auth/refresh`, que el front dispara cuando queda la mitad de la vida del token.
- **Persistencia de sesión:** token y usuario en `localStorage`; al recargar se confirma con `GET /auth/me`.
- **Front restringido por rol:** `ProtectedRoute`; el menú de administración solo aparece para `admin`. **Pero la seguridad real está en el backend** (`SecurityConfig`: 401 sin token, 403 sin rol).
- **Mostrar:** entra como cliente → intenta `/admin` (te devuelve al inicio) → en Swagger con ese token `GET /usuarios` da 403 → entra como admin → recarga la página y la sesión sigue → muestra en F12 > Application el token en `localStorage` y decodifícalo en jwt.io para ver `exp`.

## Cierre (30 s)

> "Entregué dos repositorios, ERS, manual de usuario, documentación de APIs, integración y cobertura de pruebas. El sistema está desplegado en AWS y cumple los requisitos de autenticación, CRUD, validaciones y pruebas. Como mejoras pendientes: HTTPS, JWT en cookie HttpOnly y límite de intentos de login."

---

## Preguntas probables (5 min)

| Pregunta | Respuesta corta |
|----------|-----------------|
| ¿Dónde se guarda la contraseña? | Hash BCrypt; ninguna respuesta la incluye. |
| ¿Qué pasa si el token vence? | La API responde 401, el cliente HTTP borra la sesión y manda a `/login`; antes de eso el front lo renueva. |
| ¿Por qué el precio se calcula en el servidor? | Para que el navegador no pueda manipularlo; solo envía id y cantidad. |
| ¿Cómo evitas vender más stock del que hay? | Transacción con bloqueo pesimista sobre las filas de stock. |
| ¿Por qué PATCH y no PUT? | Solo se envían los campos que cambian. |
| ¿Qué es CORS y cómo lo configuraste? | Lista blanca de orígenes en `CORS_ORIGINS` con la URL exacta de S3. |
| ¿Por qué no HTTPS? | Limitación del Learner Lab (S3 y EC2 por HTTP); en real se usaría CloudFront o un balanceador con certificado. |
| ¿Cómo manejan los errores de la API de Magic? | El catálogo muestra el error y el inventario propio sigue funcionando; el backend responde 502 si falla su consulta. |
| ¿Qué cubre el 95 % de cobertura y qué no? | Componentes, hooks y API; lo menos cubierto son algunas páginas de administración (~88 %). |
| ¿Cómo desplegaste? | `DEPLOY.md`: front con `npm run build` a S3; backend con Docker Compose en EC2, IP elástica y `.env.prod`. |

## Lista de verificación el día de la defensa

- [ ] Lab de AWS iniciado, EC2 en ejecución y sitio de S3 abierto con cartas visibles.
- [ ] `SWAGGER_ENABLED=true` en la EC2 (o backend local) y Swagger abierto.
- [ ] Credenciales: `admin@magicshop.com` y `comprador@magicshop.com` con las contraseñas de **producción** (no `admin123`).
- [ ] `npm test` ejecutado una vez para tener la cobertura lista.
- [ ] Repos de GitHub abiertos en la pestaña de commits.
- [ ] Plan B sin internet: backend + front locales (`mvn spring-boot:run`, `npm run dev`).
