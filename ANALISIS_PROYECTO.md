# Análisis del Proyecto: Página Web Leidy Inmobiliaria

> **Nota de seguridad:** Este documento omite deliberadamente cualquier clave, token, credencial, identificador sensible o secreto de servicios externos. Solo se referencian nombres de variables de entorno y archivos de configuración.

---

## 1. Resumen Ejecutivo

**`pagina-web-leidy`** es una aplicación web full-stack desarrollada para **Inversiones e Inmobiliaria Leidy Diana S.A.C.** (Valle del Mantaro, Junín, Perú). Combina un **sitio corporativo y catálogo inmobiliario público** con un **panel de administración privado** para gestionar proyectos, su ubicación geográfica, información comercial e imágenes.

- **Framework principal:** Astro 5 (`output: "server"`) con islas interactivas en Vue 3.
- **Despliegue objetivo:** Cloudflare Workers + Assets mediante Wrangler (`@astrojs/cloudflare`).
- **Persistencia y autenticación:** Supabase (PostgreSQL + Auth).
- **Almacenamiento multimedia:** Cloudflare R2 mediante SDK compatible con S3 (`@aws-sdk/client-s3`).
- **Estado actual:** En desarrollo activo (rama `desarrollo`), con flujo público y CRUD básico de proyectos operativo, pero con secciones administrativas pendientes, contenido de prueba en algunas vistas y aspectos de seguridad que requieren corrección antes de producción.

---

## 2. Stack Tecnológico

### Núcleo y Despliegue
| Tecnología | Versión (en `package.json`) | Propósito |
| :--- | :--- | :--- |
| **Astro** | `^5.16.11` | Framework web SSR e islas con prerender selectivo |
| **Vue** | `^3.5.26` (`@astrojs/vue`) | Componentes interactivos y formularios del panel admin |
| **Cloudflare Adapter** | `^12.6.12` | Adaptador de servidor para Cloudflare Workers (`imageService: 'compile'`) |
| **Wrangler** | `^4.59.2` (dev) | Previsualización local y despliegue a Cloudflare |
| **TypeScript** | Config `astro/tsconfigs/strict` | Tipado estático de interfaces, servicios y componentes |
| **pnpm** | Workspace (`pnpm-lock.yaml`) | Gestor de paquetes |

### Estilos e Interfaz
| Tecnología | Uso |
| :--- | :--- |
| **Tailwind CSS v4** (`@tailwindcss/vite`) | Estilos del sitio público con paleta corporativa personalizada (`--color-brand-50` a `950`) definida en `src/styles/global.css` |
| **Bootstrap 5.3.8 (CDN)** + `bootstrap-icons` | Estilos e iconografía del panel de administración (`AdminLayout.astro` y `Dashboard.astro`) |
| **SweetAlert2** | Modales de confirmación, estados de carga y notificaciones |
| **Lenis** | Desplazamiento suave (*smooth scroll*) en el layout público |

### Datos, Multimedia y Mapas
| Tecnología | Uso |
| :--- | :--- |
| **Supabase (`@supabase/supabase-js`)** | Base de datos PostgreSQL, llamadas RPC y autenticación con correo/contraseña |
| **AWS SDK S3 (`client-s3`, `lib-storage`)** | Carga y eliminación de imágenes en Cloudflare R2 desde el endpoint del servidor |
| **Leaflet** | Mapas interactivos tanto en el detalle público de proyectos como en el selector de coordenadas del admin |
| **Vuelidate (`@vuelidate/core`, `validators`)** | Validación de formularios en creación y edición de proyectos |
| **Lite YouTube (`@justinribeiro/lite-youtube`)** | Inserción optimizada de videos de YouTube en páginas de detalle |
| **Sharp** | Procesamiento de imágenes en tiempo de compilación |

### Dependencias Residuales o Sin Uso Detectado
- **`firebase`**: Resto de una implementación anterior (aún existen importaciones sin uso y el archivo `src/lib/firebase.ts` y `src/components/Sidebar.vue`).
- **`@splidejs/splide`**: Instalada en `package.json`, pero sin uso actual en `src/`.
- **`@aws-sdk/s3-request-presigner`**: Instalada en `package.json`, pero sin uso en `src/pages/api/upload-file.ts`.

