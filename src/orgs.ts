// Páginas públicas de ligas y clubes (como /pages/[slug] de la web: tipo LEAGUE y CLUB).
// Datos de ejemplo hasta conectar /organization-pages de la API.
import { Offer } from "./data";
import { MOCK_SIGNINGS, Signing } from "./explore";

export type League = {
  id: string;
  name: string;
  country: string;
  flag: string;
  division: string; // "Primera división", "Quinta división"…
  level: "Profesional" | "Semiprofesional" | "Amateur";
  color: string; // color de la tarjeta
  clubsCount: number;
  logo?: string | null;
  banner?: string | null;
};

export type Club = {
  id: string;
  name: string;
  leagueId: string;
  city: string;
  founded: string;
  colors: [string, string]; // colores del club (escudo y portada)
  about: string;
  logo?: string | null;
  banner?: string | null;
  country?: string;
};

export const LEAGUES: League[] = [
  { id: "serie-d", name: "Serie D", country: "Italia", flag: "🇮🇹", division: "Cuarta división", level: "Semiprofesional", color: "#1d4ed8", clubsCount: 166 },
  { id: "eccellenza", name: "Eccellenza", country: "Italia", flag: "🇮🇹", division: "Quinta división", level: "Semiprofesional", color: "#0f766e", clubsCount: 520 },
  { id: "promozione", name: "Promozione", country: "Italia", flag: "🇮🇹", division: "Sexta división", level: "Amateur", color: "#7c3aed", clubsCount: 900 },
  { id: "prima-categoria", name: "Prima Categoria", country: "Italia", flag: "🇮🇹", division: "Séptima división", level: "Amateur", color: "#b45309", clubsCount: 1200 },
  { id: "federal-a", name: "Torneo Federal A", country: "Argentina", flag: "🇦🇷", division: "Tercera división", level: "Semiprofesional", color: "#0369a1", clubsCount: 37 },
  { id: "liga-2-ro", name: "Liga 2", country: "Rumania", flag: "🇷🇴", division: "Segunda división", level: "Profesional", color: "#be123c", clubsCount: 22 },
  { id: "tercera-rfef", name: "Tercera RFEF", country: "España", flag: "🇪🇸", division: "Quinta división", level: "Semiprofesional", color: "#c2410c", clubsCount: 324 },
  { id: "npl-victoria", name: "NPL Victoria", country: "Australia", flag: "🇦🇺", division: "Segunda división", level: "Semiprofesional", color: "#15803d", clubsCount: 14 },
  { id: "segunda-uy", name: "Segunda División", country: "Uruguay", flag: "🇺🇾", division: "Segunda división", level: "Profesional", color: "#0284c7", clubsCount: 14 },
];

export const CLUBS: Club[] = [
  { id: "bari-nord", name: "ASD Bari Nord", leagueId: "eccellenza", city: "Bari", founded: "1974", colors: ["#1e3a8a", "#f8fafc"], about: "Club de la Puglia con cantera propia y primer equipo en Eccellenza. Busca jugadores jóvenes con hambre de crecer." },
  { id: "pro-etna", name: "Pro Etna", leagueId: "promozione", city: "Catania", founded: "1998", colors: ["#b91c1c", "#facc15"], about: "Equipo siciliano que apuesta por el juego asociado y el desarrollo de jugadores extranjeros." },
  { id: "verona-sud", name: "Polisportiva Verona Sud", leagueId: "prima-categoria", city: "Verona", founded: "2003", colors: ["#1e40af", "#fbbf24"], about: "Club amateur del Véneto con alojamiento para jugadores de afuera." },
  { id: "napoli-est", name: "ASD Napoli Est", leagueId: "eccellenza", city: "Nápoles", founded: "1987", colors: ["#0ea5e9", "#ffffff"], about: "Club napolitano con historia en el fútbol regional de Campania." },
  { id: "pescara-nord", name: "ASD Pescara Nord", leagueId: "serie-d", city: "Pescara", founded: "1966", colors: ["#0369a1", "#ffffff"], about: "Equipo de Serie D con aspiraciones de ascenso." },
  { id: "dinamic", name: "CS Dinamic", leagueId: "liga-2-ro", city: "Cluj-Napoca", founded: "1956", colors: ["#7f1d1d", "#fde68a"], about: "Club profesional de Transilvania en la segunda división rumana." },
  { id: "sageata", name: "FC Săgeata", leagueId: "liga-2-ro", city: "Năvodari", founded: "2010", colors: ["#065f46", "#f0fdf4"], about: "Club rumano que incorpora porteros y defensores sudamericanos." },
  { id: "sur", name: "Club Atlético Sur", leagueId: "federal-a", city: "Córdoba", founded: "1921", colors: ["#111827", "#f3f4f6"], about: "Histórico del interior argentino que compite en el Federal A." },
  { id: "valencia-b", name: "CD Valencia B", leagueId: "tercera-rfef", city: "Valencia", founded: "1944", colors: ["#ea580c", "#111827"], about: "Filial con jugadores jóvenes que buscan dar el salto." },
  { id: "marden", name: "Marden Sports FC", leagueId: "npl-victoria", city: "Melbourne", founded: "1979", colors: ["#166534", "#fde047"], about: "Club australiano que ofrece contrato, trabajo y alojamiento." },
  { id: "juventud", name: "Juventud Unida", leagueId: "segunda-uy", city: "Montevideo", founded: "1935", colors: ["#1d4ed8", "#ffffff"], about: "Club uruguayo de la segunda división profesional." },
];

export const leagueById = (id: string) => LEAGUES.find((l) => l.id === id);
export const clubById = (id: string) => CLUBS.find((c) => c.id === id);
export const clubByName = (name: string) => CLUBS.find((c) => c.name === name);
export const leagueByName = (name: string, country?: string) =>
  LEAGUES.find((l) => l.name === name && (!country || l.country === country)) ?? LEAGUES.find((l) => l.name === name);
export const clubsOf = (leagueId: string) => CLUBS.filter((c) => c.leagueId === leagueId);

export const offersOfClub = (club: Club, offers: Offer[]) => offers.filter((o) => o.club === club.name);
export const offersOfLeague = (league: League, offers: Offer[]) =>
  offers.filter((o) => o.league === league.name || clubsOf(league.id).some((c) => c.name === o.club));
export const signingsOfClub = (club: Club): Signing[] => MOCK_SIGNINGS.filter((s) => s.toClub === club.name || s.fromClub === club.name);
export const signingsOfLeague = (league: League): Signing[] =>
  MOCK_SIGNINGS.filter((s) => clubsOf(league.id).some((c) => c.name === s.toClub));

// Iniciales para el escudo ("ASD Bari Nord" → "BN").
export function crestInitials(name: string) {
  const words = name.replace(/^(ASD|FC|CD|CS|SC|AC|US|Club|Polisportiva)\s+/i, "").split(/\s+/).filter(Boolean);
  return (words[0]?.[0] ?? "") + (words[1]?.[0] ?? "");
}
