import { CareerEntry } from "./career";
// Datos de ejemplo. Más adelante esto se reemplaza por la API real.

// Mismos tipos de registro que la web: Futbolista, Cuerpo técnico (staff, que
// después se divide en puestos) y Agente / Representante (agencia).
export type Role = "player" | "staff" | "agency";

// Los textos de cada rol están en src/i18n/locales (role.<key>.label / .desc).
export const ROLE_KEYS: Role[] = ["player", "staff", "agency"];

// Puestos del registro (mismos que la web). Los textos: puesto.<id>.
export const STAFF_PUESTOS = [
  "coach",
  "sportingDirector",
  "scout",
  "goalkeeperCoach",
  "fitnessCoach",
  "analyst",
  "physiotherapist",
  "nutritionist",
];
export const AGENCY_PUESTOS = ["fifaAgent", "representative"];

export type User = {
  name: string;
  email: string;
  role: Role;
  // id de STAFF_PUESTOS / AGENCY_PUESTOS, o el texto libre si eligió "Otro".
  puesto?: string;
  // Datos del registro que pasan al perfil.
  phone?: string;
  nationality?: string;
  // Cuerpo técnico: qué quiere hacer en FutboLink (como searchIntent de la web).
  intent?: "JOB" | "RECRUIT" | "BOTH";
  // Administrador de FutboLink (role ADMIN en la web): ve el panel de admin.
  admin?: boolean;
};

export type OfferType = "player" | "staff";

// Campos alineados con la entidad Jobs de la plataforma (back/.../jobs.entity.ts).
export type Offer = {
  ownerId?: string; // quien la publicó (con cuenta real): si sos vos, es "Tu oferta"
  ownerKind?: "club" | "agency"; // si la publicó staff de un club o una agencia (nunca se muestra; decide si se puede negociar directo)
  id: string;
  type: OfferType;
  flag: string;
  country: string;
  region: string; // location
  club: string; // organización que publica
  league: string;
  title: string;
  salary: string; // incluye moneda, ej. "€800 / mes"
  postedHoursAgo: number; // se muestra con t("time.hoursAgo/daysAgo")
  description: string;
  positions: string[]; // posiciones o roles buscados
  category: string; // Amateur / Semiprofesional / Profesional
  sportGenres: string; // Masculino / Femenino / Ambos / Indistinto
  contractDuration: string; // ej. "Temporada completa"
  minExperience: string;
  minAge: number | null;
  maxAge: number | null;
  euPassport: "Si" | "No";
  availabilityToTravel: "Si" | "No";
  extras: string[]; // beneficios (Alojamiento, Vuelos, ...)
  requirements: string[]; // competencias requeridas
  logo?: string | null; // logo/imagen de la oferta (imgUrl en la web)
  contractTypes?: string; // tipo de contrato (contractTypes en la web)
  featured?: boolean; // oferta destacada (tier PREMIUM en la web)
  orgPageId?: string | null; // página del club que publica (organizationPageId)
};

