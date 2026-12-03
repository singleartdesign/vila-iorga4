import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { extractText, getDocumentProxy } from 'unpdf'
import { citesteFactura } from '@/lib/facturaApa'

export const maxDuration = 60

// Citeste factura PDF de la Compania Apa Brasov, extrage datele, o pastreaza in aplicatie si o salveaza in Drive.
// Factura apartine lunii de consum = luna in care se termina "Perioada consum".
export async function POST(request) {
  const cookieStore = await cookies()
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
  })
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ ok: false, error: 'neautentificat' }, { status: 401 })
  const { data: prof } = await supabase.from('profiles').select('rol').eq('id', user.id).single()
  if (!['administrator', 'manager'].includes(prof?.rol)) return Response.json({ ok: false, error: 'doar administratorul' }, { status: 403 })

  const url = process.env.DRIVE_SCRIPT_URL, secret = process.env.DRIVE_SCRIPT_SECRET
  let buf, dinDrive = null
  const ct = request.headers.get('content-type') || ''
  if (ct.includes('application/json')) {
    // ia factura direct din folderul lunii din Drive
    const { luna_id } = await request.json()
    const { data: lc } = await supabase.from('luni_facturare').select('an, luna').eq('id', luna_id).single()
    if (!lc) return Response.json({ ok: false, error: 'luna inexistenta' }, { status: 404 })
    if (!url || !secret) return Response.json({ ok: false, error: 'Salvarea in Drive nu e configurata' }, { status: 501 })
    let fa = lc.an, fl = lc.luna + 1
    if (fl > 12) { fl = 1; fa++ }
    const folder = `${String(fl).padStart(2, '0')}.${fa}`
    let rez
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', body: JSON.stringify({ secret, actiune: 'cauta_pdf', an_folder: fa, folder }) })
      rez = await r.json()
    } catch (e) { rez = { ok: false, error: String(e) } }
    if (!rez.ok) return Response.json({ ok: false, error: rez.error === 'secret gresit' ? rez.error : (rez.error || 'Nu am putut citi din Drive') + (rez.error && rez.error.includes('folderul') ? '' : '. Daca scriptul Google nu a fost actualizat, trebuie publicata versiunea noua.') }, { status: 404 })
    buf = Buffer.from(rez.data, 'base64')
    dinDrive = { fileId: rez.fileId, nume: rez.nume }
  } else {
    const fd = await request.formData()
    const fisier = fd.get('fisier')
    if (!fisier || typeof fisier === 'string') return Response.json({ ok: false, error: 'lipseste fisierul' }, { status: 400 })
    buf = Buffer.from(await fisier.arrayBuffer())
  }

  let date
  try {
    const pdf = await getDocumentProxy(new Uint8Array(buf))
    const { text } = await extractText(pdf, { mergePages: true })
    date = citesteFactura(text)
  } catch (e) {
    return Response.json({ ok: false, error: 'Nu am putut citi PDF-ul. E factura de la Compania Apa, in format PDF?' }, { status: 422 })
  }
  if (!date.valoare_factura || !date.perioada_end) {
    return Response.json({ ok: false, error: 'Nu am gasit valoarea sau perioada in PDF. Completeaza datele de mana.', date }, { status: 422 })
  }

  // luna de consum = luna in care se termina perioada facturata
  const [an, luna] = date.perioada_end.split('-').map(Number)
  let { data: l } = await supabase.from('luni_facturare').select('id, an, luna').eq('an', an).eq('luna', luna).maybeSingle()
  if (!l) return Response.json({ ok: false, error: `Factura e pentru consumul din ${String(luna).padStart(2, '0')}.${an}, dar luna aceasta nu exista in aplicatie.`, date }, { status: 404 })

  // pastreaza PDF-ul in aplicatie
  const cale = `facturi/${an}-${String(luna).padStart(2, '0')}-${date.cod_factura || Date.now()}.pdf`
  const up = await supabase.storage.from('citiri-poze').upload(cale, buf, { contentType: 'application/pdf', upsert: true })
  const factura_pdf_path = up.error ? null : cale

  // salveaza in Drive, in folderul lunii facturii (luna consumului + 1)
  let drive = dinDrive ? { ok: true, fileId: dinDrive.fileId } : { ok: false, error: 'Salvarea in Drive nu e configurata' }
  if (!dinDrive && url && secret) {
    let fa = an, fl = luna + 1
    if (fl > 12) { fl = 1; fa++ }
    const folder = `${String(fl).padStart(2, '0')}.${fa}`
    const nume = `Factura apa ${folder} - ${date.cod_factura || date.nr_factura || 'fara cod'}.pdf`
    try {
      const r = await fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow',
        body: JSON.stringify({ secret, an_folder: fa, folder, nume, mimeType: 'application/pdf', data: buf.toString('base64') }),
      })
      drive = await r.json()
    } catch (e) { drive = { ok: false, error: String(e) } }
    if (!drive.ok) console.error('factura-apa: Drive esuat', drive.error)
  }

  await supabase.from('luni_facturare').update({
    ...(factura_pdf_path ? { factura_pdf_path } : {}),
    ...(drive.ok ? { factura_drive_id: drive.fileId, ...(drive.folderId ? { drive_folder_id: drive.folderId } : {}) } : {}),
    data_scadenta: date.data_scadenta,
  }).eq('id', l.id)

  return Response.json({ ok: true, luna_id: l.id, date, drive_ok: !!drive.ok, drive_error: drive.ok ? null : drive.error, din_drive: dinDrive?.nume || null })
}
