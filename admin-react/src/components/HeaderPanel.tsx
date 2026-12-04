import { ShieldCheck, User, Activity } from 'lucide-react'
import type { SectionDefinition } from '../types'

type HeaderPanelProps = {
  section: SectionDefinition
  recordsCount: number
  user?: { username?: string; id_admin?: number }
}

export function HeaderPanel({ section, recordsCount, user }: HeaderPanelProps) {
  return (
    <header className="hero-card">
      <div>
        <p className="eyebrow">Panel administrativo</p>
        <h1>{section.label}</h1>
        <p>{section.description}</p>
      </div>
      <div className="header-right">
        <div className="pill">
          <ShieldCheck size={14} />
          <span>{recordsCount} registros</span>
        </div>
        <div className="pill" style={{ background: 'var(--color-muted)', color: 'var(--color-muted-foreground)', borderColor: 'transparent' }}>
          <User size={14} />
          <span>{user?.username ?? 'Administrador'}</span>
        </div>
      </div>
    </header>
  )
}