export const MOCK_OFFERS: Offer[] = [
  {
    id: "1",
    type: "player",
    flag: "🇮🇹",
    country: "Italia",
    region: "Bari, Puglia",
    club: "ASD Bari Nord",
    league: "Eccellenza",
    title: "Delantero Centro – Eccellenza",
    salary: "€800 / mes",
    postedHoursAgo: 2,
    description:
      "Club de Eccellenza busca delantero centro con buen juego de espaldas y definición. Temporada completa con posibilidad de renovación.",
    positions: ["Delantero Centro"],
    category: "Semiprofesional",
    sportGenres: "Masculino",
    contractDuration: "Temporada completa",
    minExperience: "Semiprofesional",
    minAge: 18,
    maxAge: 30,
    euPassport: "Si",
    availabilityToTravel: "Si",
    extras: ["Alojamiento", "Transporte", "Premios por rendimiento"],
    requirements: ["Juego de espaldas", "Definición", "Trabajo en equipo"],
  },
  {
    id: "2",
    type: "player",
    flag: "🇮🇹",
    country: "Italia",
    region: "Catania, Sicilia",
    club: "Pro Etna",
    league: "Promozione",
    title: "Portero – Promozione",
    salary: "€600 / mes",
    postedHoursAgo: 5,
    description:
      "Buscamos portero con buen juego de pies y liderazgo para la defensa. Entrenamientos de martes a jueves.",
    positions: ["Portero"],
    category: "Amateur",
    sportGenres: "Masculino",
    contractDuration: "Temporada completa",
    minExperience: "Amateur",
    minAge: 19,
    maxAge: 35,
    euPassport: "No",
    availabilityToTravel: "No",
    extras: ["Comida", "Gimnasio"],
    requirements: ["Juego de pies", "Liderazgo", "Comunicación"],
  },
  {
    id: "3",
    type: "staff",
    flag: "🇦🇺",
    country: "Australia",
    region: "Melbourne, Victoria",
    club: "Marden Sports FC",
    league: "NPL Victoria",
    title: "Entrenador – Primer equipo",
    salary: "AUD 3.500 / mes",
    postedHoursAgo: 24,
    description:
      "El club busca entrenador para su primer equipo masculino con licencia vigente y experiencia en fútbol formativo y competitivo.",
    positions: ["Entrenador"],
    category: "Profesional",
    sportGenres: "Masculino",
    contractDuration: "2 temporadas",
    minExperience: "Profesional",
    minAge: 28,
    maxAge: null,
    euPassport: "No",
    availabilityToTravel: "Si",
    extras: ["Alojamiento", "Vuelos", "Auto"],
    requirements: ["Licencia de entrenador", "Inglés intermedio", "Análisis de video"],
  },
  {
    id: "4",
    type: "player",
    flag: "🇷🇴",
    country: "Rumania",
    region: "Cluj-Napoca",
    club: "CS Dinamic",
    league: "Liga 2",
    title: "Mediocampista Central – Liga 2",
    salary: "€1.200 / mes",
    postedHoursAgo: 48,
    description:
      "Mediocampista con visión de juego y buen pase para un equipo que busca el ascenso.",
    positions: ["Mediocampista Central", "Mediocampista Defensivo"],
    category: "Profesional",
    sportGenres: "Masculino",
    contractDuration: "1 año",
    minExperience: "Profesional",
    minAge: 20,
    maxAge: 32,
    euPassport: "Si",
    availabilityToTravel: "Si",
    extras: ["Alojamiento", "Comida", "Premios por rendimiento"],
    requirements: ["Visión de juego", "Buen pase", "Intensidad"],
  },
  {
    id: "5",
    type: "staff",
    flag: "🇮🇹",
    country: "Italia",
    region: "Verona, Véneto",
    club: "Polisportiva Verona Sud",
    league: "Prima Categoria",
    title: "Preparador Físico – Prima Categoria",
    salary: "€700 / mes",
    postedHoursAgo: 72,
    description:
      "Buscamos preparador físico para planificar la carga de entrenamiento y la prevención de lesiones del plantel.",
    positions: ["Preparador Físico"],
    category: "Amateur",
    sportGenres: "Indistinto",
    contractDuration: "Temporada completa",
    minExperience: "Amateur",
    minAge: 23,
    maxAge: null,
    euPassport: "Si",
    availabilityToTravel: "No",
    extras: ["Transporte", "Viáticos"],
    requirements: ["Título en educación física", "Planificación", "Prevención de lesiones"],
  },
];

export type Player = {
  id: string;
  name: string;
  age: number;
  position: string; // una de las 12 posiciones del catálogo real
  secondaryPosition?: string;
  foot: "Derecho" | "Izquierdo" | "Ambos";
  height: string;
  category: "Amateur" | "Semiprofesional" | "Profesional";
  flag: string;
  euPassport?: boolean | null; // dato real del perfil (postulantes); si falta, se mira el país
  photo?: string | null;
  country: string;
  club: string;
  verified: boolean;
  weightKg: number;
  views: number;
  videos: number;
  videoUrls?: string[];
  career: { years: string; club: string; detail: string }[];
};

// Posiciones del catálogo de la plataforma (job-offer.catalog.ts).
export const POSITIONS = [
  "Todas",
  "Portero",
  "Lateral Izquierdo",
  "Defensor Central Izquierdo",
  "Defensor Central Derecho",
  "Lateral Derecho",
  "Mediocampista Defensivo",
  "Mediocampista Izquierdo",
  "Mediocampista Central",
  "Mediocampista Derecho",
  "Mediocampista Ofensivo",
  "Extremo Izquierdo",
  "Delantero Centro",
  "Extremo Derecho",
];

