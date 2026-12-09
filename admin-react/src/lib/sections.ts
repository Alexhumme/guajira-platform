import { createElement } from 'react'
import {
  Building2,
  Briefcase,
  Compass,
  FileText,
  Handshake,
  LayoutGrid,
  MapPin,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Users,
} from 'lucide-react'
import { ToggleCell } from '../components/ToggleCell'
import type { SectionDefinition, SectionCategory } from '../types'
import { formatCurrency, formatDate } from './utils'

// Categoría de la sección para agrupar en el menú de navegación
export const CATEGORY_LABELS: Record<SectionCategory, { label: string; icon: LucideIcon }> = {
  gestion: { label: 'Gestión', icon: Building2 },
  contenido: { label: 'Contenido', icon: FileText },
  territorio: { label: 'Territorio', icon: MapPin },
  sistema: { label: 'Sistema', icon: ShieldCheck },
}

// Configuración central de las secciones del panel
/** Sección comunidades (editar/crear comunidad; reutilizada por Monitoreo y navegación interna). */
export const comunidadesSection: SectionDefinition = {
    key: 'comunidades',
    label: 'Comunidades',
    endpoint: '/api/comunidades',
    description: 'Comunidades visibles y registradas.',
    icon: Building2,
    category: 'gestion',
    entityIdKey: 'id_comunidad',
    columns: [
      { key: 'nombre', label: 'Comunidad' },
      { key: 'municipio', label: 'Municipio' },
      { key: 'numero_contacto', label: 'Contacto' },
      { key: 'visibilidad', label: 'Visibilidad', render: (row) => createElement(ToggleCell, { value: row.visibilidad }) },
    ],
    formFields: [
      { key: 'nombre', label: 'Nombre', type: 'text', required: true },
      { key: 'id_municipio', label: 'Municipio', type: 'select', required: true, optionSource: '/api/municipios' },
      { key: 'logo_dir', label: 'Logo', type: 'media', allowUpload: true, allowUrl: true, allowExisting: true, uploadEndpoint: '/api/comunidades/upload', existingSource: '/api/comunidades/uploads' },
      { key: 'descripcion', label: 'Descripción', type: 'textarea' },
      { key: 'direccion', label: 'Dirección', type: 'text' },
      { key: 'numero_contacto', label: 'Número de contacto', type: 'text' },
      { key: 'fecha_fundacion', label: 'Fecha de fundación', type: 'date', required: false },
      { key: 'visibilidad', label: 'Visible', type: 'checkbox', defaultValue: true },
      { key: 'media', label: 'Recursos', type: 'media', nestedEndpoint: '/api/comunidades', nestedCollectionKey: 'media', nestedListKey: 'id_comunidad_media', allowUpload: true, allowUrl: true, allowExisting: true, existingSource: '/api/comunidades/uploads' },
      { key: 'redes', label: 'Redes sociales', type: 'subcrud', nestedEndpoint: '/api/comunidades', nestedCollectionKey: 'redes', nestedListKey: 'id_red_comunidad', nestedFields: [
        { key: 'red_social', label: 'Red social', type: 'text', required: true, suggestions: ['Facebook', 'Instagram', 'TikTok', 'LinkedIn', 'WhatsApp', 'YouTube', 'Twitter', 'Página web'] },
        { key: 'usuario', label: 'Usuario', type: 'text' },
        { key: 'link', label: 'Enlace', type: 'text' },
      ], existingSource: '/api/comunidades/{id_comunidad}/redes' },
    ],
}