---

## 3. Estructura del Proyecto

```text
pagina_web_leidy/
├── astro.config.mjs                # Astro SSR + Vue + Tailwind v4 + Cloudflare adapter
├── wrangler.jsonc                  # Configuración de Cloudflare Worker y Assets
├── package.json                    # Scripts y dependencias
├── tsconfig.json                   # TypeScript estricto de Astro
├── public/                         # Archivos estáticos servidos desde la raíz
│   ├── favicon/                    # Iconos del sitio
│   ├── images/                     # Imágenes de zonas locales y equipo (WebP)
│   └── politica-de-calidad.pdf     # Documento institucional
└── src/
    ├── assets/                     # Imágenes procesadas por Astro (logos, portada, etc.)
    ├── components/
    │   ├── Header.astro            # Barra de navegación pública responsive + CTA WhatsApp
    │   ├── Footer.astro            # Pie de página, redes sociales y enlaces legales
    │   ├── ProductList.vue         # Listado de proyectos públicos con skeleton loader
    │   ├── ProductCard.vue         # Tarjeta individual de proyecto inmobiliario
    │   ├── SlideImages.vue         # Carrusel automático de ubicaciones del Valle del Mantaro
    │   ├── Sidebar.vue             # Sidebar heredado con cierre de sesión Firebase (sin uso activo)
    │   ├── admin-pages/
    │   │   ├── LoginPage.vue       # Formulario de acceso administrativo
    │   │   ├── ProjectsPage.vue    # Listado tabular de proyectos en el panel
    │   │   ├── ProjectsAdd.vue     # Creación de proyectos + mapa + carga de imágenes
    │   │   └── ProjectsEdit.vue    # Edición de proyectos + gestión de imágenes
    │   └── sub-components/
    │       └── preview-file-dialog.vue # Modal drag & drop con validación WebP (<= 2 MB)
    ├── interfaces/                 # Contratos TypeScript (IProject, ICategory, IDistrict, etc.)
    ├── layouts/
    │   ├── Layout.astro            # Layout público (Tailwind + Header + Footer + Lenis)
    │   ├── AdminLayout.astro       # Layout minimalista para login (Bootstrap CDN)
    │   └── Dashboard.astro         # Layout del panel admin con sidebar y botón de logout
    ├── lib/
    │   ├── supabase.ts             # Cliente de Supabase
    │   ├── firebase.ts             # Inicialización residual de Firebase
    │   └── phone-numbers.ts        # Números de contacto para enlaces de WhatsApp
    ├── middleware.ts               # Protección de rutas /admin/* mediante cookies de Supabase
    ├── pages/
    │   ├── index.astro             # Página de inicio (prerenderizada)
    │   ├── sobre-nosotros.astro    # Información corporativa (prerenderizada)
    │   ├── contacto.astro          # Oficinas y horarios (prerenderizada)
    │   ├── 404.astro               # Página de error personalizada
    │   ├── proyectos/
    │   │   ├── index.astro         # Catálogo de proyectos
    │   │   └── [slug].astro        # Ficha detallada SSR de un proyecto
    │   ├── admin/
    │   │   ├── login.astro         # Vista de inicio de sesión
    │   │   ├── dashboard.astro     # Vista vacía (pendiente de implementar)
    │   │   └── proyectos/
    │   │       ├── index.astro     # Gestión de proyectos
    │   │       ├── agregar.astro   # Alta de proyecto
    │   │       └── editar/[id].astro # Edición de proyecto por ID
    │   ├── auth/
    │   │   ├── login.ts            # Endpoint POST de inicio de sesión
    │   │   └── logout.ts           # Endpoint POST de cierre de sesión
    │   └── api/
    │       └── upload-file.ts      # Endpoints POST y DELETE hacia Cloudflare R2
    ├── services/
    │   ├── project.service.ts      # Consultas, creación, edición y contador de visitas
    │   ├── category.service.ts     # Listado de categorías activas
    │   └── districts.service.ts    # Listado de distritos
    ├── styles/
    │   └── global.css              # Tailwind v4, CSS de Leaflet y tema de marca
    └── validators/
        └── youtube-url.ts          # Validador personalizado de Vuelidate para YouTube
```