export const MOCK_PLAYERS: Player[] = [
  {
    id: "p1",
    name: "Lucas Fernández",
    age: 22,
    position: "Delantero Centro",
    secondaryPosition: "Extremo Derecho",
    foot: "Derecho",
    height: "1,82 m",
    category: "Semiprofesional",
    flag: "🇦🇷",
    country: "Argentina",
    club: "Club Atlético Sur",
    verified: true,
    weightKg: 76,
    views: 420,
    videos: 3,
    videoUrls: ["https://www.youtube.com/watch?v=jNQXAC9IVRw"],
    career: [
      { years: "2024 – hoy", club: "Club Atlético Sur", detail: "Primera local" },
      { years: "2021 – 2024", club: "Juventud Norte", detail: "Reserva" },
    ],
  },
  {
    id: "p2",
    name: "Matteo Rossi",
    age: 24,
    position: "Mediocampista Central",
    secondaryPosition: "Mediocampista Defensivo",
    foot: "Ambos",
    height: "1,79 m",
    category: "Profesional",
    flag: "🇮🇹",
    country: "Italia",
    club: "ASD Napoli Est",
    verified: true,
    weightKg: 73,
    views: 980,
    videos: 5,
    career: [
      { years: "2023 – hoy", club: "ASD Napoli Est", detail: "Serie D" },
      { years: "2020 – 2023", club: "US Salerno Giovani", detail: "Primavera" },
    ],
  },
  {
    id: "p3",
    name: "Diego Ramírez",
    age: 27,
    position: "Defensor Central Derecho",
    secondaryPosition: "Lateral Derecho",
    foot: "Derecho",
    height: "1,85 m",
    category: "Profesional",
    flag: "🇪🇸",
    country: "España",
    club: "CD Valencia B",
    verified: false,
    weightKg: 82,
    views: 310,
    videos: 2,
    career: [
      { years: "2022 – hoy", club: "CD Valencia B", detail: "Segunda RFEF" },
      { years: "2018 – 2022", club: "Levante Cantera", detail: "Juvenil A" },
    ],
  },
  {
    id: "p4",
    name: "Andrei Popescu",
    age: 20,
    position: "Portero",
    foot: "Derecho",
    height: "1,90 m",
    category: "Semiprofesional",
    flag: "🇷🇴",
    country: "Rumania",
    club: "CS Dinamic",
    verified: false,
    weightKg: 84,
    views: 150,
    videos: 1,
    career: [
      { years: "2024 – hoy", club: "CS Dinamic", detail: "Liga 2" },
      { years: "2021 – 2024", club: "Academia Cluj", detail: "Sub-19" },
    ],
  },
  {
    id: "p5",
    name: "Tomás Peralta",
    age: 19,
    position: "Extremo Izquierdo",
    foot: "Izquierdo",
    height: "1,74 m",
    category: "Amateur",
    flag: "🇺🇾",
    country: "Uruguay",
    club: "Juventud Unida",
    verified: false,
    weightKg: 68,
    views: 95,
    videos: 2,
    career: [
      { years: "2024 – hoy", club: "Juventud Unida", detail: "Liga amateur" },
    ],
  },
  {
    id: "p6",
    name: "Gabriele Conti",
    age: 26,
    position: "Lateral Izquierdo",
    foot: "Izquierdo",
    height: "1,77 m",
    category: "Semiprofesional",
    flag: "🇮🇹",
    country: "Italia",
    club: "Pro Etna",
    verified: true,
    weightKg: 71,
    views: 540,
    videos: 4,
    career: [
      { years: "2023 – hoy", club: "Pro Etna", detail: "Promozione" },
      { years: "2021 – 2023", club: "Catania Youth", detail: "Under 19" },
    ],
  },
];

