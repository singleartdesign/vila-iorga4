// Vila Iorga 4: salveaza in Google Drive pozele si facturile incarcate in aplicatie (ruleaza pe singleart@gmail.com)
// Structura:  Iorga 4 / Apa / AAAA / LL.AAAA        (citiri vecini; luna facturii = luna consumului + 1)
//             Iorga 4 / Gaz / Citiri|Facturi / AAAA
//             Iorga 4 / Electricitate / Citiri|Facturi / AAAA
//             Iorga 4 / Electricitate / Comun casa scarii / AAAA

const IORGA_FOLDER_ID = '1OSBfNkNFneNBMsWXiEDI04LUCoPGdg4e'
const APA_FOLDER_ID = '1ua2gKWB17jVh3NWAGGC3Ge86D9lBC8Sf'
const SECRET = 'PAROLA_SECRETA'

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents)
    if (d.secret !== SECRET) return raspuns({ ok: false, error: 'secret gresit' })

    let folder
    if (d.radacina_id) {
      folder = DriveApp.getFolderById(d.radacina_id)
      ;(d.cale || []).forEach(function (nume) { folder = gasesteSauCreeaza(folder, String(nume)) })
    } else {
      const apa = DriveApp.getFolderById(APA_FOLDER_ID)
      folder = gasesteSauCreeaza(gasesteSauCreeaza(apa, String(d.an_folder)), d.folder)
    }

    const vechi = folder.getFilesByName(d.nume)
    while (vechi.hasNext()) vechi.next().setTrashed(true)
    const blob = Utilities.newBlob(Utilities.base64Decode(d.data), d.mimeType || 'image/jpeg', d.nume)
    const fisier = folder.createFile(blob)
    return raspuns({ ok: true, fileId: fisier.getId(), folderId: folder.getId() })
  } catch (err) {
    return raspuns({ ok: false, error: String(err) })
  }
}

function gasesteSauCreeaza(parinte, nume) {
  const it = parinte.getFoldersByName(nume)
  return it.hasNext() ? it.next() : parinte.createFolder(nume)
}

function raspuns(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)
}

// ---------- Rulare o singura data: organizeaza fisierele in Iorga 4 ----------
function organizeaza() {
  const jurnal = []
  const log = function (s) { jurnal.push(s); Logger.log(s) }
  const iorga = DriveApp.getFolderById(IORGA_FOLDER_ID)

  const gaz = gasesteSauCreeaza(iorga, 'Gaz')
  const el = gasesteSauCreeaza(iorga, 'Electricitate')
  const f = {
    gazCitiri: gasesteSauCreeaza(gasesteSauCreeaza(gaz, 'Citiri'), '2026'),
    gazFacturi: gasesteSauCreeaza(gasesteSauCreeaza(gaz, 'Facturi'), '2026'),
    elCitiri: gasesteSauCreeaza(gasesteSauCreeaza(el, 'Citiri'), '2026'),
    elFacturi: gasesteSauCreeaza(gasesteSauCreeaza(el, 'Facturi'), '2026'),
  }

  const muta = function (fisier, dest, numeNou) {
    try {
      if (numeNou) {
        const ext = (fisier.getName().match(/\.[A-Za-z0-9]+$/) || [''])[0].toLowerCase()
        try { fisier.setName(numeNou + ext) } catch (e) { log('nu pot redenumi ' + fisier.getName() + ': ' + e) }
      }
      try {
        fisier.moveTo(dest)
        log('MUTAT ' + fisier.getName() + ' -> ' + dest.getName())
      } catch (e) {
        const copie = fisier.makeCopy(fisier.getName(), dest)
        log('COPIAT (nu e al tau, nu se poate muta) ' + copie.getName() + ' -> ' + dest.getName() + ' id ' + copie.getId())
        try { fisier.setTrashed(true) } catch (e2) { log('  originalul ramane (fara drept de stergere) ' + fisier.getId()) }
      }
    } catch (err) { log('EROARE ' + err) }
  }

  // 1) Fisierele puse de Stefan in radacina Iorga 4
  const lista = [
    ['1dd3K0iB9tGksC2m5taqt4vib5gROe6UX', f.gazFacturi, 'Factura ENGIE ENG 11903904332'],
    ['1RD0tp9AZ_CrQRUnT75-WF997gesjBpl6', f.gazCitiri, '2026-12-01 Gaz 3946.091 mc'],
    ['1glfjadA7y68BeRi_d8CXP77C60kT0ZlH', f.elFacturi, 'Factura Electrica EFI 2632997152'],
    ['18iEFla54FdgeXZ55dBN2VwwSQ2v9kHB4', f.elCitiri, '2026-12-01 Curent 20131 kWh'],
    ['1qHC49v_eftOmWKYzAhcaok44HdYNo7it', f.elCitiri, '2026-12-01 Curent 3187 kvarh'],
    ['1CwNbEsoAiobeXAMpzo4v8fPC1a1hC73f', f.elCitiri, '2026-12-01 Curent 1472 kvarh'],
    ['1MRkEZtb1RlugGKQ_uHks7mTpMg4LBN9T', f.elCitiri, '2026-12-01 Curent afisaj 07.156'],
  ]
  lista.forEach(function (x) {
    try { muta(DriveApp.getFileById(x[0]), x[1], x[2]) } catch (e) { log('lipseste ' + x[0] + ': ' + e) }
  })

  // 2) Ce era in vechiul folder Utilitati (create de aplicatie)
  const golesteArbore = function (src, dst) {
    const fs = src.getFiles()
    while (fs.hasNext()) {
      const x = fs.next()
      if (/\.txt$/i.test(x.getName())) { try { x.setTrashed(true) } catch (e) {} ; continue }
      muta(x, dst)
    }
    const ds = src.getFolders()
    while (ds.hasNext()) { const s = ds.next(); golesteArbore(s, gasesteSauCreeaza(dst, s.getName())) }
  }
  try {
    const util = DriveApp.getFolderById('1qPXiNgBE6KdNFtBaNmVWZPE0rBTwi3AX')
    const ds = util.getFolders()
    while (ds.hasNext()) {
      const s = ds.next()
      const n = s.getName()
      if (/^Gaz/i.test(n)) golesteArbore(s, gaz)
      else if (/^Electricitate/i.test(n)) golesteArbore(s, el)
      else log('las neatins ' + n)
    }
    try { util.setTrashed(true); log('Utilitati vechi -> Cos') } catch (e) { log('Utilitati nu poate fi pus la cos: ' + e) }
  } catch (e) { log('Utilitati: ' + e) }
  try { DriveApp.getFolderById('10vrZL2t2t9OOVYZvdZLL4eXsmvKSpaG3').setTrashed(true) } catch (e) {}

  // 3) Curentul comun (casa scarii) intra sub Electricitate (ID-ul ramane acelasi)
  try {
    const comun = DriveApp.getFolderById('1HYWzX8WDc6WYkm6kH8tLchyNaOHMEEUc')
    comun.moveTo(el)
    comun.setName('Comun casa scarii')
    log('MUTAT folder curent comun -> Electricitate')
  } catch (e) { log('curent comun: ' + e) }

  const rez = { gaz: gaz.getId(), electricitate: el.getId(), gazCitiri: f.gazCitiri.getId(), gazFacturi: f.gazFacturi.getId(), elCitiri: f.elCitiri.getId(), elFacturi: f.elFacturi.getId() }
  log('REZULTAT ' + JSON.stringify(rez))
  return jurnal.join('\n')
}
