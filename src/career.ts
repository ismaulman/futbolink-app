// Trayectoria del perfil (mismos campos que la web: club, país, liga, fechas, categoría).
const MONTH_YEAR = /^(0[1-9]|1[0-2])\/(\d{4})$/;

export type CareerEntry = {
  id: string;
  club: string;
  country: string;
  league: string;
  start: string; // "MM/AAAA"
  end: string; // "MM/AAAA"; vacío = actualidad
  category: string;
  level?: string; // nivel de competencia: Profesional / Semiprofesional / Amateur
  achievements?: string; // logros (opcional)
  logo?: string | null; // escudo del club (página de la web)
  // Enlace a las páginas oficiales de la web (club y liga). Se guardan tal cual, como en la web.
  clubPageId?: string;
  clubPageSlug?: string;
  ligaPageId?: string;
  ligaPageSlug?: string;
  ligaPageLogo?: string | null;
};

export const LEVELS = ["Profesional", "Semiprofesional", "Amateur"];

export const CATEGORIES = [
  "Primera",
  "Reserva",
  "Primera Local",
  "U23",
  "U22",
  "U21",
  "U20",
  "U19",
  "U18",
  "U17",
  "U16",
  "U15",
  "U14",
  "Juvenil",
  "Fútbol base",
];

export const EMPTY_CAREER: Omit<CareerEntry, "id"> = {
  club: "",
  country: "",
  league: "",
  start: "",
  end: "",
  category: "Primera",
  level: "",
  achievements: "",
};

// "MM/AAAA" → { month: 1-12, year } o null.
export function parseMonth(value: string): { month: number; year: number } | null {
  const m = MONTH_YEAR.exec((value ?? "").trim());
  return m ? { month: Number(m[1]), year: Number(m[2]) } : null;
}

// Duración legible entre dos "MM/AAAA" (vacío = hoy): "2 años 3 meses".
export function durationOf(start: string, end: string, t: (k: string, o?: object) => string): string {
  const s = monthValue(start);
  const now = new Date();
  const e = end.trim() ? monthValue(end) : now.getFullYear() * 12 + now.getMonth() + 1;
  if (s === null || e === null || e < s) return "";
  const months = e - s + 1;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y ? t("career.years", { count: y }) : "", m ? t("career.months", { count: m }) : ""].filter(Boolean).join(" ");
}



// Convierte "MM/AAAA" en un número comparable (año*12+mes) o null si no es válido.
export function monthValue(value: string): number | null {
  const m = MONTH_YEAR.exec(value.trim());
  return m ? Number(m[2]) * 12 + Number(m[1]) : null;
}

export type CareerError = "club" | "start" | "end" | "order";

export function validateCareer(entry: Omit<CareerEntry, "id">): CareerError | null {
  if (entry.club.trim().length < 2) return "club";
  const s = monthValue(entry.start);
  if (s === null) return "start";
  if (entry.end.trim() !== "") {
    const e = monthValue(entry.end);
    if (e === null) return "end";
    if (e < s) return "order";
  }
  return null;
}

// Más reciente primero; la experiencia actual (sin fecha de fin) va arriba.
export function sortCareer(list: CareerEntry[]): CareerEntry[] {
  return [...list].sort((a, b) => {
    const aCur = a.end.trim() === "";
    const bCur = b.end.trim() === "";
    if (aCur !== bCur) return aCur ? -1 : 1;
    return (monthValue(b.start) ?? 0) - (monthValue(a.start) ?? 0);
  });
}

export function currentClub(list: CareerEntry[]): string {
  return sortCareer(list).find((c) => c.end.trim() === "")?.club ?? "";
}