// Datos editables del perfil (mismos campos que la entidad User de la plataforma).
export type Profile = {
  career: CareerEntry[];
  nationality: string;
  location: string;
  position: string; // primaryPosition
  secondaryPosition: string; // "" = ninguna
  foot: string; // skillfulFoot: Derecho / Izquierdo / Ambos
  heightCm: string;
  weightKg: string;
  videoUrls: string[]; // links de YouTube
  phone: string;
  social: string; // red social o sitio web
  agencyName: string; // solo agencias
  hasPhoto: boolean;
  photoUri: string; // foto de perfil elegida en el teléfono ("" = sin foto)
  // --- Igual que el perfil de la web ---
  username: string;
  birthday: string; // dd/mm/aaaa
  gender: string; // Masculino / Femenino / Otro
  secondNationality: string; // "" = no tiene
  euPassport: boolean | null; // null = sin responder
  languages: { language: string; level: string }[];
  agent: string; // agente o representante ("" = sin agente)
  socials: Partial<Record<"transfermarkt" | "besoccer" | "instagram" | "tiktok" | "youtube" | "x" | "facebook", string>>;
  extraPhotos: string[]; // hasta 3
  bodyStructure: string;
  cvName: string; // nombre del PDF subido ("" = sin CV)
  // Compatibilidad (Recruit Match): no suma al porcentaje
  markets: string[]; // países donde quiere jugar
  availability: "" | "IMMEDIATE" | "OPEN_TO_OFFERS" | "FROM_DATE" | "UNDER_CONTRACT_UNTIL";
  availabilityDate: string; // dd/mm/aaaa
  salary: string; // tramo; "" = sin especificar
  region: string; // región de residencia (Italia y España)
};

export const INITIAL_PROFILE: Profile = {
  career: [
    { id: "c1", club: "Club Deportivo Norte", country: "Argentina", league: "Liga regional", start: "07/2024", end: "06/2025", category: "Primera" },
    { id: "c2", club: "Atlético Juvenil", country: "Argentina", league: "", start: "07/2022", end: "06/2024", category: "Reserva" },
    { id: "c3", club: "Academia FutboLink", country: "Argentina", league: "Formativas", start: "01/2020", end: "06/2022", category: "U20" },
  ],
  nationality: "Argentina",
  location: "Italia",
  position: "Mediocampista Central",
  secondaryPosition: "Mediocampista Defensivo",
  foot: "Derecho",
  heightCm: "178",
  weightKg: "72",
  videoUrls: [],
  phone: "",
  social: "",
  agencyName: "",
  hasPhoto: false,
  photoUri: "",
  username: "",
  birthday: "",
  gender: "",
  secondNationality: "",
  euPassport: null,
  languages: [{ language: "Español", level: "Nativo" }],
  agent: "",
  socials: {},
  extraPhotos: [],
  bodyStructure: "",
  cvName: "",
  markets: ["Italia"],
  availability: "",
  availabilityDate: "",
  salary: "",
  region: "",
};

// Preferencias de notificación (PATCH /user/:id/notification-preferences).
export type NotificationPrefs = {
  emailNotifyJobMatches: boolean;
  emailNotifyTalentAlerts: boolean;
};

export const INITIAL_PREFS: NotificationPrefs = {
  emailNotifyJobMatches: true,
  emailNotifyTalentAlerts: true,
};

// Datos de ejemplo del perfil (estadísticas y trayectoria).
export const MY_PROFILE = {
  verified: true,
  views: 1284,
  videoPlays: 342,
};

// ---------- Mensajes y propuestas (forma alineada con message-thread.entity.ts)
export type ThreadKind = "SYSTEM" | "PROPOSAL" | "PLAYER_PROP" | "OFFER_SHARE";
export type ThreadStatus = "OPEN" | "ACCEPTED" | "REJECTED" | "EXPIRED";

export type ChatMessage = {
  id: string;
  fromMe: boolean;
  body?: string; // texto escrito por una persona
  bodyKey?: string; // texto del sistema (se traduce)
  hoursAgo: number;
  fromName?: string;
  fromImg?: string | null;
  platform?: boolean; // mensaje de FutboLink
};

export type Thread = {
  id: string;
  kind: ThreadKind;
  subject?: string;
  subjectKey?: string;
  withName: string; // la otra parte
  status: ThreadStatus;
  unread: boolean;
  iAmRecipient: boolean; // true: me escribieron; false: yo envié
  hoursAgo: number; // último mensaje
  messages: ChatMessage[];
  withImg?: string | null;
  withPlatform?: boolean; // la otra parte es FutboLink
  withVerified?: boolean;
  preview?: string; // último mensaje (lista real)
  // Propuesta real (como la web): condiciones, negociación y vencimiento.
  offer?: import("./proposal").ProposalOffer | null;
  negotiation?: import("./proposal").Negotiation | null;
  expiresAt?: string | null;
  requestId?: string | null; // si es una solicitud de representación
  signing?: import("./proposal").Signing | null;
  withId?: string | null;
};

