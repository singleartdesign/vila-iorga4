import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { TIPURI, DRIVE_UTILITATI_ID, fara } from '@/lib/utilitati'

export const maxDuration = 60

// Salveaza in Drive poza unei citiri sau fisierul unei facturi de la contoarele personale.
// Structura: Utilitati / <Tip> - <Nume contor> / AAAA / AAAA-LL-ZZ Citire|Factura ...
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
  const tabel = tip === 'factura' ? 'contoare_facturi' : 'contoare_citiri'
  const { data: r } = await supabase.from(tabel).select('*, contoare_personale(tip, nume, unitate)').eq('id', id).single()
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

  const buf = Buffer.from(await blob.arrayBuffer())
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ secret, radacina_id: DRIVE_UTILITATI_ID, cale: [folderContor, data.slice(0, 4)], nume, mimeType: blob.type || 'application/octet-stream', data: buf.toString('base64') }),
    redirect: 'follow',
  })
  let rez
  try { rez = await resp.json() } catch { rez = { ok: false, error: 'raspuns invalid de la Google' } }
  if (rez.ok && rez.fileId) await supabase.from(tabel).update({ drive_file_id: rez.fileId }).eq('id', id)
  return Response.json(rez, { status: rez.ok ? 200 : 502 })
}
