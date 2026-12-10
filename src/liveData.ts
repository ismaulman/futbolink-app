import { MONTH_REVIEW, MY_REFERRALS, PLATFORM_YEAR, YEAR_REVIEW } from "./growth";
// Datos reales de la web (ligas, clubes y fichajes) que reemplazan a los de ejemplo
// mientras hay sesión. Se cargan en las mismas listas que usan las pantallas.
import { API_URL } from "./api";
import { MOCK_SIGNINGS, Signing, SigningType } from "./explore";
import { CLUBS, Club, LEAGUES, League } from "./orgs";
import { flagOf } from "./playerProfile";

const MOCK = { leagues: [...LEAGUES], clubs: [...CLUBS], signings: [...MOCK_SIGNINGS] };
const LEAGUE_COLORS = ["#1d4ed8", "#0f766e", "#7c3aed", "#b45309", "#be123c", "#0e7490", "#4d7c0f"];
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

async function get(path: string) {
  const res = await fetch(`${API_URL}${path}`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const levelOf = (tier?: string | null): League["level"] => {
  const v = (tier ?? "").toLowerCase();
  if (v.includes("semi")) return "Semiprofesional";
  if (v.includes("pro")) return "Profesional";
  return "Amateur";
};

export function leagueFrom(p: any): League {
  return {
    id: p.id,
    name: p.name,
    country: p.country ?? "",
    flag: flagOf(p.country ?? ""),
    division: p.division ?? p.leagueTier ?? "",
    level: levelOf(p.leagueTier ?? p.category),
    color: LEAGUE_COLORS[hash(p.id) % LEAGUE_COLORS.length],
    clubsCount: p.clubsCount ?? 0,
    logo: p.logoUrl ?? null,
    banner: p.bannerUrl ?? null,
  };
}

export function clubFrom(p: any): Club {
  return {
    id: p.id,
    name: p.name,
    leagueId: p.leagueId ?? "",
    city: p.province || p.region || p.country || "",
    founded: p.foundationYear ? String(p.foundationYear) : "",
    colors: ["#1f2937", "#ffffff"],
    about: p.description ?? "",
    logo: p.logoUrl ?? null,
    banner: p.bannerUrl ?? null,
    country: p.country ?? "",
  };
}

const typeOf = (v: string): SigningType => (v === "CESION" || v === "LIBRE" || v === "BAJA" ? v : "TRASPASO");

export function signingFrom(f: any): Signing {
  return {
    id: f.id,
    playerName: f.playerName ?? "",
    position: f.playerPosition ?? "",
    age: f.playerAge ?? undefined,
    fromClub: f.fromClubName ?? null,
    toClub: f.toClubName ?? "",
    flag: f.toCountry ? flagOf(f.toCountry) : "",
    toCountry: f.toCountry ?? "",
    type: typeOf(f.type),
    date: f.signingDate ?? "",
    agency: f.agencyName ?? undefined,
    views: f.viewsCount ?? 0,
    playerImg: f.playerImgUrl ?? null,
    fromLogo: f.fromLogo ?? null,
    toLogo: f.toLogo ?? null,
    fromLeague: f.fromLeague ?? null,
    toLeague: f.toLeague ?? null,
    likes: f.likesCount ?? 0,
  };
}

async function pages(type: "LEAGUE" | "CLUB", maxPages: number) {
  // Sin repetidos: si el servidor devuelve la misma página dos veces, se corta ahí.
  const byId = new Map<string, any>();
  for (let page = 1; page <= maxPages; page++) {
    const res = await get(`/organization-pages?type=${type}&limit=100&page=${page}`);
    const data: any[] = res?.data ?? [];
    const before = byId.size;
    for (const p of data) if (p?.id && !byId.has(p.id)) byId.set(p.id, p);
    if (data.length < 100 || byId.size === before) break;
  }
  return [...byId.values()];
}

const uniqueById = <T extends { id?: string }>(list: T[]) => {
  const seen = new Set<string>();
  return list.filter((x) => !!x?.id && !seen.has(x.id) && (seen.add(x.id), true));
};

const replace = <T,>(target: T[], items: T[]) => target.splice(0, target.length, ...items);

// Carga ligas, clubes y fichajes reales. Devuelve true si algo cambió.
export async function loadLiveOrgs(): Promise<boolean> {
  const [leagues, clubs, fichajes] = await Promise.allSettled([pages("LEAGUE", 2), pages("CLUB", 1), get("/fichajes?limit=30")]);
  let changed = false;
  if (leagues.status === "fulfilled" && leagues.value.length) {
    replace(LEAGUES, leagues.value.map(leagueFrom));
    changed = true;
  }
  if (clubs.status === "fulfilled" && clubs.value.length) {
    // Primero los que tienen logo, como en la web.
    const list = clubs.value.map(clubFrom).sort((a, b) => Number(!!b.logo) - Number(!!a.logo));
    replace(CLUBS, list);
    changed = true;
  }
  if (fichajes.status === "fulfilled") {
    const items: any[] = fichajes.value?.items ?? [];
    if (items.length) {
      replace(MOCK_SIGNINGS, uniqueById(items).map(signingFrom));
      changed = true;
    }
  }
  return changed;
}

// Clubes de una liga (la lista general no trae todos).
export async function loadClubsOfLeague(leagueId: string): Promise<Club[]> {
  const res = await get(`/organization-pages?type=CLUB&leagueId=${leagueId}&limit=200`);
  // Más visitados primero, como en la web.
  const list: Club[] = uniqueById<any>(res?.data ?? [])
    .sort((a: any, b: any) => (b.viewsCount ?? 0) - (a.viewsCount ?? 0))
    .map(clubFrom);
  for (const c of list) if (!CLUBS.some((x) => x.id === c.id)) CLUBS.push(c);
  return list;
}

export function restoreMockOrgs() {
  replace(LEAGUES, [...MOCK.leagues]);
  replace(CLUBS, [...MOCK.clubs]);
  replace(MOCK_SIGNINGS, [...MOCK.signings]);
}

// Página de un club o liga por id (la oferta trae organizationPageId): club + su liga.
export async function loadOrgPage(id: string): Promise<{ club?: Club; league?: League }> {
  const p = await get(`/organization-pages/${id}`);
  if (!p?.id) return {};
  if (p.type === "LEAGUE") return { league: leagueFrom(p) };
  const club = clubFrom(p);
  let league: League | undefined;
  if (p.leagueId) {
    try {
      const lg = await get(`/organization-pages/${p.leagueId}`);
      if (lg?.id) league = leagueFrom(lg);
    } catch {}
  }
  return { club, league };
}

// Página de liga o club por su dirección (futbolink.net/pages/<slug>), para abrir links.
export async function loadOrgBySlug(slug: string): Promise<{ club?: Club; league?: League }> {
  const p = await get(`/organization-pages/slug/${encodeURIComponent(slug)}`);
  if (!p?.id) return {};
  return loadOrgPage(p.id);
}

// Traducción de la oferta como la web (/jobs/:id/translation).
export async function loadOfferTranslation(jobId: string, lang: string): Promise<{ title: string; description: string; same: boolean }> {
  return get(`/jobs/${jobId}/translation?lang=${encodeURIComponent(lang)}`);
}

// Busca la página de un club por nombre (para el club actual o la trayectoria).
export async function findClubByName(name: string): Promise<Club | null> {
  const local = CLUBS.find((c) => c.name.toLowerCase() === name.toLowerCase());
  if (local) return local;
  try {
    const res = await get(`/organization-pages?type=CLUB&q=${encodeURIComponent(name)}&limit=5`);
    const list: any[] = res?.data ?? [];
    const hit = list.find((p) => String(p.name).toLowerCase() === name.toLowerCase()) ?? list[0];
    return hit ? clubFrom(hit) : null;
  } catch {
    return null;
  }
}

export async function loadLeagueStats(id: string): Promise<{ players: number; averageAge: number | null; openOffers: number } | null> {
  const r = await get(`/organization-pages/${id}/league-stats`);
  return r && typeof r.players === "number" ? r : null;
}

// "Tu mes", "Tu año" e invitaciones reales: se vuelcan en los mismos objetos que usan las pantallas.

const MOCK_GROWTH = JSON.parse(JSON.stringify({ MONTH_REVIEW, YEAR_REVIEW, PLATFORM_YEAR, MY_REFERRALS }));

async function authGet(path: string, token: string) {
  const res = await fetch(`${API_URL}${path}`, { headers: { Accept: "application/json", Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function applyReview(target: { player: any; recruiter: any }, r: any) {
  if (r?.player) {
    Object.assign(target.player, {
      visits: r.player.visits ?? 0,
      impressions: r.player.impressions ?? 0,
      recruiterViewers: r.player.recruiterViewers ?? 0,
      topCountries: (r.player.topCountries ?? []).map((c: any) => c.country),
      interest: r.player.interest ?? 0,
      proposals: r.player.proposals ?? 0,
      applications: r.player.applications ?? 0,
      topPercent: r.player.topPercent ?? null,
      bestMonth: r.player.bestMonth ?? undefined,
    });
  }
  if (r?.recruiter) Object.assign(target.recruiter, r.recruiter);
}

export async function loadLiveGrowth(token: string): Promise<boolean> {
  const [month, year, refs] = await Promise.allSettled([authGet("/year-in-review/month/me", token), authGet("/year-in-review/me", token), authGet("/referrals/me", token)]);
  if (month.status === "fulfilled") applyReview(MONTH_REVIEW, month.value);
  if (year.status === "fulfilled") {
    applyReview(YEAR_REVIEW, year.value);
    if (year.value?.platform) Object.assign(PLATFORM_YEAR, year.value.platform);
  }
  if (refs.status === "fulfilled" && refs.value?.code) {
    const r = refs.value;
    MY_REFERRALS.code = r.code;
    MY_REFERRALS.totals = { invited: r.totals?.invited ?? 0, subscribed: r.totals?.subscribed ?? 0, freeMonths: r.totals?.freeMonths ?? 0 };
    MY_REFERRALS.items = (r.items ?? []).map((i: any) => ({
      name: i.name,
      status: (["REGISTERED", "CONVERTED", "REWARD_PENDING", "REWARDED"].includes(i.status) ? i.status : "REGISTERED") as any,
      daysAgo: Math.max(0, Math.round((Date.now() - new Date(i.createdAt).getTime()) / 86400000)),
    }));
  }
  return [month, year, refs].some((x) => x.status === "fulfilled");
}

export function restoreMockGrowth() {
  Object.assign(MONTH_REVIEW.player, MOCK_GROWTH.MONTH_REVIEW.player);
  Object.assign(MONTH_REVIEW.recruiter, MOCK_GROWTH.MONTH_REVIEW.recruiter);
  Object.assign(YEAR_REVIEW.player, MOCK_GROWTH.YEAR_REVIEW.player);
  Object.assign(YEAR_REVIEW.recruiter, MOCK_GROWTH.YEAR_REVIEW.recruiter);
  Object.assign(PLATFORM_YEAR, MOCK_GROWTH.PLATFORM_YEAR);
  Object.assign(MY_REFERRALS, JSON.parse(JSON.stringify(MOCK_GROWTH.MY_REFERRALS)));
}

// Ligas o clubes de un país (la lista general solo trae las primeras páginas).
export async function loadOrgsOfCountry(type: "LEAGUE" | "CLUB", country: string): Promise<any[]> {
  const res = await get(`/organization-pages?type=${type}&country=${encodeURIComponent(country)}&limit=200`);
  const list = uniqueById<any>(res?.data ?? []);
  if (type === "LEAGUE") return list.map(leagueFrom);
  return list.map(clubFrom).sort((a: any, b: any) => Number(!!b.logo) - Number(!!a.logo) || a.name.localeCompare(b.name));
}
