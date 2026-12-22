// Datos compartidos por las pantallas de quien recluta (staff que recluta y agencias):
// el jugador "mostrable" (sale igual de la demo o del servidor) y cómo se cruza con las búsquedas.
import type { MatchRow, PortfolioPlayerLive, SearchUser } from "./api";
import type { MyOffer, Offer, Player } from "./data";

// Un jugador para mostrar en una tira o una lista, venga de la demo o de una cuenta real.
export type ShowPlayer = {
  id: string;
  name: string;
  photo: string | null;
  position: string;
  secondary?: string;
  age: number | null;
  country: string;
  club: string; // "" = libre
  score?: number | null; // qué tanto encaja (Recruit Match), 0-100
  isPlayer: boolean;
  contractUntil?: string | null;
  available?: boolean; // libre o abierto a propuestas (disponibilidad confirmada)
  su?: SearchUser; // cuenta real: para abrir el perfil completo
  demo?: Player; // demo
};

export const fromDemo = (p: Player): ShowPlayer => ({
  id: p.id,
  name: p.name,
  photo: p.photo ?? null,
  position: p.position,
  secondary: p.secondaryPosition,
  age: p.age,
  country: p.country,
  club: p.club,
  isPlayer: true,
  demo: p,
});

export const fromSearch = (su: SearchUser, score?: number | null): ShowPlayer => ({
  id: su.id,
  name: su.name,
  photo: su.imgUrl,
  position: su.isPlayer ? su.position : su.puesto,
  secondary: su.secondaryPosition,
  age: su.age,
  country: su.nationality,
  club: su.hasClub ? su.club : "",
  score: score ?? null,
  isPlayer: su.isPlayer,
  su,
});

export const fromMatch = (r: MatchRow): ShowPlayer => fromSearch(r.user, r.score);

export const fromNearby = (u: SearchUser & { available: boolean }): ShowPlayer => ({ ...fromSearch(u), available: u.available });

export const fromPortfolio = (p: PortfolioPlayerLive): ShowPlayer => ({
  ...fromSearch(p.user),
  name: p.name || p.user.name,
  photo: p.photo ?? p.user.imgUrl,
  position: p.position || p.user.position,
  club: p.club,
  contractUntil: p.contractUntil,
});

const norm = (s?: string | null) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

// ¿La búsqueda le sirve a este jugador? Misma posición (principal o secundaria) para jugadores;
// el mismo puesto para el staff. Una búsqueda sin posiciones cargadas no cuenta (sería ruido).
export function fitsOffer(p: ShowPlayer, o: Offer): boolean {
  if (p.isPlayer) {
    if (o.type !== "player") return false;
    const want = o.positions.map(norm);
    return !!p.position && (want.includes(norm(p.position)) || (!!p.secondary && want.includes(norm(p.secondary))));
  }
  if (o.type !== "staff") return false;
  const puesto = norm(p.position);
  return !!puesto && (o.positions.some((x) => norm(x) === puesto) || norm(o.title).includes(puesto));
}

// Meses que le quedan de contrato (null = no se sabe o ya venció).
export function monthsLeft(until?: string | null): number | null {
  if (!until) return null;
  const d = new Date(until);
  if (isNaN(d.getTime())) return null;
  const m = (d.getTime() - Date.now()) / (30.44 * 24 * 3600 * 1000);
  return m < 0 ? null : Math.floor(m);
}

// Qué se busca en un puesto publicado: la posición (jugador) o el rol (staff).
export function puestoOf(m: MyOffer, offers: Offer[]): { position: string; kind: "FOOTBALLER" | "STAFF"; offer: Offer | null } {
  const offer = offers.find((o) => o.id === m.id) ?? offers.find((o) => o.title === m.title) ?? null;
  const kind = m.type === "staff" ? "STAFF" : "FOOTBALLER";
  const fromTitle = m.title.split(/[–-]/)[0].trim();
  return { position: offer?.positions?.[0] || fromTitle, kind, offer };
}
