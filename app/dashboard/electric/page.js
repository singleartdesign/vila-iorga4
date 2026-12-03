'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import Icon from '@/lib/Icon'
import { fmtNr, fmtData } from '@/lib/utilitati'

const LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie']
const PRET_IMPLICIT = 1.5753 // lei/kWh cu TVA, din componentele facturii Electrica din oct. 2026; se verifica la fiecare factura
const card = { background: 'var(--card)', borderRadius: 'var(--r)', padding: 16 }
const lbl = { display: 'block', fontSize: 12, color: 'var(--text2)', marginBottom: 5 }
const inp = { width: '100%', padding: '11px 14px', border: '1px solid rgba(11,59,42,0.12)', background: 'var(--glass)', borderRadius: 999, fontSize: 15, color: 'var(--text)', outline: 'none' }
const num = x => { const n = parseFloat(String(x ?? '').replace(',', '.')); return isNaN(n) ? null : n }

export default function CurentComun() {
  const supabase = createClient()
  const [profil, setProfil] = useState(null)
  const [luni, setLuni] = useState([])
  const [cote, setCote] = useState([])
  const [apartamente, setApartamente] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(null)
  const [poza, setPoza] = useState(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState({ text: '', tip: 'ok' })
  const [arataCf, setArataCf] = useState(false)
  const [cf, setCf] = useState({})

  useEffect(() => { load() }, [])

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { window.location.href = '/login'; return }
    const [p, l, c, a] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('electric_comun').select('*').order('an', { ascending: false }).order('luna', { ascending: false }),
      supabase.from('electric_comun_cote').select('*'),
      supabase.from('apartamente').select('*').order('numar'),
    ])
    setProfil(p.data); setLuni(l.data || []); setCote(c.data || []); setApartamente(a.data || [])
    setCf(Object.fromEntries((a.data || []).map(x => [x.id, x.cota_cf ?? ''])))
    setLoading(false)
  }

  const admin = profil?.rol === 'administrator'
  const ultima = luni[0]

  function lunaNoua() {
    const d = new Date()
    setForm({ an: d.getFullYear(), luna: d.getMonth() + 1, data_citire: d.toISOString().slice(0, 10), index_vechi: ultima ? ultima.index_nou : '', index_nou: '', pret_kwh: ultima ? ultima.pret_kwh : PRET_IMPLICIT, mod_repartizare: ultima?.mod_repartizare || 'egal', nota: '' })
    setPoza(null); setMsg({ text: '', tip: 'ok' })
  }

  async function salveaza() {
    setSaving(true); setMsg({ text: '', tip: 'ok' })
    try {
      const iv = num(form.index_vechi), inou = num(form.index_nou), pret = num(form.pret_kwh)
      if (iv == null || inou == null) throw new Error('Completează indexul vechi și cel nou.')
      if (inou < iv) throw new Error('Indexul nou e mai mic decât cel vechi.')
      if (pret == null || pret <= 0) throw new Error('Completează prețul pe kWh.')
      if (!poza && !form.poza_path) throw new Error('Adaugă poza contorului: citirea se salvează doar cu poză.')
      let poza_path = form.poza_path || null
      if (poza) {
        const ext = (poza.name.split('.').pop() || 'jpg').toLowerCase()
        poza_path = `electric/${form.an}-${String(form.luna).padStart(2, '0')}-${Date.now()}.${ext}`
        const { error } = await supabase.storage.from('citiri-poze').upload(poza_path, poza, { contentType: poza.type || 'image/jpeg' })
        if (error) throw error
      }
      const rand = { an: Number(form.an), luna: Number(form.luna), data_citire: form.data_citire, index_vechi: iv, index_nou: inou, pret_kwh: pret, mod_repartizare: form.mod_repartizare, nota: form.nota || null, poza_path }
      const q = form.id ? supabase.from('electric_comun').update(rand).eq('id', form.id).select().single() : supabase.from('electric_comun').insert(rand).select().single()
      const { data, error } = await q
      if (error) throw new Error(error.message.includes('duplicate') ? 'Există deja o înregistrare pentru luna aceasta. Editeaz-o pe aceea.' : error.message)
      const { error: e2 } = await supabase.rpc('recalculeaza_electric', { p_id: data.id })
      if (e2) throw e2
      if (poza) fetch('/api/drive-electric', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: data.id }) }).catch(() => {})
      setForm(null); setMsg({ text: 'Salvat. Sumele pe apartamente au fost calculate.', tip: 'ok' })
      await load()
    } catch (err) { setMsg({ text: err.message || String(err), tip: 'error' }) }
    setSaving(false)
  }

  async function salveazaCf() {
    for (const a of apartamente) await supabase.from('apartamente').update({ cota_cf: num(cf[a.id]) }).eq('id', a.id)
    setMsg({ text: 'Cotele din CF au fost salvate.', tip: 'ok' }); setArataCf(false); await load()
  }

  async function marcheazaPlata(c, platit) {
    await supabase.from('electric_comun_cote').update({ suma_platita: platit ? c.suma : 0, platit_la: platit ? new Date().toISOString().slice(0, 10) : null }).eq('luna_id', c.luna_id).eq('apartament_id', c.apartament_id)
    await load()
  }

  async function deschidePoza(cale) {
    const w = window.open('', '_blank')
    const { data } = await supabase.storage.from('citiri-poze').createSignedUrl(cale, 600)
    if (data?.signedUrl && w) w.location.href = data.signedUrl; else if (w) w.close()
  }

  if (loading) return <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--t2)' }}><Icon name="fulger" size={44} stroke={1.3} /></div>

  const numeAp = id => apartamente.find(a => a.id === id)
  const maxConsum = Math.max(...luni.map(l => Number(l.consum) || 0), 0.001)

  return (
    <div style={{ padding: '14px 14px 60px', display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 700, margin: '0 auto' }}>
      <div style={{ padding: '6px 4px 0' }}>
        <div style={{ fontSize: 24, color: 'var(--t1)' }}>Curent comun</div>
        <div style={{ fontSize: 13, color: 'var(--text3)' }}>casa scării, interfon, poartă, iluminat exterior</div>
      </div>

      <div style={{ ...card, fontSize: 14, lineHeight: 1.5, color: 'var(--text2)' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <span style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--btn)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="info" size={18} /></span>
          <div>
            Lumina de pe casa scării, interfonul, poarta și iluminatul exterior sunt alimentate din contorul principal al Ap. 4.
            Pe casa scării este montat un <strong>contor electronic separat</strong>, care măsoară doar acest consum comun.
            Lunar se face o poză cu acest contor; consumul (kWh) se înmulțește cu <strong>prețul pe kWh cu TVA</strong> din factura de energie
            și suma se împarte {ultima?.mod_repartizare === 'cf' ? <>după <strong>cotele părților de uz comun din CF</strong></> : <><strong>în mod egal la cele {apartamente.length} apartamente</strong></>}.
          </div>
        </div>
      </div>

      {msg.text && <div style={{ padding: '10px 14px', borderRadius: 16, fontSize: 13, background: msg.tip === 'ok' ? 'var(--t7)' : 'var(--err-bg)', color: msg.tip === 'ok' ? 'var(--t1)' : '#b91c1c' }}>{msg.text}</div>}

      {admin && !form && (
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-cta" onClick={lunaNoua} style={{ flex: 1, background: 'var(--btn)', color: '#fff', cursor: 'pointer' }}>Citire nouă contor comun</button>
          <button onClick={() => setArataCf(!arataCf)} style={{ padding: '0 16px', background: 'rgba(255,255,255,0.7)', border: '1px solid var(--t5)', color: 'var(--t1)', fontSize: 13, cursor: 'pointer' }}>Cote CF</button>
        </div>
      )}

      {admin && arataCf && (
        <div style={card}>
          <div style={{ fontSize: 15, marginBottom: 4 }}>Cote părți de uz comun (CF)</div>
          <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 12 }}>Folosite doar dacă alegi împărțirea „după CF”. Poți scrie procente sau suprafețe; contează doar proporția dintre ele.</div>
          {apartamente.map(a => (
            <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <span style={{ flex: 1, fontSize: 14 }}>Ap. {a.numar} {a.proprietar_nume}</span>
              <input inputMode="decimal" value={cf[a.id] ?? ''} onChange={e => setCf({ ...cf, [a.id]: e.target.value })} style={{ ...inp, width: 110 }} />
            </div>
          ))}
          <button className="btn-cta" onClick={salveazaCf} style={{ width: '100%', marginTop: 6, background: 'var(--btn)', color: '#fff', cursor: 'pointer' }}>Salvează cotele</button>
        </div>
      )}

      {admin && form && (
        <div style={card}>
          <div style={{ fontSize: 16, marginBottom: 12 }}>{form.id ? 'Editează' : 'Citire nouă'} · contor comun</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div><label style={lbl}>Luna</label><select value={form.luna} onChange={e => setForm({ ...form, luna: e.target.value })} style={inp}>{LUNI.map((n, i) => <option key={i} value={i + 1}>{n}</option>)}</select></div>
            <div><label style={lbl}>Anul</label><input inputMode="numeric" value={form.an} onChange={e => setForm({ ...form, an: e.target.value })} style={inp} /></div>
            <div><label style={lbl}>Data citirii</label><input type="date" value={form.data_citire} onChange={e => setForm({ ...form, data_citire: e.target.value })} style={inp} /></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div><label style={lbl}>Index vechi (kWh)</label><input inputMode="decimal" value={form.index_vechi} onChange={e => setForm({ ...form, index_vechi: e.target.value })} style={inp} /></div>
            <div><label style={lbl}>Index nou (kWh)</label><input inputMode="decimal" value={form.index_nou} onChange={e => setForm({ ...form, index_nou: e.target.value })} style={inp} /></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div><label style={lbl}>Preț pe kWh cu TVA (lei)</label><input inputMode="decimal" value={form.pret_kwh} onChange={e => setForm({ ...form, pret_kwh: e.target.value })} style={inp} /></div>
            <div><label style={lbl}>Împărțire</label>
              <select value={form.mod_repartizare} onChange={e => setForm({ ...form, mod_repartizare: e.target.value })} style={inp}>
                <option value="egal">egal la toți</option><option value="cf">după cotele din CF</option>
              </select>
            </div>
          </div>
          {num(form.index_nou) != null && num(form.index_vechi) != null && num(form.pret_kwh) && (
            <div style={{ fontSize: 13, color: 'var(--t1)', marginBottom: 10 }}>
              {fmtNr(num(form.index_nou) - num(form.index_vechi), 1)} kWh × {fmtNr(num(form.pret_kwh), 4)} lei = <strong>{fmtNr((num(form.index_nou) - num(form.index_vechi)) * num(form.pret_kwh))} lei</strong>
              {form.mod_repartizare === 'egal' && apartamente.length ? ` · ${fmtNr((num(form.index_nou) - num(form.index_vechi)) * num(form.pret_kwh) / apartamente.length)} lei de apartament` : ''}
            </div>
          )}
          <div style={{ marginBottom: 10 }}><label style={lbl}>Poza contorului (obligatorie){form.poza_path ? ' · există deja una' : ''}</label><input type="file" accept="image/*" onChange={e => setPoza(e.target.files?.[0] || null)} style={{ ...inp, padding: '10px 14px' }} /></div>
          <div style={{ marginBottom: 14 }}><label style={lbl}>Notă (opțional)</label><input value={form.nota || ''} onChange={e => setForm({ ...form, nota: e.target.value })} style={inp} /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 10 }}>
            <button onClick={() => setForm(null)} disabled={saving} style={{ padding: 12, background: 'rgba(255,255,255,0.7)', border: '1px solid var(--t5)', color: 'var(--text2)', cursor: 'pointer' }}>Anulează</button>
            <button className="btn-cta" onClick={salveaza} disabled={saving} style={{ background: 'var(--btn)', color: '#fff', cursor: 'pointer' }}>{saving ? 'Se salvează...' : 'Salvează și calculează'}</button>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 10 }}>Prețul propus ({fmtNr(PRET_IMPLICIT, 4)} lei/kWh) e suma componentelor de pe factura Electrica din octombrie 2026, plus TVA 21%. Verifică-l pe fiecare factură nouă.</div>
        </div>
      )}

      {luni.length === 0 ? (
        <div style={{ ...card, fontSize: 14, color: 'var(--text3)' }}>Nu există încă citiri pentru contorul comun.{admin ? ' Apasă „Citire nouă contor comun”.' : ''}</div>
      ) : luni.map(l => {
        const cl = cote.filter(c => c.luna_id === l.id).sort((a, b) => (numeAp(a.apartament_id)?.numar || 0) - (numeAp(b.apartament_id)?.numar || 0))
        return (
          <div key={l.id} style={card}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 18, color: 'var(--t1)', textTransform: 'capitalize' }}>{LUNI[l.luna - 1]} {l.an}</div>
              <div style={{ fontSize: 12, color: 'var(--text3)' }}>citit {fmtData(l.data_citire)}</div>
              <div style={{ marginLeft: 'auto', fontSize: 20, color: 'var(--t1)' }}>{fmtNr(l.valoare)} lei</div>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text2)', margin: '6px 0 10px' }}>
              {fmtNr(l.index_vechi, 1)} → {fmtNr(l.index_nou, 1)} = <strong>{fmtNr(l.consum, 1)} kWh</strong> × {fmtNr(l.pret_kwh, 4)} lei/kWh · împărțit {l.mod_repartizare === 'cf' ? 'după CF' : 'egal'}
            </div>
            <div style={{ height: 6, borderRadius: 3, background: 'rgba(0,0,0,0.06)', marginBottom: 12, overflow: 'hidden' }}><div style={{ height: '100%', width: `${(Number(l.consum) / maxConsum) * 100}%`, background: 'var(--t2)' }} /></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {cl.map(c => {
                const a = numeAp(c.apartament_id), eu = profil?.apartament_id === c.apartament_id, platit = Number(c.suma_platita) >= Number(c.suma) && Number(c.suma) > 0
                return (
                  <div key={c.apartament_id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 16, background: eu ? 'var(--t7)' : 'var(--bg)', border: eu ? '1px solid var(--t5)' : '1px solid transparent' }}>
                    <span style={{ flex: 1, fontSize: 13 }}>Ap. {a?.numar} {a?.proprietar_nume}{eu ? ' (tu)' : ''}</span>
                    <span style={{ fontSize: 11, color: 'var(--text3)' }}>{fmtNr(c.procent, 1)}%</span>
                    <span style={{ fontSize: 14, minWidth: 70, textAlign: 'right' }}>{fmtNr(c.suma)} lei</span>
                    {admin ? (
                      <button onClick={() => marcheazaPlata(c, !platit)} style={{ padding: '5px 10px', fontSize: 11, border: 'none', cursor: 'pointer', background: platit ? 'var(--t2)' : 'rgba(255,255,255,0.8)', color: platit ? '#fff' : 'var(--text2)' }}>{platit ? 'plătit' : 'neplătit'}</button>
                    ) : <span style={{ fontSize: 11, color: platit ? 'var(--t2)' : 'var(--text3)', minWidth: 52, textAlign: 'right' }}>{platit ? 'plătit' : 'de plată'}</span>}
                  </div>
                )
              })}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              {l.poza_path && <button onClick={() => deschidePoza(l.poza_path)} style={{ padding: '7px 12px', background: '#fff', border: 'none', color: 'var(--t1)', fontSize: 12, cursor: 'pointer' }}><Icon name="poza" size={14} style={{ display: 'inline-block', verticalAlign: '-3px', marginRight: 5 }} />Poza contorului</button>}
              {l.drive_file_id && <a href={`https://drive.google.com/file/d/${l.drive_file_id}/view`} target="_blank" rel="noreferrer" style={{ padding: '7px 12px', background: '#fff', borderRadius: 999, color: 'var(--t1)', fontSize: 12, textDecoration: 'none' }}><Icon name="folder" size={14} style={{ display: 'inline-block', verticalAlign: '-3px', marginRight: 5 }} />În Drive</a>}
              {admin && <button onClick={() => { setForm({ ...l }); setPoza(null); window.scrollTo(0, 0) }} style={{ padding: '7px 12px', background: 'rgba(255,255,255,0.6)', border: 'none', color: 'var(--text2)', fontSize: 12, cursor: 'pointer' }}><Icon name="creion" size={14} style={{ display: 'inline-block', verticalAlign: '-3px', marginRight: 5 }} />Editează</button>}
              {l.nota && <span style={{ fontSize: 12, color: 'var(--text3)', alignSelf: 'center' }}>{l.nota}</span>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
