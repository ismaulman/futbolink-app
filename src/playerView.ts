// Datos del perfil público del jugador (como /user-viewer de la web): pestañas Información,
// Estadísticas y Trayectoria. Los jugadores de ejemplo no traen todo, así que se completan
// acá de forma estable a partir del id; el perfil propio se arma desde Profile.
import { CareerEntry, sortCareer } from "./career";
import { Player, Profile, User } from "./data";
import { clubByName, leagueById, leagueByName } from "./orgs";
import { ageFrom, flagOf } from "./playerProfile";

export type Season = {
  season: string;
  club: string;
  league: string;
  matches: number;
  starts: number;
  minutes: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  goalsConceded: number;
};

export type CareerItem = { club: string; league: string; country: string; category: string; period: string; current: boolean; logo?: string | null; leagueLogo?: string | null };

export type PlayerView = Player & {
  lastName?: string; // apellido aparte, para el nombre normal + apellido en negrita
  residenceRegion?: string;
  birthday: string;
  residence: string;
  secondNationality: string;
  euPassport: boolean | null;
  languages: { language: string; level: string }[];
  agent: string;
  agentImg?: string | null;
  agentUrl?: string | null;
  league: string;
  hasCv: boolean;
  photoUri: string;
  photos: string[];
  bodyStructure: string;
  items: CareerItem[];
  seasons: Season[];
  isGoalkeeper: boolean;
  staffRole?: string; // staff (entrenador, scout…): puesto en vez de posición de cancha, sin estadísticas
};

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

function leagueOfClub(club: string) {
  const c = clubByName(club);
  return c ? leagueById(c.leagueId) : undefined;
}

function mockSeasons(p: Player, items: CareerItem[]): Season[] {
  const gk = p.position === "Portero";
  const attack = /Delantero|Extremo|Ofensivo/.test(p.position);
  const year = new Date().getFullYear();
  const out: Season[] = [];
  items.slice(0, 2).forEach((it, idx) => {
    for (let k = 0; k < 2 && out.length < 3; k++) {
      const y = year - out.length;
      const h = hash(p.id + it.club + k);
      const matches = 18 + (h % 15);
      const starts = Math.max(6, matches - (h % 9));
      out.push({
        season: `${String(y - 1).slice(2)}/${String(y).slice(2)}`,
        club: it.club,
        league: it.league,
        matches,
        starts,
        minutes: starts * 82 + (matches - starts) * 24,
        goals: gk ? 0 : attack ? 4 + (h % 12) : h % 4,
        assists: gk ? 0 : 1 + ((h >> 3) % (attack ? 8 : 5)),
        cleanSheets: gk ? 4 + (h % 9) : 0,
        goalsConceded: gk ? 14 + (h % 18) : 0,
      });
      if (idx === 0 && k === 0 && !it.current) break;
    }
  });
  return out;
}

export function viewOfPlayer(p: Player): PlayerView {
  const h = hash(p.id);
  const items: CareerItem[] = p.career.map((c, i) => {
    const lg = leagueOfClub(c.club);
    return {
      club: c.club,
      league: lg?.name ?? c.detail,
      country: lg?.country ?? p.country,
      category: lg ? c.detail : "",
      period: c.years,
      current: i === 0,
    };
  });
  const langs = [{ language: "Español", level: "Nativo" }];
  if (p.country === "Italia") langs[0] = { language: "Italiano", level: "Nativo" };
  if (h % 2) langs.push({ language: "Inglés", level: "Intermedio" });
  if (h % 3 === 0 && p.country !== "Italia") langs.push({ language: "Italiano", level: "Básico" });
  return {
    ...p,
    birthday: `${String(1 + (h % 28)).padStart(2, "0")}/${String(1 + (h % 12)).padStart(2, "0")}/${new Date().getFullYear() - p.age}`,
    residence: items[0]?.country ?? p.country,
    secondNationality: h % 3 === 0 && p.country !== "Italia" ? "Italia" : "",
    euPassport: p.country === "Italia" || p.country === "España" || h % 3 === 0,
    languages: langs,
    agent: h % 2 ? "" : "Global Sports Agency",
    league: items[0]?.league ?? "",
    hasCv: h % 2 === 0,
    photoUri: "",
    photos: [],
    bodyStructure: "",
    items,
    seasons: mockSeasons(p, items),
    isGoalkeeper: p.position === "Portero",
  };
}

const monthYear = (v: string) => v.replace(/^0?(\d+)\/(\d{4})$/, (_, m, y) => `${m}/${y}`);

// Perfil propio → vista pública ("así te ven los clubes").
export function viewOfProfile(user: User, profile: Profile, verified: boolean, presentLabel: string): PlayerView {
  const career = sortCareer(profile.career);
  const items: CareerItem[] = career.map((c: CareerEntry) => ({
    club: c.club,
    league: c.league,
    country: c.country,
    category: c.category,
    period: `${monthYear(c.start)} – ${c.end ? monthYear(c.end) : presentLabel}`,
    current: !c.end,
    logo: c.logo ?? null,
    leagueLogo: c.ligaPageLogo ?? null,
  }));
  const current = items.find((i) => i.current);
  const lg = current ? leagueByName(current.league, current.country) : undefined;
  return {
    residenceRegion: profile.region || "",
    id: "me",
    name: user.name,
    age: ageFrom(profile.birthday) ?? 0,
    position: profile.position,
    secondaryPosition: profile.secondaryPosition || undefined,
    foot: (profile.foot || "Derecho") as Player["foot"],
    height: profile.heightCm ? `${(Number(profile.heightCm) / 100).toFixed(2).replace(".", ",")} m` : "",
    category: (lg?.level ?? "Amateur") as Player["category"],
    flag: flagOf(profile.nationality),
    country: profile.nationality,
    club: current?.club ?? "",
    verified,
    weightKg: Number(profile.weightKg) || 0,
    views: 0,
    videos: profile.videoUrls.length,
    videoUrls: profile.videoUrls,
    career: [],
    birthday: profile.birthday,
    residence: profile.location,
    secondNationality: profile.secondNationality,
    euPassport: profile.euPassport,
    languages: profile.languages,
    agent: profile.agent || profile.agencyName,
    league: current?.league ?? "",
    hasCv: !!profile.cvName,
    photoUri: profile.photoUri,
    photos: profile.extraPhotos,
    bodyStructure: profile.bodyStructure,
    items,
    seasons: [],
    isGoalkeeper: profile.position === "Portero",
    ...(user.role === "staff" && user.puesto ? { staffRole: user.puesto } : {}),
  };
}
