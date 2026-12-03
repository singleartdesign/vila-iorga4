// Vila Iorga 4: salveaza in Google Drive pozele si facturile incarcate in aplicatie
// 1) Apa (citiri vecini): Iorga 4 / Apa / AAAA / LL.AAAA  (luna facturii = luna consumului + 1)
// 2) Utilitati personale: <folder primit in radacina_id> / <cale...> / fisier
//
// Instalare (o singura data, aprox. 3 minute):
//   script.google.com -> Proiect nou -> sterge tot si lipeste acest cod -> la SECRET pune parola primita de la Claude
//   -> Salveaza -> Implementare -> Implementare noua -> roata dintata: Aplicatie web
//   -> Executa ca: Eu -> Cine are acces: Oricine -> Implementeaza -> Autorizeaza accesul cu contul Google
//   -> copiaza "URL aplicatie web" (se termina in /exec) si trimite-l lui Claude.
// La o versiune noua a acestui cod: Implementare -> Gestioneaza implementarile -> creion -> Versiune noua -> Implementeaza
//   (URL-ul ramane acelasi).

const APA_FOLDER_ID = '1ua2gKWB17jVh3NWAGGC3Ge86D9lBC8Sf'
const SECRET = 'PAROLA_SECRETA' // pune aici parola primita de la Claude (nu o publica in repo)

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents)
    if (d.secret !== SECRET) return raspuns({ ok: false, error: 'secret gresit' })

    if (d.actiune === 'cauta_pdf') return raspuns(cautaPdf(d))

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

// Cauta cel mai nou PDF din Apa / AAAA / LL.AAAA (fara sa creeze foldere) si il intoarce in base64
function cautaPdf(d) {
  const apa = DriveApp.getFolderById(APA_FOLDER_ID)
  const ani = apa.getFoldersByName(String(d.an_folder))
  if (!ani.hasNext()) return { ok: false, error: 'nu exista folderul ' + d.an_folder }
  const luni = ani.next().getFoldersByName(d.folder)
  if (!luni.hasNext()) return { ok: false, error: 'nu exista folderul ' + d.folder }
  const it = luni.next().getFilesByType(MimeType.PDF)
  let cel = null
  while (it.hasNext()) { const f = it.next(); if (!cel || f.getDateCreated() > cel.getDateCreated()) cel = f }
  if (!cel) return { ok: false, error: 'nu am gasit niciun PDF in folderul ' + d.folder }
  return { ok: true, fileId: cel.getId(), nume: cel.getName(), data: Utilities.base64Encode(cel.getBlob().getBytes()) }
}

function gasesteSauCreeaza(parinte, nume) {
  const it = parinte.getFoldersByName(nume)
  return it.hasNext() ? it.next() : parinte.createFolder(nume)
}

function raspuns(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)
}