export const MOCK_THREADS: Thread[] = [
  {
    id: "t1",
    withId: "demo-bari-nord",
    kind: "PROPOSAL",
    subject: "Propuesta: Delantero Centro – Eccellenza",
    withName: "ASD Bari Nord",
    status: "OPEN",
    unread: true,
    iAmRecipient: true,
    hoursAgo: 3,
    expiresAt: new Date(Date.now() + 2.5 * 24 * 3600 * 1000).toISOString(),
    offer: {
      type: "CONTRACT",
      organization: { name: "ASD Bari Nord" },
      league: { name: "Eccellenza Puglia" },
      position: "Delantero Centro",
      salaryAmount: 800,
      salaryCurrency: "EUR",
      salaryPeriod: "MONTH",
      bonuses: "",
      housing: true,
      flights: true,
      perDiem: null,
      car: null,
      gym: null,
      duration: "1 temporada",
      startDate: null,
      requirements: "Pasaporte UE",
    },
    messages: [
      {
        id: "t1m1",
        fromMe: false,
        body: "Hola, vimos tu perfil y nos interesa que seas parte del plantel para la próxima temporada. Ofrecemos €800 mensuales y alojamiento.",
        hoursAgo: 3,
      },
    ],
  },
  {
    id: "t2",
    kind: "SYSTEM",
    subjectKey: "sys.welcomeSubject",
    withName: "FutboLink",
    status: "OPEN",
    unread: true,
    iAmRecipient: true,
    hoursAgo: 30,
    messages: [{ id: "t2m1", fromMe: false, bodyKey: "sys.welcomeBody", hoursAgo: 30 }],
  },
  {
    id: "t3",
    kind: "OFFER_SHARE",
    subject: "Oferta compartida: Preparador Físico – Prima Categoria",
    withName: "Marco Bellini",
    status: "OPEN",
    unread: false,
    iAmRecipient: true,
    hoursAgo: 50,
    messages: [
      {
        id: "t3m1",
        fromMe: false,
        body: "Te comparto esta oferta, creo que puede interesarte.",
        hoursAgo: 50,
      },
    ],
  },
  {
    id: "t4",
    kind: "PROPOSAL",
    subject: "Propuesta: Lateral Izquierdo – Promozione",
    withName: "Pro Etna",
    status: "ACCEPTED",
    unread: false,
    iAmRecipient: true,
    hoursAgo: 120,
    messages: [
      { id: "t4m1", fromMe: false, body: "Te ofrecemos sumarte al plantel de Promozione.", hoursAgo: 140 },
      { id: "t4m2", fromMe: true, body: "Acepto, muchas gracias.", hoursAgo: 125 },
      { id: "t4m3", fromMe: false, body: "Perfecto, te escribimos con los detalles.", hoursAgo: 120 },
    ],
  },
  {
    id: "t5",
    kind: "PLAYER_PROP",
    subject: "Propuesta: Mediocampista Central – Liga 2",
    withName: "CS Dinamic",
    status: "OPEN",
    unread: false,
    iAmRecipient: false,
    hoursAgo: 72,
    messages: [
      {
        id: "t5m1",
        fromMe: true,
        body: "Hola, soy mediocampista y me interesa la oferta de Liga 2. Les dejo mi perfil.",
        hoursAgo: 72,
      },
    ],
  },
];

// ---------- Herramientas de ofertante
// Roles de Staff del catálogo de la plataforma (job-offer.catalog.ts).
export const STAFF_ROLES = [
  "Entrenador",
  "Entrenador de Porteros",
  "Preparador Físico",
  "Director Deportivo",
  "Ojeador Scout",
  "Analista",
  "Fisioterapeuta",
  "Médico",
  "Nutricionista",
  "Psicólogo",
  "Coordinador",
  "Jefe de Reclutamiento",
  "Utillero",
  "Árbitro",
  "Representante",
  "Periodista",
  "Marketing Digital",
  "Administrativo",
];

export const SPORT_GENRES = ["Masculino", "Femenino", "Ambos", "Indistinto"];
export const CATEGORIES = ["Amateur", "Semiprofesional", "Profesional"];
export const EXTRAS = [
  "Alojamiento",
  "Vuelos",
  "Transporte",
  "Auto",
  "Gimnasio",
  "Viáticos",
  "Comida",
  "Premios por rendimiento",
];
export const CURRENCIES = ["€", "US$", "£"];

