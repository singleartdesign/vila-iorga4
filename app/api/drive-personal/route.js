import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { TIPURI, DRIVE_IORGA_ID, fara } from '@/lib/utilitati'

export const maxDuration = 60

// Salveaza in Drive poza unei citiri sau fisierul unei facturi de la contoarele personale.
// Structura: Iorga 4 / <folderul contorului, ex. Gaz> / Citiri|Facturi / AAAA / AAAA-LL-ZZ Citire|Factura ...
// Folderul contorului e drive_folder_id; la un contor nou se creeaza Iorga 4 / <Tip - Nume>.
export async function POST(request) {
  const url = process.env.DRIVE_SCRIPT_URL, secret = process.env.DRIVE_SCRIPT_SECRET
  if (!url || !secret) return Response.json({ ok: false, error: 'Salvarea in Drive nu e configurata' }, { status: 501 })

  const cookieStore = await cookies()
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
  })
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ ok: false, error: 'neautentificat' }, { status: 401 })

  const { tip, id } = await request.json()

  // la contor nou: creeaza folderele <Tip - Nume>/Citiri si /Facturi in Drive
  if (tip === 'init') {
    const { data: c } = await supabase.from('contoare_personale').select('*').eq('id', id).single()
    if (!c) return Response.json({ ok: false, error: 'contor inexistent' }, { status: 404 })
    if (c.drive_folder_id) return Response.json({ ok: true, folderId: c.drive_folder_id })
    const tipNume = TIPURI[c.tip]?.nume || 'Altul'
    const folderContor = fara(`${tipNume} - ${c.nume}`).replace(/[\/\\]/g, '-')
    const trimite = async (cale, nume, text) => {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow',
        body: JSON.stringify({ secret, radacina_id: DRIVE_IORGA_ID, cale, nume, mimeType: 'text/plain', data: Buffer.from(text).toString('base64') }) })
      return r.json().catch(() => ({ ok: false }))
    }
    const rad = await trimite([folderContor], 'Despre acest folder.txt', `${c.nume} (${tipNume})\nCitiri: poze cu contorul, salvate automat din aplicatie.\nFacturi: facturile PDF. Pune aici facturile si incarca-le in aplicatie la Contoarele mele.`)
    await trimite([folderContor, 'Citiri'], 'Citiri - pozele contorului.txt', 'Pozele citirilor, pe ani.')
    await trimite([folderContor, 'Facturi'], 'Facturi - pune aici PDF-urile.txt', 'Facturile PDF, pe ani.')
    if (rad.ok && rad.folderId) await supabase.from('contoare_personale').update({ drive_folder_id: rad.folderId }).eq('id', id)
    return Response.json(rad, { status: rad.ok ? 200 : 502 })
  }
  const tabel = tip === 'factura' ? 'contoare_facturi' : 'contoare_citiri'
  const { data: r } = await supabase.from(tabel).select('*, contoare_personale(tip, nume, unitate, drive_folder_id)').eq('id', id).single()
  const cale = tip === 'factura' ? r?.fisier_path : r?.poza_path
  if (!r || !cale) return Response.json({ ok: false, error: 'fara fisier' }, { status: 404 })

  const { data: blob, error } = await supabase.storage.from('personal').download(cale)
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 })

  const c = r.contoare_personale
  const tipNume = TIPURI[c.tip]?.nume || 'Altul'
  const data = String(tip === 'factura' ? r.data_factura : r.data).slice(0, 10)
  const ext = (cale.split('.').pop() || 'jpg').toLowerCase()
  const detaliu = tip === 'factura'
    ? `Factura ${fara(tipNume)}${r.nr_factura ? ' ' + fara(r.nr_factura) : ''}`
    : `Citire ${fara(tipNume)} ${String(r.index_valoare).replace('.', ',')}`
  const nume = `${data} ${detaliu}.${ext}`.replace(/[\/\\:*?"<>|]/g, '-')
  const folderContor = fara(`${tipNume} - ${c.nume}`).replace(/[\/\\]/g, '-')

  const sub = [tip === 'factura' ? 'Facturi' : 'Citiri', data.slice(0, 4)]
  const radacina = c.drive_folder_id || DRIVE_IORGA_ID
  const caleDrive = c.drive_folder_id ? sub : [folderContor, ...sub]

  const buf = Buffer.from(await blob.arrayBuffer())
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ secret, radacina_id: radacina, cale: caleDrive, nume, mimeType: blob.type || 'application/octet-stream', data: buf.toString('base64') }),
    redirect: 'follow',
  })
  let rez
  try { rez = await resp.json() } catch { rez = { ok: false, error: 'raspuns invalid de la Google' } }
  if (rez.ok && rez.fileId) await supabase.from(tabel).update({ drive_file_id: rez.fileId }).eq('id', id)
  return Response.json(rez, { status: rez.ok ? 200 : 502 })
}