export const sections: SectionDefinition[] = [
  // ---------- GESTIÓN ----------
  {
    key: 'monitoring',
    label: 'Comunidades',
    endpoint: '/api/monitoring/comunidades',
    description: 'Madurez de marca y perfil comunitario.',
    icon: Building2,
    category: 'gestion',
    entityIdKey: 'id_comunidad',
    supportsCardView: true,
    columns: [
      { key: 'nombre', label: 'Comunidad' },
      { key: 'municipio', label: 'Municipio' },
      { key: 'departamento', label: 'Departamento' },
      { key: 'maturity_score', label: 'Madurez' },
    ],
    formFields: [],
    emptyMessage: 'No hay comunidades para monitorear.',
  },
  {
    key: 'asociaciones',
    label: 'Asociaciones',
    endpoint: '/api/asociaciones',
    description: 'Organizaciones, comunidades vinculadas y representantes.',
    icon: Handshake,
    category: 'gestion',
    entityIdKey: 'id_asociacion',
    columns: [
      { key: 'nombre', label: 'Asociación' },
      { key: 'acronimo', label: 'Acrónimo' },
      { key: 'telefono', label: 'Teléfono' },
      { key: 'comunidades_count', label: 'Comunidades' },
      { key: 'representantes_count', label: 'Representantes' },
      { key: 'visibilidad', label: 'Visible', render: (row) => createElement(ToggleCell, { value: row.visibilidad }) },
    ],
    formFields: [
      { key: 'nombre', label: 'Nombre', type: 'text', required: true },
      { key: 'acronimo', label: 'Acrónimo', type: 'text' },
      { key: 'telefono', label: 'Teléfono', type: 'text' },
      { key: 'correo', label: 'Correo', type: 'text' },
      { key: 'logo_dir', label: 'Logo', type: 'media', allowUpload: true, allowUrl: true, allowExisting: true, existingSource: '/api/asociaciones/uploads', uploadEndpoint: '/api/asociaciones/upload' },
      { key: 'descripcion', label: 'Descripción', type: 'textarea' },
      { key: 'nombre_representante_sena', label: 'Representante SENA', type: 'text' },
      { key: 'telefono_representante_sena', label: 'Teléfono representante SENA', type: 'text' },
      { key: 'correo_representante_sena', label: 'Correo representante SENA', type: 'text' },
      { key: 'visibilidad', label: 'Visible', type: 'checkbox', defaultValue: true },
      { key: 'comunidades', label: 'Comunidades vinculadas', type: 'subcrud', nestedEndpoint: '/api/asociaciones', nestedCollectionKey: 'comunidades', nestedListKey: 'id_asociacion_comunidad', nestedFields: [
        { key: 'id_comunidad', label: 'Comunidad', type: 'select', required: true, optionSource: '/api/comunidades' },
      ] },
      { key: 'representantes', label: 'Representantes', type: 'subcrud', nestedEndpoint: '/api/asociaciones', nestedCollectionKey: 'representantes', nestedListKey: 'id_miembro_representante', nestedFields: [
        { key: 'id_miembro', label: 'Miembro', type: 'select', required: true, optionSource: '/api/miembros' },
      ] },
      { key: 'redes', label: 'Redes sociales', type: 'subcrud', nestedEndpoint: '/api/asociaciones', nestedCollectionKey: 'redes', nestedListKey: 'id_red_asociacion', nestedFields: [
        { key: 'red_social', label: 'Red social', type: 'text', required: true, suggestions: ['Facebook', 'Instagram', 'TikTok', 'LinkedIn', 'WhatsApp', 'YouTube', 'Twitter', 'Página web'] },
        { key: 'usuario', label: 'Usuario', type: 'text' },
        { key: 'link', label: 'Enlace', type: 'text' },
      ] },
    ],
  },
  {
    key: 'miembros',
    label: 'Miembros',
    endpoint: '/api/miembros',
    description: 'Personas asociadas a comunidades.',
    icon: Users,
    category: 'gestion',
    entityIdKey: 'id_miembro',
    duplicateField: 'cedula',
    columns: [
      { key: 'avatar_dir', label: 'Avatar', render: (row) => {
          const src = String(row.avatar_dir ?? '')
          return src ? createElement('img', {
            src,
            alt: 'Avatar',
            style: { width: 32, height: 32, borderRadius: '999px', objectFit: 'cover' },
          }) : '—'
        }, },
      { key: 'nombres', label: 'Nombre' },
      { key: 'comunidad', label: 'Comunidad' },
      { key: 'rol', label: 'Rol' },
      { key: 'status', label: 'Estado' },
    ],
    formFields: [
      { key: 'nombres', label: 'Nombres', type: 'text', required: true },
      { key: 'cedula', label: 'Cédula', type: 'number', required: true },
      { key: 'id_comunidad', label: 'Comunidad', type: 'select', required: true, optionSource: '/api/comunidades' },
      { key: 'rol_id', label: 'Rol', type: 'select', required: true, optionSource: '/api/roles' },
      { key: 'avatar_dir', label: 'Avatar', type: 'media', allowUpload: true, allowUrl: false, allowExisting: false, uploadEndpoint: '/api/miembros/upload' },
      { key: 'fecha_nacimiento', label: 'Fecha de nacimiento', type: 'date' },
      { key: 'genero', label: 'Género', type: 'select', defaultValue: '', options: [
        { value: '', label: 'No registra' },
        { value: 'Masculino', label: 'Masculino' },
        { value: 'Femenino', label: 'Femenino' },
        { value: 'Otro', label: 'Otro' },
      ] },
      { key: 'numero_contacto', label: 'Número de contacto', type: 'text' },
      { key: 'status', label: 'Estado', type: 'select', defaultValue: 'activo', options: [
        { value: 'activo', label: 'Activo' },
        { value: 'inactivo', label: 'Inactivo' },
      ] },
    ],
  },
  {
    key: 'productos',
    label: 'Productos',
    endpoint: '/api/productos',
    description: 'Inventario y visibilidad.',
    icon: Briefcase,
    category: 'contenido',
    entityIdKey: 'id_producto',
    supportsCardView: true,
    columns: [
      { key: 'nombre', label: 'Producto' },
      { key: 'tipo_producto', label: 'Tipo' },
      { key: 'miembro', label: 'Miembro' },
      { key: 'precio', label: 'Precio', render: (row) => formatCurrency(row.precio) },
      { key: 'visibilidad', label: 'Visible', render: (row) => createElement(ToggleCell, { value: row.visibilidad }) },
    ],
    formFields: [
      { key: 'nombre', label: 'Nombre', type: 'text', required: true },
      { key: 'precio', label: 'Precio', type: 'number', required: true },
      { key: 'id_miembro', label: 'Miembro', type: 'select', required: true, optionSource: '/api/miembros' },
      { key: 'id_tipo_producto', label: 'Tipo de producto', type: 'select', required: true, optionSource: '/api/tipos-producto' },
      { key: 'descripcion', label: 'Descripción', type: 'textarea', required: true },
      { key: 'recursos', label: 'Galería de imágenes', type: 'media', nestedEndpoint: '/api/productos', nestedCollectionKey: 'media', nestedListKey: 'id_producto_media', allowUpload: true, allowUrl: true, allowExisting: true, existingSource: '/api/productos/uploads', coverSelection: true, accept: 'image/*' },
      { key: 'visibilidad', label: 'Visibilidad pública en catálogo', type: 'checkbox', defaultValue: true },
    ],
  },
  {
    key: 'rutas',
    label: 'Rutas turísticas',
    endpoint: '/api/rutas',
    description: 'Rutas de turismo comunitario.',
    icon: Compass,
    category: 'contenido',
    entityIdKey: 'id_ruta',
    supportsCardView: true,
    columns: [
      { key: 'nombre', label: 'Ruta' },
      { key: 'comunidad', label: 'Comunidad' },
      { key: 'duracion', label: 'Duración' },
      { key: 'dificultad', label: 'Dificultad' },
    ],
    formFields: [
      { key: 'nombre', label: 'Nombre', type: 'text', required: true },
      { key: 'id_comunidad', label: 'Comunidad', type: 'select', required: true, optionSource: '/api/comunidades' },
      { key: 'descripcion', label: 'Descripción', type: 'textarea' },
      { key: 'duracion', label: 'Duración', type: 'text' },
      { key: 'distancia', label: 'Distancia', type: 'text' },
      { key: 'dificultad', label: 'Dificultad', type: 'text' },
      { key: 'tipo_experiencia', label: 'Tipo de experiencia', type: 'text' },
      { key: 'portada_dir', label: 'Portada', type: 'media', allowUpload: true, allowUrl: true, allowExisting: true, uploadEndpoint: '/api/rutas/upload', existingSource: '/api/rutas/uploads' },
      { key: 'recursos', label: 'Fotos / recursos', type: 'media', nestedEndpoint: '/api/rutas', nestedCollectionKey: 'media', nestedListKey: 'id_ruta_media', allowUpload: true, allowUrl: true, allowExisting: true, existingSource: '/api/rutas/uploads' },
      { key: 'visibilidad', label: 'Visible', type: 'checkbox', defaultValue: true },
      { key: 'fecha_registro', label: 'Fecha de registro', type: 'date' },
    ],
  },

  // ---------- CONTENIDO ----------
  {
    key: 'posts',
    label: 'Posts',
    endpoint: '/api/posts',
    description: 'Contenido publicado por la comunidad.',
    icon: FileText,
    category: 'contenido',
    entityIdKey: 'id_post',
    supportsCardView: true,
    columns: [
      { key: 'miembro', label: 'Miembro' },
      { key: 'comunidad', label: 'Comunidad' },
      { key: 'descripcion', label: 'Descripción' },
      { key: 'likes', label: 'Likes' },
    ],
    formFields: [
      { key: 'id_miembro', label: 'Miembro', type: 'select', required: true, optionSource: '/api/miembros' },
      { key: 'descripcion', label: 'Descripción', type: 'textarea', required: true },
      { key: 'recursos', label: 'Recursos del post', type: 'media', nestedEndpoint: '/api/posts', nestedCollectionKey: 'media', nestedListKey: 'id_post_media', allowUpload: true, allowUrl: true, allowExisting: true, existingSource: '/api/posts/uploads' },
      { key: 'visibilidad', label: 'Visible', type: 'checkbox', defaultValue: true },
      { key: 'likes', label: 'Likes', type: 'number' },
    ],
  },

  // ---------- TERRITORIO ----------
  {
    key: 'departamentos',
    label: 'Departamentos',
    endpoint: '/api/departamentos',
    description: 'Territorio institucional.',
    icon: MapPin,
    category: 'territorio',
    entityIdKey: 'id_departamento',
    duplicateField: 'nombre',
    columns: [
      { key: 'id_departamento', label: 'ID' },
      { key: 'nombre', label: 'Nombre' },
    ],
    formFields: [{ key: 'nombre', label: 'Nombre', type: 'text', required: true }],
  },
  {
    key: 'municipios',
    label: 'Municipios',
    endpoint: '/api/municipios',
    description: 'Municipios por departamento.',
    icon: Compass,
    category: 'territorio',
    entityIdKey: 'id_municipio',
    columns: [
      { key: 'id_municipio', label: 'ID' },
      { key: 'nombre', label: 'Nombre' },
      { key: 'departamento', label: 'Departamento' },
    ],
    formFields: [
      { key: 'nombre', label: 'Nombre', type: 'text', required: true },
      { key: 'id_departamento', label: 'Departamento', type: 'select', required: true, optionSource: '/api/departamentos' },
    ],
  },

  // ---------- SISTEMA ----------
  {
    key: 'categorias',
    label: 'Categorías turísticas',
    endpoint: '/api/categorias-turisticas',
    description: 'Etiquetas para el turismo.',
    icon: Sparkles,
    category: 'sistema',
    entityIdKey: 'id_categoria_turistica',
    duplicateField: 'nombre',
    columns: [
      { key: 'id_categoria_turistica', label: 'ID' },
      { key: 'nombre', label: 'Nombre' },
    ],
    formFields: [{ key: 'nombre', label: 'Nombre', type: 'text', required: true }],
  },
  {
    key: 'tipos',
    label: 'Tipos de producto',
    endpoint: '/api/tipos-producto',
    description: 'Clasificación de productos.',
    icon: Briefcase,
    category: 'sistema',
    entityIdKey: 'id_tipo_producto',
    duplicateField: 'nombre',
    columns: [
      { key: 'id_tipo_producto', label: 'ID' },
      { key: 'nombre', label: 'Nombre' },
    ],
    formFields: [{ key: 'nombre', label: 'Nombre', type: 'text', required: true }],
  },
  {
    key: 'roles',
    label: 'Roles',
    endpoint: '/api/roles',
    description: 'Roles del sistema administrativo.',
    icon: ShieldCheck,
    category: 'sistema',
    entityIdKey: 'id_rol',
    duplicateField: 'nombre',
    columns: [
      { key: 'id_rol', label: 'ID' },
      { key: 'nombre', label: 'Nombre' },
    ],
    formFields: [{ key: 'nombre', label: 'Nombre', type: 'text', required: true }],
  },
  {
    key: 'admins',
    label: 'Administradores',
    endpoint: '/api/admins',
    description: 'Usuarios internos del panel.',
    icon: UserCircle2,
    category: 'sistema',
    entityIdKey: 'id_admin',
    columns: [
      { key: 'id_admin', label: 'ID' },
      { key: 'username', label: 'Usuario' },
      { key: 'nombres', label: 'Nombres' },
      { key: 'apellidos', label: 'Apellidos' },
      { key: 'correo', label: 'Correo' },
      { key: 'telefono', label: 'Teléfono' },
      { key: 'active', label: 'Activo', render: (row) => createElement(ToggleCell, { value: row.active }) },
    ],
    formFields: [
      { key: 'username', label: 'Usuario', type: 'text', required: true },
      { key: 'password', label: 'Contraseña', type: 'password', required: true },
      { key: 'nombres', label: 'Nombres', type: 'text' },
      { key: 'apellidos', label: 'Apellidos', type: 'text' },
      { key: 'correo', label: 'Correo electrónico', type: 'text' },
      { key: 'telefono', label: 'Teléfono', type: 'text' },
      { key: 'active', label: 'Activo', type: 'checkbox', defaultValue: true },
    ],
  },
]

// Secciones agrupadas por categoría (orden de visualización en el menú)
export const sectionsByCategory: Record<SectionCategory, SectionDefinition[]> = {
  gestion: sections.filter((s) => s.category === 'gestion'),
  contenido: sections.filter((s) => s.category === 'contenido'),
  territorio: sections.filter((s) => s.category === 'territorio'),
  sistema: sections.filter((s) => s.category === 'sistema'),
}