// ACTIVE: visible en el Mercado. PENDING: en revisión antes de publicarse.
export type MyOfferStatus = "ACTIVE" | "PENDING" | "CLOSED";

export type Candidate = {
  playerId: string;
  hoursAgo: number;
  viewed: boolean;
  interested: boolean; // "Me interesa"
  inReview: boolean; // el ofertante abrió la lista de postulantes
  shortlisted: boolean; // candidato preseleccionado dentro de esta oferta
  // Con cuenta real llegan con la oferta (para mostrar las caras de los nuevos en el inicio).
  name?: string;
  photo?: string | null;
  position?: string;
};

export type MyOffer = {
  id: string;
  type: OfferType;
  title: string;
  status: MyOfferStatus;
  postedHoursAgo: number;
  candidates: Candidate[];
  logo?: string | null;
  alerted?: number; // a cuántas personas se les avisó al publicar (como la web)
  country?: string;
};

export const INITIAL_MY_OFFERS: MyOffer[] = [
  {
    id: "mo1",
    type: "player",
    title: "Delantero Centro – Eccellenza",
    status: "ACTIVE",
    postedHoursAgo: 96,
    candidates: [
      { playerId: "p1", hoursAgo: 5, viewed: false, interested: false, inReview: false, shortlisted: false },
      { playerId: "p5", hoursAgo: 20, viewed: false, interested: false, inReview: false, shortlisted: false },
      { playerId: "p2", hoursAgo: 40, viewed: true, interested: true, inReview: false, shortlisted: false },
    ],
  },
  {
    id: "mo2",
    type: "player",
    title: "Portero – Promozione",
    status: "ACTIVE",
    postedHoursAgo: 170,
    candidates: [
      { playerId: "p4", hoursAgo: 60, viewed: true, interested: false, inReview: false, shortlisted: true },
    ],
  },
];

export type Folder = { id: string; name: string; playerIds: string[] };

export const INITIAL_FOLDERS: Folder[] = [
  { id: "f1", name: "Delanteros", playerIds: ["p1"] },
  { id: "f2", name: "Para ver en vivo", playerIds: [] },
];

// Portafolio de la agencia: jugadores que representa (o que ya les pidió representación).
export type PortfolioEntry = { playerId: string; status: "active" | "pending" };

export const INITIAL_PORTFOLIO: PortfolioEntry[] = [
  { playerId: "p1", status: "active" },
  { playerId: "p2", status: "active" },
  { playerId: "p3", status: "pending" },
];

// Créditos de postulación por mes (cada postulación en nombre de un jugador gasta 1).
export const MONTHLY_CREDITS = 10;

// Postulación hecha por la agencia en nombre de un jugador.
export type AgencyApplication = { playerId: string; offerId: string };

// Planes. Se contratan en la web; la app solo los muestra (reglas de las tiendas).
export type VisibilityPlan = "free" | "amateur" | "semiprofesional" | "profesional";
export type RecruitPlan = "free" | "basic" | "pro" | "match";
export type Plans = { visibility: VisibilityPlan; recruit: RecruitPlan };

export const VISIBILITY_PLANS: VisibilityPlan[] = ["free", "amateur", "semiprofesional", "profesional"];
export const RECRUIT_PLANS: RecruitPlan[] = ["free", "basic", "pro", "match"];
export const INITIAL_PLANS: Plans = { visibility: "free", recruit: "free" };

// Verificación del perfil ("Verificado por FutboLink").
export type VerificationStatus = "none" | "pending" | "verified";

// Páginas de organización (club, academia, agencia, liga…), como en la web.
export const ORG_TYPES = [
  "CLUB",
  "ACADEMY",
  "TOURNAMENT_ORGANIZER",
  "FORMATION_SCHOOL",
  "AGENCY",
  "LEAGUE",
  "FEDERATION",
  "NATIONAL_TEAM",
] as const;
export type OrgType = (typeof ORG_TYPES)[number];
export type OrgStatus = "DRAFT" | "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "DEACTIVATED";

export type OrgPage = {
  id: string;
  type: OrgType;
  name: string;
  country: string;
  region: string;
  foundationYear: string;
  description: string;
  website: string;
  contactEmail: string;
  phone: string;
  instagram: string;
  twitter: string;
  youtube: string;
  facebook: string;
  tiktok: string;
  status: OrgStatus;
  rejectionReason?: string;
};

