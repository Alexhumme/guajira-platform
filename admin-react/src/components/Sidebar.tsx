import { useState } from 'react'
import type { SectionDefinition, SectionKey, SectionCategory } from '../types'
import { LogOut, Menu, X, User, Building2, FileText, MapPin, ShieldCheck } from 'lucide-react'
import { CATEGORY_LABELS } from '../lib/sections'

type SidebarProps = {
  sections: SectionDefinition[]
  sectionsByCategory: Record<SectionCategory, SectionDefinition[]>
  activeSection: SectionKey
  onSelect: (section: SectionKey) => void
  onLogout: () => void
  user?: { username?: string; id_admin?: number }
}

export function Sidebar({ sections, sectionsByCategory, activeSection, onSelect, onLogout, user }: SidebarProps) {
  const [navOpen, setNavOpen] = useState(false)

  const userInitials = (user?.username ?? 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const categoryOrder: SectionCategory[] = ['gestion', 'contenido', 'territorio', 'sistema']

  return (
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
            aria-label={navOpen ? 'Cerrar menú' : 'Abrir menú'}
            onClick={() => setNavOpen((v) => !v)}
          >
            {navOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        <div className="user-profile" onClick={onLogout} style={{ cursor: 'pointer' }}>
          <div className="profile-info">
            <div className="profile-avatar">{userInitials}</div>
            <div>
              <div className="profile-name">{user?.username ?? 'Administrador'}</div>
              <div className="profile-role">Cuenta activa</div>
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
                <nav className={navOpen ? 'nav-list open' : 'nav-list'}>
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

        <div className={navOpen ? 'nav-fixed-bottom open' : 'nav-fixed-bottom'}>
          <button className="logout-button" type="button" onClick={onLogout}>
            <LogOut size={16} /> Cerrar sesión
          </button>
        </div>
      </div>
    </aside>
  )
}
