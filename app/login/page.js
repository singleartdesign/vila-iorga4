'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import Icon from '@/lib/Icon'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()
  const supabase = createClient()

  async function handleLogin(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setError('Email sau parolă incorectă.')
      setLoading(false)
    } else {
      router.push('/dashboard')
    }
  }

  const pill = { display: 'flex', alignItems: 'center', gap: 12, padding: 6, paddingRight: 8, borderRadius: 999, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', marginBottom: 14 }
  const icon = { width: 40, height: 40, borderRadius: '50%', background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, color: 'var(--t1)', flexShrink: 0 }
  const input = { flex: 1, border: 'none', outline: 'none', background: 'transparent', fontSize: 16, color: 'var(--text)', padding: '10px 0', minWidth: 0 }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, position: 'relative', overflow: 'hidden' }}>
      {/* decor: sfera de apa, turcoaz spre bleumarin */}
      <div className="tila" style={{ position: 'absolute', width: 230, height: 230, right: 'calc(50% - 300px)', top: 'calc(50% - 260px)', transform: 'rotate(12deg)' }} />
      <div className="tila-2" style={{ position: 'absolute', width: 150, height: 150, left: 'calc(50% - 280px)', bottom: 'calc(50% - 300px)', transform: 'rotate(-10deg)' }} />

      <div style={{ position: 'relative', width: '100%', maxWidth: 420, borderRadius: 36, padding: '34px 30px 28px', background: 'rgba(20,20,26,0.55)', backdropFilter: 'blur(34px) saturate(150%)', WebkitBackdropFilter: 'blur(34px) saturate(150%)', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 40px 90px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.08)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 44 }}>
          <div style={{ fontSize: 18, color: 'var(--text3)', fontWeight: 400 }}>Vila Iorga 4</div>
          <div style={{ fontSize: 18, color: 'var(--text)', fontWeight: 400, display: 'flex', alignItems: 'center', gap: 6 }}>Apă <Icon name="picatura" size={20} style={{ color: 'var(--t2)' }} /></div>
        </div>

        <div style={{ fontSize: 40, fontWeight: 400, color: 'var(--text)', letterSpacing: '-0.02em', marginBottom: 26 }}>Intră în cont</div>

        <form onSubmit={handleLogin}>
          <div style={pill}>
            <div style={icon}><Icon name="arond" size={18} /></div>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="adresa de email" required autoComplete="email" style={input} />
          </div>
          <div style={pill}>
            <div style={icon}><Icon name="cheie" size={18} /></div>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="parola" required autoComplete="current-password" style={input} />
            <a href="mailto:office@single.art?subject=Parola%20Iorga%204" style={{ padding: '9px 16px', borderRadius: 999, background: '#f2f2f5', color: '#111', fontSize: 13, textDecoration: 'none', whiteSpace: 'nowrap' }}>Am uitat</a>
          </div>

          {error && <div style={{ padding: '10px 16px', background: 'rgba(248,113,113,0.14)', borderRadius: 16, color: '#fca5a5', fontSize: 14, marginBottom: 14 }}>{error}</div>}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginTop: 22 }}>
            <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text3)', maxWidth: 230 }}>
              Citiri apometre, facturi și plăți pentru vecinii din Str. Nicolae Iorga nr. 4. 
            </div>
            <button type="submit" disabled={loading} className="btn-cta" style={{ cursor: loading ? 'wait' : 'pointer', minWidth: 150 }}>{loading ? 'Se conectează…' : 'Intră'}</button>
          </div>
        </form>

        <div style={{ marginTop: 34, textAlign: 'center', fontSize: 11, color: 'var(--text3)' }}>
          Versiunea {process.env.NEXT_PUBLIC_APP_VERSION} din {process.env.NEXT_PUBLIC_BUILD_DATE}{process.env.NEXT_PUBLIC_COMMIT ? ` · ${process.env.NEXT_PUBLIC_COMMIT}` : ''}
          {' · '}<a href="/noutati" style={{ color: 'var(--t2)', textDecoration: 'none' }}>Ce e nou</a>
        </div>
      </div>
    </div>
  )
}