---

## 4. Rutas y Funcionalidades

### 4.1 Sitio Público
| Ruta | Renderizado | Funcionalidad |
| :--- | :--- | :--- |
| `/` | Prerenderizado + islas Vue | Hero principal, vista previa de proyectos (`ProductList.vue`), carrusel de zonas (`SlideImages.vue`), certificación ISO 9001 (AENOR), propuestas de valor y CTA a WhatsApp. |
| `/sobre-nosotros` | Prerenderizado | Historia de la empresa, quiénes somos, misión, visión, valores y línea de tiempo. |
| `/contacto` | Prerenderizado | Tarjetas de oficinas con dirección, horario y enlace a mapa. |
| `/proyectos` | SSR + isla Vue | Catálogo público de proyectos visibles (`visible_on_site = true`) cargados desde cliente. |
| `/proyectos/[slug]` | SSR | Ficha detallada: portada, precio y oferta, área mínima, cantidad de lotes, servicios básicos (agua, luz, desagüe), mapa Leaflet, video embebido (`lite-youtube`), enlace a brochure PDF, contacto WhatsApp y conteo de visitas (`localStorage` + RPC `increment_views`). |
| `/404` | SSR | Página personalizada para rutas o proyectos inexistentes. |

### 4.2 Panel Administrativo
Protegido por `src/middleware.ts` para toda ruta `/admin/*` excepto `/admin/login`. Valida las cookies `sb-access-token` y `sb-refresh-token` contra `supabase.auth.setSession(...)`.

| Ruta | Estado | Funcionalidad |
| :--- | :--- | :--- |
| `/admin/login` | Operativa | Formulario Vue que envía credenciales a `POST /auth/login`. |
| `/admin/dashboard` | Pendiente | El archivo existe pero está vacío. |
| `/admin/proyectos` | Operativa (parcial) | Lista proyectos con categoría, distrito, visitas, visibilidad y accesos a edición/vista pública. |
| `/admin/proyectos/agregar` | Operativa | Formulario validado con Vuelidate, mapa interactivo para latitud/longitud y carga de imágenes `.webp` hacia R2. |
| `/admin/proyectos/editar/[id]` | Operativa (con bugs) | Precarga datos del proyecto, permite editar campos, agregar nuevas imágenes y marcar eliminaciones. |
| `/admin/asesores` | No implementada | Referenciada en el menú de `Dashboard.astro`, pero sin archivo de ruta. |

### 4.3 Endpoints de Servidor
| Endpoint | Métodos | Descripción |
| :--- | :--- | :--- |
| `/auth/login` | `POST` | Autentica con `supabase.auth.signInWithPassword`, guarda tokens en cookies `httpOnly` y redirige a `/admin/proyectos`. |
| `/auth/logout` | `POST` | Elimina las cookies de sesión y redirige a `/admin/login`. |
| `/api/upload-file` | `POST`, `DELETE` | Sube archivos a R2 (`imagenes/<timestamp>-<filename>`) o elimina un objeto según `clave`. |

---

## 5. Modelo de Datos y Capa de Servicios

El acceso a datos está encapsulado en `src/services/` usando el cliente de Supabase:

- **`tbl_project`** (`ProjectService`):
  - **Campos principales:** `id`, `name`, `slug`, `description`, `category_id`, `district_id`, `min_area`, `lot_count`, `currency_symbol` (`PEN` / `USD`), `min_price`, `on_sale`, `offer_price`, `has_water`, `has_electricity`, `has_sewer`, `latitude`, `longitude`, `brochure_link`, `video_link`, `visible_on_site`, `views`, `images` (arreglo JSON de `{ url, alt }`), `created_at`, `updated_at`.
  - **Operaciones:** `addNew`, `loadAllOnAdmin`, `getPropertyById`, `getPropertyBySlug`, `update`, `loadAllForClients` (con soporte de filtros y paginación por cursor) y `registerVisit` (RPC `increment_views`).
