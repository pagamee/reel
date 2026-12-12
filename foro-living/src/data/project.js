// Single source of truth for ALL copy and facts shown in the experience.
// Source: the client's dossier of foroliving.it (consulted 11/12/2026) + the shared spec.
// Rules: no invented facts. The site publishes NO areas, floor numbers or exposures: nothing of
// the kind is stored here. Prices are "a partire da" list prices and are flagged verify:true.
// Where the site publishes an English title it is kept verbatim in `titleEn`; `title` is the
// Italian wording used by the UI.

export const PROJECT = {
  name: 'Fo.Ro Living',
  tagline: 'foresta romana',
  fullName: 'Fo.Ro Living – foresta romana',
  codename: 'Navigatori',
  claim: 'Fo.Ro Living è qui',
  claimSub: 'Abitare premium nel cuore di Roma',
  claimEn: 'Fo.Ro Living is here – Premium residential living in the heart of Rome',
  urgency: 'Approfitta delle ultime residenze disponibili',
  summary:
    'Un complesso residenziale premium in classe energetica A a Piazza dei Navigatori, Roma, progettato da Mario Cucinella Architects e sviluppato da Impreme S.p.A.',
  energyClass: 'A',
  unitsLeft: 16,
  unitsLeftBreakdown: { trilocali: 14, bilocali: 2 },
  priceRange: { from: 480000, to: 1050000, verify: true },
  address: {
    street: 'Via delle Sette Chiese SNC',
    corner: 'angolo Piazza dei Navigatori',
    city: 'Roma',
    district: 'quartiere Ardeatino',
    full: 'Via delle Sette Chiese SNC, angolo Piazza dei Navigatori, Roma',
    context: 'Tra Via Cristoforo Colombo e Via delle Sette Chiese, a sud del centro, tra Ostiense e Appia Antica.',
  },
  sourceNote: 'Fonte: foroliving.it, consultato l’11 dicembre 2026.',
};

export const NAV = {
  tabs: [
    { id: 'exterior', label: 'Residenze' },
    { id: 'servizi', label: 'Servizi' },
    { id: 'arrivo', label: 'Arrivo' },
  ],
  cta: 'Prenota una visita',
  ctaAlt: 'Contattaci',
  progetto: 'Il progetto',
  enter: 'Entra',
  back: 'Indietro',
};

// ---------------------------------------------------------------------------------------------
// Listino: the 7 unit types on sale (16 units left). Order = by price as in the dossier table.
// `code` is the render/plan code of the card on the site; `plan` the dossier plan image (reference
// only, never shipped). `staging` is OUR indicative placement in the 3D model, not a site fact.
// ---------------------------------------------------------------------------------------------
export const UNITS = [
  {
    id: 'C21',
    code: 'C21',
    name: 'Bilocale 1',
    nameEn: 'One-bedroom 1',
    typology: 'bilocale',
    bedrooms: 1,
    priceFrom: 480000,
    available: 1,
    plan: 'plan-010',
    summary: 'Soggiorno-cucina, camera, bagno e terrazza unica.',
    verify: true,
  },
  {
    id: 'A39',
    code: 'A39',
    name: 'Bilocale 2',
    nameEn: 'One-bedroom 2',
    typology: 'bilocale',
    bedrooms: 1,
    priceFrom: 540000,
    available: 1,
    plan: 'plan-011',
    summary: 'Soggiorno e camera affacciati su un’ampia terrazza.',
    verify: true,
  },
  {
    id: 'A26',
    code: 'A26',
    name: 'Trilocale 1',
    nameEn: 'Two-bedroom 1',
    typology: 'trilocale',
    bedrooms: 2,
    priceFrom: 791000,
    available: 2,
    plan: 'plan-005',
    summary: 'Zona giorno separata dalla zona notte, due terrazze.',
    verify: true,
  },
  {
    id: 'C26',
    code: 'C26',
    name: 'Trilocale 4',
    nameEn: 'Two-bedroom 4',
    typology: 'trilocale',
    bedrooms: 2,
    priceFrom: 805000,
    available: 2,
    plan: 'plan-008',
    summary: 'Impianto passante con terrazza su entrambi i fronti.',
    verify: true,
  },
  {
    id: 'B29',
    code: 'B29',
    name: 'Trilocale 3',
    nameEn: 'Two-bedroom 3',
    typology: 'trilocale',
    bedrooms: 2,
    priceFrom: 845000,
    available: 5,
    plan: 'plan-007',
    summary: 'Due blocchi sfalsati giorno/notte, ciascuno con terrazza.',
    verify: true,
  },
  {
    id: 'A33',
    code: 'A33',
    name: 'Trilocale 2',
    nameEn: 'Two-bedroom 2',
    typology: 'trilocale',
    bedrooms: 2,
    priceFrom: 1010000,
    available: 4,
    plan: 'plan-006',
    summary: 'Soggiorno con cucina a isola, due camere, due bagni, due terrazze.',
    verify: true,
  },
  {
    id: 'B30',
    code: 'B30',
    name: 'Trilocale 5',
    nameEn: 'Two-bedroom 5',
    typology: 'trilocale',
    bedrooms: 2,
    priceFrom: 1050000,
    available: 1,
    plan: 'plan-009',
    summary: 'Il taglio più ampio, con cucina separata e due terrazze.',
    verify: true,
  },
];

