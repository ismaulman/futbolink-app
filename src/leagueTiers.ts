// Igual que helpers/leagueTiers.ts de la web: nivel (Profesional / Semiprofesional / Amateur)
// de una liga según lo cargado a mano o su división y su país.
export type LeagueTier = "PRO" | "SEMI" | "AMATEUR" | "YOUTH";
type Cut = { proUntil: number; semiUntil: number };
const DEFAULT_CUT: Cut = { proUntil: 2, semiUntil: 4 };
const COUNTRY_CUTS: Record<string, Cut> = {
  italia: { proUntil: 3, semiUntil: 4 },
  alemania: { proUntil: 3, semiUntil: 4 },
  inglaterra: { proUntil: 4, semiUntil: 6 },
  "reino unido": { proUntil: 4, semiUntil: 6 },
  francia: { proUntil: 2, semiUntil: 4 },
};
const DIVISIONS = [
  "Primera división", "Segunda división", "Tercera división", "Cuarta división", "Quinta división", "Sexta división", "Séptima división",
  "Octava división", "Novena división", "Décima división", "Undécima división", "Duodécima división", "Decimotercera división", "Decimocuarta división",
];
const norm = (v: string | null | undefined) =>
  (v ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
export function leagueLevel(division?: string | null): number | null {
  const i = DIVISIONS.findIndex((d) => norm(d) === norm(division));
  return i === -1 ? null : i + 1;
}
export function tierOfLevel(country: string, level: number): LeagueTier {
  const cut = COUNTRY_CUTS[norm(country)] ?? DEFAULT_CUT;
  if (level <= cut.proUntil) return "PRO";
  if (level <= cut.semiUntil) return "SEMI";
  return "AMATEUR";
}
const TIER_BY_LABEL: Record<string, LeagueTier> = { profesional: "PRO", semiprofesional: "SEMI", amateur: "AMATEUR" };
export function tierOfLeague(country: string, league: { division?: string | null; category?: string | null; leagueTier?: string | null }): LeagueTier {
  const manual = TIER_BY_LABEL[norm(league.leagueTier)];
  if (manual) return manual;
  const category = norm(league.category);
  if (category && category !== "primera") return "YOUTH";
  const level = leagueLevel(league.division);
  return level === null ? "AMATEUR" : tierOfLevel(country, level);
}
export const TIER_TO_LEVEL: Record<LeagueTier, string> = { PRO: "Profesional", SEMI: "Semiprofesional", AMATEUR: "Amateur", YOUTH: "Amateur" };
