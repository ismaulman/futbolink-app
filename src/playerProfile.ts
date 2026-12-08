import { emojiFlag } from "./flags";
// Opciones del perfil, las mismas que pide la web (helpers/playerProfileOptions,
// ProfileFormUi y types/recruitMatch). Si cambian allá, cambiarlas acá.

export const FEET = ["Derecho", "Izquierdo", "Ambidiestro"];
export const BODY_STRUCTURES = ["Ectomorfo", "Mesomorfo", "Endomorfo", "Atlética", "Musculosa"];
export const GENDERS = ["Masculino", "Femenino", "Otro"];

export const LANGUAGE_LEVELS = ["Básico", "Intermedio", "Avanzado", "Nativo"] as const;
export const LANGUAGES: { name: string; flag: string }[] = [
  { name: "Español", flag: "🇪🇸" },
  { name: "Inglés", flag: "🇬🇧" },
  { name: "Italiano", flag: "🇮🇹" },
  { name: "Portugués", flag: "🇵🇹" },
  { name: "Francés", flag: "🇫🇷" },
  { name: "Alemán", flag: "🇩🇪" },
  { name: "Árabe", flag: "🇸🇦" },
  { name: "Ruso", flag: "🇷🇺" },
  { name: "Chino", flag: "🇨🇳" },
  { name: "Turco", flag: "🇹🇷" },
  { name: "Neerlandés", flag: "🇳🇱" },
  { name: "Polaco", flag: "🇵🇱" },
  { name: "Rumano", flag: "🇷🇴" },
  { name: "Griego", flag: "🇬🇷" },
  { name: "Croata", flag: "🇭🇷" },
  { name: "Serbio", flag: "🇷🇸" },
  { name: "Ucraniano", flag: "🇺🇦" },
  { name: "Japonés", flag: "🇯🇵" },
];

export type SocialKey = "transfermarkt" | "besoccer" | "instagram" | "tiktok" | "youtube" | "x" | "facebook";
export const SOCIAL_NETWORKS: { key: SocialKey; label: string; icon: string; placeholder: string }[] = [
  { key: "instagram", label: "Instagram", icon: "logo-instagram", placeholder: "@usuario" },
  { key: "transfermarkt", label: "Transfermarkt", icon: "stats-chart", placeholder: "transfermarkt.com/..." },
  { key: "besoccer", label: "BeSoccer", icon: "football", placeholder: "besoccer.com/..." },
  { key: "tiktok", label: "TikTok", icon: "logo-tiktok", placeholder: "@usuario" },
  { key: "youtube", label: "YouTube", icon: "logo-youtube", placeholder: "youtube.com/..." },
  { key: "x", label: "X", icon: "logo-twitter", placeholder: "@usuario" },
  { key: "facebook", label: "Facebook", icon: "logo-facebook", placeholder: "facebook.com/..." },
];

export const SALARY_RANGES = [
  { value: "LT_250", label: "< €250" },
  { value: "R_250_500", label: "€250 – €500" },
  { value: "R_500_750", label: "€500 – €750" },
  { value: "R_750_1000", label: "€750 – €1.000" },
  { value: "R_1000_1500", label: "€1.000 – €1.500" },
  { value: "R_1500_2000", label: "€1.500 – €2.000" },
  { value: "R_2000_3000", label: "€2.000 – €3.000" },
  { value: "R_3000_5000", label: "€3.000 – €5.000" },
  { value: "GT_5000", label: "€5.000 – €10.000" },
  { value: "R_10000_25000", label: "€10.000 – €25.000" },
  { value: "GT_25000", label: "> €25.000" },
] as const;

export type Availability = "IMMEDIATE" | "OPEN_TO_OFFERS" | "FROM_DATE" | "UNDER_CONTRACT_UNTIL";
export const AVAILABILITIES: Availability[] = ["IMMEDIATE", "OPEN_TO_OFFERS", "FROM_DATE", "UNDER_CONTRACT_UNTIL"];

export const MAX_VIDEOS = 3;
export const MAX_EXTRA_PHOTOS = 3;

