// Citeste textul unei facturi de gaz / energie electrica (testat pe ENGIE; pentru alti furnizori ia ce gaseste)
const ro = s => { if (s == null) return null; const n = parseFloat(String(s).replace(/\./g, '').replace(',', '.')); return isNaN(n) ? null : n }
const iso = s => { if (!s) return null; const [z, l, a] = s.split('.'); return `${a}-${l}-${z}` }
const D = '(\\d{2}\\.\\d{2}\\.\\d{4})'

export function citesteFacturaUtilitate(text) {
  const t = text.replace(/\r/g, '')
  const g = re => t.match(re)

  const furnizori = [['ENGIE', /ENGIE/], ['E.ON', /E\.ON/], ['Electrica Furnizare', /Electrica/i], ['Hidroelectrica', /Hidroelectrica/i], ['PPC', /\bPPC\b/], ['Enel', /\bEnel\b/i], ['CEZ', /\bCEZ\b/], ['Premier Energy', /Premier Energy/i]]
  const furnizor = (furnizori.find(([, re]) => re.test(t)) || [null])[0]
  const tip = /Gaze naturale|gaz/i.test(t) && !/energie electric/i.test(t) ? 'gaz' : /energie electric|kWh activ/i.test(t) ? 'electricitate' : null

  const nr = g(/Seria\s+(\S+)\s+nr\.?\s*(\d+)/i) || g(/factura nr\.?\s*(\d+)/i)
  const data = g(new RegExp('Data (?:facturii|emiterii):?\\s*' + D, 'i'))
  const per = g(new RegExp('Perioada de facturare:?\\s*' + D + '\\s*-\\s*' + D, 'i'))
  const curenta = g(/Factura curent[ăa]:?\s*([\d.]*\d,\d{2})\s*LEI/i) || g(/TOTAL FACTUR[ĂA] CURENT[ĂA]:?[\s\S]{0,40}?\s([\d.]*\d,\d{2})\s*(?:\n|$)/i)
  const totalPlata = g(/TOTAL DE PLAT[ĂA][^\n]*\n[^\n]*?([\d.]*\d,\d{2})\s*LEI/i)
  const scad = g(new RegExp('DATA SCADENT[ĂA][\\s\\S]{0,80}?' + D, 'i')) || g(new RegExp('scaden[tț][ăa]:?\\s*' + D, 'i'))
  const codClient = g(/Cod client:?\s*(\d{6,})/i)
  const clc = g(/Cod loc consum\s*\(CLC\):?\s*(\S+)/i) || g(/\bPOD:?\s*(RO\S+)/i) || g(/Cod loc (?:de )?consum:?\s*(\S+)/i)

  // randul cu seria contorului, perioada, index vechi, index nou, consum
  const rand = g(new RegExp('\\n(\\S+)\\s+' + D + '\\s*-\\s*' + D + '\\s+([\\d.,]+)\\s*(?:\\([^)]*\\))?\\s+([\\d.,]+)\\s*(?:\\([^)]*\\))?\\s+([\\d.,]+)'))
  const kwh = g(/CONSUM GAZE NATURALE \(kWh\)[^\n]*\n\s*([\d.,]+)/i) || g(/Consum\s*\(kWh\)\s*\n?\s*([\d.,]+)/i)

  const auto = g(new RegExp('Interval (?:de timp )?transmitere(?: index autocitit| autocitire)?:?\\s*' + D + '\\s*-\\s*' + D, 'i'))
  const codAuto = g(/Cod autocitire:?\s*(\d+)/i)
  const telAuto = g(/Tel(?:efon|\.)?\s*(?:pentru comunicare index autocitit|autocitire):?\s*(0[\d ]{8,13}\d)/i)

  return {
    furnizor, tip,
    autocitire_start: auto ? iso(auto[1]) : null,
    autocitire_end: auto ? iso(auto[2]) : null,
    cod_autocitire: codAuto ? codAuto[1] : null,
    tel_autocitire: telAuto ? telAuto[1].trim() : null,
    nr_factura: nr ? (nr[2] ? `${nr[1]} ${nr[2]}` : nr[1]) : null,
    data_factura: data ? iso(data[1]) : null,
    perioada_start: per ? iso(per[1]) : null,
    perioada_end: per ? iso(per[2]) : null,
    valoare: curenta ? ro(curenta[1]) : null,
    total_de_plata: totalPlata ? ro(totalPlata[1]) : null,
    scadenta: scad ? iso(scad[1]) : null,
    cod_client: codClient ? codClient[1] : null,
    cod_loc_consum: clc ? clc[1] : null,
    serie_contor: rand ? rand[1] : null,
    index_vechi: rand ? ro(rand[4]) : null,
    index_nou: rand ? ro(rand[5]) : null,
    consum: rand ? ro(rand[6]) : (kwh ? ro(kwh[1]) : null),
    consum_kwh: kwh ? ro(kwh[1]) : null,
  }
}
