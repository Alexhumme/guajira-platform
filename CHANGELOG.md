# Changelog

Todos los cambios notables de esta plataforma se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el versionado sigue [Versionado Semántico](https://semver.org/lang/es/).

## [1.0.0] - 2026-12-06

Primera release formal de la plataforma **COMURED** (admin panel + API + web).
Versión actual del software: **v1.0.0**.

### Admin (`admin-react`)

- **Detalle de comunidad (Monitoreo)**: vista "Ficha de Madurez Comunitaria" rediseñada
  (`MonitoringDetail`): hero comunitario, Organización y Gobernanza, Miembros y Liderazgo,
  Diagnóstico de Madurez con checklist filtrable, ver en la plataforma / editar / eliminar,
  re-render automático tras editar o agregar registros.
- **Detalle de miembro** rediseñado (`MemberDetail`): hero + tabs Datos personales / Posts /
  Productos; Posts y Productos buscables y filtrables, reutilizando `PostCard`/`ProductCard`;
  `ActionButton` funcionales; botón "Agregar nuevo"; navegación a comunidad; representante de
  asociación con logo; editar/eliminar miembro; re-render automático.
- **Detalle escalable** (`EntityDetail`, `FilterableList`, `MonitoringDetail`).
- **Filtros y ordenanza por vista**: opciones derivadas de las columnas de cada tabla; solo
  monitoreo ordena por madurez; `municipio`, `tipo`, `miembro`, `precio`, `visibilidad`,
  `telefono`, `fecha`, etc.
- **Login** rediseñado (split-screen, patrón Kanás Wayuu), recuperación de contraseña
  (**visual, aún no funcionando**, por correo electrónico); `Autocompletar demo`.
- **Estadísticas del login desde la API** (`/web-client/indicadores`): comunidades activas y
  miembros censados. Versión actual mostrada (`v1.0.0`).
- **Campo `logo` (recurso)** en formulario de comunidad; **`logo_dir`**.
- **Componente de recurso** (`MediaField` + `AssetPickerModal`): subir / escribir / recurso
  existente; selector lista recursos; selección conservada; payload correcto (no `null`).
- **Correcciones**: `normalizeBoolean` para switches (`0`/`'0'`/`false`); re-render de detalle
  tras guardar; `visibilidad`; layout sin overflow; sidebar sticky; fondos de tabla; recarga de
  datos.
- **Comunidades**: click abre detalle de monitoreo; `logo_dir`; publicar/visibilidad.

### API (`api`)

- **`PUT/POST /api/comunidades`**: `logo_dir`.
- **`/api/comunidades/uploads`, `/api/comunidades/upload`**.
- **`/api/monitoring/comunidades`, `/api/monitoring/comunidades/:id`** (madurez, indicadores,
  miembros, organización, etc.).
- **`/web-client/indicadores`** (público): comunidades activas, miembros censados, etc.
- **`admin`**: nuevas columnas **`correo`, `nombres`, `apellidos`, `telefono`**
  (`schema.sql` + `migration_admin_profile.sql`); `GET/POST/PUT /api/admins`.

### Web

- No cambios en esta release.

## Notas

- `password` en `/api/admins` sigue siendo `bcrypt`.
- `correo` del administrador preparado para recuperación de contraseña por correo (no implementado)
  y vista de perfil futura.

[1.0.0]: https://github.com/Alexhumme/guajira-platform/releases/tag/v1.0.0