// Países más usados en FutboLink (nombre como lo guarda la web + bandera).
export const COUNTRIES: { name: string; flag: string }[] = [
  { name: "Argentina", flag: "🇦🇷" },
  { name: "Italia", flag: "🇮🇹" },
  { name: "España", flag: "🇪🇸" },
  { name: "Uruguay", flag: "🇺🇾" },
  { name: "Brasil", flag: "🇧🇷" },
  { name: "Chile", flag: "🇨🇱" },
  { name: "Paraguay", flag: "🇵🇾" },
  { name: "Bolivia", flag: "🇧🇴" },
  { name: "Perú", flag: "🇵🇪" },
  { name: "Ecuador", flag: "🇪🇨" },
  { name: "Colombia", flag: "🇨🇴" },
  { name: "Venezuela", flag: "🇻🇪" },
  { name: "México", flag: "🇲🇽" },
  { name: "Estados Unidos", flag: "🇺🇸" },
  { name: "Canadá", flag: "🇨🇦" },
  { name: "Costa Rica", flag: "🇨🇷" },
  { name: "Guatemala", flag: "🇬🇹" },
  { name: "Honduras", flag: "🇭🇳" },
  { name: "Panamá", flag: "🇵🇦" },
  { name: "Portugal", flag: "🇵🇹" },
  { name: "Francia", flag: "🇫🇷" },
  { name: "Alemania", flag: "🇩🇪" },
  { name: "Inglaterra", flag: "🏴" },
  { name: "Escocia", flag: "🏴" },
  { name: "Irlanda", flag: "🇮🇪" },
  { name: "Países Bajos", flag: "🇳🇱" },
  { name: "Bélgica", flag: "🇧🇪" },
  { name: "Suiza", flag: "🇨🇭" },
  { name: "Austria", flag: "🇦🇹" },
  { name: "Grecia", flag: "🇬🇷" },
  { name: "Chipre", flag: "🇨🇾" },
  { name: "Malta", flag: "🇲🇹" },
  { name: "San Marino", flag: "🇸🇲" },
  { name: "Rumania", flag: "🇷🇴" },
  { name: "Bulgaria", flag: "🇧🇬" },
  { name: "Serbia", flag: "🇷🇸" },
  { name: "Croacia", flag: "🇭🇷" },
  { name: "Eslovenia", flag: "🇸🇮" },
  { name: "Albania", flag: "🇦🇱" },
  { name: "Montenegro", flag: "🇲🇪" },
  { name: "Polonia", flag: "🇵🇱" },
  { name: "Hungría", flag: "🇭🇺" },
  { name: "República Checa", flag: "🇨🇿" },
  { name: "Eslovaquia", flag: "🇸🇰" },
  { name: "Ucrania", flag: "🇺🇦" },
  { name: "Turquía", flag: "🇹🇷" },
  { name: "Dinamarca", flag: "🇩🇰" },
  { name: "Suecia", flag: "🇸🇪" },
  { name: "Noruega", flag: "🇳🇴" },
  { name: "Finlandia", flag: "🇫🇮" },
  { name: "Islandia", flag: "🇮🇸" },
  { name: "Estonia", flag: "🇪🇪" },
  { name: "Letonia", flag: "🇱🇻" },
  { name: "Lituania", flag: "🇱🇹" },
  { name: "Georgia", flag: "🇬🇪" },
  { name: "Armenia", flag: "🇦🇲" },
  { name: "Marruecos", flag: "🇲🇦" },
  { name: "Túnez", flag: "🇹🇳" },
  { name: "Egipto", flag: "🇪🇬" },
  { name: "Arabia Saudita", flag: "🇸🇦" },
  { name: "Emiratos Árabes Unidos", flag: "🇦🇪" },
  { name: "Qatar", flag: "🇶🇦" },
  { name: "Japón", flag: "🇯🇵" },
  { name: "Corea del Sur", flag: "🇰🇷" },
  { name: "China", flag: "🇨🇳" },
  { name: "India", flag: "🇮🇳" },
  { name: "Tailandia", flag: "🇹🇭" },
  { name: "Indonesia", flag: "🇮🇩" },
  { name: "Australia", flag: "🇦🇺" },
  { name: "Nueva Zelanda", flag: "🇳🇿" },
  { name: "Sudáfrica", flag: "🇿🇦" },
  { name: "Nigeria", flag: "🇳🇬" },
  { name: "Senegal", flag: "🇸🇳" },
  { name: "Camerún", flag: "🇨🇲" },
  { name: "Ghana", flag: "🇬🇭" },
  { name: "Costa de Marfil", flag: "🇨🇮" },
];

export const flagOf = (country: string) => COUNTRIES.find((c) => c.name === country)?.flag ?? emojiFlag(country);

// dd/mm/aaaa → edad (o null si la fecha no es válida).
export function ageFrom(birthday: string): number | null {
  const m = birthday.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  if (Number.isNaN(d.getTime()) || d.getDate() !== Number(m[1])) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) age--;
  return age >= 5 && age <= 90 ? age : null;
}

// Escribe dd/mm/aaaa a medida que se tipean números.
export function maskDate(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join("/");
}

// Regiones para "¿Dónde vivís hoy?" (utils/regions.ts de la web).
export const REGIONS_BY_COUNTRY: Record<string, string[]> = {
  Italia: [
    "Abruzzo", "Basilicata", "Calabria", "Campania", "Emilia-Romagna",
    "Friuli-Venezia Giulia", "Lazio", "Liguria", "Lombardia", "Marche",
    "Molise", "Piemonte", "Puglia", "Sardegna", "Sicilia", "Toscana",
    "Trentino-Alto Adige", "Umbria", "Valle d'Aosta", "Veneto",
  ],
  España: [
    "Andalucía", "Aragón", "Asturias", "Canarias", "Cantabria",
    "Castilla-La Mancha", "Castilla y León", "Cataluña", "Ceuta",
    "Comunidad de Madrid", "Comunidad Valenciana", "Extremadura", "Galicia",
    "Islas Baleares", "La Rioja", "Melilla", "Navarra", "País Vasco",
    "Región de Murcia",
  ],
};
