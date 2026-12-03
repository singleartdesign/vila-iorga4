'use client'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import Icon from '@/lib/Icon'
import Avatar from '@/lib/Avatar'

const TOATE = [
  { label: 'Dashboard', icon: 'dashboard', href: '/dashboard' },
  { label: 'Citiri', icon: 'citiri', href: '/dashboard/citiri' },
  { label: 'Facturi', icon: 'facturi', href: '/dashboard/facturi', admin: true },
  { label: 'Plăți', icon: 'plati', href: '/dashboard/plati' },
  { label: 'Curent comun', icon: 'fulger', href: '/dashboard/electric' },
  { label: 'Rapoarte', icon: 'rapoarte', href: '/dashboard/rapoarte' },
  { label: 'Grafice', icon: 'grafice', href: '/dashboard/grafice' },
  { label: 'Setări', icon: 'setari', href: '/dashboard/setari' },
  { label: 'Contoarele mele', icon: 'casa', href: '/dashboard/utilitati', admin: true },
]
const CULORI = ['#0f8b8d', '#7a5cc4', '#e08a3c', '#9aa5ad', '#3d7fd1']
const ZONE = {
  general: { icon: 'casa', culoare: '#cfe3f3', nume: '' },
  apa: { icon: 'picatura', culoare: '#8fdde0', nume: 'Apă' },
  gaz: { icon: 'flacara', culoare: '#fbc99a', nume: 'Gaz' },
  electricitate: { icon: 'fulger', culoare: '#9be3bf', nume: 'Electricitate' },
  altul: { icon: 'citiri', culoare: '#cfe3f3', nume: '' },
}

// Meniul unic al aplicatiei: mereu vizibil sus, arata pagina curenta
export default function NavSus() {
  const pathname = usePathname() || ''
  const [profil, setProfil] = useState(null)
  const activRef = useRef(null)
  const [zonaUtil, setZonaUtil] = useState('general')
  const supabase = createClient()

  useEffect(() => {
    try { const c = sessionStorage.getItem('profilNav'); if (c) setProfil(JSON.parse(c)) } catch {}
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return
      const { data } = await supabase.from('profiles').select('nume, rol, apartament_id, avatar_url').eq('id', user.id).single()
      if (data) { setProfil(data); try { sessionStorage.setItem('profilNav', JSON.stringify(data)) } catch {} }
    })
  }, [])

  useEffect(() => { activRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [pathname, profil])

  // zona curenta: apa (albastru), gaz (portocaliu), electricitate (verde), general
  useEffect(() => {
    const f = e => setZonaUtil(e.detail || 'general')
    window.addEventListener('zona', f)
    return () => window.removeEventListener('zona', f)
  }, [])
  const zona = pathname.startsWith('/dashboard/utilitati') ? zonaUtil : pathname.startsWith('/dashboard/electric') ? 'electricitate' : pathname.startsWith('/dashboard/setari') ? 'general' : 'apa'
  useEffect(() => { document.documentElement.dataset.zona = zona }, [zona])

  if (pathname.startsWith('/dashboard/rapoarte/pdf')) return null
  const admin = profil?.rol === 'administrator' || profil?.rol === 'manager'
  const taburi = TOATE.filter(t => !t.admin || admin)
  const activ = t => t.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(t.href)

  async function iesi() {
    try { sessionStorage.removeItem('profilNav') } catch {}
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  return (
    <div style={{ position: 'sticky', top: 0, zIndex: 60, background: 'var(--nav-bg)', backdropFilter: 'blur(22px) saturate(160%)', WebkitBackdropFilter: 'blur(22px) saturate(160%)', boxShadow: '0 1px 0 rgba(255,255,255,0.06), 0 10px 30px rgba(0,0,0,0.35)' }}>
      <div style={{ maxWidth: 1000, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px 6px' }}>
        <a href="/dashboard" style={{ display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none', color: '#fff', flex: 1, minWidth: 0 }}>
          <Icon name={ZONE[zona].icon} size={22} stroke={1.5} style={{ color: ZONE[zona].culoare }} />
          <span style={{ fontSize: 16, whiteSpace: 'nowrap' }}>Vila Iorga 4</span>
          {ZONE[zona].nume && <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', whiteSpace: 'nowrap' }}>· {ZONE[zona].nume}</span>}
        </a>
        {profil && <a href="/dashboard/setari" title="Contul meu" style={{ textDecoration: 'none' }}><Avatar url={profil.avatar_url} nume={profil.nume} size={30} color={CULORI[((profil.apartament_id || 4) - 1) % 5]} style={{ boxShadow: '0 0 0 2px rgba(255,255,255,0.4)' }} /></a>}
        <button onClick={iesi} style={{ padding: '6px 12px', background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.25)', color: '#fff', fontSize: 12, cursor: 'pointer' }}>Ieși</button>
      </div>
      <nav style={{ maxWidth: 1000, margin: '0 auto', display: 'flex', gap: 6, overflowX: 'auto', padding: '4px 12px 10px', scrollbarWidth: 'none' }}>
        {taburi.map(t => {
          const a = activ(t)
          return (
            <a key={t.href} href={t.href} ref={a ? activRef : null} aria-current={a ? 'page' : undefined} style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '8px 13px', borderRadius: 999, whiteSpace: 'nowrap', textDecoration: 'none', fontSize: 13,
              background: a ? 'var(--btn)' : 'rgba(255,255,255,0.06)', color: a ? '#fff' : 'rgba(255,255,255,0.72)',
              border: `1px solid ${a ? 'transparent' : 'rgba(255,255,255,0.1)'}`, boxShadow: a ? 'inset 0 1px 1px rgba(255,255,255,0.5), 0 6px 18px rgba(0,0,0,0.35)' : 'none',
              textShadow: a ? '0 1px 2px rgba(0,0,0,0.25)' : 'none',
            }}><Icon name={t.icon} size={15} />{t.label}</a>
          )
        })}
      </nav>
    </div>
  )
}