- **`tbl_category`** (`CategoryService`):
  - **Campos:** `id`, `name`, `deleted`, `status`.
  - **Operaciones:** `listAll()` filtrando `deleted = false`.
- **`tbl_districts`** (`DistrictService`):
  - **Campos:** `id`, `name`, `deleted`, `status`.
  - **Operaciones:** `listAll()` sin filtro de borrado lógico actualmente.

---

## 6. Configuración, Variables de Entorno y Comandos

### Variables de Entorno Detectadas
El endpoint `src/pages/api/upload-file.ts` consume las siguientes variables desde `context.locals.runtime.env` (Cloudflare Workers / `.dev.vars` en local):

| Variable | Propósito |
| :--- | :--- |
| `R2_BUCKET_NAME` | Nombre del bucket de almacenamiento de imágenes |
| `R2_ACCESS_KEY` | Identificador de acceso S3 para Cloudflare R2 |
| `R2_SECRET_KEY` | Clave secreta S3 para Cloudflare R2 |
| `R2_CDN_URL` | Endpoint S3/R2 utilizado por `S3Client` |
| `R2_TOKEN_VALUE` | Leída en `POST`, actualmente no utilizada en la lógica |

> **Recomendación:** Externalizar también la URL y clave pública de Supabase (y eliminar la configuración de Firebase) hacia variables de entorno en vez de mantenerlas en código fuente.

### Scripts Disponibles (`package.json`)
- `pnpm dev` — Inicia el servidor local de desarrollo de Astro.
- `pnpm build` — Compila la aplicación en `./dist/`.
- `pnpm preview` — Compila y ejecuta una vista previa local con `wrangler dev`.
- `pnpm deploy` — Compila y despliega en Cloudflare Workers mediante `wrangler deploy`.

---

## 7. Hallazgos Técnicos y Recomendaciones

### 7.1 Seguridad (Prioridad Alta)
1. **Configuración y claves embebidas en el repositorio:** `src/lib/supabase.ts` y `src/lib/firebase.ts` contienen claves/configuración directamente en el código fuente. Deben migrarse a variables de entorno y verificar las políticas RLS (*Row Level Security*) en Supabase para impedir escrituras no autorizadas desde el cliente.
2. **Registro de credenciales en consola:** `src/pages/auth/login.ts` ejecuta `console.log(email, password)`, exponiendo contraseñas en los logs del servidor/observabilidad de Cloudflare. Debe eliminarse inmediatamente.
3. **Cookies de sesión sin `secure`:** En `src/pages/auth/login.ts`, las cookies `sb-access-token` y `sb-refresh-token` se emiten con `secure: false` y sin tiempo de expiración explícito. En producción deben usar `secure: true` (o condicional al entorno) y `maxAge` acorde al token.
4. **Endpoint de subida y borrado sin protección:** `src/middleware.ts` únicamente protege rutas `/admin/*`. Cualquier tercero puede invocar `POST /api/upload-file` o `DELETE /api/upload-file` sin autenticación. Además, el servidor no valida tipo MIME, tamaño máximo ni sanitiza el nombre/clave del archivo.
5. **Exposición de errores internos:** `/api/upload-file` devuelve detalles crudos de excepciones (`"Error al subir el archivo, " + error`) en respuestas HTTP 500.

