'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import Icon from '@/lib/Icon'
import { useRouter } from 'next/navigation'
import { verificaLuna, AlerteLuna, driveUrl, fmt } from '@/lib/verificari'

const LUNI_NUME = ['','Ian','Feb','Mar','Apr','Mai','Iun','Iul','Aug','Sep','Oct','Nov','Dec']

const str = v => (v === null || v === undefined) ? '' : v.toString()
function formDin(l) {
  return {
    valoare_factura: str(l.valoare_factura), consum_facturat: str(l.consum_facturat),
    mod_repartizare: l.mod_repartizare || 'proportional', note: l.note || '',
    nr_factura: l.nr_factura || '', data_factura: l.data_factura || '',
    index_general_vechi: str(l.index_general_vechi), index_general_nou: str(l.index_general_nou),
    valoare_estimata: !!l.valoare_estimata,
    dif_corina_mc: str(l.dif_corina_mc), dif_corina_ron: str(l.dif_corina_ron), nota_corina: l.nota_corina || '',
    drive_folder_id: l.drive_folder_id || ''
  }
}
const numOrNull = v => (v === '' || v === null || isNaN(parseFloat(v))) ? null : parseFloat(v)
const inputStil = {width:'100%',padding:'11px',border:'1px solid rgba(29,28,27,0.08)',background:'var(--glass)',borderRadius:16,fontSize:14,fontFamily:'var(--font)',outline:'none',fontWeight:600}
const labelStil = {display:'block',fontSize:12,fontWeight:600,color:'var(--text2)',marginBottom:5}