export const TYPOLOGIES = [
  { id: 'bilocale', label: 'Bilocali', labelEn: 'One-bedroom', unitIds: ['C21', 'A39'] },
  { id: 'trilocale', label: 'Trilocali', labelEn: 'Two-bedroom', unitIds: ['A26', 'C26', 'B29', 'A33', 'B30'] },
];

export const LISTINO = {
  title: 'Scegli la tua residenza',
  eyebrow: 'Ultime 16 residenze disponibili',
  priceLabel: 'a partire da',
  availableLabel: (n) => (n === 1 ? '1 disponibile' : `${n} disponibili`),
  stagingNote: 'Posizione indicativa nell’edificio',
  disclaimer:
    'Prezzi “a partire da” pubblicati sul sito. Metrature, piani ed esposizioni non sono pubblicati: richiedili al team vendite.',
};

// ---------------------------------------------------------------------------------------------
// Concept "ad albero"
// ---------------------------------------------------------------------------------------------
export const CONCEPT = {
  title: 'Edificio “ad albero”',
  intro:
    'L’edificio è pensato come un albero: uffici e negozi radicati a terra, le residenze come tronco, le logge verdi come rami e, in cima, il rooftop come chioma.',
  levels: [
    {
      id: 'chioma',
      metaphor: 'Chioma',
      level: 'Rooftop (circa 40 m da terra)',
      use: 'Giardino pensile, solarium, eventi, putting green',
    },
    { id: 'rami', metaphor: 'Rami', level: 'Logge e terrazze', use: 'Verde privato e frangisole' },
    { id: 'tronco', metaphor: 'Tronco', level: 'Piani alti', use: 'Residenze' },
    { id: 'radici', metaphor: 'Radici', level: 'Primi piani', use: 'Uffici e negozi (base commerciale)' },
  ],
};

// Building facts (from the architect, via the shared spec)
export const BUILDING = {
  levelsAboveGround: 12,
  basements: 3,
  base: 'Piastra commerciale al piano terra, uffici al primo livello',
  rooftopHeight: 'circa 40 m da terra',
  description:
    'Un volume articolato in un grappolo di “tronchi” cilindrici di altezze diverse, avvolti da terrazze curve rivestite in terracotta color corteccia, con frangisole verticali e fioriere traboccanti di verde.',
  sustainability: [
    'Classe energetica A',
    'Energia solare da fotovoltaico',
    'Irrigazione del verde con acqua di recupero',
    'Frangisole (brise-soleil) che schermano i raggi più caldi',
  ],
};

