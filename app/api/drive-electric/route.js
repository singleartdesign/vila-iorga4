import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export const maxDuration = 60
const FOLDER_ELECTRIC = '1HYWzX8WDc6WYkm6kH8tLchyNaOHMEEUc' // Iorga 4 / Electric comun (casa scarii)

// Salveaza in Drive poza contorului comun: Electric comun / AAAA / Electric comun AAAA-LL (index).jpg
export async function POST(request) {
  const url = process.env.DRIVE_SCRIPT_URL, secret = process.env.DRIVE_SCRIPT_SECRET
  if (!url || !secret) return Response.json({ ok: false, error: 'Salvarea in Drive nu e configurata' }, { status: 501 })
  const cookieStore = await cookies()
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
  })
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ ok: false, error: 'neautentificat' }, { status: 401 })

  const { id } = await request.json()
  const { data: r } = await supabase.from('electric_comun').select('*').eq('id', id).single()
  if (!r?.poza_path) return Response.json({ ok: false, error: 'fara poza' }, { status: 404 })
  const { data: blob, error } = await supabase.storage.from('citiri-poze').download(r.poza_path)
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 })

  const ext = (r.poza_path.split('.').pop() || 'jpg').toLowerCase()
  const nume = `Electric comun ${r.an}-${String(r.luna).padStart(2, '0')} (index ${String(r.index_nou).replace('.', ',')}).${ext}`
  const buf = Buffer.from(await blob.arrayBuffer())
  const resp = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow',
    body: JSON.stringify({ secret, radacina_id: FOLDER_ELECTRIC, cale: [String(r.an)], nume, mimeType: blob.type || 'image/jpeg', data: buf.toString('base64') }),
  })
  let rez
  try { rez = await resp.json() } catch { rez = { ok: false, error: 'raspuns invalid de la Google' } }
  if (rez.ok && rez.fileId) await supabase.from('electric_comun').update({ drive_file_id: rez.fileId }).eq('id', id)
  return Response.json(rez, { status: rez.ok ? 200 : 502 })
}
