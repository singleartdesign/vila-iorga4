// Contoare personale (gaz, electricitate, apa, altele): constante si calcule comune
export const TIPURI = {
  gaz: { nume: 'Gaz', unitate: 'mc', culoare: '#e08a3c', icon: 'flacara' },
  electricitate: { nume: 'Electricitate', unitate: 'kWh', culoare: '#1fa36b', icon: 'fulger' },
  apa: { nume: 'Apă', unitate: 'mc', culoare: '#1a9fb0', icon: 'picatura' },
  altul: { nume: 'Altul', unitate: '', culoare: '#7a5cc4', icon: 'citiri' },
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
