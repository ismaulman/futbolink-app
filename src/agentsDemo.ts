// Demo de "Buscar representante": agentes con números de ejemplo (sin servidor).
import type { AgentCardLive, AgentDiscover, AgentProfileLive } from "./api";
import { MOCK_PLAYERS } from "./data";

const ago = (days: number) => new Date(Date.now() - days * 86400_000).toISOString();

export const DEMO_AGENTS: AgentCardLive[] = [
  { id: "ag1", name: "Gol Sports Management", imgUrl: null, country: "Italia", verified: true, players: 34, lastActiveAt: ago(0.2), createdAt: ago(400), canApply: true, responseRate: 92, pageSlug: "gol-sports" },
  { id: "ag2", name: "Sur Talent Agency", imgUrl: null, country: "Argentina", verified: true, players: 21, lastActiveAt: ago(1.5), createdAt: ago(300), canApply: true, responseRate: 85, pageSlug: null },
  { id: "ag4", name: "Iberia Football Partners", imgUrl: null, country: "España", verified: true, players: 48, lastActiveAt: ago(12), createdAt: ago(700), canApply: false, responseRate: 64, pageSlug: "iberia-fp" },
  { id: "ag3", name: "Marcos Ferreira", imgUrl: null, country: "Portugal", verified: false, players: 7, lastActiveAt: ago(3), createdAt: ago(120), canApply: true, responseRate: null, pageSlug: null },
  { id: "ag6", name: "Calcio Next Agency", imgUrl: null, country: "Italia", verified: true, players: 12, lastActiveAt: ago(2), createdAt: ago(40), canApply: true, responseRate: 100, pageSlug: null },
  { id: "ag7", name: "Adriatica Sport", imgUrl: null, country: "Italia", verified: false, players: 5, lastActiveAt: ago(6), createdAt: ago(200), canApply: false, responseRate: 40, pageSlug: null },
  { id: "ag5", name: "Lucía Benítez", imgUrl: null, country: "Uruguay", verified: true, players: 9, lastActiveAt: ago(30), createdAt: ago(25), canApply: false, responseRate: null, pageSlug: null },
  { id: "ag8", name: "Atlántico Football Group", imgUrl: null, country: "Argentina", verified: true, players: 63, lastActiveAt: ago(45), createdAt: ago(900), canApply: true, responseRate: 71, pageSlug: null },
];

const norm = (s?: string | null) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function demoDiscover(q: string, myCountry = "Italia"): AgentDiscover {
  const text = norm(q.trim());
  if (text.length >= 2) return { results: DEMO_AGENTS.filter((a) => norm(a.name).includes(text) || norm(a.country).includes(text)) };
  const used = new Set<string>();
  const take = (list: AgentCardLive[], n: number) => {
    const out = list.filter((a) => !used.has(a.id)).slice(0, n);
    out.forEach((a) => used.add(a.id));
    return out;
  };
  const recommended = take(DEMO_AGENTS, 3);
  const nearYou = take(DEMO_AGENTS.filter((a) => a.country === myCountry), 5);
  const mostPlayers = take([...DEMO_AGENTS].sort((a, b) => b.players - a.players), 4);
  const activeWeek = take(DEMO_AGENTS.filter((a) => a.lastActiveAt && Date.parse(a.lastActiveAt) > Date.now() - 7 * 86400_000), 5);
  const newcomers = take(DEMO_AGENTS.filter((a) => a.createdAt && Date.parse(a.createdAt) > Date.now() - 90 * 86400_000), 5);
  return { country: myCountry, recommended, nearYou, mostPlayers, activeWeek, newcomers };
}

export function demoAgentProfile(id: string): AgentProfileLive | null {
  const a = DEMO_AGENTS.find((x) => x.id === id);
  if (!a) return null;
  return {
    ...a,
    socials: { instagram: "@" + a.name.toLowerCase().replace(/\s+/g, ""), transfermarkt: "transfermarkt.it" },
    languages: [
      { language: "Español", level: "Nativo" },
      { language: "Italiano", level: "Avanzado" },
      { language: "Inglés", level: "Intermedio" },
    ],
    worksIn: "Italia, España",
    page: a.pageSlug
      ? {
          id: "pg-" + a.id,
          slug: a.pageSlug,
          name: a.name,
          logoUrl: null,
          bannerUrl: null,
          description:
            "Representamos futbolistas de Serie D a Serie B. Acompañamos la carrera: búsqueda de club, contratos, prensa y preparación. Trabajamos con clubes de Italia y España.",
          website: "https://futbolink.net",
          contactEmail: "info@" + a.pageSlug + ".it",
          phone: "+39 333 000 0000",
          country: a.country,
          region: null,
          foundationYear: "2016",
        }
      : null,
    portfolio: MOCK_PLAYERS.slice(0, 4).map((p) => ({
      id: p.id,
      name: p.name,
      imgUrl: p.photo ?? null,
      position: p.position,
      nationality: p.country,
      age: p.age,
      club: p.club || null,
      league: null,
    })),
  };
}