// ---------------------------------------------------------------------------------------------
// Content sections (Il progetto)
// ---------------------------------------------------------------------------------------------
export const SECTIONS = {
  progetto: {
    id: 'progetto',
    label: 'Progetto',
    payoff: 'Un complesso architettonico e residenziale incastonato in un nuovo contesto naturale romano.',
    blocks: [
      {
        id: 'high-garden',
        titleEn: 'Living in a high garden',
        subtitleEn: 'Where the earth meets the sky',
        title: 'Vivere in un giardino in quota',
        subtitle: 'Dove la terra incontra il cielo',
        body: 'L’edificio è pensato come un albero, con uffici e negozi radicati a terra, residenze come tronco e logge verdi come rami. Un progetto orientato al benessere.',
      },
      {
        id: 'nature',
        titleEn: 'Living in nature',
        subtitleEn: 'Rising like a forest',
        title: 'Vivere nella natura',
        subtitle: 'Crescere come una foresta',
        body: 'Piazza dei Navigatori è lo scenario del progetto, un nuovo concetto di sostenibilità.',
        points: [
          'Le abitazioni usano il sole come fonte di energia pulita (fotovoltaico).',
          'L’irrigazione del verde usa acqua di recupero.',
        ],
      },
      {
        id: 'terraces',
        titleEn: 'Terraces over the city',
        subtitleEn: 'Turned towards the light',
        title: 'Terrazze sulla città',
        subtitle: 'Rivolte verso la luce',
        body: 'Gli spazi all’aperto permettono di vivere la giornata dall’alba al tramonto.',
        points: [
          'Ogni appartamento ha ampie terrazze curve.',
          'Le terrazze sono rivestite in terracotta, che richiama texture e colore della corteccia.',
          'Frangisole (brise-soleil) schermano i raggi più caldi.',
        ],
      },
      {
        id: 'lobby',
        titleEn: 'Welcoming spaces',
        subtitleEn: 'la Lobby',
        title: 'Spazi accoglienti',
        subtitle: 'la Lobby',
        body: 'Una piazza sopraelevata aperta verso la città: uno spazio dinamico e luminoso, con grandi vetrate trasparenti che guardano l’orizzonte.',
      },
    ],
  },
  appartamenti: {
    id: 'appartamenti',
    label: 'Appartamenti',
    payoff:
      'Fo.Ro Living accoglie nei suoi spazi “pieni di luce e d’aria”. Unisciti a chi ha già scelto uno dei nuovi sviluppi più iconici di Roma, dove architettura contemporanea, natura e città si incontrano.',
    blocks: [
      {
        id: 'living',
        titleEn: 'The living rooms',
        subtitleEn: 'More than contemporary',
        title: 'Le zone giorno',
        subtitle: 'Più che contemporanee',
        body: 'Zone giorno progettate secondo gli standard più moderni, pensate per le attività quotidiane della famiglia e per ricevere ospiti.',
      },
      {
        id: 'night',
        titleEn: 'For rest and relaxation',
        subtitleEn: 'Where everything is personal',
        title: 'Riposo e relax',
        subtitle: 'Dove tutto è personale',
        body: 'Spazi più intimi e rilassati. Bagno e camera sono pensati come luoghi di cura di sé, per prepararsi al mattino e staccare la sera.',
      },
      {
        id: 'tour',
        titleEn: 'Interior tour',
        title: 'Tour degli interni',
        subtitle: 'Scopri ogni dettaglio che ti emozionerà',
        body: 'Entra negli ambienti di ogni residenza e guardati intorno a 360°.',
      },
    ],
  },
  interni: {
    id: 'interni',
    label: 'Interni & Molteni&C',
    titleEn: 'What makes it special',
    title: 'Cosa li rende speciali',
    payoff: 'Ambienti di stile in cui personalità e passioni si riflettono nella casa.',
    intro: 'Forme moderne, tecniche avanzate e arredi di alta gamma.',
    materialsTitleEn: 'Spaces and objects',
    materialsTitle: 'Spazi e oggetti',
    materialsIntro: 'Forme lineari e moderne abbinate a quattro materiali chiave.',
    materials: [
      { id: 'marmo', name: 'Marmo', note: 'con venature intense' },
      { id: 'legno', name: 'Legno', note: 'per il calore' },
      { id: 'vetro', name: 'Vetro', note: 'per la leggerezza' },
      { id: 'metallo', name: 'Metallo', note: 'per l’eleganza' },
    ],
    styleTitleEn: 'Finding your own style',
    styleTitle: 'Trova il tuo stile',
    styleBody:
      'Materiali, forme e colori: scegli pavimenti, rivestimenti, arredi e accessori in base a gusto ed esigenze, per una casa su misura del tuo stile. La casa come luogo dei momenti più cari.',
    partner: {
      name: 'Molteni&C',
      role: 'Home design partner',
      points: [
        'Marchio internazionale dell’arredo di alta gamma, 100% Made in Italy.',
        'Unisce passione per il bello, qualità e distinzione stilistica.',
        'Premiato con il Compasso d’Oro nel 1994.',
      ],
    },
  },
  servizi: {
    id: 'servizi',
    label: 'Servizi',
    titleEn: 'Unparalleled exclusivity',
    title: 'L’esclusività senza paragoni',
    payoff: 'Una suite esclusiva di servizi per la vita contemporanea in città.',
    intro: 'Sette servizi comuni pensati per la vita urbana, per far risparmiare tempo ed energie ai residenti, lontano da frenesia e attese.',
  },
  location: {
    id: 'location',
    label: 'Location',
    payoff: 'La Roma del Barocco, degli esperimenti futuristi, della cultura e della cucina locale.',
    intro:
      'Fo.Ro Living sorge nel quartiere Ardeatino, tra Via Cristoforo Colombo e Via delle Sette Chiese, a sud del centro e tra Ostiense e Appia Antica: un mix di cultura, università e parchi storici, attivo ma tranquillo.',
    messages: [
      {
        titleEn: 'A strategic location',
        title: 'Una posizione strategica',
        body: 'Posizione centrale in un’area eclettica e ricca di cultura, vicina a parchi storici; l’architettura dell’edificio è il segno distintivo.',
      },
      {
        titleEn: 'A charming, picturesque spirit',
        title: 'Uno spirito affascinante e pittoresco',
        body: 'Una zona rivitalizzata, frequentata da studenti e turisti internazionali, con siti architettonici, musei e un’atmosfera un po’ rustica, appena fuori dal caos metropolitano.',
      },
      {
        titleEn: 'Greenery, tradition and universities',
        title: 'Verde, tradizione e università',
        body: 'Una Roma che unisce istruzione, arte e natura.',
      },
    ],
  },
  news: {
    id: 'news',
    label: 'News dal cantiere',
    title: 'La tua nuova casa sta nascendo',
    headline: 'Fo.Ro Living si avvicina al traguardo più atteso: la consegna',
    intro: 'Dall’avvio dei lavori (febbraio 2024) a una struttura vicina all’altezza definitiva (luglio 2026).',
  },
  press: {
    id: 'press',
    label: 'Rassegna stampa',
    intro: 'Otto articoli tra giugno 2023 e aprile 2025.',
    highlight: '80% delle unità vendute ad aprile 2025 (fonte: stampa, Tecma Solutions).',
  },
  contatti: { id: 'contatti', label: 'Contatti & società' },
};