export default function Facturi() {
  const [profile, setProfile] = useState(null)
  const [luni, setLuni] = useState([])
  const [lunaActuala, setLunaActuala] = useState(null)
  const [form, setForm] = useState(formDin({}))
  const [citiri, setCitiri] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [driveProgres, setDriveProgres] = useState(null)
  const [citesc, setCitesc] = useState(false)
  const [facturaCitita, setFacturaCitita] = useState(false)
  const [msg, setMsg] = useState('')
  const [msgType, setMsgType] = useState('success')
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), msgType === 'success' ? 5000 : 9000); return () => clearTimeout(t) }, [msg, msgType])
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => { loadData() }, [])

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }
    const { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).single()
    setProfile(prof)
    if (prof?.rol !== 'administrator' && prof?.rol !== 'manager') { router.push('/dashboard'); return }
    const { data: l } = await supabase.from('luni_facturare').select('*').order('an', { ascending: false }).order('luna', { ascending: false }).limit(60)
    setLuni(l || [])
    if (l && l.length > 0) {
      const curenta = (lunaActuala && l.find(x => x.id === lunaActuala.id)) || l[0]
      await selecteaza(curenta)
    }
    setLoading(false)
  }

  async function selecteaza(luna) {
    setLunaActuala(luna)
    setForm(formDin(luna))
    const { data: c } = await supabase.from('citiri').select('*, apartamente(numar, proprietar_nume)').eq('luna_id', luna.id)
    setCitiri(c || [])
  }

  async function incarcaFacturaPdf(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const fd = new FormData(); fd.append('fisier', f)
    await proceseazaFactura({ method: 'POST', body: fd })
  }

  async function iaFacturaDinDrive() {
    if (!lunaActuala) return
    await proceseazaFactura({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ luna_id: lunaActuala.id }) })
  }

  async function proceseazaFactura(cerere) {
    setCitesc(true); setMsg('')
    try {
      const r = await fetch('/api/factura-apa', cerere)
      const j = await r.json().catch(() => ({ ok: false, error: 'raspuns invalid' }))
      if (!j.ok) { setMsg(j.error || 'Nu am putut citi factura.'); setMsgType('error'); setCitesc(false); return }
      const { data: l } = await supabase.from('luni_facturare').select('*').order('an', { ascending: false }).order('luna', { ascending: false }).limit(60)
      setLuni(l || [])
      const luna = (l || []).find(x => x.id === j.luna_id)
      if (luna) await selecteaza(luna)
      const d = j.date
      setForm(fm => ({ ...fm,
        valoare_factura: d.valoare_factura ?? fm.valoare_factura,
        consum_facturat: d.consum_facturat ?? fm.consum_facturat,
        nr_factura: d.nr_factura ?? fm.nr_factura,
        data_factura: d.data_factura ?? fm.data_factura,
        index_general_vechi: d.index_general_vechi ?? fm.index_general_vechi,
        index_general_nou: d.index_general_nou ?? fm.index_general_nou,
        valoare_estimata: !!d.valoare_estimata,
      }))
      setFacturaCitita(true)
      setMsg(`Am citit factura pentru ${luna ? LUNI_NUME[luna.luna] + ' ' + luna.an : 'luna ei'}: ${d.consum_facturat} mc, ${d.valoare_factura} lei. ${j.din_drive ? 'Am luat-o din Drive (' + j.din_drive + '). ' : j.drive_ok ? 'PDF-ul e salvat si in Drive. ' : 'Nu s-a putut salva in Drive (' + (j.drive_error || '') + '). '}Verifica datele si apasa „Salveaza datele facturii”.`)
      setMsgType(j.drive_ok ? 'success' : 'error')
    } catch (err) { setMsg('Eroare: ' + (err.message || err)); setMsgType('error') }
    setCitesc(false)
  }

  async function deschidePdf(cale) {
    const w = window.open('', '_blank')
    const { data } = await supabase.storage.from('citiri-poze').createSignedUrl(cale, 600)
    if (data?.signedUrl && w) w.location.href = data.signedUrl; else if (w) w.close()
  }

  async function salveazaFactura() {
    if (!lunaActuala) return
    if (lunaActuala.factura_platita_la || lunaActuala.validata) {
      if (!window.confirm('Luna e deja ' + (lunaActuala.factura_platita_la ? 'inchisa (factura platita)' : 'validata') + '. Daca salvezi, sumele lunii se recalculeaza. Continui?')) return
    }
    const val = parseFloat(String(form.valoare_factura).replace(',', '.'))
    const mc = parseFloat(String(form.consum_facturat).replace(',', '.'))
    if (isNaN(val) || val <= 0) { setMsg('Introdu valoarea facturii!'); setMsgType('error'); return }
    if (isNaN(mc) || mc <= 0) { setMsg('Introdu consumul facturat!'); setMsgType('error'); return }
    setSaving(true)
    const { error } = await supabase.from('luni_facturare').update({
      valoare_factura: val,
      consum_facturat: mc,
      mod_repartizare: form.mod_repartizare,
      note: form.note,
      nr_factura: form.nr_factura || null,
      data_factura: form.data_factura || null,
      index_general_vechi: numOrNull(form.index_general_vechi),
      index_general_nou: numOrNull(form.index_general_nou),
      valoare_estimata: form.valoare_estimata,
      dif_corina_mc: numOrNull(form.dif_corina_mc),
      dif_corina_ron: numOrNull(form.dif_corina_ron),
      nota_corina: form.nota_corina || null,
      drive_folder_id: form.drive_folder_id.trim() || null,
      actualizat_la: new Date().toISOString()
    }).eq('id', lunaActuala.id)
    if (!error) { const { error: e2 } = await supabase.rpc('calculeaza_luna', { p_luna_id: lunaActuala.id }); if (e2) console.error(e2) }
    if (!error) {
      // deschide automat luna urmatoare, ca citirile noi sa nu ajunga peste luna facturata
      const urm = lunaActuala.luna === 12 ? { an: lunaActuala.an + 1, luna: 1 } : { an: lunaActuala.an, luna: lunaActuala.luna + 1 }
      const { data: exista } = await supabase.from('luni_facturare').select('id').eq('an', urm.an).eq('luna', urm.luna).maybeSingle()
      if (!exista) await supabase.from('luni_facturare').insert({ ...urm, valoare_factura: 0, consum_facturat: 0, mod_repartizare: form.mod_repartizare, index_general_vechi: numOrNull(form.index_general_nou) })
    }
    if (error) { setMsg('Eroare: ' + error.message); setMsgType('error') }
    else { setFacturaCitita(false); setMsg('Datele facturii au fost salvate. Sumele de plata au fost recalculate.'); setMsgType('success'); await loadData() }
    setSaving(false)
  }

  // Admin: factura a fost platita la Compania Apa. Inchide luna, muta restantele/avansurile in luna urmatoare
  async function marcheazaFacturaPlatita() {
    if (!lunaActuala) return
    if (!(Number(lunaActuala.consum_facturat) > 0)) { setMsg('Introdu intai factura.'); setMsgType('error'); return }
    if (!window.confirm('Confirmi ca ai platit factura la Compania Apa? Luna se inchide, iar cine nu a platit integral apare cu restanta in luna urmatoare.')) return
    setSaving(true)
    try {
      const urm = lunaActuala.luna === 12 ? { an: lunaActuala.an + 1, luna: 1 } : { an: lunaActuala.an, luna: lunaActuala.luna + 1 }
      let { data: lunaUrm } = await supabase.from('luni_facturare').select('id').eq('an', urm.an).eq('luna', urm.luna).maybeSingle()
      if (!lunaUrm) {
        const r = await supabase.from('luni_facturare').insert({ ...urm, valoare_factura: 0, consum_facturat: 0, mod_repartizare: lunaActuala.mod_repartizare || 'egal', index_general_vechi: lunaActuala.index_general_nou }).select('id').single()
        if (r.error) throw r.error
        lunaUrm = r.data
      }
      const { data: pl, error: ep } = await supabase.from('plati').select('apartament_id, suma_calculata, sold_anterior, suma_platita').eq('luna_id', lunaActuala.id)
      if (ep) throw ep
      for (const p of pl || []) {
        const rest = Math.round(((Number(p.suma_calculata) || 0) + (Number(p.sold_anterior) || 0) - (Number(p.suma_platita) || 0)) * 100) / 100
        const { error: eu } = await supabase.from('plati').upsert({ luna_id: lunaUrm.id, apartament_id: p.apartament_id, sold_anterior: rest }, { onConflict: 'luna_id,apartament_id' })
        if (eu) throw eu
      }
      const { error: el } = await supabase.from('luni_facturare').update({ factura_platita_la: new Date().toISOString(), validata: true, validata_la: lunaActuala.validata_la || new Date().toISOString() }).eq('id', lunaActuala.id)
      if (el) throw el
      const restante = (pl || []).filter(p => (Number(p.suma_calculata) || 0) + (Number(p.sold_anterior) || 0) - (Number(p.suma_platita) || 0) > 0.004).length
      setMsg(`Factura marcata ca platita. Luna e inchisa, citirile s-au mutat pe luna urmatoare.${restante ? ` ${restante} ${restante === 1 ? 'apartament apare' : 'apartamente apar'} cu restanta.` : ''}`); setMsgType('success')
      await loadData()
    } catch (err) { setMsg('Eroare: ' + (err.message || err)); setMsgType('error') }
    setSaving(false)
  }

  async function adaugaLunaNou() {
    const acum = new Date()
    let an = acum.getFullYear()
    let luna = acum.getMonth() + 1
    if (luni.length > 0) {
      const ultima = luni[0]
      luna = ultima.luna + 1
      an = ultima.an
      if (luna > 12) { luna = 1; an++ }
    }
    const { data, error } = await supabase.from('luni_facturare').insert({
      an, luna, valoare_factura: 0, consum_facturat: 0, mod_repartizare: 'proportional'
    }).select().single()
    if (error) { setMsg('Eroare: ' + error.message); setMsgType('error') }
    else { await loadData(); setMsg(`Luna ${LUNI_NUME[luna]} ${an} adaugata!`); setMsgType('success') }
  }

  const pretCalculat = form.valoare_factura && form.consum_facturat
    ? (parseFloat(form.valoare_factura) / parseFloat(form.consum_facturat)).toFixed(4)
    : null

  if (loading) return (
    <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',background:'transparent'}}>
      <div style={{textAlign:'center'}}><div style={{display:'flex',justifyContent:'center',color:'var(--t2)'}}><Icon name="facturi" size={44} stroke={1.3} /></div><div style={{color:'var(--text3)',fontWeight:600,marginTop:8}}>Se incarca...</div></div>
    </div>
  )

  return (
    <div style={{minHeight:'100vh',background:'transparent',fontFamily:'var(--font)',paddingBottom:80}}>

      <div style={{background:'var(--hdr)',padding:'14px 20px',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <a href="/dashboard" style={{color:'rgba(255,255,255,0.8)',textDecoration:'none',fontSize:20}}>←</a>
          <div>
            <div style={{color:'#fff',fontWeight:600,fontSize:16,fontFamily:'var(--font-display)'}}>Facturi lunare</div>
            <div style={{color:'rgba(255,255,255,0.7)',fontSize:11}}>{lunaActuala ? `${LUNI_NUME[lunaActuala.luna]} ${lunaActuala.an}` : ''}</div>
          </div>
        </div>
        <button onClick={adaugaLunaNou} style={{padding:'7px 12px',background:'rgba(255,255,255,0.2)',border:'none',borderRadius:8,color:'#fff',fontSize:12,fontWeight:500,cursor:'pointer'}}>
          + Luna noua
        </button>
      </div>

      <div style={{padding:'14px',display:'flex',flexDirection:'column',gap:12,maxWidth:700,margin:'0 auto'}}>

        {msg && (
          <div onClick={() => setMsg('')} style={{position:'fixed',left:14,right:14,bottom:96,zIndex:150,maxWidth:560,margin:'0 auto',padding:'13px 18px',borderRadius:22,fontSize:14,fontWeight:500,cursor:'pointer',
            background: msgType === 'success' ? 'rgba(11,37,69,0.92)' : 'rgba(185,28,28,0.94)', color:'#fff',
            boxShadow:'0 12px 32px rgba(11,37,69,0.3)', backdropFilter:'blur(12px)', WebkitBackdropFilter:'blur(12px)',
            display:'flex', alignItems:'center', gap:10
          }}><Icon name={msgType === 'success' ? 'ok' : 'alerta'} size={18} /><span style={{flex:1}}>{msg}</span><span style={{opacity:.6,fontSize:12}}>închide</span></div>
        )}

        {lunaActuala && (
          <div style={{background:'var(--card)',backdropFilter:'blur(20px)',WebkitBackdropFilter:'blur(20px)',borderRadius:'var(--r)',padding:'16px',boxShadow:'var(--shadow)',border:'1px solid var(--border)'}}>
            <div style={{fontFamily:'var(--font-display)',fontSize:14,fontWeight:500,marginBottom:14}}>
              Factura {LUNI_NUME[lunaActuala.luna]} {lunaActuala.an}
            </div>

            <label style={{display:'flex',alignItems:'center',gap:12,padding:'14px 16px',marginBottom:14,borderRadius:22,border:'1.5px dashed var(--t3)',background:'var(--t7)',cursor:citesc?'wait':'pointer'}}>
              <span style={{width:40,height:40,borderRadius:'50%',background:'var(--btn)',color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                {citesc ? <span className="rotire" style={{width:16,height:16,borderRadius:'50%',border:'2px solid rgba(255,255,255,0.4)',borderTopColor:'#fff',display:'inline-block'}} /> : <Icon name="facturi" size={18} />}
              </span>
              <span style={{flex:1}}>
                <span style={{display:'block',fontSize:14,color:'var(--t1)'}}>{citesc ? 'Citesc factura...' : 'Încarcă factura PDF de la Compania Apa'}</span>
                <span style={{display:'block',fontSize:12,color:'var(--text3)'}}>Completez automat valoarea, consumul, indexurile și numărul, aleg singur luna și o salvez în Drive.</span>
              </span>
              <input type="file" accept="application/pdf" onChange={incarcaFacturaPdf} disabled={citesc} style={{display:'none'}} />
            </label>
            <button onClick={iaFacturaDinDrive} disabled={citesc} style={{width:'100%',marginTop:-6,marginBottom:14,padding:'10px 14px',background:'rgba(255,255,255,0.7)',border:'1px solid var(--t5)',color:'var(--t1)',fontSize:13,cursor:citesc?'wait':'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:8}}>
              <Icon name="folder" size={16} />sau ia factura din Drive (folderul {(() => { let a = lunaActuala.an, l = lunaActuala.luna + 1; if (l > 12) { l = 1; a++ } return `${String(l).padStart(2,'0')}.${a}` })()})
            </button>

            {(lunaActuala.factura_pdf_path || lunaActuala.factura_drive_id) && (
              <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:12,fontSize:12}}>
                {lunaActuala.factura_pdf_path && <button onClick={() => deschidePdf(lunaActuala.factura_pdf_path)} style={{padding:'7px 12px',background:'#fff',border:'none',color:'var(--t1)',cursor:'pointer',fontSize:12}}><Icon name="facturi" size={14} style={{display:'inline-block',verticalAlign:'-3px',marginRight:5}} />Vezi factura PDF</button>}
                {lunaActuala.factura_drive_id && <a href={`https://drive.google.com/file/d/${lunaActuala.factura_drive_id}/view`} target="_blank" rel="noreferrer" style={{padding:'7px 12px',background:'#fff',borderRadius:999,color:'var(--t1)',textDecoration:'none'}}><Icon name="folder" size={14} style={{display:'inline-block',verticalAlign:'-3px',marginRight:5}} />Factura în Drive</a>}
                {lunaActuala.data_scadenta && <span style={{padding:'7px 0',color:'var(--text3)'}}>scadentă {lunaActuala.data_scadenta.split('-').reverse().join('.')}</span>}
              </div>
            )}

            {facturaCitita && (
              <div style={{padding:'10px 14px',marginBottom:12,borderRadius:16,background:'var(--warn-bg)',color:'#9a3412',fontSize:12}}>
                Datele de mai jos au fost completate din PDF și <strong>nu sunt încă salvate</strong>. Verifică-le și apasă „Salvează datele facturii”.
              </div>
            )}

            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:12}}>
              <div>
                <label style={{display:'block',fontSize:12,fontWeight:600,color:'var(--text2)',marginBottom:5}}>Valoare factura (RON)</label>
                <input type="number" step="0.01" value={form.valoare_factura}
                  onChange={e => setForm({...form, valoare_factura: e.target.value})}
                  style={{width:'100%',padding:'11px',border:'1px solid rgba(29,28,27,0.08)',background:'var(--glass)',borderRadius:16,fontSize:15,fontFamily:'var(--font)',outline:'none',fontWeight:500}}
                  placeholder="0.00"
                />
              </div>
              <div>
                <label style={{display:'block',fontSize:12,fontWeight:600,color:'var(--text2)',marginBottom:5}}>Consum facturat RAGCL (mc)</label>
                <input type="number" step="0.001" value={form.consum_facturat}
                  onChange={e => setForm({...form, consum_facturat: e.target.value})}
                  style={{width:'100%',padding:'11px',border:'1px solid rgba(29,28,27,0.08)',background:'var(--glass)',borderRadius:16,fontSize:15,fontFamily:'var(--font)',outline:'none',fontWeight:500}}
                  placeholder="0.000"
                />
              </div>
            </div>

            {pretCalculat && (
              <div style={{padding:'10px 14px',background:'var(--t7)',borderRadius:10,border:'1.5px solid var(--t5)',marginBottom:12,display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                <span style={{fontSize:12,color:'var(--text2)'}}>Pret per mc calculat:</span>
                <strong style={{color:'var(--t1)',fontSize:15}}>{pretCalculat} RON/mc</strong>
              </div>
            )}

            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:12}}>
              <div>
                <label style={labelStil}>Nr. factura</label>
                <input value={form.nr_factura} onChange={e => setForm({...form, nr_factura: e.target.value})} style={inputStil} placeholder="ex: 1234567" />
              </div>
              <div>
                <label style={labelStil}>Data facturii</label>
                <input type="date" value={form.data_factura} onChange={e => setForm({...form, data_factura: e.target.value})} style={inputStil} />
              </div>
              <div>
                <label style={labelStil}>Contor general: index vechi</label>
                <input type="number" step="1" value={form.index_general_vechi} onChange={e => setForm({...form, index_general_vechi: e.target.value})} style={inputStil} />
              </div>
              <div>
                <label style={labelStil}>Contor general: index nou</label>
                <input type="number" step="1" value={form.index_general_nou} onChange={e => setForm({...form, index_general_nou: e.target.value})} style={inputStil} />
              </div>
            </div>

            <label style={{display:'flex',alignItems:'center',gap:8,fontSize:13,fontWeight:600,color:'var(--text2)',marginBottom:12,cursor:'pointer'}}>
              <input type="checkbox" checked={form.valoare_estimata} onChange={e => setForm({...form, valoare_estimata: e.target.checked})} />
              Factura pe consum estimat (nu pe citire reala)
            </label>

            <div style={{marginBottom:12}}>
              <AlerteLuna probleme={verificaLuna({...lunaActuala, ...form, consum_facturat: numOrNull(form.consum_facturat), valoare_factura: numOrNull(form.valoare_factura), index_general_vechi: numOrNull(form.index_general_vechi), index_general_nou: numOrNull(form.index_general_nou)}, citiri)} />
              <div style={{fontSize:11,color:'var(--text3)',marginTop:6}}>
                Suma apometrelor: <strong>{fmt(citiri.reduce((s,c) => s + (Number(c.consum)||0), 0))} mc</strong> din {citiri.length} citiri
              </div>
            </div>

            <div style={{marginBottom:12}}>
              <label style={labelStil}>Folder Drive cu poze si aviz (ID sau link)</label>
              <div style={{display:'flex',gap:8}}>
                <input value={form.drive_folder_id} onChange={e => { const v = e.target.value; const m = v.match(/folders\/([\w-]+)/); setForm({...form, drive_folder_id: m ? m[1] : v}) }} style={{...inputStil,flex:1,fontSize:12}} placeholder="lipeste linkul folderului din Drive" />
                {form.drive_folder_id && <a href={driveUrl(form.drive_folder_id)} target="_blank" rel="noreferrer" style={{padding:'10px 12px',borderRadius:10,background:'var(--l7)',color:'var(--l1)',fontSize:12,fontWeight:500,textDecoration:'none',whiteSpace:'nowrap'}}><Icon name="folder" size={14} style={{display:'inline-block',verticalAlign:'-3px',marginRight:6}} />Deschide</a>}
              </div>
            </div>

            <details style={{marginBottom:12,padding:'10px 12px',background:'var(--bg)',borderRadius:10}}>
              <summary style={{fontSize:12,fontWeight:500,color:'var(--text2)',cursor:'pointer'}}>Diferente fata de calculul vechi (Corina)</summary>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginTop:10}}>
                <div>
                  <label style={labelStil}>Diferenta mc</label>
                  <input type="number" step="0.01" value={form.dif_corina_mc} onChange={e => setForm({...form, dif_corina_mc: e.target.value})} style={inputStil} />
                </div>
                <div>
                  <label style={labelStil}>Diferenta RON</label>
                  <input type="number" step="0.01" value={form.dif_corina_ron} onChange={e => setForm({...form, dif_corina_ron: e.target.value})} style={inputStil} />
                </div>
              </div>
              <textarea value={form.nota_corina} onChange={e => setForm({...form, nota_corina: e.target.value})} style={{...inputStil,marginTop:10,minHeight:50,fontSize:12,fontWeight:500,resize:'vertical'}} placeholder="Ce a calculat diferit" />
            </details>

            <div style={{marginBottom:12}}>
              <label style={{display:'block',fontSize:12,fontWeight:600,color:'var(--text2)',marginBottom:8}}>Mod repartizare pierdere</label>
              <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                {[
                  {val:'egal', label:'Egal', desc:'Impartit la toti'},
                  {val:'proportional', label:'Proportional', desc:'Dupa consum'},
                  {val:'special', label:'Anumit proprietar', desc:'Atribuire manuala'}
                ].map(opt => (
                  <button key={opt.val} onClick={() => setForm({...form, mod_repartizare: opt.val})}
                    style={{
                      flex:1, minWidth:80, padding:'9px 8px', borderRadius:10, cursor:'pointer',
                      border: `2px solid ${form.mod_repartizare === opt.val ? 'var(--t2)' : 'var(--border)'}`,
                      background: form.mod_repartizare === opt.val ? 'var(--t7)' : 'var(--glass)',
                      color: form.mod_repartizare === opt.val ? 'var(--t1)' : 'var(--text3)'
                    }}>
                    <div style={{fontSize:11,fontWeight:500}}>{opt.label}</div>
                    <div style={{fontSize:10,marginTop:2}}>{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div style={{marginBottom:14}}>
              <label style={{display:'block',fontSize:12,fontWeight:600,color:'var(--text2)',marginBottom:5}}>Note (optional)</label>
              <textarea value={form.note} onChange={e => setForm({...form, note: e.target.value})}
                style={{width:'100%',padding:'10px',border:'1px solid rgba(29,28,27,0.08)',background:'var(--glass)',borderRadius:16,fontSize:13,fontFamily:'var(--font)',outline:'none',resize:'vertical',minHeight:60}}
                placeholder="ex: Teava sparta la Ap. 3, pierdere atribuita acestuia..."
              />
            </div>

            {lunaActuala.factura_platita_la ? (
              <div style={{padding:'11px 14px',marginBottom:10,borderRadius:999,background:'var(--t7)',border:'1px solid var(--t5)',color:'var(--t1)',fontSize:13,display:'flex',alignItems:'center',gap:8}}>
                <Icon name="ok" size={16} />Factura achitata la Compania Apa pe {new Date(lunaActuala.factura_platita_la).toLocaleDateString('ro-RO')}
              </div>
            ) : Number(lunaActuala.consum_facturat) > 0 && (
              <button className="btn-cta" onClick={marcheazaFacturaPlatita} disabled={saving} style={{width:'100%',marginBottom:10,background:'var(--btn)',border:'none',color:'#fff',cursor:'pointer'}}>
                Am platit factura la Compania Apa
              </button>
            )}

            <button onClick={async () => {
              const v = !lunaActuala.validata
              const { error } = await supabase.from('luni_facturare').update({ validata: v, validata_la: v ? new Date().toISOString() : null }).eq('id', lunaActuala.id)
              if (error) { setMsg('Eroare: ' + error.message); setMsgType('error') } else { setMsg(v ? 'Luna validata: citirile sunt blocate pentru proprietari.' : 'Luna deblocata: proprietarii pot corecta citirile.'); setMsgType('success'); await loadData() }
            }} style={{width:'100%',padding:'11px',marginBottom:10,background:lunaActuala.validata ? 'var(--l7)' : 'var(--glass)',border:`1.5px solid ${lunaActuala.validata ? 'var(--l4)' : 'var(--border)'}`,borderRadius:12,color:'var(--l1)',fontSize:13,fontWeight:500,cursor:'pointer'}}>
              {lunaActuala.validata ? <><Icon name="lacat" size={16} style={{display:'inline-block',verticalAlign:'-3px',marginRight:6}} />Luna validata (apasa ca sa deblochezi citirile)</> : <><Icon name="deschis" size={16} style={{display:'inline-block',verticalAlign:'-3px',marginRight:6}} />Valideaza luna (blocheaza citirile proprietarilor)</>}
            </button>

            {(() => {
              const cuPoza = citiri.filter(c => c.poza_path)
              const salvate = cuPoza.filter(c => c.drive_file_id).length
              const toate = cuPoza.length > 0 && salvate === cuPoza.length
              const trimite = async (doarLipsa) => {
                const lista = cuPoza.filter(c => !doarLipsa || !c.drive_file_id)
                if (!lista.length) return
                const eticheta = c => `Ap. ${c.apartamente?.numar ?? c.apartament_id}${c.apartamente?.proprietar_nume ? ' ' + c.apartamente.proprietar_nume.split(' ')[0] : ''}`
                setMsg('')
                let ok = 0, err = ''
                for (const [i, c] of lista.entries()) {
                  setDriveProgres({ gata: i, total: lista.length, acum: eticheta(c) })
                  const r = await fetch('/api/drive-upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ luna_id: lunaActuala.id, apartament_id: c.apartament_id }) })
                  const j = await r.json().catch(() => ({}))
                  if (j.ok) ok++; else err = `${eticheta(c)}: ${j.error || r.statusText}`
                }
                setDriveProgres(null)
                if (ok < lista.length) { setMsg(`${ok} din ${lista.length} poze salvate. Eroare: ${err}`); setMsgType('error') }
                await loadData()
              }
              if (!cuPoza.length) return null
              if (driveProgres) return (
                <div style={{width:'100%',padding:'12px 16px',marginBottom:10,borderRadius:999,background:'var(--glass)',border:'1.5px solid var(--border)',color:'var(--text2)',fontSize:13,display:'flex',alignItems:'center',gap:10}}>
                  <span className="rotire" style={{width:16,height:16,borderRadius:'50%',border:'2px solid var(--t4)',borderTopColor:'var(--t1)',display:'inline-block'}} />
                  Se salvează în Drive {driveProgres.gata + 1}/{driveProgres.total}: {driveProgres.acum}
                </div>
              )
              if (toate) return (
                <div style={{width:'100%',padding:'11px 16px',marginBottom:10,borderRadius:999,background:'var(--t7)',border:'1px solid var(--t5)',color:'var(--t1)',fontSize:13,display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
                  <Icon name="ok" size={16} />Poze salvate în Drive ({salvate}/{cuPoza.length})
                  {lunaActuala.drive_folder_id && <a href={`https://drive.google.com/drive/folders/${lunaActuala.drive_folder_id}`} target="_blank" rel="noreferrer" style={{marginLeft:'auto',color:'var(--t1)',fontSize:12}}>Deschide folderul</a>}
                </div>
              )
              return (
                <button onClick={() => trimite(true)} style={{width:'100%',padding:'11px',marginBottom:10,background:'var(--glass)',border:'1.5px solid var(--border)',borderRadius:12,color:'var(--text2)',fontSize:13,fontWeight:500,cursor:'pointer'}}>
                  <Icon name="folder" size={16} style={{display:'inline-block',verticalAlign:'-3px',marginRight:6}} />
                  {salvate ? `Trimite în Drive pozele lipsă (${cuPoza.length - salvate} din ${cuPoza.length})` : `Trimite pozele lunii în Drive (${cuPoza.length})`}
                </button>
              )
            })()}

            <button className="btn-cta" onClick={salveazaFactura} disabled={saving} style={{
              width:'100%',padding:'13px',
              background:'var(--btn)',
              border:'none',borderRadius:12,color:'#fff',fontSize:14,fontWeight:600,cursor:'pointer'
            }}>
              {saving ? 'Se salvează...' : lunaActuala?.factura_platita_la ? 'Salvează modificările (luna e închisă)' : 'Salvează datele facturii'}
            </button>
          </div>
        )}

        <div style={{background:'var(--card)',backdropFilter:'blur(20px)',WebkitBackdropFilter:'blur(20px)',borderRadius:'var(--r)',padding:'16px',boxShadow:'var(--shadow)',border:'1px solid var(--border)'}}>
          <div style={{fontFamily:'var(--font-display)',fontSize:14,fontWeight:500,marginBottom:12}}>Istoric facturi</div>
          <div style={{display:'flex',flexDirection:'column',gap:6}}>
            {luni.map(luna => {
              const sel = lunaActuala?.id === luna.id
              return (
              <div key={luna.id} onClick={() => { selecteaza(luna); window.scrollTo(0,0) }}
                style={{
                  display:'flex', alignItems:'center', gap:10, padding:'11px 14px',
                  background: sel ? 'var(--btn)' : 'var(--bg)',
                  borderRadius:'var(--r-sm)', cursor:'pointer',
                  boxShadow: sel ? '0 8px 22px rgba(11,37,69,0.28)' : 'none',
                  border: `1px solid ${sel ? 'var(--btn)' : 'transparent'}`
                }}>
                <div style={{flex:1}}>
                  <div style={{fontSize:13,fontWeight:500,color: sel ? '#fff' : 'var(--text)'}}>{LUNI_NUME[luna.luna]} {luna.an}{luna.valoare_estimata ? ' · estimat' : ''}{luna.dif_corina_ron ? ` · dif. ${fmt(luna.dif_corina_ron)} RON` : ''}</div>
                  <div style={{fontSize:11,color: sel ? 'rgba(255,255,255,0.7)' : 'var(--text3)'}}>{luna.consum_facturat} mc · {luna.pret_per_mc?.toFixed(2)} RON/mc</div>
                </div>
                <div style={{textAlign:'right'}}>
                  <div style={{fontSize:13,fontWeight:600,color: sel ? '#fff' : 'var(--l2)'}}>{luna.valoare_factura?.toFixed(2)} RON</div>
                  <div style={{fontSize:10,color: sel ? 'rgba(255,255,255,0.7)' : 'var(--text3)',textTransform:'capitalize'}}>{sel ? 'selectată' : luna.mod_repartizare}</div>
                </div>
                {sel && <span style={{width:24,height:24,borderRadius:'50%',background:'var(--t3)',color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}><Icon name="check" size={14} stroke={2.2} /></span>}
              </div>
            )})}
          </div>
        </div>

      </div>

      <div style={{position:'fixed',bottom:0,left:0,right:0,background:'var(--glass)',backdropFilter:'blur(24px)',WebkitBackdropFilter:'blur(24px)',borderTop:'1px solid rgba(255,255,255,0.8)',display:'flex',justifyContent:'space-around',padding:'8px 0 20px',zIndex:100}}>
        {[{icon:'dashboard',label:'Dashboard',href:'/dashboard'},{icon:'citiri',label:'Citiri',href:'/dashboard/citiri'},{icon:'plati',label:'Plati',href:'/dashboard/plati'},{icon:'grafice',label:'Grafice',href:'/dashboard/grafice'},{icon:'setari',label:'Setari',href:'/dashboard/setari'}].map(item => (
          <a key={item.href} href={item.href} style={{display:'flex',flexDirection:'column',alignItems:'center',gap:3,textDecoration:'none',minWidth:56}}>
            <span style={{fontSize:20}}>{item.icon}</span>
            <span style={{fontSize:10,fontWeight:500,color:'var(--text3)'}}>{item.label}</span>
          </a>
        ))}
      </div>
    </div>
  )
}
