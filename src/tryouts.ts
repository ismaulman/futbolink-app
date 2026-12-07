// Pruebas (tryouts) y cursos publicados en FutboLink (ICurso de la web). Datos de ejemplo.

export const TRYOUT_TYPES = ["Open Tryout", "Scouting Camp", "Prueba presencial", "Prueba online"];

// Categorías de la web: Pruebas/Tryouts van a "Pruebas"; el resto, a "Cursos".
export type CourseCategory = "Curso" | "Master" | "Seminario" | "Diplomatura" | "Pruebas" | "Tryouts";
export const isTryout = (c: CourseCategory) => c === "Pruebas" || c === "Tryouts";

export type Course = {
  id: string;
  title: string;
  description: string;
  category: CourseCategory;
  country: string;
  flag: string;
  language: string;
  modality: string; // en pruebas, uno de TRYOUT_TYPES
  contact: string; // mail, link o teléfono
};

export const COURSES: Course[] = [
  {
    id: "c1",
    title: "Open Tryout Sub-19 – Valencia",
    description:
      "Jornada de prueba abierta para jugadores nacidos entre 2007 y 2009. Entrenamiento con el cuerpo técnico, partido y devolución individual. Cupos limitados.",
    category: "Tryouts",
    country: "España",
    flag: "🇪🇸",
    language: "Español",
    modality: "Open Tryout",
    contact: "pruebas@academiavalencia.es",
  },
  {
    id: "c2",
    title: "Scouting Camp Serie D – Puglia",
    description:
      "Tres días de entrenamientos y partidos frente a directores deportivos de Serie D y Eccellenza. Incluye alojamiento y comidas.",
    category: "Pruebas",
    country: "Italia",
    flag: "🇮🇹",
    language: "Italiano",
    modality: "Scouting Camp",
    contact: "https://www.futbolink.net",
  },
  {
    id: "c3",
    title: "Prueba online – Club de Liga 2 Rumania",
    description: "Enviá un partido completo y tus estadísticas de la última temporada. El club responde en 15 días.",
    category: "Pruebas",
    country: "Rumania",
    flag: "🇷🇴",
    language: "Inglés",
    modality: "Prueba online",
    contact: "+40 721 000 000",
  },
  {
    id: "c4",
    title: "Curso de Analista Táctico en Fútbol",
    description:
      "Aprendé a analizar partidos de forma profesional con herramientas de video y conceptos de táctica moderna. Ideal para entrenadores, scouts y analistas.",
    category: "Curso",
    country: "España",
    flag: "🇪🇸",
    language: "Español",
    modality: "100% online",
    contact: "info@escueladefutbolpro.com",
  },
  {
    id: "c5",
    title: "Máster en Dirección Deportiva",
    description: "Gestión de plantillas, mercado de pases, scouting y finanzas de club. Clases en vivo y prácticas en clubes.",
    category: "Master",
    country: "Italia",
    flag: "🇮🇹",
    language: "Italiano",
    modality: "Semipresencial",
    contact: "https://www.futbolink.net",
  },
];