export const ARCHITECT = {
  name: 'Mario Cucinella',
  studio: 'MCA – Mario Cucinella Architects',
  title: 'La firma: Mario Cucinella',
  facts: [
    'Ha fondato lo studio MCA – Mario Cucinella Architects nel 1992 con un team internazionale.',
    'Oggi lo studio conta oltre 100 collaboratori e molti progetti in Italia.',
    'A Roma ha guidato la realizzazione del nuovo Rettorato dell’Università Roma Tre.',
  ],
  // Paraphrase of the idea quoted on the site (not a verbatim quotation).
  quoteIdea: 'L’architettura deve tendere a un ideale che integra ambiente, etica e società.',
};

// ---------------------------------------------------------------------------------------------
// The 7 shared services (all enterable). `spaceId` = id of the shared space in data/layouts.js.
// ---------------------------------------------------------------------------------------------
export const SERVICES = [
  {
    id: 'rooftop',
    spaceId: 'rooftop',
    name: 'Rooftop garden',
    titleEn: 'An extraordinary space',
    title: 'Uno spazio straordinario',
    body: 'Una grande terrazza a 40 m da terra: solarium, aria aperta, lounge e location per feste ed eventi. Il nuovo salotto romano.',
    where: 'chioma',
  },
  {
    id: 'coworking',
    spaceId: 'coworking',
    name: 'Coworking',
    titleEn: 'Practical and close to home',
    title: 'Pratico e vicino a casa',
    body: 'Open space condiviso per lavoro, riunioni e studio, flessibile e attrezzato.',
    where: 'base',
  },
  {
    id: 'lobby',
    spaceId: 'lobby',
    name: 'Living room / Lobby',
    titleEn: 'First-class hospitality',
    title: 'Ospitalità di prima classe',
    body: 'Lobby di rappresentanza con staff che risponde alle esigenze dei residenti e accoglie gli ospiti.',
    where: 'base',
  },
  {
    id: 'palestra',
    spaceId: 'palestra',
    name: 'Palestra',
    titleEn: 'in partnership with Technogym',
    title: 'In partnership con Technogym',
    body: 'Area fitness con attrezzature specifiche per sport e allenamento quotidiano.',
    partner: 'Technogym',
    where: 'base',
  },
  {
    id: 'relax',
    spaceId: 'relax',
    name: 'Area relax',
    titleEn: 'The perfect retreat',
    title: 'Il rifugio perfetto',
    body: 'Uno spazio raffinato per il silenzio e il relax, con aromi delicati.',
    where: 'base',
  },
  {
    id: 'locker',
    spaceId: 'locker',
    name: 'Locker',
    titleEn: '24-hour storage',
    title: 'Custodia 24 ore su 24',
    body: 'Ritiro e custodia di acquisti online e spesa in locali sicuri, controllati ogni giorno.',
    where: 'base',
  },
  {
    id: 'putting',
    spaceId: 'putting',
    name: 'Putting green',
    titleEn: 'Hole in one',
    title: 'Hole in one',
    body: 'Una piccola area verde per allenarsi a golf, da soli o con amici.',
    where: 'chioma',
  },
];

