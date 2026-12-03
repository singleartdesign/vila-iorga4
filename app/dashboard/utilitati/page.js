'use client'
import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase'
import Icon from '@/lib/Icon'
import { TIPURI, fmtNr, fmtData, intervale, consumPeLuni, termenCitire, aplicatieFurnizor } from '@/lib/utilitati'

const LUNI = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'noi', 'dec']
const azi = () => new Date().toISOString().slice(0, 10)

const card = { background: 'var(--card)', borderRadius: 'var(--r)', padding: 16 }
const lbl = { display: 'block', fontSize: 12, color: 'var(--text2)', marginBottom: 5 }
const inp = { width: '100%', padding: '11px 14px', border: '1px solid rgba(11,37,69,0.1)', background: 'var(--glass)', borderRadius: 999, fontSize: 15, color: 'var(--text)', outline: 'none' }
const pill = (activ) => ({ padding: '8px 14px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.8)', background: activ ? 'var(--btn)' : 'rgba(255,255,255,0.6)', color: activ ? '#fff' : 'var(--text2)', fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap' })

export default function Utilitati() {
  const supabase = createClient()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [contoare, setContoare] = useState([])
  const [citiri, setCitiri] = useState([])
  const [facturi, setFacturi] = useState([])
  const [selId, setSelId] = useState(null)
  const [tab, setTab] = useState('citiri')
  const [modal, setModal] = useState(null) // 'contor' | 'citire' | 'factura'
  const [form, setForm] = useState({})
  const [fisier, setFisier] = useState(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState({ text: '', tip: 'error' })
  const [citescPdf, setCitescPdf] = useState(false)
  const [optiuni, setOptiuni] = useState({ drive: true, citire: true })
  const [calToken, setCalToken] = useState(null)
  const [copiat, setCopiat] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }
    setUser(user)
    supabase.from('profiles').select('cal_token').eq('id', user.id).single().then(({ data }) => setCalToken(data?.cal_token || null))
    const [c, ci, f] = await Promise.all([
      supabase.from('contoare_personale').select('*').order('creat_la'),
      supabase.from('contoare_citiri').select('*').order('data', { ascending: false }),
      supabase.from('contoare_facturi').select('*').order('data_factura', { ascending: false }),
    ])
    setContoare(c.data || []); setCitiri(ci.data || []); setFacturi(f.data || [])
    setSelId(s => s ?? c.data?.[0]?.id ?? null)
    setLoading(false)
  }

  const contor = contoare.find(c => c.id === selId)
  useEffect(() => {
    const z = contor?.tip === 'gaz' ? 'gaz' : contor?.tip === 'electricitate' ? 'electricitate' : 'general'
    window.dispatchEvent(new CustomEvent('zona', { detail: z }))
  }, [contor?.tip])
  const citiriC = useMemo(() => citiri.filter(x => x.contor_id === selId), [citiri, selId])
  const facturiC = useMemo(() => facturi.filter(x => x.contor_id === selId), [facturi, selId])
  const iv = useMemo(() => intervale(citiriC), [citiriC])
  const ivDupaCitire = useMemo(() => Object.fromEntries(iv.map(i => [i.citire.id, i])), [iv])

  function deschide(tipModal, init = {}) { setForm(init); setFisier(null); setMsg({ text: '', tip: 'error' }); setModal(tipModal) }

  async function incarcaFisier(prefix) {
    if (!fisier) return null
    const ext = (fisier.name.split('.').pop() || 'jpg').toLowerCase()
    const cale = `${user.id}/${prefix}/${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('personal').upload(cale, fisier, { contentType: fisier.type || undefined })
    if (error) throw error
    return cale
  }

  function trimiteInDrive(tip, id) {
    fetch('/api/drive-personal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tip, id }) }).catch(() => {})
  }

  async function salveaza() {
    setSaving(true); setMsg({ text: '', tip: 'error' })
    try {
      if (modal === 'contor') {
        if (!form.nume?.trim()) throw new Error('Pune un nume contorului (ex: Gaz casa).')
        const rand = { tip: form.tip || 'gaz', nume: form.nume.trim(), locatie: form.locatie || null, unitate: form.unitate || TIPURI[form.tip || 'gaz'].unitate, furnizor: form.furnizor || null, cod_client: form.cod_client || null, serie_contor: form.serie_contor || null, cod_loc_consum: form.cod_loc_consum || null, autocitire_start: form.autocitire_start || null, autocitire_end: form.autocitire_end || null, cod_autocitire: form.cod_autocitire || null, tel_autocitire: form.tel_autocitire || null }
        const q = form.id ? supabase.from('contoare_personale').update(rand).eq('id', form.id).select().single() : supabase.from('contoare_personale').insert(rand).select().single()
        const { data, error } = await q
        if (error) throw error
        setSelId(data.id)
        if (!form.id) fetch('/api/drive-personal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tip: 'init', id: data.id }) }).catch(() => {})
      }
      if (modal === 'citire') {
        const v = parseFloat(String(form.index_valoare ?? '').replace(',', '.'))
        if (isNaN(v)) throw new Error('Introdu indexul contorului.')
        const poza_path = await incarcaFisier(`contor-${selId}/citiri`)
        const rand = { contor_id: selId, data: form.data || azi(), index_valoare: v, nota: form.nota || null, ...(poza_path ? { poza_path } : {}) }
        const q = form.id ? supabase.from('contoare_citiri').update(rand).eq('id', form.id).select().single() : supabase.from('contoare_citiri').insert(rand).select().single()
        const { data, error } = await q
        if (error) throw error
        if (poza_path) trimiteInDrive('citire', data.id)
      }
      if (modal === 'factura') {
        const val = parseFloat(String(form.valoare ?? '').replace(',', '.'))
        if (isNaN(val)) throw new Error('Introdu valoarea facturii.')
        const num = x => { const n = parseFloat(String(x ?? '').replace(',', '.')); return isNaN(n) ? null : n }
        const fisier_path = (await incarcaFisier(`contor-${selId}/facturi`)) || (form.pdf_nou ? form.fisier_path : null)
        const rand = { contor_id: selId, nr_factura: form.nr_factura || null, data_factura: form.data_factura || azi(), perioada_start: form.perioada_start || null, perioada_end: form.perioada_end || null, consum: num(form.consum), valoare: val, scadenta: form.scadenta || null, platita_la: form.platita_la || null, nota: form.nota || null,
          consum_kwh: num(form.consum_kwh), index_vechi: num(form.index_vechi), index_nou: num(form.index_nou), total_de_plata: num(form.total_de_plata), autocitire_start: form.autocitire_start || null, autocitire_end: form.autocitire_end || null, ...(fisier_path ? { fisier_path } : {}) }
        const q = form.id ? supabase.from('contoare_facturi').update(rand).eq('id', form.id).select().single() : supabase.from('contoare_facturi').insert(rand).select().single()
        const { data, error } = await q
        if (error) throw error
        if (fisier_path && optiuni.drive) trimiteInDrive('factura', data.id)
        // termenul de autocitire din factura (daca e mai nou decat cel stiut) ajunge la contor
        if (form.autocitire_start && form.autocitire_end && (!contor.autocitire_end || form.autocitire_end > contor.autocitire_end)) {
          await supabase.from('contoare_personale').update({ autocitire_start: form.autocitire_start, autocitire_end: form.autocitire_end,
            ...(form.cod_autocitire ? { cod_autocitire: form.cod_autocitire } : {}), ...(form.tel_autocitire ? { tel_autocitire: form.tel_autocitire } : {}) }).eq('id', selId)
        }
        if (form.pdf_nou) {
          // completeaza datele contorului care lipsesc
          const extra = {}
          if (form.serie_contor && !contor.serie_contor) extra.serie_contor = form.serie_contor
          if (form.cod_client && !contor.cod_client) extra.cod_client = form.cod_client
          if (form.cod_loc_consum && !contor.cod_loc_consum) extra.cod_loc_consum = form.cod_loc_consum
          if (form.furnizor && !contor.furnizor) extra.furnizor = form.furnizor
          if (Object.keys(extra).length) await supabase.from('contoare_personale').update(extra).eq('id', selId)
          // indexul din factura devine citire, daca nu exista deja una la acea data
          const idx = num(form.index_nou), zi = form.perioada_end
          if (optiuni.citire && idx != null && zi && !citiriC.some(c => c.data === zi)) {
            await supabase.from('contoare_citiri').insert({ contor_id: selId, data: zi, index_valoare: idx, nota: `din factura ${form.nr_factura || ''}`.trim() })
          }
        }
      }
      setModal(null)
      await load()
    } catch (err) { setMsg({ text: err.message || String(err), tip: 'error' }) }
    setSaving(false)
  }

  async function citestePdfFactura(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setCitescPdf(true); setMsg({ text: '', tip: 'error' })
    try {
      const fd = new FormData(); fd.append('fisier', f); fd.append('contor_id', selId)
      const r = await fetch('/api/factura-utilitate', { method: 'POST', body: fd })
      const j = await r.json().catch(() => ({ ok: false, error: 'raspuns invalid' }))
      if (!j.ok) throw new Error(j.error || 'Nu am putut citi factura.')
      const d = j.date
      setForm(fm => ({ ...fm, pdf_nou: true, fisier_path: j.fisier_path,
        nr_factura: d.nr_factura ?? fm.nr_factura, data_factura: d.data_factura ?? fm.data_factura,
        perioada_start: d.perioada_start ?? fm.perioada_start, perioada_end: d.perioada_end ?? fm.perioada_end,
        valoare: d.valoare ?? fm.valoare, consum: d.consum ?? fm.consum, consum_kwh: d.consum_kwh, scadenta: d.scadenta ?? fm.scadenta,
        index_vechi: d.index_vechi, index_nou: d.index_nou, total_de_plata: d.total_de_plata,
        serie_contor: d.serie_contor, cod_client: d.cod_client, cod_loc_consum: d.cod_loc_consum, furnizor: d.furnizor,
        autocitire_start: d.autocitire_start, autocitire_end: d.autocitire_end, cod_autocitire: d.cod_autocitire, tel_autocitire: d.tel_autocitire }))
      setFisier(null)
      setMsg({ text: j.gasit ? `Am citit factura${d.furnizor ? ' ' + d.furnizor : ''}. Verifică datele și apasă Salvează.` : 'Nu am recunoscut toate datele din PDF. Completează ce lipsește.', tip: j.gasit ? 'ok' : 'error' })
    } catch (err) { setMsg({ text: err.message || String(err), tip: 'error' }) }
    setCitescPdf(false)
  }

  async function sterge(tabel, rand) {
    if (!window.confirm('Stergi definitiv aceasta inregistrare? Copia din Drive ramane.')) return
    const cale = rand.poza_path || rand.fisier_path
    const { error } = await supabase.from(tabel).delete().eq('id', rand.id)
    if (!error && cale) await supabase.storage.from('personal').remove([cale])
    if (tabel === 'contoare_personale') setSelId(null)
    await load()
  }

  async function marcheazaPlatita(f) {
    await supabase.from('contoare_facturi').update({ platita_la: azi() }).eq('id', f.id)
    await load()
  }

  async function deschideFisier(cale) {
    const w = window.open('', '_blank')
    const { data } = await supabase.storage.from('personal').createSignedUrl(cale, 600)
    if (data?.signedUrl) { if (w) w.location.href = data.signedUrl; else window.location.href = data.signedUrl } else if (w) w.close()
  }

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--t2)' }}>
      <Icon name="fulger" size={44} stroke={1.3} />
    </div>
  )

  const info = contor ? TIPURI[contor.tip] || TIPURI.altul : null
  const um = contor?.unitate || ''
  const ultima = citiriC[0]
  const ivUltim = ultima ? ivDupaCitire[ultima.id] : null
  const neplatite = facturiC.filter(f => !f.platita_la)
  const anCurent = new Date().getFullYear()
  const totalAn = facturiC.filter(f => String(f.data_factura).startsWith(String(anCurent))).reduce((t, f) => t + Number(f.valoare || 0), 0)

  return (
    <div style={{ minHeight: '100vh', background: 'transparent', paddingBottom: 110 }}>
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '18px 14px 0', display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 24, color: 'var(--t1)' }}>Contoarele mele</div>
          <div style={{ color: 'var(--text3)', fontSize: 12 }}>gaz, electricitate și altele · doar tu le vezi</div>
        </div>
        <button onClick={() => deschide('contor', { tip: 'gaz', unitate: 'mc' })} style={{ padding: '9px 16px', background: 'var(--btn)', border: 'none', color: '#fff', fontSize: 13, cursor: 'pointer' }}>+ Contor</button>
      </div>

      <div style={{ padding: '16px 14px', display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 900, margin: '0 auto' }}>
        {contoare.length === 0 ? (
          <div style={{ ...card, textAlign: 'center', padding: '28px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, color: 'var(--t2)', marginBottom: 10 }}><Icon name="flacara" size={30} /><Icon name="fulger" size={30} /></div>
            <div style={{ fontSize: 18, marginBottom: 6 }}>Adaugă primul contor</div>
            <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 16 }}>De exemplu „Gaz casă” sau „Curent casă”. Apoi introduci citirile și facturile, cu poză sau PDF.</div>
            <button className="btn-cta" onClick={() => deschide('contor', { tip: 'gaz', unitate: 'mc' })} style={{ margin: '0 auto', background: 'var(--btn)', color: '#fff', cursor: 'pointer' }}>Adaugă contor</button>
          </div>
        ) : (
          <>
            {/* selector contoare */}
            <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
              {contoare.map(c => {
                const t = TIPURI[c.tip] || TIPURI.altul
                const a = c.id === selId
                return (
                  <button key={c.id} onClick={() => { setSelId(c.id); setTab('citiri') }} style={{ ...pill(a), display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ color: a ? '#fff' : t.culoare, display: 'flex' }}><Icon name={t.icon} size={16} /></span>{c.nume}
                    {(() => { const tc = termenCitire(c); return tc?.urgent ? <span title={`Transmite indexul ${tc.interval}`} style={{ marginLeft: 2, padding: '1px 7px', borderRadius: 10, fontSize: 10, background: '#c2410c', color: '#fff' }}>{tc.deschis ? 'citire acum' : `citire în ${tc.zile}z`}</span> : null })()}
                  </button>
                )
              })}
            </div>

            {contor && (
              <>
                {/* rezumat */}
                <div style={{ ...card, display: 'flex', gap: 14, alignItems: 'center' }}>
                  <span style={{ width: 52, height: 52, borderRadius: '50%', background: info.culoare, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name={info.icon} size={24} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 18 }}>{contor.nume}</div>
                    <div style={{ fontSize: 12, color: 'var(--text3)' }}>{[info.nume, contor.locatie, contor.furnizor, contor.cod_client && `cod client ${contor.cod_client}`, contor.serie_contor && `serie ${contor.serie_contor}`, contor.cod_loc_consum && `loc consum ${contor.cod_loc_consum}`].filter(Boolean).join(' · ')}</div>
                  </div>
                  {contor.drive_folder_id && <a href={`https://drive.google.com/drive/folders/${contor.drive_folder_id}`} target="_blank" rel="noreferrer" title="Folderul din Drive" style={{ width: 38, height: 38, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.7)', border: '1px solid rgba(255,255,255,0.8)', color: 'var(--text2)' }}><Icon name="folder" size={16} /></a>}
                  <button onClick={() => deschide('contor', { ...contor })} title="Editează contorul" style={{ width: 38, height: 38, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.7)', border: '1px solid rgba(255,255,255,0.8)', color: 'var(--text2)', cursor: 'pointer' }}><Icon name="creion" size={16} /></button>
                </div>

                {(() => {
                  const tc = termenCitire(contor)
                  if (!tc) return <div style={{ ...card, fontSize: 13, color: 'var(--text3)' }}>Încarcă o factură PDF și îți arăt aici când trebuie transmis indexul.</div>
                  const culoareT = tc.urgent ? '#ffb37a' : 'var(--t1)'
                  return (
                    <div style={{ ...card, display: 'flex', gap: 14, alignItems: 'center', border: tc.urgent ? '1.5px solid rgba(255,150,90,0.55)' : card.border, boxShadow: tc.urgent ? '0 0 40px rgba(255,120,60,0.18), var(--shadow)' : undefined }}>
                      <div style={{ width: 64, flexShrink: 0, textAlign: 'center' }}>
                        <div className="cifre" style={{ fontSize: 40, lineHeight: 1, color: culoareT }}>{tc.zile}</div>
                        <div style={{ fontSize: 11, color: 'var(--text3)' }}>{tc.zile === 1 ? 'zi' : 'zile'}{tc.deschis ? ' rămase' : ' până'}</div>
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.04em' }}>Transmite indexul</div>
                        <div style={{ fontSize: 17, color: culoareT }}>{tc.interval} · {tc.text}</div>
                        <div style={{ fontSize: 12, color: 'var(--text3)' }}>{[contor.cod_autocitire && `cod autocitire ${contor.cod_autocitire}`, contor.tel_autocitire && `tel. ${contor.tel_autocitire}`, tc.estimat ? 'estimat: aceeași perioadă ca în ultima factură, luna următoare; se confirmă la factura nouă' : 'din ultima factură'].filter(Boolean).join(' · ')}</div>
                      </div>
                      {(() => {
                        const app = aplicatieFurnizor(contor.furnizor)
                        if (app) {
                          const ios = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent)
                          return <a href={ios ? app.ios : app.web} target="_blank" rel="noreferrer" title={`Deschide ${app.nume}`} style={{ padding: '9px 14px', borderRadius: 999, background: 'var(--btn)', color: '#fff', flexShrink: 0, textDecoration: 'none', fontSize: 13, whiteSpace: 'nowrap' }}>{app.nume}</a>
                        }
                        return contor.tel_autocitire ? <a href={`tel:${contor.tel_autocitire.replace(/\s/g, '')}`} title="Sună pentru autocitire" style={{ width: 38, height: 38, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--btn)', color: '#fff', flexShrink: 0, textDecoration: 'none', fontSize: 16 }}>☎</a> : null
                      })()}
                    </div>
                  )
                })()}

                {calToken && contoare.some(c => c.autocitire_start) && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 12, color: 'var(--text3)', padding: '0 4px' }}>
                    <a href={`webcal://iorga4.vercel.app/api/calendar?t=${calToken}`} style={{ padding: '7px 13px', borderRadius: 999, background: 'rgba(255,255,255,0.75)', color: 'var(--t1)', textDecoration: 'none', fontSize: 13 }}>Abonează-te în calendarul iPhone</a>
                    <button onClick={() => { navigator.clipboard?.writeText(`https://iorga4.vercel.app/api/calendar?t=${calToken}`); setCopiat(true); setTimeout(() => setCopiat(false), 2500) }} style={{ padding: '7px 13px', borderRadius: 999, background: 'transparent', border: '1px solid rgba(0,0,0,0.12)', color: 'var(--text2)', fontSize: 13, cursor: 'pointer' }}>{copiat ? 'Copiat' : 'Copiază adresa'}</button>
                    <span>perioadele de citire, cu alertă, se actualizează singure</span>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10 }}>
                  <div className="tila" style={{ ...card, minHeight: 130, padding: 18 }}>
                    <div data-sub style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.06em' }}>Ultima citire</div>
                    <div style={{ fontSize: 30, marginTop: 10, lineHeight: 1.05 }}><span className="cifre">{ultima ? fmtNr(ultima.index_valoare, info.zec) : '-'}</span> <span data-sub style={{ fontSize: 13 }}>{um}</span></div>
                    <div data-sub style={{ fontSize: 12, marginTop: 6 }}>{ultima ? fmtData(ultima.data) : 'nicio citire încă'}</div>
                  </div>
                  <div className="tila-2" style={{ ...card, minHeight: 130, padding: 18 }}>
                    <div data-sub style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.06em' }}>Consum de la citirea anterioară</div>
                    <div style={{ fontSize: 30, marginTop: 10, lineHeight: 1.05 }}><span className="cifre">{ivUltim ? fmtNr(ivUltim.consum, info.zecConsum) : '-'}</span> <span data-sub style={{ fontSize: 13 }}>{um}</span></div>
                    <div data-sub style={{ fontSize: 12, marginTop: 6 }}>{ivUltim ? `${ivUltim.zile} zile · ${fmtNr(ivUltim.pe_zi, 2)} ${um}/zi` : 'ai nevoie de 2 citiri'}</div>
                  </div>
                  <div style={card}>
                    <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.04em' }}>Facturi {anCurent}</div>
                    <div style={{ fontSize: 24, color: 'var(--t1)' }}>{fmtNr(totalAn)} <span style={{ fontSize: 13, color: 'var(--text3)' }}>lei</span></div>
                    <div style={{ fontSize: 12, color: neplatite.length ? '#c2410c' : 'var(--text3)' }}>{neplatite.length ? `${neplatite.length} neplătit${neplatite.length === 1 ? 'ă' : 'e'}` : 'toate plătite'}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn-cta" onClick={() => deschide('citire', { data: azi() })} style={{ flex: 1, background: 'var(--btn)', color: '#fff', cursor: 'pointer' }}>Citire nouă</button>
                  <button className="btn-cta" onClick={() => deschide('factura', { data_factura: azi() })} style={{ flex: 1, background: 'var(--btn)', color: '#fff', cursor: 'pointer' }}>Factură nouă</button>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  {[['citiri', 'Citiri'], ['facturi', 'Facturi'], ['grafic', 'Grafic']].map(([k, n]) => <button key={k} onClick={() => setTab(k)} style={pill(tab === k)}>{n}</button>)}
                </div>

                {tab === 'citiri' && (
                  <div style={card}>
                    {citiriC.length === 0 ? <div style={{ fontSize: 13, color: 'var(--text3)' }}>Nicio citire. Apasă „Citire nouă”.</div> : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {citiriC.map(c => {
                          const i = ivDupaCitire[c.id]
                          return (
                            <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: 'var(--bg)', borderRadius: 18 }}>
                              <div style={{ width: 82, flexShrink: 0 }}>
                                <div style={{ fontSize: 13 }}>{fmtData(c.data)}</div>
                                {c.drive_file_id && <div style={{ fontSize: 10, color: 'var(--t2)' }}>în Drive</div>}
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: 15 }}>{fmtNr(c.index_valoare, info.zec)} <span style={{ fontSize: 12, color: 'var(--text3)' }}>{um}</span></div>
                                <div style={{ fontSize: 12, color: i && i.consum < 0 ? '#b91c1c' : 'var(--text3)' }}>{i ? `${i.consum >= 0 ? '+' : ''}${fmtNr(i.consum, info.zecConsum)} ${um} în ${i.zile} zile` : 'prima citire'}{c.nota ? ` · ${c.nota}` : ''}</div>
                              </div>
                              {!c.poza_path && c.drive_file_id && <a href={`https://drive.google.com/file/d/${c.drive_file_id}/view`} target="_blank" rel="noreferrer" title="Poza în Drive" style={{ width: 34, height: 34, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', color: 'var(--t1)' }}><Icon name="poza" size={15} /></a>}
                              {c.poza_path && <button onClick={() => deschideFisier(c.poza_path)} title="Vezi poza" style={{ width: 34, height: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', border: 'none', color: 'var(--t1)', cursor: 'pointer' }}><Icon name="poza" size={15} /></button>}
                              <button onClick={() => deschide('citire', { ...c })} title="Editează" style={{ width: 34, height: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.6)', border: 'none', color: 'var(--text2)', cursor: 'pointer' }}><Icon name="creion" size={15} /></button>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}

                {tab === 'facturi' && (
                  <div style={card}>
                    {facturiC.length === 0 ? <div style={{ fontSize: 13, color: 'var(--text3)' }}>Nicio factură. Apasă „Factură nouă”.</div> : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {facturiC.map(f => (
                          <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: 'var(--bg)', borderRadius: 18 }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 15 }}>{fmtNr(f.valoare)} lei <span style={{ fontSize: 12, color: 'var(--text3)' }}>{f.consum != null ? `· ${fmtNr(f.consum, info.zecConsum)} ${um}` : ''}</span></div>
                              <div style={{ fontSize: 12, color: 'var(--text3)' }}>
                                {fmtData(f.data_factura)}{f.nr_factura ? ` · nr. ${f.nr_factura}` : ''}{f.perioada_start ? ` · ${fmtData(f.perioada_start)}–${fmtData(f.perioada_end)}` : ''}
                              </div>
                              <div style={{ fontSize: 12, color: f.platita_la ? 'var(--t2)' : '#c2410c' }}>
                                {f.platita_la ? `plătită ${fmtData(f.platita_la)}` : `neplătită${f.scadenta ? ` · scadentă ${fmtData(f.scadenta)}` : ''}`}{f.drive_file_id ? ' · în Drive' : ''}
                              </div>
                              {f.total_de_plata != null && Number(f.total_de_plata) !== Number(f.valoare) && <div style={{ fontSize: 12, color: Number(f.total_de_plata) > Number(f.valoare) ? '#c2410c' : 'var(--text3)' }}>total de plată cu sold: {fmtNr(f.total_de_plata)} lei</div>}
                              {f.nota && <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{f.nota}</div>}
                            </div>
                            {!f.platita_la && <button onClick={() => marcheazaPlatita(f)} style={{ padding: '7px 12px', background: '#fff', border: 'none', color: 'var(--t1)', fontSize: 12, cursor: 'pointer' }}>Plătită azi</button>}
                            {!f.fisier_path && f.drive_file_id && <a href={`https://drive.google.com/file/d/${f.drive_file_id}/view`} target="_blank" rel="noreferrer" title="Factura în Drive" style={{ width: 34, height: 34, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', color: 'var(--t1)' }}><Icon name="facturi" size={15} /></a>}
                            {f.fisier_path && <button onClick={() => deschideFisier(f.fisier_path)} title="Vezi factura" style={{ width: 34, height: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', border: 'none', color: 'var(--t1)', cursor: 'pointer' }}><Icon name="facturi" size={15} /></button>}
                            <button onClick={() => deschide('factura', { ...f })} title="Editează" style={{ width: 34, height: 34, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.6)', border: 'none', color: 'var(--text2)', cursor: 'pointer' }}><Icon name="creion" size={15} /></button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {tab === 'grafic' && <Grafice citiri={citiriC} facturi={facturiC} um={um} culoare={info.culoare} />}
              </>
            )}
          </>
        )}
      </div>

      {modal && (
        <div onClick={() => !saving && setModal(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(11,37,69,0.35)', zIndex: 200, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--sheet)', width: '100%', maxWidth: 560, borderRadius: '28px 28px 0 0', padding: '20px 18px 34px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ fontSize: 20, marginBottom: 14 }}>
              {modal === 'contor' ? (form.id ? 'Editează contorul' : 'Contor nou') : modal === 'citire' ? (form.id ? 'Editează citirea' : `Citire nouă · ${contor?.nume}`) : (form.id ? 'Editează factura' : `Factură nouă · ${contor?.nume}`)}
            </div>

            {modal === 'contor' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {Object.entries(TIPURI).map(([k, t]) => <button key={k} onClick={() => setForm({ ...form, tip: k, unitate: t.unitate || form.unitate })} style={{ ...pill((form.tip || 'gaz') === k), display: 'flex', gap: 6, alignItems: 'center' }}><Icon name={t.icon} size={15} />{t.nume}</button>)}
                </div>
                <div><label style={lbl}>Nume</label><input style={inp} value={form.nume || ''} onChange={e => setForm({ ...form, nume: e.target.value })} placeholder="ex: Gaz casă" /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 10 }}>
                  <div><label style={lbl}>Locație (opțional)</label><input style={inp} value={form.locatie || ''} onChange={e => setForm({ ...form, locatie: e.target.value })} placeholder="ex: casa, birou" /></div>
                  <div><label style={lbl}>Unitate</label><input style={inp} value={form.unitate || ''} onChange={e => setForm({ ...form, unitate: e.target.value })} placeholder="mc / kWh" /></div>
                </div>
                <div><label style={lbl}>Furnizor (opțional)</label><input style={inp} value={form.furnizor || ''} onChange={e => setForm({ ...form, furnizor: e.target.value })} placeholder="ex: Engie, Electrica, Hidroelectrica" /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div><label style={lbl}>Cod client / loc consum</label><input style={inp} value={form.cod_client || ''} onChange={e => setForm({ ...form, cod_client: e.target.value })} /></div>
                  <div><label style={lbl}>Serie contor</label><input style={inp} value={form.serie_contor || ''} onChange={e => setForm({ ...form, serie_contor: e.target.value })} /></div>
                </div>
                <div><label style={lbl}>Cod loc consum (CLC / POD)</label><input style={inp} value={form.cod_loc_consum || ''} onChange={e => setForm({ ...form, cod_loc_consum: e.target.value })} /></div>
                <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 4 }}>Transmiterea indexului (se completează singur din ultima factură)</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div><label style={lbl}>De la</label><input type="date" style={inp} value={form.autocitire_start || ''} onChange={e => setForm({ ...form, autocitire_start: e.target.value })} /></div>
                  <div><label style={lbl}>Până la</label><input type="date" style={inp} value={form.autocitire_end || ''} onChange={e => setForm({ ...form, autocitire_end: e.target.value })} /></div>
                  <div><label style={lbl}>Cod autocitire</label><input style={inp} value={form.cod_autocitire || ''} onChange={e => setForm({ ...form, cod_autocitire: e.target.value })} /></div>
                  <div><label style={lbl}>Telefon autocitire</label><input style={inp} value={form.tel_autocitire || ''} onChange={e => setForm({ ...form, tel_autocitire: e.target.value })} /></div>
                </div>
              </div>
            )}

            {modal === 'citire' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div><label style={lbl}>Data citirii</label><input type="date" style={inp} value={form.data || ''} onChange={e => setForm({ ...form, data: e.target.value })} /></div>
                  <div><label style={lbl}>Index ({um})</label><input inputMode="decimal" style={inp} value={form.index_valoare ?? ''} onChange={e => setForm({ ...form, index_valoare: e.target.value })} placeholder={ultima ? `ultima: ${fmtNr(ultima.index_valoare, info.zec)}` : info.zec ? 'ex: 1234,567' : 'ex: 20131'} /></div>
                </div>
                <div><label style={lbl}>Poza contorului {form.poza_path ? '(ai deja una; alege alta ca s-o înlocuiești)' : ''}</label><input type="file" accept="image/*" onChange={e => setFisier(e.target.files?.[0] || null)} style={{ ...inp, padding: '10px 14px' }} /></div>
                <div><label style={lbl}>Notă (opțional)</label><input style={inp} value={form.nota || ''} onChange={e => setForm({ ...form, nota: e.target.value })} placeholder="ex: autocitire trimisă la furnizor" /></div>
              </div>
            )}

            {modal === 'factura' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {!form.id && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 20, border: '1.5px dashed var(--t3)', background: 'var(--t7)', cursor: citescPdf ? 'wait' : 'pointer' }}>
                    <span style={{ width: 38, height: 38, borderRadius: '50%', background: 'var(--btn)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {citescPdf ? <span className="rotire" style={{ width: 15, height: 15, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', display: 'inline-block' }} /> : <Icon name="facturi" size={17} />}
                    </span>
                    <span style={{ flex: 1 }}>
                      <span style={{ display: 'block', fontSize: 14, color: 'var(--t1)' }}>{citescPdf ? 'Citesc factura...' : form.pdf_nou ? 'Factură citită ✓ (alege alta ca s-o înlocuiești)' : 'Încarcă factura PDF și completez eu datele'}</span>
                      <span style={{ display: 'block', fontSize: 11, color: 'var(--text3)' }}>Din telefon, din Drive sau din Fișiere. Testat pe facturile ENGIE.</span>
                    </span>
                    <input type="file" accept="application/pdf" onChange={citestePdfFactura} disabled={citescPdf} style={{ display: 'none' }} />
                  </label>
                )}
                {form.pdf_nou && (
                  <div style={{ fontSize: 12, color: 'var(--text2)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {(form.index_vechi != null || form.serie_contor) && <div>Din factură: {form.serie_contor ? `contor ${form.serie_contor} · ` : ''}{form.index_vechi != null ? `index ${fmtNr(form.index_vechi, 0)} → ${fmtNr(form.index_nou, 0)}` : ''}{form.consum_kwh ? ` · ${fmtNr(form.consum_kwh, 0)} kWh` : ''}{form.total_de_plata && form.total_de_plata !== Number(form.valoare) ? ` · total de plată cu sold ${fmtNr(form.total_de_plata)} lei` : ''}</div>}
                    {form.autocitire_start && <div>Transmitere index: {fmtData(form.autocitire_start)} - {fmtData(form.autocitire_end)}{form.cod_autocitire ? ` · cod ${form.cod_autocitire}` : ''} (se trece la contor)</div>}
                    <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={optiuni.citire} onChange={e => setOptiuni({ ...optiuni, citire: e.target.checked })} />Adaugă indexul din factură ca citire ({fmtData(form.perioada_end)})</label>
                    <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={optiuni.drive} onChange={e => setOptiuni({ ...optiuni, drive: e.target.checked })} />Salvează și o copie în Drive (debifează dacă e deja acolo)</label>
                  </div>
                )}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div><label style={lbl}>Valoare (lei)</label><input inputMode="decimal" style={inp} value={form.valoare ?? ''} onChange={e => setForm({ ...form, valoare: e.target.value })} /></div>
                  <div><label style={lbl}>Consum facturat ({um})</label><input inputMode="decimal" style={inp} value={form.consum ?? ''} onChange={e => setForm({ ...form, consum: e.target.value })} /></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div><label style={lbl}>Nr. factură</label><input style={inp} value={form.nr_factura || ''} onChange={e => setForm({ ...form, nr_factura: e.target.value })} /></div>
                  <div><label style={lbl}>Data facturii</label><input type="date" style={inp} value={form.data_factura || ''} onChange={e => setForm({ ...form, data_factura: e.target.value })} /></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div><label style={lbl}>Perioada de la</label><input type="date" style={inp} value={form.perioada_start || ''} onChange={e => setForm({ ...form, perioada_start: e.target.value })} /></div>
                  <div><label style={lbl}>până la</label><input type="date" style={inp} value={form.perioada_end || ''} onChange={e => setForm({ ...form, perioada_end: e.target.value })} /></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div><label style={lbl}>Scadență</label><input type="date" style={inp} value={form.scadenta || ''} onChange={e => setForm({ ...form, scadenta: e.target.value })} /></div>
                  <div><label style={lbl}>Plătită la (gol = neplătită)</label><input type="date" style={inp} value={form.platita_la || ''} onChange={e => setForm({ ...form, platita_la: e.target.value })} /></div>
                </div>
                <div><label style={lbl}>Factura (PDF sau poză) {form.fisier_path ? '(ai deja una; alege alta ca s-o înlocuiești)' : ''}</label><input type="file" accept="application/pdf,image/*" onChange={e => setFisier(e.target.files?.[0] || null)} style={{ ...inp, padding: '10px 14px' }} /></div>
                <div><label style={lbl}>Notă (opțional)</label><input style={inp} value={form.nota || ''} onChange={e => setForm({ ...form, nota: e.target.value })} /></div>
              </div>
            )}

            {msg.text && <div style={{ marginTop: 12, padding: '10px 12px', borderRadius: 14, fontSize: 13, background: msg.tip === 'ok' ? 'var(--t7)' : 'var(--err-bg)', color: msg.tip === 'ok' ? 'var(--t1)' : '#b91c1c' }}>{msg.text}</div>}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 10, marginTop: 18 }}>
              <button onClick={() => setModal(null)} disabled={saving} style={{ padding: 12, background: 'rgba(255,255,255,0.7)', border: '1px solid rgba(11,37,69,0.15)', color: 'var(--text2)', fontSize: 14, cursor: 'pointer' }}>Anulează</button>
              <button className="btn-cta" onClick={salveaza} disabled={saving} style={{ background: 'var(--btn)', color: '#fff', cursor: 'pointer' }}>{saving ? 'Se salvează...' : 'Salvează'}</button>
            </div>
            {form.id && (
              <button onClick={() => { setModal(null); sterge(modal === 'contor' ? 'contoare_personale' : modal === 'citire' ? 'contoare_citiri' : 'contoare_facturi', form) }} style={{ marginTop: 14, width: '100%', padding: 10, background: 'transparent', border: 'none', color: '#b91c1c', fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Icon name="cos" size={15} /> Șterge {modal === 'contor' ? 'contorul cu toate citirile și facturile lui' : modal === 'citire' ? 'citirea' : 'factura'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function Grafice({ citiri, facturi, um, culoare }) {
  const peLuni = consumPeLuni(citiri)
  const facturiLuna = {}
  facturi.forEach(f => { const k = String(f.data_factura).slice(0, 7); facturiLuna[k] = (facturiLuna[k] || 0) + Number(f.valoare || 0) })
  const toate = [...new Set([...Object.keys(peLuni), ...Object.keys(facturiLuna)])].sort().slice(-12)

  if (toate.length === 0) return <div style={card}><div style={{ fontSize: 13, color: 'var(--text3)' }}>Graficul apare după cel puțin două citiri sau o factură.</div></div>

  const Bare = ({ titlu, date, unit, col, zec }) => {
    const max = Math.max(...toate.map(k => date[k] || 0), 0.001)
    return (
      <div style={card}>
        <div style={{ fontSize: 14, marginBottom: 12 }}>{titlu}</div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 150 }}>
          {toate.map(k => {
            const v = date[k] || 0
            return (
              <div key={k} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', minWidth: 0 }}>
                <div style={{ fontSize: 10, color: 'var(--text2)', marginBottom: 3, whiteSpace: 'nowrap' }}>{v ? fmtNr(v, zec) : ''}</div>
                <div style={{ width: '100%', maxWidth: 34, height: `${(v / max) * 110}px`, minHeight: v ? 3 : 0, background: col, borderRadius: '8px 8px 3px 3px' }} />
                <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 5 }}>{LUNI[Number(k.slice(5, 7)) - 1]}</div>
              </div>
            )
          })}
        </div>
        <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 8 }}>{unit}</div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Bare titlu="Consum pe luni (din citiri)" date={peLuni} unit={`${um} · estimat: consumul dintre două citiri e împărțit pe zile`} col={culoare} zec={1} />
      <Bare titlu="Facturi pe luni" date={facturiLuna} unit="lei, după data facturii" col="var(--btn)" zec={0} />
    </div>
  )
}
