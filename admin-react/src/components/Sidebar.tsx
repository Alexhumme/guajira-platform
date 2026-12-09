import { useState } from 'react'
import type { SectionDefinition, SectionKey, SectionCategory } from '../types'
import { LogIn, LogOut, Menu, X } from 'lucide-react'
import { CATEGORY_LABELS } from '../lib/sections'

type SidebarProps = {
  sections: SectionDefinition[]
  sectionsByCategory: Record<SectionCategory, SectionDefinition[]>
  activeSection: SectionKey
  onSelect: (section: SectionKey) => void
  onLogout: () => void
  onLogin?: () => void
  isAuthenticated?: boolean
  user?: { username?: string; id_admin?: number }
  /** Número de registros de la sección activa (barra superior móvil). */
  recordsCount?: number
  /** Abrir vista de perfil del administrador activo. */
  onViewProfile?: () => void
}

export function Sidebar({ sections, sectionsByCategory, activeSection, onSelect, onLogout, onLogin, isAuthenticated = true, user, recordsCount, onViewProfile }: SidebarProps) {
  const [navOpen, setNavOpen] = useState(false)

  const userName = isAuthenticated ? user?.username ?? 'Administrador' : 'Acceso público'
  const userRole = isAuthenticated ? 'Cuenta activa' : 'Solo lectura'
  const userInitials = userName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const categoryOrder: SectionCategory[] = ['gestion', 'contenido', 'territorio', 'sistema']

  return (
    <>
      {/* Barra superior en pantallas estrechas con botón para expandir el menú */}
      <div className="mobile-topbar">
        <button
          type="button"
          className="menu-toggle"
          aria-label={navOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={navOpen}
          onClick={() => setNavOpen((v) => !v)}
        >
          {navOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        {typeof recordsCount === 'number' ? (
          <span className="mobile-topbar-count">{recordsCount} registros</span>
        ) : null}
      </div>

      {/* Overlay que cierra el menú al hacer clic fuera */}
      {navOpen ? <div className="sidebar-overlay" onClick={() => setNavOpen(false)} aria-hidden="true" /> : null}

      <aside className={navOpen ? 'sidebar-card open' : 'sidebar-card'}>
        <div className="sidebar-inner">
          <div className="brand-box">
            <div className="brand-mark">C</div>
            <div className="brand-text">
              <p className="eyebrow">Comured</p>
              <h2>Panel Admin</h2>
            </div>
            <button
              type="button"
              className="menu-toggle"
              aria-label="Cerrar menú"
              onClick={() => setNavOpen(false)}
            >
              <X size={18} />
            </button>
          </div>

          <div className="user-profile" onClick={isAuthenticated ? onViewProfile : undefined} style={{ cursor: isAuthenticated && onViewProfile ? 'pointer' : 'default' }} title={isAuthenticated ? 'Ver perfil' : 'Vista pública sin sesión'}>
            <div className="profile-info">
              <div className="profile-avatar">{userInitials}</div>
              <div>
                <div className="profile-name">{userName}</div>
                <div className="profile-role">{userRole}</div>
              </div>
            </div>
          </div>

          <div className="nav-scroll">
            {categoryOrder.map((category) => {
              const catSections = sectionsByCategory[category]
              const catInfo = CATEGORY_LABELS[category]
              const hasAny = catSections.length > 0
              if (!hasAny) return null

              return (
                <div key={category} className="nav-category">
                  <p className="nav-category-title">{catInfo.label}</p>
                  <nav className="nav-list">
                    {catSections.map((section) => (
                      <button
                        key={section.key}
                        className={`nav-item ${section.key === activeSection ? 'active' : ''}`}
                        onClick={() => {
                          onSelect(section.key)
                          setNavOpen(false)
                        }}
                        type="button"
                      >
                        <section.icon size={16} />
                        <span>{section.label}</span>
                      </button>
                    ))}
                  </nav>
                </div>
              )
            })}
          </div>

          <div className="nav-fixed-bottom">
            {isAuthenticated ? (
              <button className="logout-button" type="button" onClick={onLogout}>
                <LogOut size={16} /> Cerrar sesión
              </button>
            ) : onLogin ? (
              <button className="logout-button" type="button" onClick={onLogin}>
                <LogIn size={16} /> Iniciar sesión
              </button>
            ) : null}
          </div>
        </div>
      </aside>
    </>
  )
}