// ---------------------------------------------------------------------------------------------
// Finishes moods (personalisation). Material mapping lives in materials/library.js (MOOD_ROLES).
// ---------------------------------------------------------------------------------------------
export const MOODS = [
  {
    id: 'chiaro',
    name: 'Chiaro',
    description: 'Marmo bianco venato, rovere naturale, cucina bianca.',
    swatches: ['#F1ECE3', '#C59B6D', '#B08A52'],
  },
  {
    id: 'scuro',
    name: 'Scuro',
    description: 'Legno scuro, pietra grigia, parquet scuro.',
    swatches: ['#3A2C22', '#7C7A75', '#2A211B'],
  },
];
export const MOOD_NOTE = 'Pavimenti, rivestimenti e arredi sono personalizzabili: i due mood sono esempi di finitura.';

// ---------------------------------------------------------------------------------------------
// Location: walking distances published on the site
// ---------------------------------------------------------------------------------------------
export const LOCATION = {
  title: 'Contesto',
  distanceLabel: 'a piedi',
  places: [
    { id: 'appia', name: 'Parco dell’Appia Antica', minutes: 10 },
    { id: 'tormarancia', name: 'Tenuta di Tormarancia', minutes: 10 },
    { id: 'garbatella', name: 'Garbatella', minutes: 20 },
    { id: 'sanpaolo', name: 'Basilica di San Paolo fuori le Mura', minutes: 20 },
    { id: 'romatre', name: 'Nuova Roma Tre', note: 'università', minutes: 20 },
  ],
  streets: ['Via Cristoforo Colombo', 'Via delle Sette Chiese', 'Piazza dei Navigatori'],
  note: 'Tempi a piedi indicati dal sito. Mappa schematica, non in scala.',
};

// Arrivo tab thumbnails
export const ARRIVO = {
  title: 'Arrivo',
  subtitle: 'Piazza dei Navigatori',
  stops: [
    { id: 'piazza', name: 'Piazza', note: 'La piazza pedonale ai piedi delle torri' },
    { id: 'lobby', name: 'Lobby', note: 'First-class hospitality', spaceId: 'lobby' },
    { id: 'rooftop', name: 'Rooftop garden', note: 'A 40 m da terra', spaceId: 'rooftop' },
    { id: 'contesto', name: 'Contesto', note: 'Ardeatino, Roma' },
  ],
};

