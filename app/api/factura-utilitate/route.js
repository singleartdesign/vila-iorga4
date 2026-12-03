import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { extractText, getDocumentProxy } from 'unpdf'
import { citesteFacturaUtilitate } from '@/lib/facturaUtilitate'

export const maxDuration = 60

// Citeste o factura PDF de gaz / curent pentru un contor personal si o pastreaza in aplicatie
export async function POST(request) {
  const cookieStore = await cookies()
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
  })
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ ok: false, error: 'neautentificat' }, { status: 401 })

  const fd = await request.formData()
  const fisier = fd.get('fisier'), contorId = Number(fd.get('contor_id'))
  if (!fisier || typeof fisier === 'string') return Response.json({ ok: false, error: 'lipseste fisierul' }, { status: 400 })
  const { data: c } = await supabase.from('contoare_personale').select('id').eq('id', contorId).single()
  if (!c) return Response.json({ ok: false, error: 'contor inexistent' }, { status: 404 })
  const buf = Buffer.from(await fisier.arrayBuffer())

  let date
  try {
    const pdf = await getDocumentProxy(new Uint8Array(buf))
    const { text } = await extractText(pdf, { mergePages: true })
    date = citesteFacturaUtilitate(text)
  } catch {
    return Response.json({ ok: false, error: 'Nu am putut citi PDF-ul.' }, { status: 422 })
  }

  const cale = `${user.id}/contor-${contorId}/facturi/${Date.now()}.pdf`
  const up = await supabase.storage.from('personal').upload(cale, buf, { contentType: 'application/pdf' })
  return Response.json({ ok: true, date, fisier_path: up.error ? null : cale, gasit: !!date.valoare })
}
