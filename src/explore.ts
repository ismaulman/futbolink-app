// Datos de ejemplo de Fichajes y Noticias. Más adelante vienen de la API
// (/fichajes y /news de la plataforma).

export type SigningType = "TRASPASO" | "CESION" | "LIBRE";

export type Signing = {
  id: string;
  playerName: string;
  position: string; // del catálogo de posiciones
  age?: number;
  fromClub: string | null; // null = agente libre
  toClub: string;
  toLeague?: string;
  flag: string;
  toCountry: string;
  type: SigningType;
  date: string; // AAAA-MM-DD
  agency?: string;
  views: number;
};

// Fichajes reales publicados en futbolink.net (los más nuevos primero).
export const MOCK_SIGNINGS: Signing[] = [
  { id: "s1", playerName: "A. Cadena Almeida", position: "Extremo Izquierdo", fromClub: "Cotronei 1994", toClub: "Pietramontecorvino", toLeague: "Eccellenza", flag: "🇮🇹", toCountry: "Italia", type: "TRASPASO", date: "2026-11-09", views: 0 },
  { id: "s2", playerName: "M. Lyrio", position: "Lateral Izquierdo", fromClub: "Concórdia AC", toClub: "Ljungskile SK", toLeague: "Superettan", flag: "🇸🇪", toCountry: "Suecia", type: "TRASPASO", date: "2026-11-01", views: 0 },
  { id: "s3", playerName: "I. Areso", position: "Delantero Centro", fromClub: "Deportivo Murcia FC", toClub: "Pizzo", toLeague: "Promozione", flag: "🇮🇹", toCountry: "Italia", type: "TRASPASO", date: "2026-11-01", views: 0 },
  { id: "s4", playerName: "J. Real", position: "Delantero Centro", fromClub: "Marbella Fútbol Club", toClub: "Guardiagrele 2016", toLeague: "Prima Categoria", flag: "🇮🇹", toCountry: "Italia", type: "TRASPASO", date: "2026-10-16", views: 0 },
  { id: "s5", playerName: "A. Ghazi", position: "Portero", fromClub: "AS Académie Lanoria", toClub: "Academia de Real Internacional", flag: "🇪🇸", toCountry: "España", type: "TRASPASO", date: "2026-10-05", views: 0 },
  { id: "s6", playerName: "M. López", position: "Delantero Centro", fromClub: "CSyD Presidente Derqui", toClub: "Caprioli", toLeague: "Prima Categoria", flag: "🇮🇹", toCountry: "Italia", type: "TRASPASO", date: "2026-09-01", views: 0 },
  { id: "s7", playerName: "E. Edward", position: "Delantero Centro", fromClub: "SV Juliana '31", toClub: "Sportfreunde Lotte", toLeague: "Regionalliga West", flag: "🇩🇪", toCountry: "Alemania", type: "TRASPASO", date: "2026-09-01", views: 0 },
  { id: "s8", playerName: "P. Serna", position: "Mediocampista Izquierdo", fromClub: null, toClub: "CP El Ejido", toLeague: "División de Honor Andaluza", flag: "🇪🇸", toCountry: "España", type: "LIBRE", date: "2026-08-31", views: 0 },
  { id: "s9", playerName: "A. Cadena Almeida", position: "Extremo Izquierdo", fromClub: null, toClub: "Cotronei 1994", toLeague: "Promozione", flag: "🇮🇹", toCountry: "Italia", type: "LIBRE", date: "2026-08-05", views: 0 },
];

export type NewsItem = {
  id: string;
  title: string;
  summary: string;
  category: NewsCategory;
  date: string;
  body: string[];
};

export const NEWS_CATEGORIES = [
  "Mercado",
  "Transferencias",
  "Oportunidades",
  "Fútbol",
  "FutboLink",
  "Internacional",
] as const;
export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

export const MOCK_NEWS: NewsItem[] = [
  {
    id: "n1",
    title: "Cómo armar un perfil que los clubes quieran abrir",
    summary: "Foto, posición, video y trayectoria: lo que mira un reclutador en los primeros segundos.",
    category: "FutboLink",
    date: "2026-10-29",
    body: [
      "Un perfil completo se abre más. Cargá una foto clara, tu posición principal y, si podés, un video de tus mejores jugadas.",
      "La trayectoria ordenada, con club, años y categoría, ayuda a que el reclutador entienda tu nivel sin tener que preguntar.",
    ],
  },
  {
    id: "n2",
    title: "Ventana de pases: qué mercados abren primero",
    summary: "Italia y España concentran la mayor cantidad de ofertas abiertas este mes.",
    category: "Mercado",
    date: "2026-10-26",
    body: [
      "Las categorías semiprofesionales de Italia y España publican la mayor cantidad de ofertas al inicio de la ventana.",
      "Si buscás oportunidades en Europa, conviene tener el pasaporte al día y el perfil verificado.",
    ],
  },
  {
    id: "n3",
    title: "Tres cesiones que movieron el mercado esta semana",
    summary: "Jugadores jóvenes que salen a ganar minutos en divisiones inferiores.",
    category: "Transferencias",
    date: "2026-10-22",
    body: [
      "Las cesiones siguen siendo el camino más usado para que los juveniles sumen minutos.",
      "Mirá la sección Fichajes para ver todos los movimientos confirmados por las dos partes.",
    ],
  },
  {
    id: "n4",
    title: "Ofertas para porteros: por qué hay tanta demanda",
    summary: "Los clubes de ascenso buscan porteros con experiencia y pasaporte europeo.",
    category: "Oportunidades",
    date: "2026-10-15",
    body: [
      "La posición de portero es una de las que más ofertas abiertas tiene en relación con los perfiles disponibles.",
      "Si sos portero, destacá tus partidos jugados y cualquier video de atajadas en tu perfil.",
    ],
  },
];