// ---------------------------------------------------------------------------------------------
// News dal cantiere: the 18 updates (newest first), dates as dd/mm/yyyy on the site
// ---------------------------------------------------------------------------------------------
export const NEWS = [
  { date: '2026-07-07', title: 'Sempre più vicini alla vetta', text: 'Struttura quasi all’altezza definitiva, emerge nello skyline.' },
  { date: '2026-05-12', title: 'L’architettura prende vita', text: 'I nuovi livelli definiscono le linee dell’edificio.' },
  { date: '2026-04-02', title: 'Roma cambia prospettiva', text: 'Il progetto di Cucinella diventa riconoscibile nel panorama.' },
  { date: '2026-02-26', title: 'Ogni piano racconta la tua futura casa', text: 'Riprese da drone della struttura.' },
  { date: '2026-01-13', title: 'Fo.Ro Living raggiunge i piani residenziali', text: 'Completata la base commerciale, in costruzione i primi livelli abitativi.' },
  { date: '2025-11-27', title: 'La foresta romana si innalza', text: 'La struttura cresce piano dopo piano.' },
  { date: '2025-10-01', title: 'Avanzamento cantiere', text: 'Aggiornamento sull’avanzamento dei lavori.' },
  { date: '2025-07-09', title: 'New update', text: 'Concluso il primo piano.' },
  { date: '2025-02-11', title: 'Update di cantiere', text: 'Nuove foto dal cantiere.' },
  { date: '2025-01-16', title: 'Un progetto inarrestabile', text: 'Lavori nei tempi previsti.' },
  { date: '2024-11-26', title: 'Ancora un passo avanti', text: 'Nuovi avanzamenti del cantiere.' },
  { date: '2024-10-30', title: 'Vivi l’evoluzione di Fo.Ro', text: 'Foto di cantiere.' },
  { date: '2024-10-02', title: 'Fo.Ro continua a crescere', text: 'Foto in anteprima.' },
  { date: '2024-07-18', title: 'Progetto residenziale d’eccellenza', text: 'Invito a far parte del progetto.' },
  { date: '2024-07-08', title: 'Fo.Ro cresce sempre di più', text: 'Nuove foto di cantiere.' },
  { date: '2024-05-28', title: 'New update', text: 'Costruzione delle fondamenta.' },
  { date: '2024-04-18', title: 'Il cantiere prende forma', text: 'Posa delle gru.' },
  { date: '2024-02-08', title: 'Al via i lavori', text: 'Conclusa la fase preliminare, avvio dello sviluppo del lotto.' },
];

export const MILESTONES = {
  worksStarted: '2024-02',
  structureNearTop: '2026-07',
  handover: 'Consegna in avvicinamento',
  soldShare: { value: 0.8, asOf: '2025-04', source: 'stampa (Tecma Solutions)' },
};

// Rassegna stampa: the 8 items (titles only)
export const PRESS = [
  { date: '2025-04-22', outlet: 'comunicati-stampa.net', title: 'L’iconica foresta romana tra sostenibilità e innovazione digitale raggiunge risultati di vendita straordinari' },
  { date: '2025-04-18', outlet: 're2bit', title: 'Tecma Solutions, vendute già l’80% delle abitazioni del progetto Fo.Ro Living a Roma' },
  { date: '2025-04-18', outlet: 'The Story Square', title: 'La foresta urbana che sta ridefinendo l’abitare contemporaneo a Roma' },
  { date: '2025-04-18', outlet: 'Rassegna Business', title: 'La foresta romana tra sostenibilità e innovazione digitale registra vendite elevate' },
  { date: '2025-04-17', outlet: 'Market Insight', title: 'Tecma Solutions – Venduto già l’80% delle unità abitative' },
  { date: '2024-09-01', outlet: 'Tecma Solutions (journal)', title: 'La Foresta Abitata che incornicia l’Orizzonte di Roma' },
  { date: '2023-10-12', outlet: 'Savills', title: 'Between technology, innovation and nature' },
  { date: '2023-06-23', outlet: 'idealista', title: 'Roveri: “Un’opportunità per trasmettere una nuova cultura del vivere sostenibile”' },
];