### 7.2 Errores Funcionales Detectados
1. **Borrado de imágenes en `ProjectsEdit.vue`:** Al guardar cambios, se invoca `deleteImage(image.clave)`, pero los elementos de `imagesToDelete` no tienen propiedad `clave` (solo `url`, `temporalUrl` y `alt`), por lo que la eliminación en R2 falla o envía `undefined`.
2. **Validación y edición de `video_link` en `ProjectsEdit.vue`:** En base de datos se guarda solo el ID del video de YouTube, pero al editar un proyecto el campo carga ese ID mientras el validador `youtubeUrl` espera una URL completa. Esto provoca fallos de validación o corrupción del campo al guardar.
3. **Extracción incompleta de IDs de YouTube (`getVideoId`):** Tanto `ProjectsAdd.vue` como `ProjectsEdit.vue` solo leen el parámetro `?v=`, por lo que URLs cortas `https://youtu.be/<ID>` pasan la validación pero se guardan como `null`.
4. **Mapa fijo en `ProjectsEdit.vue`:** `configureMap()` inicializa el mapa con coordenadas fijas en lugar de usar `[projectForm.latitude, projectForm.longitude]` del proyecto cargado.
5. **Contenido mixto (`http://`) en mapas del admin:** Los tiles de Google Maps en `ProjectsAdd.vue` y `ProjectsEdit.vue` usan `http://`, lo que puede bloquearse en despliegues HTTPS.
6. **Enlace roto a Política de Calidad (`Footer.astro`):** Apunta a `/public/politica-de-calidad.pdf`; en Astro los archivos dentro de `public/` se sirven directamente en `/politica-de-calidad.pdf`.
7. **Moneda fija en precio tachado (`ProductCard.vue`):** El precio original antes de oferta se formatea siempre en `'PEN'` en vez de utilizar `project.currency_symbol`.
8. **IDs de formulario duplicados (`ProjectsAdd.vue`):** Los checkboxes de Luz y Desagüe comparten `id="checkChecked"`, afectando la accesibilidad y el clic sobre etiquetas.
9. **Buscador inactivo en `ProjectsPage.vue`:** El botón "Buscar" no dispara ninguna acción y `ProjectService.loadAllOnAdmin()` ignora el parámetro `filters`.
10. **Doble bucle `requestAnimationFrame` con Lenis (`Layout.astro`):** Se instancia `new Lenis({ autoRaf: true })` y además se inicia un `requestAnimationFrame(raf)` manual.

### 7.3 Contenido Incompleto y UX
- **Secciones pendientes:** `src/pages/admin/dashboard.astro` está vacío; `/admin/asesores` no existe.
- **Textos y datos de ejemplo:**
  - `src/pages/sobre-nosotros.astro` contiene *Lorem ipsum* en los cuatro hitos de la línea de tiempo.
  - `src/pages/contacto.astro` muestra direcciones ficticias en Lima (Miraflores y Los Olivos) y URLs de ejemplo (`https://goo.gl/maps/example1`), inconsistentes con la sede real en Huamancaca Chico, Junín.
  - `src/pages/index.astro` tiene un número de WhatsApp ficticio (`51999999999`) en el CTA inferior, un botón "Saber más" sin acción y la errata `"Calidad Grantizada"`.
  - `src/components/Footer.astro` tiene enlaces `#` para Libro de Reclamaciones, Quejas y Reclamos, y Sugerencias.
- **Galería en ficha de proyecto (`[slug].astro`):** Se muestra un contador con la cantidad total de fotos, pero únicamente se renderiza `project.images[0]` sin visor/carrusel para las demás imágenes.

### 7.4 Mantenibilidad y Mejoras Sugeridas
- **Limpiar restos de Firebase:** Eliminar `src/lib/firebase.ts`, `src/components/Sidebar.vue`, las importaciones sin uso en `middleware.ts`, `category.service.ts`, `districts.service.ts` y `ProjectsPage.vue`, y desinstalar `firebase` de `package.json`.
- **Revisar dependencias no utilizadas:** Aprovechar `@splidejs/splide` para la galería en `/proyectos/[slug]` o retirarla junto con `@aws-sdk/s3-request-presigner`.
- **Actualizar `README.md`:** Reemplazar la plantilla inicial de Astro por instrucciones reales de instalación, configuración de `.dev.vars` y despliegue.
- **Control de calidad:** Incorporar `astro check`, linting y pruebas básicas sobre validadores, servicios y endpoints críticos.
