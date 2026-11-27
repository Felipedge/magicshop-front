# Despliegue del frontend en Amazon S3 (AWS Learner Lab)

Requiere que el backend ya esté corriendo en la EC2 (ver `DEPLOY.md` del repositorio `magicshop-back`) y conocer su **IP elástica** y el **nombre del bucket** elegido para `CORS_ORIGINS`.

## 1. Compilar con la URL del backend

```bash
cp .env.production.example .env.production      # poner VITE_API_URL=http://TU_ELASTIC_IP/api
npm install
npm run build
```

Queda `dist/` con `index.html` y `assets/`. `VITE_API_URL` se graba dentro del JavaScript: si cambia la IP, hay que volver a compilar y subir. `.env.production` no se sube a GitHub.

## 2. Crear el bucket (S3 → Crear bucket)

| Campo | Valor |
|-------|-------|
| Región | us-east-1 |
| Nombre | el mismo que usaste en `CORS_ORIGINS` del backend |
| Propiedad de objetos | ACL deshabilitadas |
| Bloquear todo el acceso público | Desmarcado (y confirmar el aviso) |

## 3. Activar el sitio web estático

Bucket → **Propiedades** → *Alojamiento de sitios web estáticos* → Editar → Habilitar. Documento de índice `index.html` y documento de error `index.html` (así React Router funciona al recargar en rutas como `/carrito`).

## 4. Política de solo lectura

Bucket → **Permisos** → Política del bucket (cambia `NOMBRE-BUCKET`):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "LecturaPublica",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::NOMBRE-BUCKET/*"
    }
  ]
}
```

Nunca agregues `s3:PutObject` ni `s3:*` con `"Principal": "*"`.

## 5. Subir los archivos

Bucket → **Objetos** → Cargar → arrastra **el contenido** de `dist/` (no la carpeta). Para actualizar el front: compilar de nuevo, **eliminar** los objetos anteriores (los archivos de `assets/` cambian de nombre en cada build) y subir de nuevo.

## 6. Abrir y probar

La URL está en Propiedades → Alojamiento de sitios web estáticos (`http://NOMBRE-BUCKET.s3-website-us-east-1.amazonaws.com`) y debe coincidir exactamente con `CORS_ORIGINS`. Prueba desde ese sitio:

- [ ] El inicio muestra cartas (API de Magic) con precio y stock.
- [ ] Registrar un usuario nuevo e iniciar sesión.
- [ ] Comprar una carta como visitante o cliente: la boleta aparece y el stock baja.
- [ ] Como administrador: crear, editar y eliminar productos, categorías y usuarios; ver órdenes.
- [ ] Un cliente que abre `/admin` vuelve al inicio.
- [ ] Recargar en `/carrito` no da error.
- [ ] La consola del navegador (F12) no muestra errores de CORS.
