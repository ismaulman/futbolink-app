// Scouting: informes, comparar jugadores y "Mi club" (lo que busca el club).
// Formas alineadas con components/Scouting de la web; datos de ejemplo.
import { MOCK_PLAYERS, Player } from "./data";

export const RATING_KEYS = ["technique", "physical", "tactical", "mental", "speed", "aerial"] as const;
export type RatingKey = (typeof RATING_KEYS)[number];

export const VERDICTS = ["SIGN", "FOLLOW", "DISCARD"] as const;
export type Verdict = (typeof VERDICTS)[number];

export const LEVELS = ["L1", "L2", "L3", "L4", "L5", "L6"] as const;
export type Level = (typeof LEVELS)[number];

export type ScoutReport = {
  id: string;
  playerId: string;
  context: string; // partido visto o "informe general"
  ratings: Partial<Record<RatingKey, number>>; // 1 a 5
  verdict: Verdict | null;
  levelNow: Level | null;
  levelPotential: Level | null;
  summary: string;
  strengths: string;
  weaknesses: string;
  isPublic: boolean;
  daysAgo: number;
};

export const EMPTY_REPORT: Omit<ScoutReport, "id" | "playerId" | "daysAgo"> = {
  context: "",
  ratings: {},
  verdict: null,
  levelNow: null,
  levelPotential: null,
  summary: "",
  strengths: "",
  weaknesses: "",
  isPublic: false,
};

// Nota general de 0 a 10: promedio de los puntajes (1-5) por dos, como la web.
export function overallScore(ratings: ScoutReport["ratings"]): number | null {
  const vals = Object.values(ratings).filter((v): v is number => typeof v === "number" && v >= 1 && v <= 5);
  if (!vals.length) return null;
  return (vals.reduce((a, b) => a + b, 0) / vals.length) * 2;
}

export const INITIAL_REPORTS: ScoutReport[] = [
  {
    id: "r1",
    playerId: "p1",
    context: "vs Pro Etna · 23/11/2026",
    ratings: { technique: 4, physical: 4, tactical: 3, mental: 4, speed: 5, aerial: 3 },
    verdict: "SIGN",
    levelNow: "L3",
    levelPotential: "L4",
    summary: "Delantero rápido, ataca bien la espalda; le falta juego de espaldas.",
    strengths: "Desmarque al espacio, definición con la derecha, presión tras pérdida.",
    weaknesses: "Juego aéreo y descargas de espaldas al arco.",
    isPublic: true,
    daysAgo: 5,
  },
  {
    id: "r2",
    playerId: "p3",
    context: "",
    ratings: { technique: 4, tactical: 4, mental: 3 },
    verdict: "FOLLOW",
    levelNow: "L3",
    levelPotential: "L3",
    summary: "Mediocampista ordenado, buen primer pase. Verlo en vivo.",
    strengths: "Lectura del juego y cambio de frente.",
    weaknesses: "Le cuesta en duelos físicos.",
    isPublic: false,
    daysAgo: 14,
  },
];

// ---------- Mi club
export type ClubNeeds = {
  positions: string[];
  minAge: number | null;
  maxAge: number | null;
  euOnly: boolean;
  budget: string | null; // tramo de BUDGETS
  availability: "IMMEDIATE" | "WITHIN_3_MONTHS" | null;
  notes: string;
  updatedDaysAgo: number;
};

export const AGE_PRESETS = [
  { key: "ageAny", min: null, max: null },
  { key: "ageU21", min: null, max: 21 },
  { key: "age21_25", min: 21, max: 25 },
  { key: "age26_30", min: 26, max: 30 },
  { key: "age30p", min: 30, max: null },
] as const;

// Tramos de sueldo mensual (SALARY_RANGES de la web, los más usados).
export const BUDGETS = [
  { value: "LT_250", label: "< €250" },
  { value: "R_250_500", label: "€250 – €500" },
  { value: "R_500_750", label: "€500 – €750" },
  { value: "R_750_1000", label: "€750 – €1.000" },
  { value: "R_1000_1500", label: "€1.000 – €1.500" },
  { value: "R_1500_2000", label: "€1.500 – €2.000" },
  { value: "R_2000_3000", label: "€2.000 – €3.000" },
  { value: "R_3000_5000", label: "€3.000 – €5.000" },
] as const;

export const MY_CLUB = { name: "ASD Bari Nord", season: "2026/27" };

export const EMPTY_NEEDS: ClubNeeds = {
  positions: [],
  minAge: null,
  maxAge: null,
  euOnly: false,
  budget: null,
  availability: null,
  notes: "",
  updatedDaysAgo: 0,
};

const EU = ["Italia", "España", "Portugal", "Rumania", "Francia", "Alemania"];

// Cuántas de las cosas que busca el club cumple un jugador (puesto, edad, nacionalidad).
export function fitWith(player: Player, needs: ClubNeeds): { ok: number; total: number } {
  let ok = 0;
  let total = 0;
  if (needs.positions.length) {
    total++;
    if (needs.positions.includes(player.position) || (player.secondaryPosition && needs.positions.includes(player.secondaryPosition))) ok++;
  }
  if (needs.minAge !== null || needs.maxAge !== null) {
    total++;
    if ((needs.minAge === null || player.age >= needs.minAge) && (needs.maxAge === null || player.age <= needs.maxAge)) ok++;
  }
  if (needs.euOnly) {
    total++;
    if (EU.includes(player.country)) ok++;
  }
  return { ok, total };
}

// Jugadores sugeridos para un puesto, ordenados por cuánto encajan (nunca se excluye por edad).
export function suggestedFor(position: string, needs: ClubNeeds): Player[] {
  return MOCK_PLAYERS.filter((p) => p.position === position || p.secondaryPosition === position)
    .map((p) => ({ p, f: fitWith(p, needs) }))
    .sort((a, b) => b.f.ok - a.f.ok)
    .slice(0, 3)
    .map((x) => x.p);
}

export const MAX_COMPARE = 3;
