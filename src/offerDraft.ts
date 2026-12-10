import { CURRENCIES, MyOffer, Offer, OfferType } from "./data";

// Formulario de oferta (publicar, editar o duplicar).
export type OfferDraft = {
  type: OfferType;
  position: string;
  title: string;
  country: string;
  city: string;
  category: string;
  genre: string;
  salary: string;
  currency: string;
  contract: string;
  minAge: string;
  maxAge: string;
  description: string;
  extras: string[];
  // Campos de la web (CreateJob): posiciones de jugador, deporte, contrato, requisitos y logo.
  positions: string[];
  sport: string;
  contractType: string;
  minExperience: string;
  euPassport: "Si" | "No";
  travel: "Si" | "No";
  logo: string;
  orgPageId: string; // página de liga/club/organización elegida (pone su logo)
  orgName: string;
  // Búsqueda nueva de la web (8 pasos): mercados por continente, pie hábil y para cuándo.
  markets?: string[]; // NA, CA, SA, EU, AS, AF, OC (vacío = todos)
  foot?: string; // Derecho | Izquierdo | Ambidiestro
  joinBy?: string; // NOW | NEXT_SEASON | FLEXIBLE
  // Solo admin (como "Programar oferta" del panel de la web).
  anonymous?: boolean; // publicar sin mostrar quién busca (se ve la liga/organización)
  scheduledAt?: string; // ISO: se publica sola en esa fecha y hora
  tier?: "BASIC" | "PREMIUM";
};

// Mismas listas que el formulario de la web.
export const OFFER_SPORTS = ["Fútbol 11", "Futsal", "Fútbol Base", "Fútbol Playa", "Pruebas"];
export const OFFER_CATEGORIES = ["Amateur", "Semiprofesional", "Profesional", "Fútbol base"];
export const OFFER_CONTRACT_TYPES = ["Contrato Profesional", "Semiprofesional", "Amateur", "Contrato de cesión", "Prueba"];
export const OFFER_DURATIONS = [
  "Contrato Temporal",
  "Por temporada",
  "Contrato indefinido",
  "Pasantía/Prácticas",
  "Freelance",
  "Autónomo",
  "Otro tipo de contrato",
];
export const OFFER_EXPERIENCE = ["Amateur", "Semiprofesional", "Profesional", "Experiencia en ligas similares"];
export const ALL_POSITIONS = "__ALL_POSITIONS__";

export const EMPTY_DRAFT: OfferDraft = {
  type: "player",
  position: "",
  title: "",
  country: "",
  city: "",
  category: "Amateur",
  genre: "Masculino",
  salary: "",
  currency: "€",
  contract: "",
  minAge: "",
  maxAge: "",
  description: "",
  extras: [],
  positions: [],
  sport: "Fútbol 11",
  contractType: "",
  minExperience: "Amateur",
  euPassport: "Si",
  travel: "Si",
  logo: "",
  orgPageId: "",
  orgName: "",
};

// Arma el formulario a partir de una oferta publicada; sin ella, usa lo básico de la oferta propia.
export function offerToDraft(offer: Offer | null | undefined, my?: MyOffer): OfferDraft {
  if (!offer) {
    return { ...EMPTY_DRAFT, type: my?.type ?? "player", title: my?.title ?? "" };
  }
  const currency = CURRENCIES.find((c) => offer.salary.startsWith(c)) ?? "€";
  const salary = offer.salary.startsWith(currency) ? offer.salary.slice(currency.length) : offer.salary;
  const city = offer.region.includes(",") ? offer.region.split(",")[0].trim() : "";
  return {
    type: offer.type,
    position: offer.positions[0] ?? "",
    title: offer.title,
    country: offer.country,
    city,
    category: offer.category,
    genre: offer.sportGenres,
    salary: salary.trim(),
    currency,
    contract: offer.contractDuration,
    minAge: offer.minAge ? String(offer.minAge) : "",
    maxAge: offer.maxAge ? String(offer.maxAge) : "",
    description: offer.description,
    extras: offer.extras ?? [],
    positions: offer.type === "player" ? offer.positions : [],
    sport: EMPTY_DRAFT.sport,
    contractType: offer.contractTypes ?? "",
    minExperience: offer.minExperience || EMPTY_DRAFT.minExperience,
    euPassport: offer.euPassport,
    travel: offer.availabilityToTravel,
    logo: offer.logo ?? "",
    orgPageId: offer.orgPageId ?? "",
    orgName: offer.orgPageId ? offer.club : "",
  };
}
