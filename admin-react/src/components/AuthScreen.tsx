import { useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff, ShieldCheck, ArrowLeft, Mail, Lock, User, Send, AlertCircle, LockKeyhole } from 'lucide-react'
import { readJson } from '../lib/api'
import { APP_VERSION } from '../lib/version'

// Pantalla de acceso reutilizable para el panel admin (rediseño split-screen).
type AuthScreenProps = {
  username: string
  password: string
  error: string
  onUsernameChange: (value: string) => void
  onPasswordChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  /** Autocompletar credenciales demo. */
  onFillDemo?: () => void
  /** Volver al panel público sin iniciar sesión. */
  onBackToPublic?: () => void
}

type Indicador = { label: string; valor: number; sufijo?: string }

export function AuthScreen({ username, password, error, onUsernameChange, onPasswordChange, onSubmit, onFillDemo, onBackToPublic }: AuthScreenProps) {
  const [showPassword, setShowPassword] = useState(false)
  const [recovery, setRecovery] = useState(false)
  const [recoveryEmail, setRecoveryEmail] = useState('')
  const [recoveryNotice, setRecoveryNotice] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  // Estadísticas de la plataforma desde la API pública (`/web-client/indicadores`).
  const [comunidadesActivas, setComunidadesActivas] = useState<number | null>(null)
  const [miembrosCensados, setMiembrosCensados] = useState<number | null>(null)

  useEffect(() => {
    let mounted = true
    readJson<Indicador[]>('/web-client/indicadores')
      .then((indicadores) => {
        if (!mounted || !Array.isArray(indicadores)) return
        const comunidades = indicadores.find((i) => i.label === 'Comunidades activas')?.valor
        // `Miembros censados` ≈ `Artesanos activos` (miembro.status = 'activo')
        const miembros = (indicadores.find((i) => i.label === 'Artesanos activos') ?? indicadores.find((i) => i.label === 'Miembros censados'))?.valor
        setComunidadesActivas(typeof comunidades === 'number' ? comunidades : null)
        setMiembrosCensados(typeof miembros === 'number' ? miembros : null)
      })
      .catch(() => { if (mounted) { setComunidadesActivas(null); setMiembrosCensados(null) } })
    return () => { mounted = false }
  }, [])

  function toggleRecovery(show: boolean) {
    setRecovery(show)
    setRecoveryNotice('')
  }

  // Recuperación de contraseña: SOLO visual por ahora (aún no está funcionando).
  function handleRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setRecoveryNotice('Aún no está funcionando. La recuperación de contraseña por correo electrónico se habilitará próximamente.')
  }

  function fillDemo() {
    onUsernameChange('admin')
    onPasswordChange('admin@1324')
    onFillDemo?.()
  }

  return (
    <div className="auth-screen">
      <main className="auth-layout">
        {/* Columna izquierda: identidad editorial + patrón Kanás Wayuu */}
        <section className="auth-brand kanas-pattern">
          <div className="auth-brand-top">
            <div className="auth-brand-mark">
              <div className="auth-brand-logo">C</div>
              <div>
                <span className="auth-brand-eyebrow">COMURED</span>
                <span className="auth-brand-sub">Red Comunitaria</span>
              </div>
            </div>

            <div className="auth-brand-message">
              <h2>Gestión territorial y madurez comunitaria.</h2>
              <p>Plataforma administrativa para el seguimiento de comunidades, asociaciones, rutas turísticas y fortalecimiento de marca local.</p>
            </div>
          </div>

          <div className="auth-brand-stats">
            <div className="auth-stat-grid">
              <div className="auth-stat"><strong>{comunidadesActivas ?? '—'}</strong><span>Comunidades activas</span></div>
              <div className="auth-stat"><strong>{miembrosCensados ?? '—'}</strong><span>Miembros censados</span></div>
            </div>
            <div className="auth-brand-footer">
              <span className="auth-live"><span className="dot" /> Servicios operativos</span>
              <span>{APP_VERSION} · Caribe &amp; Guajira</span>
            </div>
          </div>
        </section>

        {/* Columna derecha: autenticación */}
        <section className="auth-panel">
          {!recovery ? (
            <div className="auth-view">
              {onBackToPublic ? (
                <button type="button" className="auth-back" onClick={onBackToPublic}><ArrowLeft size={14} /> Ver información pública</button>
              ) : null}
              <div className="auth-heading">
                <span className="auth-eyebrow">Comured Admin</span>
                <h1>Iniciar sesión</h1>
                <p>Ingresa tus credenciales administrativas para acceder al panel de gestión.</p>
              </div>

              {error ? (
                <div className="auth-alert" role="alert">
                  <AlertCircle size={16} />
                  <div><p className="auth-alert-title">Credenciales incorrectas</p><p className="auth-alert-text">{error}</p></div>
                </div>
              ) : null}

              <form onSubmit={onSubmit} className="auth-form">
                <div className="auth-field">
                  <label htmlFor="username">Usuario o correo institucional</label>
                  <div className="auth-input">
                    <User size={16} className="auth-input-icon" />
                    <input id="username" type="text" value={username} autoComplete="username" required placeholder="Ej. admin o usuario@comured.org" onChange={(e) => onUsernameChange(e.target.value)} />
                  </div>
                </div>

                <div className="auth-field">
                  <div className="auth-field-row">
                    <label htmlFor="password">Contraseña</label>
                  </div>
                  <div className="auth-input">
                    <Lock size={16} className="auth-input-icon" />
                    <input id="password" type={showPassword ? 'text' : 'password'} value={password} autoComplete="current-password" required placeholder="••••••••••••" onChange={(e) => onPasswordChange(e.target.value)} />
                    <button type="button" className="password-toggle" aria-label="Mostrar u ocultar contraseña" title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowPassword((v) => !v)}>
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <label className="auth-remember">
                  <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
                  <span>Mantener sesión iniciada en este equipo</span>
                </label>

                <button type="submit" className="auth-submit"><ShieldCheck size={16} /> <span>Entrar al panel</span></button>
              </form>

              <div className="auth-footer">
                <span className="auth-secure"><LockKeyhole size={13} /> Conexión cifrada · Uso exclusivo administradores</span>
                <button className="auth-link" onClick={() => toggleRecovery(true)}>¿Olvidaste tu contraseña?</button>
              </div>
            </div>
          ) : (
            <div className="auth-view">
              <button type="button" className="auth-back" onClick={() => toggleRecovery(false)}><ArrowLeft size={14} /> Volver a iniciar sesión</button>

              <div className="auth-heading">
                <span className="auth-eyebrow">Soporte de acceso</span>
                <h1>Recuperar contraseña</h1>
                <p>Ingresa el correo asociado a tu cuenta de administrador y te enviaremos un enlace temporal de restablecimiento.</p>
              </div>

              {recoveryNotice ? <div className="auth-alert auth-notice" role="status"><AlertCircle size={16} /><div><p className="auth-alert-text">{recoveryNotice}</p></div></div> : null}

              <form onSubmit={handleRecovery} className="auth-form">
                <div className="auth-field">
                  <label htmlFor="recoveryEmail">Correo electrónico registrado</label>
                  <div className="auth-input">
                    <Mail size={16} className="auth-input-icon" />
                    <input id="recoveryEmail" type="email" value={recoveryEmail} required placeholder="admin@comured.org" onChange={(e) => setRecoveryEmail(e.target.value)} />
                  </div>
                </div>
                <button type="submit" className="auth-submit"><Send size={16} /> <span>Enviar enlace de recuperación</span></button>
              </form>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
