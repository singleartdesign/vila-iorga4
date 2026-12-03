// Citeste textul unei facturi Compania Apa Brasov
const dataISO = s => { const [z, l, a] = s.split('.'); return `${a}-${l}-${z}` }

export function citesteFactura(text) {
  const t = text.replace(/\r/g, '')
  const g = (re) => { const m = t.match(re); return m || null }
  const nr = g(/Seria\s+(\S+)\s+nr\.\s*(\d+)/i)
  const total = g(/Total factura curenta\s+([\d.,]+)/i) || g(/([\d.,]+)\s*TOTAL DE PLATA/i) || g(/TOTAL DE PLATA:\s*([\d.,]+)/i)
  const idx = g(/Index nou:\s*([\d.,]+)\s*-\s*Index\s*vechi:\s*([\d.,]+)/i)
  const per = g(/Perioada consum\s+(\d{2}\.\d{2}\.\d{4})\s*-\s*(\d{2}\.\d{2}\.\d{4})/i)
  const cod = g(/(\d{6,})\s*Cod factura:/i) || g(/Cod factura:\s*(\d{6,})/i)
  const tip = g(/Tip citire:\s*(\S+)/i)
  const num = s => s == null ? null : parseFloat(String(s).replace(',', '.'))

  // primele doua date din factura (in afara perioadei): data facturii si scadenta
  const date = [...t.matchAll(/\b(\d{2}\.\d{2}\.\d{4})\b/g)].map(m => m[1]).filter(d => !per || (d !== per[1] && d !== per[2]))
  const indexNou = idx ? num(idx[1]) : null, indexVechi = idx ? num(idx[2]) : null
  let consum = indexNou != null && indexVechi != null ? +(indexNou - indexVechi).toFixed(3) : null
  if (consum == null) { const m = g(/Apa rece[\s\S]{0,80}?([\d.]+)\s*\n?\s*MC/i); if (m) consum = num(m[1]) }

  return {
    nr_factura: nr ? `${nr[1]} ${nr[2]}` : null,
    cod_factura: cod ? cod[1] : null,
    valoare_factura: total ? num(total[1]) : null,
    consum_facturat: consum,
    index_general_vechi: indexVechi,
    index_general_nou: indexNou,
    perioada_start: per ? dataISO(per[1]) : null,
    perioada_end: per ? dataISO(per[2]) : null,
    data_factura: date[0] ? dataISO(date[0]) : null,
    data_scadenta: date[1] ? dataISO(date[1]) : null,
    valoare_estimata: tip ? !/^citire/i.test(tip[1]) : false,
  }
}