// ---------------------------------------------------------------------------------------------
// Company, credits, contacts, legal
// ---------------------------------------------------------------------------------------------
export const CONTACTS = {
  salesPhone: '+39 06 94.80.09.56',
  salesPhoneHref: 'tel:+390694800956',
  email: 'info@foroliving.it',
  emailHref: 'mailto:info@foroliving.it',
  address: PROJECT.address.full,
};

export const COMPANY = {
  name: 'Impreme S.p.A.',
  role: 'Sviluppatore',
  address: 'Via Ugo Ojetti 504, 00137 Roma',
  phone: '+39 06 87.13.25.54',
  phoneHref: 'tel:+390687132554',
  vat: 'P. IVA 01100661006',
  rea: 'REA RM 413636',
};

export const CREDITS = [
  { role: 'Iniziativa', name: 'Navigatori – Impreme S.p.A.' },
  { role: 'Progetto architettonico', name: 'Mario Cucinella Architects' },
  { role: 'Paesaggio', name: 'Studio Laura Gatti' },
  { role: 'Home design partner', name: 'Molteni&C' },
  { role: 'Palestra in partnership con', name: 'Technogym' },
  { role: 'Development advisor', name: 'LUMI' },
  { role: 'Vendita in esclusiva', name: 'Savills' },
  { role: 'Tecnologia di vendita', name: 'Tecma Solutions' },
];

export const LEGAL = {
  lines: [
    'Tutto il materiale grafico e testuale è illustrativo e non costituisce vincolo contrattuale.',
    'Immagini, render, video e testi possono essere stati realizzati o modificati, in tutto o in parte, con sistemi di intelligenza artificiale.',
  ],
  concept: 'Concept dimostrativo non ufficiale: ambienti 3D generati in tempo reale dal codice.',
  staging: 'La collocazione delle residenze nell’edificio è indicativa.',
};

// Booking / contact form copy
export const BOOKING = {
  title: 'Prenota una visita',
  intro: 'Lascia i tuoi dati: il team vendite ti ricontatterà per fissare un appuntamento.',
  fields: {
    name: 'Nome e cognome',
    email: 'Email',
    phone: 'Telefono',
    unit: 'Residenza di interesse',
    unitAny: 'Non ho ancora scelto',
    message: 'Messaggio',
    privacy: 'Ho letto l’informativa privacy e acconsento al trattamento dei dati.',
  },
  errors: {
    name: 'Inserisci nome e cognome.',
    email: 'Inserisci un indirizzo email valido.',
    phone: 'Inserisci un numero di telefono valido.',
    privacy: 'Il consenso è necessario per inviare la richiesta.',
  },
  submit: 'Invia richiesta',
  successTitle: 'Richiesta registrata',
  successBody: 'Grazie. Questa è una demo: nessun dato è stato inviato. Per informazioni reali contatta il team vendite.',
  demoNote: 'Demo: il modulo non invia dati.',
};

// Room-mode chrome copy
export const ROOM_UI = {
  hint: 'Trascina per guardarti intorno · tocca un indicatore per spostarti',
  hintKeys: 'WASD / frecce per muoverti',
  close: 'Chiudi',
  compass: 'Bussola',
  enter: 'Entra',
  backToPlan: 'Torna alla pianta',
  finishes: 'Finiture',
};

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------
export const getUnitInfo = (id) => UNITS.find((u) => u.id === id) || null;
export const getService = (id) => SERVICES.find((s) => s.id === id || s.spaceId === id) || null;
export const formatPrice = (n) => `${Number(n).toLocaleString('it-IT').replace(/[  ,]/g, '.')} €`;
export const formatDate = (iso) => {
  const [y, m, d] = String(iso).split('-');
  return d ? `${d}/${m}/${y}` : `${m}/${y}`;
};

export default {
  PROJECT,
  NAV,
  UNITS,
  TYPOLOGIES,
  LISTINO,
  CONCEPT,
  BUILDING,
  SECTIONS,
  ARCHITECT,
  SERVICES,
  MOODS,
  MOOD_NOTE,
  LOCATION,
  ARRIVO,
  NEWS,
  MILESTONES,
  PRESS,
  CONTACTS,
  COMPANY,
  CREDITS,
  LEGAL,
  BOOKING,
  ROOM_UI,
};
