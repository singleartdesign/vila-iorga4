import { createClient } from '@supabase/supabase-js'
import { TIPURI, fmtNr, aplicatieFurnizor } from '@/lib/utilitati'

export const dynamic = 'force-dynamic'

// Calendar la care te abonezi din iPhone (iCloud), Google sau Outlook: perioadele de transmitere a indexului.
// Adresa contine un cod secret personal (profiles.cal_token); se actualizeaza singur cand urci o factura noua.
const esc = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
const zi = d => d.toISOString().slice(0, 10).replace(/-/g, '')
const plusZile = (d, n) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + n))
const plusLuni = (d, n) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, d.getUTCDate()))
const fold = l => { const out = []; let s = l; while (s.length > 72) { out.push(s.slice(0, 72)); s = ' ' + s.slice(72) } out.push(s); return out.join('\r\n') }

export async function GET(request) {
  const t = new URL(request.url).searchParams.get('t') || ''
  if (!/^[0-9a-f-]{36}$/i.test(t)) return new Response('lipseste codul', { status: 400 })
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } })
  const { data, error } = await sb.rpc('calendar_citiri', { p_token: t })
  if (error) return new Response('eroare', { status: 500 })

  const azi = new Date(); const azi0 = new Date(Date.UTC(azi.getUTCFullYear(), azi.getUTCMonth(), azi.getUTCDate()))
  const stamp = azi.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vila Iorga 4//Citiri contoare//RO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:Citiri contoare Iorga 4', 'X-WR-TIMEZONE:Europe/Bucharest', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H']

  for (const c of data || []) {
    const info = TIPURI[c.tip] || TIPURI.altul
    const app = aplicatieFurnizor(c.furnizor)
    const s0 = new Date(c.autocitire_start + 'T00:00:00Z'), e0 = new Date(c.autocitire_end + 'T00:00:00Z')
    // fereastra din factura + urmatoarele luni (estimate), pana la ~12 luni de azi
    for (let k = 0; k < 40; k++) {
      const s = plusLuni(s0, k), e = plusLuni(e0, k)
      if (plusZile(e, 30) < azi0 && k > 0) continue
      if (s > plusLuni(azi0, 12)) break
      if (e < plusLuni(azi0, -2)) continue
      const estimat = k > 0
      const zile = Math.round((e - s) / 86400000) + 1
      const titlu = `Citire ${info.nume.toLowerCase()}: ${c.nume}${estimat ? ' (estimat)' : ''}`
      const desc = [
        `Transmite indexul ${estimat ? 'în perioada estimată (aceeași ca pe ultima factură, luna următoare)' : 'în perioada de pe factură'}.`,
        app ? `Aplicația: ${app.nume}` : null,
        c.cod_autocitire ? `Cod autocitire: ${c.cod_autocitire}` : null,
        c.tel_autocitire ? `Telefon autocitire: ${c.tel_autocitire}` : null,
        c.ultima_data ? `Ultima citire în aplicație: ${fmtNr(c.ultima_valoare, info.zec)} ${c.unitate || info.unitate} (${String(c.ultima_data).split('-').reverse().join('.')})` : null,
        'Istoric: https://iorga4.vercel.app/dashboard/utilitati',
      ].filter(Boolean).join('\n')
      L.push('BEGIN:VEVENT', `UID:contor-${c.id}-${zi(s).slice(0, 6)}@iorga4.vercel.app`, `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${zi(s)}`, `DTEND;VALUE=DATE:${zi(plusZile(e, 1))}`,
        fold(`SUMMARY:${esc(titlu)}`), fold(`DESCRIPTION:${esc(desc)}`), 'TRANSP:TRANSPARENT',
        'BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${esc(titlu)}`), 'TRIGGER:-PT15H', 'END:VALARM',
        'BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${esc('Ultima zi: ' + titlu)}`), `TRIGGER:PT${(zile - 1) * 24 + 10}H`, 'END:VALARM',
        'END:VEVENT')
    }
  }
  L.push('END:VCALENDAR')
  return new Response(L.join('\r\n') + '\r\n', { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="citiri-iorga4.ics"', 'Cache-Control': 'no-store' } })
}