export const EMPTY_ORG: Omit<OrgPage, "id" | "status"> = {
  type: "CLUB",
  name: "",
  country: "",
  region: "",
  foundationYear: "",
  description: "",
  website: "",
  contactEmail: "",
  phone: "",
  instagram: "",
  twitter: "",
  youtube: "",
  facebook: "",
  tiktok: "",
};

export const ORG_SOCIALS = ["instagram", "twitter", "youtube", "facebook", "tiktok"] as const;

export const INITIAL_PAGES: OrgPage[] = [
  {
    ...EMPTY_ORG,
    id: "org1",
    type: "ACADEMY",
    name: "Academia Norte",
    country: "Italia",
    region: "Lombardía",
    foundationYear: "2012",
    description: "Academia de formación para juveniles de 12 a 19 años.",
    website: "https://academianorte.example",
    contactEmail: "contacto@academianorte.example",
    instagram: "@academianorte",
    status: "APPROVED",
  },
  {
    ...EMPTY_ORG,
    id: "org2",
    type: "AGENCY",
    name: "Sports Link",
    country: "Argentina",
    region: "Buenos Aires",
    status: "REJECTED",
    rejectionReason: "Ya existe una página oficial con este nombre.",
  },
];

// Avisos (módulo Notifications de la plataforma). El texto sale de notif.<TYPE>.
export type NotificationType =
  | "PROFILE_VIEW"
  | "APPLICATION_IN_REVIEW"
  | "APPLICATION_PROFILE_VIEWED"
  | "APPLICATION_INTEREST"
  | "JOB_MATCH"
  | "PROPOSAL_RECEIVED"
  | "APPLICATION_RECEIVED"
  | "TALENT_MATCH";

export type AppNotification = {
  id: string;
  type: NotificationType;
  hoursAgo: number;
  read: boolean;
  // Quién ve el aviso: quienes buscan oportunidades o quienes publican ofertas.
  audience: "seeker" | "offerer";
  who?: string; // nombre de persona u organización
  offer?: string; // título de oferta
  message?: string; // texto real del servidor (avisos de la web)
  meta?: Record<string, any>; // datos del aviso de la web (oferta, jugador, propuesta, a dónde lleva)
  source?: { id?: string; name?: string; imgUrl?: string; isFutbolink?: boolean }; // quién lo generó
};

export const INITIAL_NOTIFICATIONS: AppNotification[] = [
  { id: "n1", type: "PROFILE_VIEW", hoursAgo: 2, read: false, audience: "seeker", who: "ASD Bari Nord" },
  { id: "n2", type: "APPLICATION_PROFILE_VIEWED", hoursAgo: 9, read: false, audience: "seeker", who: "FC Săgeata", offer: "Portero – Liga 2" },
  { id: "n3", type: "JOB_MATCH", hoursAgo: 20, read: true, audience: "seeker", offer: "Delantero Centro – Eccellenza" },
  { id: "n4", type: "PROPOSAL_RECEIVED", hoursAgo: 30, read: true, audience: "seeker", who: "Sports Link" },
  { id: "n5", type: "APPLICATION_INTEREST", hoursAgo: 52, read: true, audience: "seeker", who: "Perth United SC" },
  { id: "n6", type: "APPLICATION_RECEIVED", hoursAgo: 3, read: false, audience: "offerer", who: "Matías Ferreyra", offer: "Delantero Centro – Eccellenza" },
  { id: "n7", type: "TALENT_MATCH", hoursAgo: 14, read: false, audience: "offerer", who: "Lucas Benítez" },
  { id: "n8", type: "APPLICATION_RECEIVED", hoursAgo: 40, read: true, audience: "offerer", who: "Joaquín Aranda", offer: "Delantero Centro – Eccellenza" },
];

// Estado de una postulación, como en la web: Postulado → En revisión → Perfil visto → Interés.
export type ApplicationStatus = "PENDING" | "IN_REVIEW" | "PROFILE_VIEWED" | "INTERESTED";
export const APPLICATION_STATUSES: ApplicationStatus[] = ["PENDING", "IN_REVIEW", "PROFILE_VIEWED", "INTERESTED"];

export function candidateStatus(c: Candidate): ApplicationStatus {
  if (c.interested) return "INTERESTED";
  if (c.viewed) return "PROFILE_VIEWED";
  if (c.inReview) return "IN_REVIEW";
  return "PENDING";
}
