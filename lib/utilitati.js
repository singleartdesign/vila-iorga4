// Contoare personale (gaz, electricitate, apa, altele): constante si calcule comune
export const TIPURI = {
  // zec = zecimalele indexului, ca pe cadranul contorului (curentul nu are zecimale)
  gaz: { nume: 'Gaz', unitate: 'mc', culoare: '#e08a3c', icon: 'flacara', zec: 3, zecConsum: 2 },
  electricitate: { nume: 'Electricitate', unitate: 'kWh', culoare: '#1fa36b', icon: 'fulger', zec: 0, zecConsum: 0 },
  apa: { nume: 'Apă', unitate: 'mc', culoare: '#1a9fb0', icon: 'picatura', zec: 3, zecConsum: 2 },
  altul: { nume: 'Altul', unitate: '', culoare: '#7a5cc4', icon: 'citiri', zec: 2, zecConsum: 2 },
}

// folderul Iorga 4 din Drive (singleart@gmail.com): Apa, Gaz, Electricitate
export const DRIVE_IORGA_ID = '1OSBfNkNFneNBMsWXiEDI04LUCoPGdg4e'

export const fara = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[șş]/g, 's').replace(/[țţ]/g, 't').replace(/[ȘŞ]/g, 'S').replace(/[ȚŢ]/g, 'T')

export function fmtNr(x, d = 2) {
  const n = Number(x)
  if (x === null || x === undefined || x === '' || isNaN(n)) return '-'
  return n.toLocaleString('ro-RO', { minimumFractionDigits: d, maximumFractionDigits: d })
}

export function fmtData(d) {
  if (!d) return '-'
  const [a, l, z] = String(d).slice(0, 10).split('-')
  return `${z}.${l}.${a}`
}

// citiri sortate crescator dupa data -> intervale de consum intre doua citiri consecutive
export function intervale(citiri) {
  const s = [...(citiri || [])].sort((a, b) => a.data.localeCompare(b.data) || a.id - b.id)
  const out = []
  for (let i = 1; i < s.length; i++) {
    const zile = Math.max(1, Math.round((new Date(s[i].data) - new Date(s[i - 1].data)) / 86400000))
    const consum = Number(s[i].index_valoare) - Number(s[i - 1].index_valoare)
    out.push({ de_la: s[i - 1].data, pana_la: s[i].data, zile, consum, pe_zi: consum / zile, citire: s[i] })
  }
  return out
}

// consum estimat pe luni calendaristice, impartind fiecare interval proportional pe zile
export function consumPeLuni(citiri) {
  const luni = {}
  for (const iv of intervale(citiri)) {
    if (iv.consum < 0) continue
    const start = new Date(iv.de_la + 'T00:00:00Z')
    for (let z = 0; z < iv.zile; z++) {
      const d = new Date(start.getTime() + z * 86400000)
      const k = d.toISOString().slice(0, 7)
      luni[k] = (luni[k] || 0) + iv.pe_zi
    }
  }
  return luni
}

// Fereastra de transmitere a autocitirii (din ultima factura). Daca a trecut, o mutam lunar inainte (estimat).
const zi = d => new Date(d + 'T00:00:00')
export function termenCitire(c, astazi = new Date()) {
  if (!c?.autocitire_start || !c?.autocitire_end) return null
  const azi0 = new Date(astazi.getFullYear(), astazi.getMonth(), astazi.getDate())
  let s = zi(String(c.autocitire_start).slice(0, 10)), e = zi(String(c.autocitire_end).slice(0, 10)), estimat = false
  for (let i = 0; e < azi0 && i < 24; i++) {
    s = new Date(s.getFullYear(), s.getMonth() + 1, s.getDate())
    e = new Date(e.getFullYear(), e.getMonth() + 1, e.getDate())
    estimat = true
  }
  const zile = (a, b) => Math.round((b - a) / 86400000)
  const deschis = azi0 >= s
  const f = d => `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`
  return {
    start: s, end: e, estimat, deschis,
    zile: deschis ? zile(azi0, e) : zile(azi0, s),
    interval: `${f(s)} - ${f(e)}.${e.getFullYear()}`,
    text: deschis
      ? (zile(azi0, e) === 0 ? 'azi e ultima zi' : `deschis acum, mai ai ${zile(azi0, e)} ${zile(azi0, e) === 1 ? 'zi' : 'zile'}`)
      : (zile(azi0, s) === 1 ? 'începe mâine' : `începe în ${zile(azi0, s)} zile`),
    urgent: deschis || zile(azi0, s) <= 3,
  }
}

// Aplicatiile furnizorilor pentru transmiterea indexului. Pe iPhone linkul App Store arata butonul „Deschide” daca aplicatia e instalata.
const APLICATII = [
  { re: /engie/i, nume: 'MyENGIE', ios: 'https://apps.apple.com/ro/app/myengie/id1002369669', web: 'https://www.engie.ro/myengie/' },
  { re: /electrica/i, nume: 'MyElectrica', ios: 'https://apps.apple.com/ro/app/myelectrica/id1231023480', web: 'https://myelectrica.ro' },
]
export function aplicatieFurnizor(furnizor) {
  return APLICATII.find(a => a.re.test(furnizor || '')) || null
}
