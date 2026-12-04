// Jurnalul de noutati afisat vecinilor. Cea mai noua versiune sus.
// La fiecare versiune noua: adauga o intrare aici si creste "version" in package.json.
export const NOUTATI = [
  {
    versiune: '1.16.4',
    data: '04.12.2026',
    titlu: 'Plăți pe luna corectă',
    puncte: [
      'Plăți se deschide pe ultima lună cu factura salvată (acum noiembrie), nu pe luna nouă, încă goală.',
      'Poți alege luna din lista de sus; totalurile includ și restanțele sau avansurile de luna trecută.',
    ],
  },
  {
    versiune: '1.16.3',
    data: '03.12.2026',
    titlu: 'PDF-ul pentru vecini se salvează ca fișier',
    puncte: [
      'Butonul „Descarcă / trimite PDF” face un fișier PDF adevărat. Pe iPhone se deschide meniul de partajare, de unde îl trimiți direct pe WhatsApp sau îl salvezi în Fișiere.',
      'Raportul se deschide acum în aplicație, nu într-o fereastră nouă (în care nu erai logat).',
    ],
  },
  {
    versiune: '1.16.2',
    data: '03.12.2026',
    titlu: 'PDF-ul pentru vecini, direct din Facturi',
    puncte: [
      'După ce salvezi factura, apare în Facturi butonul „PDF cu calculul pentru vecini” (calculul se face automat la salvare) și un link spre Plăți.',
    ],
  },
  {
    versiune: '1.16.1',
    data: '03.12.2026',
    titlu: 'Înapoi la aspectul luminos',
    puncte: [
      'Am revenit la aspectul de dinainte (luminos, cu sticlă), pentru că era mai ușor de citit. Funcțiile rămân toate.',
    ],
  },
  {
    versiune: '1.15.0',
    data: '03.12.2026',
    titlu: 'Citirile în calendarul tău',
    puncte: [
      'Contoarele mele: butonul „Abonează-te în calendarul iPhone” adaugă perioadele de citire în calendar, cu alertă cu o zi înainte și în ultima zi.',
      'Calendarul se actualizează singur când încarci o factură nouă. Merge și în Google Calendar, cu „Copiază adresa”.',
    ],
  },
  {
    versiune: '1.14.0',
    data: '03.12.2026',
    titlu: 'Termenul de citire',
    puncte: [
      'Contoarele mele: din factură se citește perioada în care trebuie transmis indexul, plus codul și telefonul de autocitire.',
      'Lângă fiecare contor vezi câte zile mai ai până la citire; când se apropie (sau e deschisă), apare și pe Dashboard.',
      'Indexul de curent se afișează fără zecimale, ca pe contor; gazul rămâne cu 3 zecimale.',
      'Buton direct spre aplicația furnizorului (MyENGIE, MyElectrica) lângă termenul de citire.',
      'Istoricul de gaz are acum și citirile din pozele vechi (2020, 2022 și 2026), cu data luată din fotografie.',
    ],
  },
  {
    versiune: '1.13.1',
    data: '03.12.2026',
    titlu: 'Drive ordonat',
    puncte: [
      'Toate fișierele stau acum în folderul Iorga 4 din Drive: Apa, Gaz și Electricitate (cu subfolderul Comun casa scării), fiecare cu Citiri și Facturi pe ani.',
    ],
  },
  {
    versiune: '1.13.0',
    data: '03.12.2026',
    titlu: 'Curent comun',
    puncte: [
      'Pagină nouă „Curent comun”: consumul contorului de pe casa scării (lumină, interfon, poartă, iluminat exterior), cu poza lunară a contorului.',
      'Consumul × prețul pe kWh din factură se împarte egal la toate apartamentele (sau, opțional, după cotele din CF). Fiecare își vede suma.',
    ],
  },
  {
    versiune: '1.12.0',
    data: '03.12.2026',
    titlu: 'Vila Iorga 4, nu doar apă',
    puncte: [
      'Aplicația se numește acum Vila Iorga 4, iar culorile și sigla se schimbă după zonă: apa albastru, gazul portocaliu, electricitatea verde.',
      'Contoarele mele arată și facturile sau pozele care sunt doar în Drive.',
    ],
  },
  {
    versiune: '1.11.0',
    data: '03.12.2026',
    titlu: 'Un singur meniu, sus',
    puncte: [
      'Meniul de jos a dispărut: rămâne un singur meniu, sus, mereu vizibil, cu pagina curentă evidențiată.',
      'Contoarele mele: facturile PDF (testat pe ENGIE) se citesc automat: valoare, perioadă, scadență, seria contorului și indexurile.',
      'Fiecare contor are folderul lui în Drive, cu subfolderele Citiri și Facturi.',
    ],
  },
  {
    versiune: '1.10.0',
    data: '03.12.2026',
    titlu: 'Factura se încarcă direct ca PDF',
    puncte: [
      'Administratorul încarcă PDF-ul facturii de la Compania Apa, iar aplicația completează singură valoarea, consumul, indexurile și numărul facturii.',
      'Factura se salvează automat și în Drive, în folderul lunii, și poate fi deschisă din aplicație.',
      'PDF-ul se poate alege și direct din Google Drive; dacă e deja acolo, debifezi copia în Drive.',
    ],
  },
  {
    versiune: '1.9.1',
    data: '03.12.2026',
    titlu: 'Salvarea pozelor în Drive',
    puncte: [
      'Pozele citirilor se salvează automat și în Google Drive, în folderul lunii.',
      'Butonul de trimitere arată progresul și, la final, „Poze salvate în Drive”, ca să nu se trimită de mai multe ori.',
      'Citirea se salvează doar împreună cu poza apometrului, pentru toată lumea.',
      'La Facturi, luna selectată se vede clar, pe fundal închis.',
    ],
  },
  {
    versiune: '1.9.0',
    data: '02.12.2026',
    titlu: 'Contoare personale (pentru administrator)',
    puncte: [
      'Secțiune nouă „Contoarele mele”: gaz, electricitate și alte contoare, cu citiri, facturi, poze, istoric și grafice.',
      'Datele sunt private: le vede doar contul care le introduce.',
    ],
  },
  {
    versiune: '1.8.0',
    data: '20.11.2026',
    titlu: 'Închiderea lunii și restanțe',
    puncte: [
      'Administratorul are butonul „Am plătit factura la Compania Apa”: luna se închide și apare data la care s-a achitat factura.',
      'Cine nu a plătit integral apare automat cu restanța în luna următoare; o plată în plus apare ca avans.',
      'O lună care are deja factura se închide automat pentru citiri; citirea nouă intră în luna următoare.',
      'Când administratorul introduce factura, aplicația deschide singură luna următoare pentru citiri.',
    ],
  },
  {
    versiune: '1.7.2',
    data: '04.11.2026',
    titlu: 'Raportul lunar mai clar',
    puncte: [
      'Raportul PDF explică exact cum s-a împărțit diferența dintre contorul general și apometre (câți mc și câți lei revin fiecăruia).',
      'Raportul folosește același font ca aplicația.',
      'Citirile se fac de acum pe 20 ale lunii, introduse de fiecare în aplicație, cu poză.',
    ],
  },
  {
    versiune: '1.7.1',
    data: '01.11.2026',
    titlu: 'Pagina de noutăți',
    puncte: [
      'Pagina aceasta: la fiecare versiune scriem aici ce s-a schimbat și când.',
      'O găsești din Setări și de pe pagina de login, sub numărul versiunii.',
    ],
  },
  {
    versiune: '1.7.0',
    data: '01.11.2026',
    titlu: 'Aspect nou și poză de profil',
    puncte: [
      'Grafică nouă: fundal cu apă, carduri din sticlă translucidă, nuanțe de la turcoaz la bleumarin.',
      'Font nou (Questrial) și iconițe simple, din linii subțiri.',
      'Butoane noi: pastila închisă cu săgeată este butonul principal de pe fiecare pagină.',
      'Poză de profil: din Setări → Contul meu poți adăuga, schimba sau șterge poza ta. Apare lângă numele tău în aplicație.',
      'Securitate îmbunătățită pentru conturi: rolurile pot fi schimbate doar de administrator.',
    ],
  },
  {
    versiune: '1.6 și mai vechi',
    data: 'octombrie 2026',
    titlu: 'Pe scurt, ce aveam deja',
    puncte: [
      'Fiecare proprietar își introduce singur citirea apometrului, cu poză.',
      'Poza se poate alege și din galerie, nu doar cu camera.',
      'Schimbarea parolei, din Setări.',
      'Iconiță de aplicație: pe iPhone, din Safari → Distribuie → „Adaugă pe ecranul principal”.',
    ],
  },
]
