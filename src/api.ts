import { trackRequest } from "./analytics";
import i18n from "./i18n";
import { isOnline, reportServer } from "./net";
import { Platform } from "react-native";
// Conexión con el servidor de FutboLink (la misma API que usa futbolink.net).
// La app no toca la base de datos: le pide las cosas al servidor como la web.
import type { OfferDraft } from "./offerDraft";
import { ChatMessage, Offer, Profile, Role, Thread, User } from "./data";
import { flagOf } from "./playerProfile";
import { PlayerView, viewOfProfile } from "./playerView";
import { INITIAL_PROFILE } from "./data";

export const API_URL = "https://futbolink-production.up.railway.app";
// Clave pública del "No soy un robot" de la web (la misma que usa el registro).
export const RECAPTCHA_SITE_KEY = "6LcWj6wtAAAAAA7mNIkGT1Ei9CAWg0GnMcAh2_Cf";
// El captcha se valida contra este dominio, que es el registrado en Google.
export const RECAPTCHA_BASE_URL = "https://futbolink.net";

let token: string | null = null;
export const setToken = (t: string | null) => {
  token = t;
};
export const hasSession = () => !!token;
export const getToken = () => token;

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(status: number, message: string, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request<T>(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    let res: Response;
    try {
      res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    } catch (e) {
      // No llegó al servidor: sin internet, servidor caído o tardó demasiado. Mensaje claro, no el técnico.
      const timedOut = (e as any)?.name === "AbortError";
      reportServer(false);
      const msg = !isOnline() ? i18n.t("net.errOffline") : timedOut ? i18n.t("net.errTimeout") : i18n.t("net.errServer");
      throw new ApiError(0, msg, { code: !isOnline() ? "OFFLINE" : timedOut ? "TIMEOUT" : "NETWORK" });
    }
    reportServer(res.status < 500);
    const text = await res.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!res.ok) {
      const raw = Array.isArray(data?.message) ? data.message.join(", ") : data?.message;
      // Errores del servidor sin explicación (500, 502…): un mensaje entendible en vez de "HTTP 502".
      const msg = raw && !/^internal server error$/i.test(String(raw)) ? raw : res.status >= 500 ? i18n.t("net.errServer") : `HTTP ${res.status}`;
      throw new ApiError(res.status, String(msg), data);
    }
    trackRequest(method, path);
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}

// ¿Responde el servidor? (para el aviso de "FutboLink no responde": reintentar y volver solo).
export async function pingServer(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_URL}/organization-pages/top-leagues`, { signal: controller.signal });
    reportServer(res.status < 500);
    return res.status < 500;
  } catch {
    reportServer(false);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------- sesión
type JwtPayload = { id: string; role: "PLAYER" | "RECRUITER" | "ADMIN"; puesto: string | null };

function decodeJwt(jwt: string): JwtPayload {
  const part = jwt.split(".")[1] ?? "";
  const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
  const json = decodeURIComponent(
    Array.from(globalThis.atob(b64))
      .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
      .join(""),
  );
  return JSON.parse(json);
}

export type Session = { token: string; userId: string; user: User; profile: Partial<Profile>; raw: any };

export async function login(email: string, password: string, captchaToken: string): Promise<Session> {
  const { token: jwt } = await request<{ token: string }>("POST", "/login", { email: email.trim(), password, captchaToken });
  return sessionFromToken(jwt);
}

// Continuar con Google (igual que la web): si el mail ya tiene cuenta entra;
// si no, el servidor devuelve un signupToken para terminar el alta eligiendo el rol.
export type GoogleStart =
  | { kind: "session"; session: Session }
  | { kind: "signup"; signupToken: string; email: string; name: string };

export async function googleLogin(credential: string): Promise<GoogleStart> {
  const r = await request<any>("POST", "/login/google", { credential });
  if (r?.needsSignup) return { kind: "signup", signupToken: r.signupToken, email: r.email ?? "", name: r.name ?? "" };
  return { kind: "session", session: await sessionFromToken(r.token) };
}

export async function googleComplete(signupToken: string, category: "PLAYER" | "STAFF" | "AGENCY", puesto: string): Promise<Session> {
  const r = await request<{ token: string }>("POST", "/login/google/complete", {
    signupToken,
    role: category === "AGENCY" ? "AGENCY" : "PLAYER",
    puesto: puesto.trim(),
    termsAccepted: true,
  });
  return sessionFromToken(r.token);
}

// Denunciar una conversación (llega al equipo de FutboLink, como en la web).
export async function reportThread(threadId: string, reason: string) {
  await request("POST", `/messages/threads/${threadId}/report`, { reason: reason.slice(0, 500) || undefined });
}

// Audio → texto (Whisper en el servidor), después se arma con extractJob como en la web.
export async function transcribeAudio(uri: string): Promise<string> {
  const name = uri.split("/").pop() || "audio.m4a";
  const ext = (name.split(".").pop() || "m4a").toLowerCase();
  const type = ext === "webm" ? "audio/webm" : ext === "wav" ? "audio/wav" : ext === "mp3" ? "audio/mpeg" : "audio/mp4";
  const form = new FormData();
  if (Platform.OS === "web") {
    const blob = await (await fetch(uri)).blob();
    form.append("file", blob, name.includes(".") ? name : "audio.webm");
  } else {
    form.append("file", { uri, name: name.includes(".") ? name : "audio.m4a", type } as any);
  }
  const res = await fetch(`${API_URL}/jobs/transcribe`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, (Array.isArray(data?.message) ? data.message[0] : data?.message) || `transcribe ${res.status}`);
  return String(data?.text ?? "").trim();
}

export async function sessionFromToken(jwt: string): Promise<Session> {
  setToken(jwt);
  const payload = decodeJwt(jwt);
  const raw = await request<any>("GET", `/user/${payload.id}`);
  const user = userFromApi(raw, payload);
  // Lo que busca el staff (trabajo / reclutar / ambas) viene de onboarding-status, como en el Mercado de la web.
  if (user.role === "staff" && !user.admin) {
    const st = await request<any>("GET", "/user/onboarding-status").catch(() => null);
    const i = st?.intent;
    user.intent = i === "JOB" || i === "RECRUIT" || i === "BOTH" ? i : user.intent;
  }
  return { token: jwt, userId: payload.id, user, profile: profileFromApi(raw), raw };
}

export function logout() {
  setToken(null);
}

// Rol de la app según la web: PLAYER sin puesto = jugador; PLAYER con puesto = staff;
// RECRUITER = agencia / club.
function roleFrom(role: string, puesto: string | null): Role {
  if (role === "RECRUITER") return "agency";
  // El admin entra como staff que recluta (busca, publica, panel) y además tiene su panel de admin.
  if (role === "ADMIN") return "staff";
  const p = (puesto ?? "").toLowerCase();
  return p === "" || p === "jugador" ? "player" : "staff";
}

function userFromApi(u: any, payload: JwtPayload): User {
  const role = roleFrom(payload.role, payload.puesto);
  const name = role === "agency" && u.nameAgency ? u.nameAgency : [u.name, u.lastname].filter(Boolean).join(" ");
  const intent = u.searchIntent === "JOB" || u.searchIntent === "RECRUIT" || u.searchIntent === "BOTH" ? u.searchIntent : undefined;
  const admin = payload.role === "ADMIN" || u.role === "ADMIN";
  return {
    name: name || u.email,
    email: u.email ?? "",
    role,
    puesto: payload.puesto ?? undefined,
    phone: u.phone ?? undefined,
    nationality: u.nationality ?? undefined,
    intent: admin ? "RECRUIT" : intent,
    admin: admin || undefined,
  };
}

// "1998-03-21" → "21/03/1998"
const isoToDmy = (v?: string | null) => {
  const m = String(v ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
};
// "2023-07-01" → "07/2023"
const isoToMy = (v?: string | null) => {
  const m = String(v ?? "").match(/^(\d{4})-(\d{2})/);
  return m ? `${m[2]}/${m[1]}` : "";
};

export function profileFromApi(u: any): Partial<Profile> {
  const career = Array.isArray(u.trayectorias)
    ? u.trayectorias.map((tr: any, i: number) => ({
        id: `api${i}`,
        club: tr.club ?? "",
        country: tr.nacionalidadTrayectoria ?? "",
        league: tr.liga ?? "",
        start: isoToMy(tr.fechaInicio),
        end: isoToMy(tr.fechaFinalizacion),
        category: tr.categoriaEquipo ?? "Primera",
        level: tr.nivelCompetencia ?? "",
        achievements: tr.logros ?? "",
        logo: tr.clubPageLogo ?? null,
        clubPageId: tr.clubPageId || undefined,
        clubPageSlug: tr.clubPageSlug || undefined,
        ligaPageId: tr.ligaPageId || undefined,
        ligaPageSlug: tr.ligaPageSlug || undefined,
        ligaPageLogo: tr.ligaPageLogo ?? null,
      }))
    : [];
  const videos = [...(Array.isArray(u.videoUrls) ? u.videoUrls : []), ...(u.videoUrl ? [u.videoUrl] : [])];
  return {
    career,
    nationality: u.nationality ?? "",
    location: u.location ?? u.ubicacionActual ?? "",
    position: u.primaryPosition ?? "",
    secondaryPosition: u.secondaryPosition ?? "",
    foot: u.skillfulFoot ?? "",
    heightCm: u.height ? String(u.height) : "",
    weightKg: u.weight ? String(u.weight) : "",
    videoUrls: [...new Set(videos)] as string[],
    phone: u.phone ?? "",
    agencyName: u.nameAgency ?? "",
    hasPhoto: !!u.imgUrl,
    photoUri: u.imgUrl ?? "",
    username: u.username ?? "",
    birthday: isoToDmy(u.birthday),
    gender: u.genre ?? "",
    secondNationality: u.secondNationality ?? "",
    euPassport: u.pasaporteUe === "Si" ? true : u.pasaporteUe === "No" ? false : null,
    languages: Array.isArray(u.languages) ? u.languages.map((l: any) => ({ language: l.language ?? l.idioma ?? String(l), level: l.level ?? l.nivel ?? "" })) : [],
    extraPhotos: Array.isArray(u.photoUrls) ? u.photoUrls : [],
    bodyStructure: u.bodyStructure ?? "",
    cvName: u.cv ? "CV.pdf" : "",
    region: u.regionActual ?? "",
    socials: (u.socialMedia && typeof u.socialMedia === "object" ? u.socialMedia : {}) as Profile["socials"],
    availability: (["IMMEDIATE", "OPEN_TO_OFFERS", "FROM_DATE", "UNDER_CONTRACT_UNTIL"].includes(u.availability?.type) ? u.availability.type : "") as Profile["availability"],
    availabilityDate: isoToDmy(u.availability?.date),
    salary: u.expectedSalary ?? "",
    markets: Array.isArray(u.interestedMarkets) ? u.interestedMarkets.map((m: any) => m.country).filter(Boolean) : [],
  };
}

// ---------------------------------------------------------------- ofertas
const hoursSince = (iso?: string) => {
  const ms = Date.now() - new Date(iso ?? Date.now()).getTime();
  return Math.max(0, Math.round(ms / 3600000));
};

export function offerFromApi(j: any, labels: { salaryOpen: string }): Offer {
  // "__ALL_POSITIONS__" es la marca de la web para "todas las posiciones".
  const listed: string[] = Array.isArray(j.positions) ? j.positions.filter((p: string) => p && !p.startsWith("__")) : [];
  const positions = listed.length ? listed : j.position ? [j.position] : [];
  const r = j.recruiter ?? {};
  const club = r.nameAgency || [r.name, r.lastname].filter(Boolean).join(" ") || "FutboLink";
  const currency = j.currencyType || j.moneda || "";
  return {
    id: j.id,
    ownerId: r.id ?? j.recruiterId ?? undefined,
    ownerKind: r.role ? publisherKindOf(r) : undefined,
    type: !listed.length && j.position && j.position !== "Jugador" ? "staff" : "player",
    flag: flagOf(j.nationality ?? ""),
    country: j.nationality ?? "",
    region: j.location ?? "",
    club,
    league: j.leagueName ?? j.league?.name ?? "",
    title: j.title ?? "",
    salary: j.salary ? `${j.salary}${currency ? ` ${currency}` : ""}` : "",
    postedHoursAgo: hoursSince(j.createdAt),
    description: j.description ?? "",
    positions,
    category: j.category ?? "",
    sportGenres: j.sportGenres ?? "",
    contractDuration: j.contractDurations ?? "",
    minExperience: j.minExperience ?? "",
    minAge: j.minAge ?? null,
    maxAge: j.maxAge ?? null,
    euPassport: j.euPassport === "Si" ? "Si" : "No",
    availabilityToTravel: j.availabilityToTravel === "Si" ? "Si" : "No",
    extras: [],
    requirements: Array.isArray(j.extra) ? j.extra : [],
    logo: j.imgUrl || r.imgUrl || null,
    contractTypes: j.contractTypes ?? "",
    featured: j.tier === "PREMIUM",
    orgPageId: j.organizationPageId ?? null,
  };
}

// Ofertas abiertas, las más nuevas primero (como el Mercado de la web).
export async function fetchOffers(labels: { salaryOpen: string }): Promise<Offer[]> {
  const res = await request<any>("GET", "/jobs?page=1&limit=50");
  const list: any[] = Array.isArray(res) ? res : (res?.data ?? []);
  const seen = new Set<string>();
  return list
    .filter((j) => j?.id && (!j.status || j.status === "OPEN") && !seen.has(j.id) && (seen.add(j.id), true))
    .map((j) => offerFromApi(j, labels));
}

// Completa una oferta con todos sus datos (el listado trae solo lo básico).
export async function fetchOffer(id: string, labels: { salaryOpen: string }): Promise<Offer> {
  return offerFromApi(await request<any>("GET", `/jobs/${id}`), labels);
}

// ---------------------------------------------------------------- postulaciones
export async function applyToOffer(userId: string, jobId: string, message: string) {
  return request("POST", "/applications", { userId, jobId, message });
}

// Postulaciones del jugador con su estado, como el panel de la web
// (Enviada → En revisión → Perfil visto → Interés).
export async function fetchMyApplications(userId: string, labels: { salaryOpen: string }) {
  const list = await request<any[]>("GET", `/applications/player/${userId}`);
  const map: Record<string, "PENDING" | "IN_REVIEW" | "PROFILE_VIEWED" | "INTERESTED"> = {
    PENDING: "PENDING",
    IN_REVIEW: "IN_REVIEW",
    PROFILE_VIEWED: "PROFILE_VIEWED",
    INTERESTED: "INTERESTED",
    SHORTLISTED: "INTERESTED",
    ACCEPTED: "INTERESTED",
    REJECTED: "PROFILE_VIEWED",
  };
  const seen = new Set<string>();
  const out: { offer: Offer | null; jobId: string; status: (typeof map)[string] }[] = [];
  for (const a of Array.isArray(list) ? list : []) {
    const jobId = a.job?.id ?? a.jobId;
    if (!jobId || seen.has(jobId)) continue;
    seen.add(jobId);
    out.push({ jobId, offer: a.job ? offerFromApi(a.job, labels) : null, status: map[a.status] ?? "PENDING" });
  }
  return out;
}

// ---------------------------------------------------------------- notificaciones
export async function fetchNotifications(audience: "seeker" | "offerer") {
  const list = await request<any[]>("GET", "/notifications/user");
  const seen = new Set<string>();
  return (Array.isArray(list) ? list : [])
    .filter((n) => n?.id && !seen.has(String(n.id)) && (seen.add(String(n.id)), true))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 60)
    .map((n) => ({
      id: String(n.id),
      type: n.type,
      hoursAgo: hoursSince(n.createdAt),
      read: !!n.read,
      audience,
      message: n.message ?? "",
      meta: n.metadata && typeof n.metadata === "object" ? n.metadata : undefined,
      source: n.sourceUser
        ? {
            id: n.sourceUser.id,
            name: [n.sourceUser.name, n.sourceUser.lastname].filter(Boolean).join(" "),
            imgUrl: n.sourceUser.imgUrl || undefined,
            isFutbolink: !!n.sourceUser.isFutbolink,
          }
        : undefined,
    }));
}
// Aceptar o rechazar una solicitud de representación desde el aviso (como la web).
export function respondRepFromNotification(notificationId: string, status: "ACCEPTED" | "REJECTED", rejectionReason?: string | null) {
  return request("POST", `/notifications/${encodeURIComponent(notificationId)}/respond-representation-request`, rejectionReason ? { status, rejectionReason } : { status });
}

// Logo de una oferta para los avisos viejos que no lo guardaron (logo de la oferta o de su club/liga).
const jobLogoCache = new Map<string, Promise<string>>();
export function fetchJobLogo(jobId: string): Promise<string> {
  if (!jobLogoCache.has(jobId))
    jobLogoCache.set(
      jobId,
      request<any>("GET", `/jobs/${encodeURIComponent(jobId)}`)
        .then((j) => String(j?.imgUrl || j?.organizationPage?.logoUrl || ""))
        .catch(() => ""),
    );
  return jobLogoCache.get(jobId)!;
}

// Teléfono para los avisos con la app cerrada (push). Si el servidor todavía no lo tiene, no pasa nada.
export function registerPushToken(token: string, platform: string) {
  return request("POST", "/notifications/push-token", { token, platform }).catch(() => undefined);
}
export function unregisterPushToken(token: string) {
  return request("DELETE", `/notifications/push-token/${encodeURIComponent(token)}`).catch(() => undefined);
}

export function markNotificationRead(id: string) {
  return request("PATCH", `/notifications/${encodeURIComponent(id)}/read`).catch(() => undefined);
}
export function markAllNotificationsRead() {
  return request("PATCH", "/notifications/read/all").catch(() => undefined);
}

// ---------------------------------------------------------------- estadísticas (como la web: /scouting)
export async function fetchSeasons(userId: string) {
  const list = await request<any[]>("GET", `/scouting/players/${userId}/seasons`);
  return (Array.isArray(list) ? list : []).map((x) => ({
    season: String(x.season ?? ""),
    club: x.club ?? "",
    league: x.league ?? "",
    matches: Number(x.matches) || 0,
    starts: Number(x.starts) || 0,
    minutes: Number(x.minutes) || 0,
    goals: Number(x.goals) || 0,
    assists: Number(x.assists) || 0,
    cleanSheets: Number(x.cleanSheets) || 0,
    goalsConceded: Number(x.goalsConceded) || 0,
  }));
}

// ---------------------------------------------------------------- representación (card "Free Agent")
export async function fetchCurrentAgent(userId: string): Promise<{ id: string; name: string; imgUrl: string | null; url: string } | null> {
  try {
    const a = await request<any>("GET", `/user/${userId}/current-agent-public`);
    if (!a?.id) return null;
    const name = a.nameAgency || [a.name, a.lastname].filter(Boolean).join(" ");
    const link = String(a.linkUrl ?? "");
    return { id: a.id, name, imgUrl: a.imgUrl ?? null, url: link.startsWith("http") ? link : `https://futbolink.net${link.startsWith("/") ? "" : "/"}${link}` };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- mensajes (como /messages de la web)
const KINDS = ["SYSTEM", "PROPOSAL", "PLAYER_PROP", "OFFER_SHARE"];
const STATUSES = ["OPEN", "ACCEPTED", "REJECTED", "EXPIRED"];

function threadFromApi(t: any): Thread {
  const cp = t.counterpart ?? {};
  return {
    id: t.id,
    kind: (KINDS.includes(t.kind) ? t.kind : cp.platform ? "SYSTEM" : "OFFER_SHARE") as Thread["kind"],
    subject: t.subject ?? undefined,
    withName: cp.name ?? "FutboLink",
    withImg: cp.imgUrl ?? null,
    withPlatform: !!cp.platform,
    withVerified: !!t.senderVerified,
    status: (STATUSES.includes(t.status) ? t.status : "OPEN") as Thread["status"],
    unread: !!t.unread,
    iAmRecipient: t.side === "recipient",
    hoursAgo: hoursSince(t.lastMessageAt),
    preview: t.preview ?? "",
    messages: [],
    offer: t.offer ?? null,
    negotiation: t.negotiation ?? null,
    expiresAt: t.expiresAt ?? null,
    requestId: t.requestId ?? null,
    signing: t.signing ?? null,
    withId: cp.id ?? null,
  };
}

export async function fetchThreads(): Promise<Thread[]> {
  const list = await request<any[]>("GET", "/messages/threads");
  return (Array.isArray(list) ? list : []).map(threadFromApi);
}

export async function fetchThread(id: string): Promise<{ thread: Thread; messages: ChatMessage[] }> {
  const r = await request<any>("GET", `/messages/threads/${id}`);
  const messages: ChatMessage[] = (r?.messages ?? []).map((m: any) => ({
    id: String(m.id),
    fromMe: !!m.mine,
    body: m.body ?? "",
    hoursAgo: hoursSince(m.createdAt),
    fromName: m.from?.name,
    fromImg: m.from?.imgUrl ?? null,
    platform: !!m.from?.platform,
  }));
  return { thread: { ...threadFromApi(r?.thread ?? {}), withVerified: !!r?.thread?.senderVerified, unread: false }, messages };
}

export async function replyThread(id: string, body: string) {
  return request("POST", `/messages/threads/${id}/reply`, { body });
}

// ---------------------------------------------------------------- buscador (/user/search/users, como la web)
export type SearchParams = Partial<{
  name: string;
  primaryPosition: string;
  nationality: string;
  minAge: number;
  maxAge: number;
  minHeight: number;
  maxHeight: number;
  skillfulFoot: string;
  pasaporteUe: string;
  genre: string;
  puesto: string;
  role: "PLAYER" | "RECRUITER";
  currentLeagueId: string;
  currentLeagueCountry: string;
  currentLeagueLevel: number;
  withoutAgent: boolean;
  availableForMarket: boolean;
  withMarketValue: boolean;
  minMarketValueK: number;
  maxMarketValueK: number;
  limit: number;
  offset: number;
}>;

export type SearchUser = {
  id: string;
  name: string;
  imgUrl: string | null;
  role: "PLAYER" | "RECRUITER" | string;
  puesto: string;
  isPlayer: boolean;
  position: string;
  secondaryPosition: string;
  nationality: string;
  age: number | null;
  height: string;
  foot: string;
  club: string;
  league: string;
  agencyName: string;
  verified: boolean;
  clubLogo: string | null; // escudo del club actual (si su página tiene logo)
  hasClub: boolean; // false = "sin club" (ninguna trayectoria vigente)
  raw: any;
};

const ageOf = (u: any): number | null => {
  if (typeof u.age === "number" && u.age > 0) return u.age;
  const d = u.birthday ? new Date(u.birthday) : null;
  if (!d || isNaN(d.getTime())) return null;
  return Math.floor((Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000));
};

export function searchUserFrom(u: any): SearchUser {
  const p = String(u.puesto ?? "").toLowerCase();
  const isPlayer = u.role === "PLAYER" && (p === "" || p === "jugador");
  // Club actual como la web: la trayectoria vigente (sin fin, o que termina este mes o después) más reciente.
  const trs: any[] = (Array.isArray(u.trayectorias) ? u.trayectorias : [])
    .map((x: any) => {
      try {
        return typeof x === "string" ? JSON.parse(x) : x;
      } catch {
        return null;
      }
    })
    .filter((x: any) => x && x.club);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const current =
    trs
      .filter((x) => !x.fechaFinalizacion || new Date(x.fechaFinalizacion).getTime() >= monthStart)
      .sort((a, b) => (b.fechaInicio ? new Date(b.fechaInicio).getTime() : 0) - (a.fechaInicio ? new Date(a.fechaInicio).getTime() : 0))[0] ?? null;
  return {
    id: u.id,
    name: u.role === "RECRUITER" && u.nameAgency ? u.nameAgency : [u.name, u.lastname].filter(Boolean).join(" "),
    imgUrl: u.imgUrl ?? null,
    role: u.role,
    puesto: u.puesto ?? "",
    isPlayer,
    position: u.primaryPosition ?? "",
    secondaryPosition: u.secondaryPosition ?? "",
    nationality: u.nationality ?? "",
    age: ageOf(u),
    height: u.height ? `${u.height} cm` : "",
    foot: u.skillfulFoot ?? "",
    club: current?.club ?? "",
    league: u.currentLeagueName ?? current?.liga ?? "",
    agencyName: u.nameAgency ?? "",
    // El sello real lo decide VerifiedBadge con /verification-status (trayectoria revisada ≠ verificado).
    verified: u.isVerified === true,
    clubLogo: current ? current.clubPageLogo || current.clubLogo || current.clubLogoUrl || current.logo || null : null,
    hasClub: !!current,
    raw: u,
  };
}

export async function searchUsers(params: SearchParams) {
  const q = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== "" && v !== false && v !== null)
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join("&");
  const r = await request<any>("GET", `/user/search/users?${q}`);
  return {
    users: (r?.users ?? []).map(searchUserFrom) as SearchUser[],
    total: Number(r?.total) || 0,
    trial: r?.trial ?? null as null | { limit: number; used: number; remaining: number; resultsCap: number },
  };
}

export async function searchPages(params: { q?: string; type?: string; country?: string; page?: number; limit?: number }) {
  const q = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join("&");
  const r = await request<any>("GET", `/organization-pages?${q}`);
  return { data: (r?.data ?? []) as any[], total: Number(r?.total) || 0 };
}

// Perfil público de alguien encontrado en el buscador, con sus datos reales.
export function viewFromSearch(su: SearchUser, presentLabel: string): PlayerView {
  const profile = {
    ...INITIAL_PROFILE,
    career: [],
    social: "",
    agent: "",
    socials: {},
    markets: [],
    availability: "" as const,
    availabilityDate: "",
    salary: "",
    ...profileFromApi(su.raw),
  };
  const staff = su.role === "PLAYER" && !su.isPlayer && !!su.puesto;
  const v = viewOfProfile({ name: su.name, email: "", role: staff ? "staff" : "player", puesto: staff ? su.puesto : undefined }, profile, su.verified, presentLabel);
  return { ...v, id: su.id, age: su.age ?? v.age, lastName: String(su.raw?.lastname ?? "").trim() || undefined };
}

// Pedir representación a una agencia desde el buscador (como la web).
export async function requestRepresentation(userId: string, recruiterId: string, message?: string) {
  return request("POST", `/user/${userId}/representation-request-from-player`, { recruiterId, message: message || undefined });
}

// ---------------------------------------------------------------- guardar perfil (PUT /user/:id, como la web)
const dmyToIso = (v: string) => {
  const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : undefined;
};
const myToIso = (v: string) => {
  const m = v.match(/^(\d{1,2})\/(\d{4})$/);
  return m ? `${m[2]}-${m[1].padStart(2, "0")}-01` : null;
};
const isRemote = (u: string) => /^https?:\/\//.test(u);

// Enlaces de un club de la trayectoria a las páginas de la web (solo si los tiene).
const pageLinks = (c: import("./career").CareerEntry) => ({
  clubPageId: c.clubPageId || undefined,
  clubPageSlug: c.clubPageId ? c.clubPageSlug || undefined : undefined,
  clubPageLogo: c.clubPageId && c.logo ? c.logo : undefined,
  ligaPageId: c.ligaPageId || undefined,
  ligaPageSlug: c.ligaPageId ? c.ligaPageSlug || undefined : undefined,
  ligaPageLogo: c.ligaPageId && c.ligaPageLogo ? c.ligaPageLogo : undefined,
});

// Sube una imagen elegida en el teléfono y devuelve su dirección en la web.
export async function uploadImage(localUri: string): Promise<string> {
  const name = localUri.split("/").pop() || "foto.jpg";
  const ext = name.split(".").pop()?.toLowerCase() ?? "jpg";
  const form = new FormData();
  form.append("file", { uri: localUri, name, type: ext === "png" ? "image/png" : "image/jpeg" } as any);
  const res = await fetch(`${API_URL}/upload/image?folder=images`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  if (!res.ok) throw new ApiError(res.status, `upload ${res.status}`);
  const data = await res.json();
  return data.url;
}

export async function saveProfile(userId: string, role: Role, fullName: string, p: Profile): Promise<Profile> {
  // Fotos nuevas: se suben primero.
  let photoUri = p.photoUri;
  if (photoUri && !isRemote(photoUri)) photoUri = await uploadImage(photoUri);
  const extraPhotos: string[] = [];
  for (const u of p.extraPhotos) extraPhotos.push(isRemote(u) ? u : await uploadImage(u));

  const [first, ...rest] = fullName.trim().split(/\s+/);
  const body: Record<string, unknown> = {
    ...(role === "agency" ? { nameAgency: fullName.trim() } : { name: first, lastname: rest.join(" ") }),
    imgUrl: photoUri || undefined,
    nationality: p.nationality || undefined,
    secondNationality: p.secondNationality || null,
    location: p.location || undefined,
    regionActual: p.region || null,
    primaryPosition: role === "player" ? p.position || undefined : undefined,
    ...(role === "player" ? { secondaryPosition: p.secondaryPosition || null } : {}),
    skillfulFoot: p.foot || undefined,
    height: p.heightCm ? Number(p.heightCm) : undefined,
    weight: p.weightKg ? Number(p.weightKg) : undefined,
    birthday: dmyToIso(p.birthday),
    genre: p.gender || undefined,
    pasaporteUe: p.euPassport === null ? undefined : p.euPassport ? "Si" : "No",
    languages: p.languages,
    videoUrls: p.videoUrls,
    photoUrls: extraPhotos,
    bodyStructure: p.bodyStructure || undefined,
    socialMedia: p.socials,
    phone: p.phone || undefined,
    expectedSalary: p.salary || null,
    interestedMarkets: p.markets.map((country) => ({ country })),
    availability: p.availability ? { type: p.availability, date: dmyToIso(p.availabilityDate) } : null,
    trayectorias: p.career.map((c) => ({
      club: c.club,
      nacionalidadTrayectoria: c.country || undefined,
      liga: c.league || undefined,
      fechaInicio: myToIso(c.start),
      fechaFinalizacion: c.end ? myToIso(c.end) : null,
      categoriaEquipo: c.category || undefined,
      nivelCompetencia: c.level || undefined,
      logros: c.achievements || undefined,
      ...pageLinks(c),
    })),
  };
  for (const k of Object.keys(body)) if (body[k] === undefined) delete body[k];
  await request("PUT", `/user/${userId}`, body);
  return { ...p, photoUri, extraPhotos, hasPhoto: !!photoUri };
}

// ---------------------------------------------------------------- Mercado (igual que la web)
export type MarketQuery = {
  page: number;
  search?: string;
  contractType?: string;
  position?: string;
  country?: string;
  leagueId?: string;
  sort?: "newest" | "oldest";
};

// "Todo el mercado": paginado y filtrado en el servidor (GET /jobs con los mismos filtros de la web).
export async function fetchMarketPage(q: MarketQuery, labels: { salaryOpen: string }) {
  const params = new URLSearchParams();
  params.set("page", String(q.page));
  params.set("limit", "21");
  if (q.search) params.set("search", q.search);
  if (q.contractType) params.set("contractType", q.contractType);
  if (q.position) params.set("position", q.position);
  if (q.country) params.set("country", q.country);
  if (q.leagueId) params.set("leagueId", q.leagueId);
  if (q.sort && q.sort !== "newest") params.set("sort", q.sort);
  const res = await request<any>("GET", `/jobs?${params.toString()}`);
  const list: any[] = Array.isArray(res) ? res : (res?.data ?? []);
  const seen = new Set<string>();
  const offers = list
    .filter((j) => j?.id && !seen.has(j.id) && (seen.add(j.id), true))
    .map((j) => offerFromApi(j, labels));
  return { offers, total: Number(res?.total ?? offers.length), totalPages: Number(res?.totalPages ?? 1) };
}

export type TopLeague = { id: string; name: string; logo: string | null; jobCount: number };
export async function fetchTopLeagues(female: boolean): Promise<TopLeague[]> {
  const list = await request<any[]>("GET", `/jobs/top-leagues?limit=10${female ? "&genre=Femenino" : ""}`);
  return (Array.isArray(list) ? list : [])
    .filter((l) => l?.id)
    .map((l) => ({ id: l.id, name: l.name ?? "", logo: l.logoUrl ?? null, jobCount: Number(l.jobCount ?? 0) }));
}

// "Para vos": el servidor ordena por posición, edad, pasaporte y zona.
const REASON_MAP: Record<string, "position" | "secondaryPosition" | "country" | "recent"> = {
  POSITION: "position",
  SECONDARY_POSITION: "secondaryPosition",
  COUNTRY: "country",
  REGION: "country",
  RECENT: "recent",
};
export async function fetchForYouFeed(labels: { salaryOpen: string }) {
  const res = await request<any>("GET", "/market/for-you?limit=60");
  const seen = new Set<string>();
  const items = (Array.isArray(res?.items) ? res.items : [])
    .filter((it: any) => it?.job?.id && !seen.has(it.job.id) && (seen.add(it.job.id), true))
    .map((it: any) => ({
      offer: offerFromApi(it.job, labels),
      score: Number(it.score ?? 0),
      reasons: Array.from(new Set((it.reasons ?? []).map((r: string) => REASON_MAP[r]).filter(Boolean))) as (
        "position" | "secondaryPosition" | "country" | "recent"
      )[],
    }));
  // El servidor las ordena por cuánto encajan y así quedaban arriba búsquedas viejas.
  // Pedido de Ismael: siempre las más recientes primero (entre iguales, la que más encaja).
  items.sort((a: { offer: Offer; score: number }, b: { offer: Offer; score: number }) => a.offer.postedHoursAgo - b.offer.postedHoursAgo || b.score - a.score);
  return { items, fallback: !!res?.fallback, profileComplete: res?.profileComplete !== false };
}

// Ofertas guardadas (las mismas que en "Guardadas" de la web).
export async function fetchSavedJobIds(): Promise<string[]> {
  const ids = await request<string[]>("GET", "/market/saved/ids");
  return Array.isArray(ids) ? Array.from(new Set(ids)) : [];
}
export async function setJobSaved(jobId: string, saved: boolean) {
  return request(saved ? "POST" : "DELETE", `/market/saved/${encodeURIComponent(jobId)}`);
}

// Alertas de empleo: la automática (tu posición) y las que creás vos.
export type ServerAlert = { id: string; kind: "AUTO" | "CUSTOM"; position: string; country: string | null; newThisWeek?: number };
const alertsFrom = (list: any[]): ServerAlert[] =>
  (Array.isArray(list) ? list : []).map((a, i) => ({
    id: a.id == null ? `auto-${i}` : String(a.id),
    kind: a.kind === "CUSTOM" ? "CUSTOM" : "AUTO",
    position: a.position ?? "",
    country: a.country ?? null,
    newThisWeek: typeof a.newThisWeek === "number" ? a.newThisWeek : undefined,
  }));
export async function fetchJobAlerts() {
  const panel = await request<any>("GET", "/market/seeker-panel");
  return { alerts: alertsFrom(panel?.alerts), max: Number(panel?.maxCustomAlerts ?? 3) };
}
export async function createJobAlert(position: string, country: string | null) {
  return alertsFrom(await request<any[]>("POST", "/market/alerts", { position, country }));
}
export async function deleteJobAlert(id: string) {
  return alertsFrom(await request<any[]>("DELETE", `/market/alerts/${encodeURIComponent(id)}`));
}
export async function fetchSavedJobs(labels: { salaryOpen: string }): Promise<Offer[]> {
  const list = await request<any[]>("GET", "/market/saved");
  const seen = new Set<string>();
  return (Array.isArray(list) ? list : [])
    .map((it) => it?.job ?? it)
    .filter((j) => j?.id && !seen.has(j.id) && (seen.add(j.id), true))
    .map((j) => offerFromApi(j, labels));
}

// ---------------------------------------------------------------- verificación (mismo flujo que la web)
export type VerificationState = {
  status: "none" | "pending" | "verified";
  applies: boolean;
  missing: string[];
  priority: boolean;
};
export async function fetchVerification(userId: string): Promise<VerificationState> {
  const [s, list] = await Promise.all([
    request<any>("GET", "/user/manager-profile-status").catch(() => null),
    request<any[]>("GET", `/user/${userId}/verification-requests`).catch(() => []),
  ]);
  const pending = Array.isArray(list) ? list.find((r) => r?.status === "PENDING") : undefined;
  return {
    status: s?.isVerified ? "verified" : pending || s?.verificationPending ? "pending" : "none",
    applies: !!s?.applies,
    missing: Array.isArray(s?.missing) ? s.missing : [],
    priority: !!pending?.isPriority,
  };
}

// Documento de respaldo opcional: se sube como en la web (carpeta "verifications").
export async function uploadVerificationFile(file: { uri: string; name: string; mimeType?: string | null }): Promise<string> {
  const form = new FormData();
  form.append("file", { uri: file.uri, name: file.name, type: file.mimeType || "application/octet-stream" } as any);
  const res = await fetch(`${API_URL}/upload/file?folder=verifications`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  if (!res.ok) throw new ApiError(res.status, `upload ${res.status}`);
  return (await res.json())?.url;
}

// Devuelve "sent", "incomplete" (con lo que falta) o "already" (ya había una pendiente / ya verificado).
export async function requestVerification(userId: string, message: string, attachmentUrl?: string) {
  try {
    await request("POST", `/user/${userId}/verification-request`, { message: message || undefined, attachmentUrl });
    return { result: "sent" as const, missing: [] as string[] };
  } catch (e) {
    if (e instanceof ApiError && (e.status === 400 || e.status === 409 || e.status === 403)) {
      const st = await fetchVerification(userId);
      if (st.status !== "none") return { result: "already" as const, missing: [] };
      if (st.missing.length) return { result: "incomplete" as const, missing: st.missing };
    }
    throw e;
  }
}

// ---------------------------------------------------------------- publicar oferta (POST /jobs, mismo cuerpo que la web)
const MONEDA: Record<string, string> = { "€": "EUR", "US$": "USD", "£": "GBP" };
function jobBody(d: OfferDraft, imgUrl: string) {
  const isPlayer = d.type === "player";
  const positions = isPlayer ? d.positions : [];
  const role = isPlayer
    ? positions.includes("__ALL_POSITIONS__")
      ? "Todas las posiciones"
      : positions.join(" / ") || "Jugador"
    : d.position || "Profesional";
  const country = d.country.trim();
  const moneda = MONEDA[d.currency] ?? "EUR";
  return {
    title: d.title.trim() || [role, country].filter(Boolean).join(" – "),
    location: d.city.trim(),
    description: d.description.trim(),
    category: d.category,
    sportGenres: d.genre,
    sport: d.sport,
    contractTypes: d.contractType,
    contractDurations: d.contract,
    ...(isPlayer ? {} : { position: d.position }),
    positions,
    nationality: country,
    countries: country ? [country] : [],
    salary: d.salary.trim(),
    minAge: parseInt(d.minAge || "0", 10),
    maxAge: parseInt(d.maxAge || "0", 10),
    availabilityToTravel: d.travel,
    euPassport: d.euPassport,
    imgUrl,
    ...(d.orgPageId ? { organizationPageId: d.orgPageId } : {}),
    minExperience: d.minExperience,
    offerType: "",
    moneda,
    currencyType: moneda,
    competencies: d.extras,
    ...(d.extras.length ? { extra: d.extras } : {}),
    ...(d.anonymous !== undefined ? { anonymous: d.anonymous } : {}),
    ...(isPlayer && d.foot ? { preferredFoot: d.foot } : {}),
    ...(d.joinBy ? { joinBy: d.joinBy } : {}),
    ...(d.markets ? { markets: d.markets } : {}),
  };
}

export async function publishJob(d: OfferDraft): Promise<{ id: string; status: string }> {
  const imgUrl = d.logo && !isRemote(d.logo) ? await uploadImage(d.logo) : d.logo;
  if (d.scheduledAt) {
    // Admin: oferta programada (POST /jobs/admin/schedule, como en el panel de la web).
    const created = await request<any>("POST", "/jobs/admin/schedule", { ...jobBody(d, imgUrl), tier: d.tier ?? "BASIC", scheduledAt: d.scheduledAt });
    return { id: created?.id ?? "", status: "SCHEDULED" };
  }
  const created = await request<any>("POST", "/jobs", jobBody(d, imgUrl));
  return { id: created?.id ?? "", status: String(created?.status ?? "PENDING") };
}

// Cuántos perfiles coinciden con una oferta propia recién publicada (como la web). Si falla, null.
export type JobMatchPreview = { kind: "PLAYER" | "STAFF"; position: string | null; country: string | null; total: number; notified: number; inCountry: number; status: string };
export async function fetchJobMatchPreview(jobId: string): Promise<JobMatchPreview | null> {
  return request<JobMatchPreview>("GET", `/jobs/${encodeURIComponent(jobId)}/match-preview`).catch(() => null);
}

// Detalle de oferta, como la web: cuenta la visita y trae visitas y veces guardada.
export function recordJobView(jobId: string) {
  request("POST", `/market/view/${encodeURIComponent(jobId)}`).catch(() => undefined);
}
export async function fetchJobStats(jobId: string): Promise<{ saves: number; views: number } | null> {
  return request<{ saves: number; views: number }>("GET", `/market/job-stats/${encodeURIComponent(jobId)}`).catch(() => null);
}
// "Enviar a un amigo": le llega a Mensajes con un botón para ver la oferta (como la web).
export type ShareRecipient = { id: string; name: string; imgUrl: string | null; puesto: string | null };
export async function searchShareRecipients(q: string): Promise<ShareRecipient[]> {
  const r = await request<any[]>("GET", `/messages/share-offer/users?q=${encodeURIComponent(q.trim().length < 2 ? "" : q.trim())}`).catch(() => []);
  return (Array.isArray(r) ? r : []).map((u: any) => ({ id: String(u.id), name: String(u.name ?? ""), imgUrl: u.imgUrl ?? null, puesto: u.puesto ?? null }));
}
export function shareOfferToUser(jobId: string, recipientId: string, note?: string) {
  return request("POST", "/messages/share-offer", note?.trim() ? { jobId, recipientId, note: note.trim() } : { jobId, recipientId });
}

// Para editar: la oferta COMPLETA del servidor pasada al formulario, sin perder nada
// (deporte, sueldo tal cual, moneda, contrato, organización, logo…). Como EditJobOffer de la web.
export async function fetchJobDraft(id: string): Promise<OfferDraft> {
  const j = await request<any>("GET", `/jobs/${encodeURIComponent(id)}`);
  const sym = Object.entries(MONEDA).find(([, v]) => v === (j.moneda ?? j.currencyType))?.[0] ?? "€";
  const positions: string[] = Array.isArray(j.positions) ? j.positions.filter(Boolean) : [];
  const puesto = String(j.position ?? "").trim();
  const staff = positions.length === 0 && !!puesto && !/^jugador/i.test(puesto);
  const countries: string[] = Array.isArray(j.countries) ? j.countries : [];
  const extras: string[] = Array.isArray(j.extra) && j.extra.length ? j.extra : Array.isArray(j.competencies) ? j.competencies : [];
  const yn = (v: any, def: "Si" | "No"): "Si" | "No" => (v === true || /^s/i.test(String(v ?? "")) ? "Si" : v === false || /^n/i.test(String(v ?? "")) ? "No" : def);
  return {
    type: staff ? "staff" : "player",
    position: staff ? puesto : "",
    positions: staff ? [] : positions.length ? positions : puesto ? [puesto] : [],
    title: String(j.title ?? ""),
    country: String(countries[0] ?? j.nationality ?? ""),
    city: String(j.location ?? ""),
    category: String(j.category ?? "Amateur"),
    genre: String(j.sportGenres ?? "Masculino"),
    salary: String(j.salary ?? ""),
    currency: sym,
    contract: String(j.contractDurations ?? ""),
    minAge: j.minAge ? String(j.minAge) : "",
    maxAge: j.maxAge ? String(j.maxAge) : "",
    description: String(j.description ?? ""),
    extras,
    sport: String(j.sport ?? "Fútbol 11"),
    contractType: String(j.contractTypes ?? ""),
    minExperience: String(j.minExperience ?? "Amateur"),
    euPassport: yn(j.euPassport, "No"),
    travel: yn(j.availabilityToTravel, "No"),
    logo: String(j.imgUrl ?? ""),
    orgPageId: String(j.organizationPageId ?? j.organizationPage?.id ?? ""),
    orgName: String(j.organizationPage?.name ?? ""),
    ...(typeof j.anonymous === "boolean" ? { anonymous: j.anonymous } : {}),
    markets: Array.isArray(j.markets) ? j.markets.map(String) : [],
    foot: ["Derecho", "Izquierdo", "Ambidiestro"].includes(j.preferredFoot) ? j.preferredFoot : "",
    joinBy: ["NOW", "NEXT_SEASON", "FLEXIBLE"].includes(j.joinBy) ? j.joinBy : "",
  };
}

export async function updateJob(id: string, d: OfferDraft) {
  const imgUrl = d.logo && !isRemote(d.logo) ? await uploadImage(d.logo) : d.logo;
  return request<any>("PUT", `/jobs/${encodeURIComponent(id)}`, jobBody(d, imgUrl));
}

// Mis ofertas publicadas (GET /jobs/my), con su estado real.
export async function fetchMyJobs(labels: { salaryOpen: string }) {
  const res = await request<any>("GET", "/jobs/my?page=1&limit=50");
  const list: any[] = Array.isArray(res) ? res : (res?.data ?? []);
  const seen = new Set<string>();
  return list
    .filter((j) => j?.id && !seen.has(j.id) && (seen.add(j.id), true))
    .map((j) => {
      const offer = offerFromApi(j, labels);
      const st = String(j.status ?? "OPEN");
      const status: "ACTIVE" | "PENDING" | "CLOSED" = st === "OPEN" ? "ACTIVE" : st === "PENDING" || st === "SCHEDULED" ? "PENDING" : "CLOSED";
      return { offer, status, applications: Number(j.applicationsCount ?? j.applications?.length ?? 0) };
    });
}

// Lo que la web recuerda del ofertante (país, beneficios y organización de su última oferta).
export async function fetchOfferMemory() {
  const m = await request<any>("GET", "/jobs/memory").catch(() => null);
  return {
    country: (m?.country as string) || "",
    extras: Array.isArray(m?.extras) ? (m.extras as string[]) : [],
    orgPageId: (m?.organizationPageId as string) || "",
    orgName: (m?.organizationName as string) || "",
    orgLogo: (m?.organizationLogoUrl as string) || "",
  };
}

// "Escribí la oferta y la IA completa los campos" (POST /jobs/extract, igual que la web).
export type ExtractResult = { draft: Partial<OfferDraft>; missing: string[]; question: string };
export async function extractJob(text: string): Promise<ExtractResult> {
  const r = await request<any>("POST", "/jobs/extract", { text });
  const f = r?.fields ?? {};
  const positions: string[] = Array.isArray(f.positions) ? f.positions : [];
  const isStaff = f.profileType === "STAFF";
  const draft: Partial<OfferDraft> = {
    type: isStaff ? "staff" : "player",
    ...(isStaff ? { position: f.position ?? "" } : { positions: positions.slice(0, 2) }),
    ...(f.title ? { title: f.title } : {}),
    ...(f.location ? { city: f.location } : {}),
    ...(f.salary ? { salary: String(f.salary) } : {}),
    ...(f.description ? { description: f.description } : {}),
    ...(f.countries?.[0] || f.nationality ? { country: f.countries?.[0] ?? f.nationality } : {}),
    ...(f.organizationPageId ? { orgPageId: f.organizationPageId, orgName: f.organizationName ?? "" } : {}),
    ...(f.imgUrl ? { logo: f.imgUrl } : {}),
    ...(f.sportGenres ? { genre: f.sportGenres } : {}),
    ...(f.minExperience ? { minExperience: f.minExperience } : {}),
    ...(f.minAge ? { minAge: String(f.minAge) } : {}),
    ...(f.maxAge ? { maxAge: String(f.maxAge) } : {}),
    ...(f.euPassport ? { euPassport: f.euPassport === "No" ? "No" : "Si" } : {}),
    ...(Array.isArray(f.competencies ?? f.extra) ? { extras: (f.competencies ?? f.extra) as string[] } : {}),
    ...(["Derecho", "Izquierdo", "Ambidiestro"].includes(f.preferredFoot) ? { foot: f.preferredFoot } : {}),
    ...(["NOW", "NEXT_SEASON", "FLEXIBLE"].includes(f.joinBy) ? { joinBy: f.joinBy } : {}),
    ...(Array.isArray(f.markets) ? { markets: f.markets.filter((m: string) => ["NA", "CA", "SA", "EU", "AS", "AF", "OC"].includes(m)) } : {}),
    ...(typeof f.anonymous === "boolean" ? { anonymous: f.anonymous } : {}),
  };
  return { draft, missing: Array.isArray(r?.blockingMissing) ? r.blockingMissing.map(String) : [], question: r?.followUpQuestion ?? "" };
}

// Liga o club elegido en la búsqueda: nombre, logo, su liga y datos para saber el nivel (como la web).
export type OfferOrg = { id: string; type: string; name: string; logo: string; country: string; genre: string; league: { name: string; logo: string; country: string; division: string | null; category: string | null; leagueTier: string | null } | null };
export async function fetchOfferOrg(id: string): Promise<OfferOrg | null> {
  const p = await request<any>("GET", `/organization-pages/${encodeURIComponent(id)}`).catch(() => null);
  if (!p?.id) return null;
  let lg: any = p.type === "LEAGUE" ? p : p.league ?? null;
  if (!lg && p.leagueId) lg = await request<any>("GET", `/organization-pages/${encodeURIComponent(p.leagueId)}`).catch(() => null);
  return {
    id: String(p.id),
    type: String(p.type ?? ""),
    name: String(p.name ?? ""),
    logo: String(p.logoUrl ?? ""),
    country: String(p.country ?? ""),
    genre: String(p.genre ?? ""),
    league: lg ? { name: String(lg.name ?? ""), logo: String(lg.logoUrl ?? ""), country: String(lg.country ?? p.country ?? ""), division: lg.division ?? null, category: lg.category ?? null, leagueTier: lg.leagueTier ?? null } : null,
  };
}
// Sueldo habitual de la liga (ofertas y propuestas de la misma categoría), para el presupuesto.
export type SalaryRef = { league: string; reference: { n: number; p25: number; median: number; p75: number } | null };
export async function fetchSalaryReference(orgId: string): Promise<SalaryRef | null> {
  const r = await request<any>("GET", `/market/salary-reference/proposal?org=${encodeURIComponent(orgId)}`).catch(() => null);
  return r ? { league: String(r.league ?? ""), reference: r.reference ?? null } : null;
}

// Páginas de liga, club u organización de un país (para poner su logo en la oferta).
export type OrgOption = { id: string; name: string; type: string; logo: string | null };
export async function fetchOrgPagesOfCountry(country: string, q = ""): Promise<OrgOption[]> {
  const r = await searchPages({ country, q, limit: 100 });
  const seen = new Set<string>();
  return r.data
    .filter((p) => p?.id && !seen.has(p.id) && (seen.add(p.id), true))
    .map((p) => ({ id: p.id, name: p.name ?? "", type: p.type ?? "", logo: p.logoUrl ?? null }))
    .sort((a, b) => Number(!!b.logo) - Number(!!a.logo));
}

// ---------------------------------------------------------------- postulantes de mis ofertas (como la web)
export type AppStatus = "PENDING" | "IN_REVIEW" | "PROFILE_VIEWED" | "INTERESTED";
const APP_STATUS: Record<string, AppStatus> = {
  PENDING: "PENDING",
  IN_REVIEW: "IN_REVIEW",
  PROFILE_VIEWED: "PROFILE_VIEWED",
  INTERESTED: "INTERESTED",
  SHORTLISTED: "INTERESTED",
  ACCEPTED: "INTERESTED",
  REJECTED: "PROFILE_VIEWED",
};
const appStatus = (s: any): AppStatus => APP_STATUS[String(s ?? "PENDING")] ?? "PENDING";

// Panel del ofertante: estado de los postulantes de cada oferta en un solo pedido.
export async function fetchMyDashboard() {
  const r = await request<any>("GET", "/jobs/my/with-candidates");
  const out: Record<string, { playerId: string; hoursAgo: number; status: AppStatus; name: string; photo: string | null; position: string; age: number | null; country: string }[]> = {};
  const alerted: Record<string, number> = r?.alertedByJob ?? {};
  for (const [jobId, list] of Object.entries<any[]>(r?.candidatesByJob ?? {})) {
    const seen = new Set<string>();
    out[jobId] = (list ?? [])
      .filter((a) => a?.player?.id && !seen.has(a.player.id) && (seen.add(a.player.id), true))
      .map((a) => {
        const u = searchUserFrom(a.player);
        return { playerId: a.player.id, hoursAgo: hoursSince(a.appliedAt), status: appStatus(a.status), name: u.name, photo: u.imgUrl, position: u.isPlayer ? u.position : u.puesto, age: u.age, country: u.nationality };
      });
  }
  return { byJob: out, alerted };
}

// Eliminar una oferta propia (DELETE /jobs/:id, igual que "Eliminar" en la web).
export async function deleteJob(jobId: string) {
  return request("DELETE", `/jobs/${encodeURIComponent(jobId)}`);
}

export type Applicant = {
  appId: string;
  status: AppStatus;
  hoursAgo: number;
  message: string;
  user: SearchUser;
  euPassport: boolean | null;
  agentName: string; // "" = agente libre (como la columna "Agente" de la web)
  agentLogo: string | null;
  paid: boolean; // jugador con plan pago: va primero (igual que la web)
};

// Al abrir la lista, los "Postulados" pasan a "En revisión" (igual que la web).
export async function fetchJobApplicants(jobId: string): Promise<Applicant[]> {
  await request("POST", `/applications/jobs/${encodeURIComponent(jobId)}/review`).catch(() => undefined);
  const list = await request<any[]>("GET", `/applications/jobs/${encodeURIComponent(jobId)}`);
  const seen = new Set<string>();
  return (Array.isArray(list) ? list : [])
    .filter((a) => a?.id && a?.player?.id && !seen.has(a.player.id) && (seen.add(a.player.id), true))
    .map((a) => ({
      appId: a.id,
      status: appStatus(a.status),
      hoursAgo: hoursSince(a.appliedAt),
      message: a.message ?? "",
      user: searchUserFrom(a.player),
      euPassport: typeof a.player.pasaporteUe === "boolean" ? a.player.pasaporteUe : a.player.pasaporteUe ? /^s/i.test(String(a.player.pasaporteUe)) : null,
      agentName: String(a.player.agentName ?? ""),
      agentLogo: a.player.agentLogoUrl ?? null,
      paid: visibilityFromTier(a.player.subscriptionType) !== "free",
    }));
}

// Abrir el perfil de un postulante lo marca "Perfil visto" y cuenta la visita.
export async function markApplicantViewed(appId: string, userId: string) {
  await Promise.all([
    request("PATCH", `/applications/${encodeURIComponent(appId)}/profile-viewed`).catch(() => undefined),
    request("POST", `/user/${encodeURIComponent(userId)}/track-visit`, { source: "platform" }).catch(() => undefined),
  ]);
}

// Botón "Me interesa" sobre un postulante.
export async function markApplicantInterest(appId: string, userId: string) {
  await request("PATCH", `/applications/${encodeURIComponent(appId)}/interest`);
  request("POST", `/user/${encodeURIComponent(userId)}/interest`, {}).catch(() => undefined);
}

// La agencia le pide representar a un jugador (POST /user/:yo/representation-request).
export async function requestRepresentationOfPlayer(myId: string, playerId: string, message: string) {
  return request("POST", `/user/${encodeURIComponent(myId)}/representation-request`, { playerId, message });
}

// Perfil completo de otra persona (para abrirlo desde postulantes o el buscador).
export async function fetchUserView(userId: string, presentLabel: string): Promise<PlayerView> {
  const raw = await request<any>("GET", `/user/${encodeURIComponent(userId)}`);
  return viewFromSearch(searchUserFrom(raw), presentLabel);
}

// ---------------------------------------------------------------- agencia: cartera y representación (como la web)
export type PortfolioPlayerLive = {
  id: string;
  name: string;
  photo: string | null;
  position: string;
  age: number | null;
  nationality: string;
  club: string; // "" = jugador libre
  clubLogo: string | null;
  contractUntil: string | null; // fecha de fin del contrato vigente
  claimed: boolean; // false = la agencia todavía gestiona el perfil
  user: SearchUser;
};

function currentTrajectory(u: any) {
  const list: any[] = Array.isArray(u.trayectorias) ? u.trayectorias.filter((x: any) => x?.club?.trim()) : [];
  const now = Date.now();
  return (
    list
      .filter((x) => !x.fechaFinalizacion || isNaN(new Date(x.fechaFinalizacion).getTime()) || new Date(x.fechaFinalizacion).getTime() >= now)
      .sort((a, b) => new Date(b.fechaInicio ?? 0).getTime() - new Date(a.fechaInicio ?? 0).getTime())[0] ?? null
  );
}

export async function fetchPortfolio(myId: string): Promise<PortfolioPlayerLive[]> {
  const list = await request<any[]>("GET", `/user/${encodeURIComponent(myId)}/portfolio`);
  const seen = new Set<string>();
  return (Array.isArray(list) ? list : [])
    .filter((u) => u?.id && !seen.has(u.id) && (seen.add(u.id), true))
    .map((u) => {
      const cur = currentTrajectory(u);
      const su = searchUserFrom(u);
      return {
        id: u.id,
        name: [u.name, u.lastname].filter(Boolean).join(" ").trim(),
        photo: u.imgUrl ?? null,
        position: u.primaryPosition || u.puesto || u.secondaryPosition || "",
        age: su.age,
        nationality: u.nationality ?? "",
        club: cur?.club?.trim() ?? "",
        clubLogo: cur?.clubPageLogo ?? cur?.clubLogo ?? cur?.logo ?? null,
        contractUntil: cur?.fechaFinalizacion ?? null,
        claimed: u.isClaimed !== false,
        user: su,
      };
    });
}

export async function removeFromPortfolio(myId: string, playerId: string) {
  return request("DELETE", `/user/${encodeURIComponent(myId)}/portfolio/${encodeURIComponent(playerId)}`);
}

export type RepRequestLive = {
  id: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  message: string;
  hoursAgo: number;
  byPlayer: boolean; // true = el jugador le pidió a la agencia
  player: { id: string; name: string; photo: string | null; position: string; nationality: string } | null;
};
export async function fetchRepRequests(myId: string): Promise<RepRequestLive[]> {
  const list = await request<any[]>("GET", `/user/${encodeURIComponent(myId)}/sent-requests`);
  return (Array.isArray(list) ? list : [])
    .filter((r) => r?.id)
    .map((r) => ({
      id: r.id,
      status: r.status === "ACCEPTED" || r.status === "REJECTED" ? r.status : "PENDING",
      message: r.message ?? "",
      hoursAgo: hoursSince(r.createdAt),
      byPlayer: !!r.initiatedByPlayer,
      player: r.player
        ? {
            id: r.player.id,
            name: [r.player.name, r.player.lastname].filter(Boolean).join(" ").trim(),
            photo: r.player.imgUrl ?? null,
            position: r.player.primaryPosition || r.player.puesto || "",
            nationality: r.player.nationality ?? "",
          }
        : null,
    }));
}

export async function answerRepRequest(id: string, status: "ACCEPTED" | "REJECTED", reason?: string | null) {
  return request("PUT", `/user/representation-request/${encodeURIComponent(id)}`, reason ? { status, rejectionReason: reason } : { status });
}

// Créditos del plan Recruit para postular jugadores de la cartera.
export async function fetchRecruitCredits() {
  const e = await request<any>("GET", "/recruit-entitlements/me").catch(() => null);
  if (!e) return null;
  const c = e.credits ?? {};
  return {
    remaining: (c.balance ?? c.remaining ?? null) as number | null,
    monthly: (c.monthlyAllowance ?? e.capabilities?.monthlyCredits ?? null) as number | null,
    free: e.plan?.tier === "FREE",
    tier: String(e.plan?.tier ?? "FREE").toLowerCase() as "free" | "basic" | "pro" | "match",
  };
}

// La agencia postula a un jugador de su cartera (POST /applications/recruiter-apply).
export async function recruiterApply(playerId: string, jobId: string, playerMessage: string, message: string) {
  return request("POST", "/applications/recruiter-apply", { playerId, jobId, playerMessage, message });
}

// ---------------------------------------------------------------- Mis candidatos (tablero de la web: /candidates)
export type Pipeline = "RECRUIT" | "REPRESENTATION";
export type CandidateLive = {
  id: string; // registro del tablero
  stage: string;
  source: string;
  folder: string | null;
  note: string;
  nextContactAt: string | null;
  discardedReason: string | null;
  lastEvent: string | null;
  lastActivityHours: number;
  createdAt: string;
  jobTitle: string | null;
  playerId: string;
  name: string;
  photo: string | null;
  position: string;
  age: number | null;
  nationality: string;
  euPassport: boolean | null;
  verified: boolean;
  proposalStatus: string | null;
};
export type Board = {
  pipeline: Pipeline;
  pipelines: Pipeline[];
  stages: string[];
  items: CandidateLive[];
  counts: Record<string, number>;
  total: number;
  folders: string[];
  folderCounts: Record<string, number>;
  limit: { max: number | null; active: number; paid: boolean } | null;
};
export async function fetchBoard(filters: { pipeline?: Pipeline; stage?: string; q?: string; folder?: string; page?: number }): Promise<Board> {
  const qs = Object.entries(filters)
    .filter(([, v]) => v !== undefined && v !== "" && v !== null)
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join("&");
  const r = await request<any>("GET", `/candidates${qs ? `?${qs}` : ""}`);
  const seen = new Set<string>();
  return {
    pipeline: r?.pipeline ?? "RECRUIT",
    pipelines: Array.isArray(r?.pipelines) ? r.pipelines : ["RECRUIT"],
    stages: Array.isArray(r?.stages) ? r.stages : [],
    counts: r?.counts ?? {},
    total: Number(r?.total ?? 0),
    folders: Array.isArray(r?.folders) ? r.folders : [],
    folderCounts: r?.folderCounts ?? {},
    limit: r?.limit ?? null,
    items: (Array.isArray(r?.items) ? r.items : [])
      .filter((c: any) => c?.id && !seen.has(c.id) && (seen.add(c.id), true))
      .map((c: any) => ({
        id: c.id,
        stage: c.stage,
        source: c.source ?? "",
        folder: c.folderName ?? null,
        note: c.note ?? "",
        nextContactAt: c.nextContactAt ?? null,
        discardedReason: c.discardedReason ?? null,
        lastEvent: c.lastEvent ?? null,
        lastActivityHours: hoursSince(c.lastActivityAt),
        createdAt: c.createdAt,
        jobTitle: c.jobTitle ?? null,
        playerId: c.candidateId,
        name: [c.name, c.lastname].filter(Boolean).join(" ").trim(),
        photo: c.imgUrl ?? null,
        position: c.primaryPosition || c.puesto || "",
        age: typeof c.age === "number" ? c.age : null,
        nationality: c.nationality ?? "",
        euPassport: typeof c.euPassport === "boolean" ? c.euPassport : null,
        verified: !!c.isVerified,
        proposalStatus: c.proposalStatus ?? null,
      })),
  };
}
export async function patchCandidate(
  id: string,
  body: Partial<{ stage: string; note: string | null; nextContactAt: string | null; folderName: string | null; discardedReason: string | null; closedViaFutbolink: boolean | null }>,
) {
  return request("PATCH", `/candidates/${encodeURIComponent(id)}`, body);
}
export async function addCandidate(candidateId: string, pipeline?: Pipeline) {
  return request<{ id: string; stage: string; existed: boolean }>("POST", "/candidates", { candidateId, ...(pipeline ? { pipeline } : {}) });
}
export async function removeCandidate(id: string) {
  return request("DELETE", `/candidates/${encodeURIComponent(id)}`);
}
// En qué tablero/etapa está un jugador (para el marcador "guardado" de su perfil).
export async function candidateRecords(candidateId: string): Promise<{ id: string; pipeline: Pipeline; stage: string }[]> {
  const r = await request<any>("GET", `/candidates/for/${encodeURIComponent(candidateId)}`);
  return Array.isArray(r?.items) ? r.items : [];
}
export async function fetchFolderNames(): Promise<string[]> {
  const rows = await request<any[]>("GET", "/recruiter-folders").catch(() => []);
  return Array.isArray(rows) ? rows.map((r) => r?.name).filter(Boolean) : [];
}
export async function createFolderName(name: string) {
  return request("POST", "/recruiter-folders", { name }).then(() => true).catch(() => false);
}

// ---------------------------------------------------------------- jugador: representación (como el panel de la web)
export type PlayerRepRequest = {
  id: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  message: string;
  hoursAgo: number;
  byPlayer: boolean; // true = lo pidió el jugador
  agency: { id: string; name: string; photo: string | null } | null;
};
export async function fetchPlayerRepRequests(userId: string): Promise<PlayerRepRequest[]> {
  const list = await request<any[]>("GET", `/user/${encodeURIComponent(userId)}/received-requests`);
  return (Array.isArray(list) ? list : [])
    .filter((r) => r?.id)
    .map((r) => {
      const a = r.recruiter ?? null;
      return {
        id: r.id,
        status: r.status === "ACCEPTED" || r.status === "REJECTED" ? r.status : "PENDING",
        message: r.message ?? "",
        hoursAgo: hoursSince(r.createdAt),
        byPlayer: !!r.initiatedByPlayer,
        agency: a
          ? { id: a.id ?? r.recruiterId, name: a.nameAgency || [a.name, a.lastname].filter(Boolean).join(" ").trim(), photo: a.imgUrl ?? null }
          : r.recruiterId
            ? { id: r.recruiterId, name: "", photo: null }
            : null,
      };
    });
}
export async function fetchRepRemaining(userId: string): Promise<{ limit: number; used: number; remaining: number } | null> {
  return request<any>("GET", `/user/${encodeURIComponent(userId)}/representation-requests-remaining`).catch(() => null);
}
export async function releaseAgent(userId: string) {
  return request("POST", `/user/${encodeURIComponent(userId)}/release-agent`);
}

// Responder una propuesta (o una solicitud de representación que llegó por Mensajes), como la web.
export async function respondThread(thread: { id: string; requestId?: string | null }, status: "ACCEPTED" | "REJECTED", reason?: string | null) {
  if (thread.requestId) return answerRepRequest(thread.requestId, status, reason);
  return request("POST", `/messages/threads/${encodeURIComponent(thread.id)}/respond`, { status });
}
// Contraoferta: la oferta con las condiciones cambiadas y un mensaje opcional.
export async function counterThread(id: string, offer: import("./proposal").ProposalOffer, message: string) {
  return request("POST", `/messages/threads/${encodeURIComponent(id)}/counter`, { offer, message: message || undefined });
}

// Prueba aceptada: marcar un papel como listo. Fichaje: confirmar, publicarlo o sumarlo a la trayectoria.
export async function toggleChecklist(threadId: string, key: string, done: boolean) {
  return request<any>("POST", `/messages/threads/${encodeURIComponent(threadId)}/checklist`, { key, done });
}
export async function signingAction(threadId: string, path: "signing" | "signing/publish" | "signing/trajectory", body: Record<string, unknown>) {
  return request<any>("POST", `/messages/threads/${encodeURIComponent(threadId)}/${path}`, body);
}

// ---------------------------------------------------------------- configuración (como /configuracion de la web)
export async function fetchNotificationPrefs(userId: string) {
  const r = await request<any>("GET", `/user/${encodeURIComponent(userId)}`);
  return {
    emailNotifyJobMatches: r?.emailNotifyJobMatches !== false,
    emailNotifyTalentAlerts: r?.emailNotifyTalentAlerts !== false,
  };
}
export async function saveNotificationPrefs(userId: string, patch: Partial<{ emailNotifyJobMatches: boolean; emailNotifyTalentAlerts: boolean }>) {
  return request("PATCH", `/user/${encodeURIComponent(userId)}/notification-preferences`, patch);
}
// Mail para crear una contraseña nueva (el mismo de "¿Olvidaste tu contraseña?").
export async function requestPasswordReset(email: string) {
  return request("POST", "/login/forgot-password", { email });
}

// ---------------------------------------------------------------- enviar propuestas (como la web)
export type ProposalQuota = {
  allowed: boolean;
  unlimited?: boolean;
  reason: "ROLE" | "NOT_VERIFIED" | "NO_PLAN" | "LIMIT" | "BLOCKED" | null;
  limit: number;
  used: number;
  remaining: number;
};
export async function fetchProposalQuota(): Promise<ProposalQuota> {
  return request<ProposalQuota>("GET", "/messages/proposals/quota").catch(
    () => ({ allowed: true, reason: null, limit: 0, used: 0, remaining: 0, unlimited: true }) as ProposalQuota,
  );
}
export async function sendProposal(recipientId: string, offer: import("./proposal").ProposalOffer, fixedTerms: string[], message: string) {
  return request<any>("POST", "/messages/proposals", { recipientId, offer, fixedTerms, message: message || undefined });
}

// Mis propuestas enviadas (tablero de la web: /messages/proposals/mine).
export async function fetchMyProposals(tr: (k: string, o?: Record<string, unknown>) => string): Promise<import("./proposals").SentProposal[]> {
  const { termsFor: tf, termText: tt } = await import("./proposal");
  const rows = await request<any[]>("GET", "/messages/proposals/mine");
  return (Array.isArray(rows) ? rows : [])
    .filter((r) => r?.id && r?.offer)
    .map((r) => {
      const type = r.offer.type === "TRIAL" ? "TRIAL" : "CONTRACT";
      const terms: Record<string, string> = {};
      for (const k of tf(r.offer.type)) terms[k] = tt(r.offer, k, tr);
      return {
        id: r.id,
        threadId: r.id,
        playerId: r.player?.id ?? "",
        playerName: r.player?.name ?? "",
        playerImg: r.player?.imgUrl ?? null,
        position: r.player?.position ?? "",
        agencyName: r.player?.viaAgency ? (r.player?.agencyName ?? undefined) : undefined,
        type,
        orgName: r.offer.organization?.name ?? "",
        stage: r.stage ?? "SENT",
        status: r.status ?? "OPEN",
        turn: r.negotiation?.turn ?? "RECIPIENT",
        counters: Number(r.negotiation?.counters ?? 0),
        changed: Array.isArray(r.negotiation?.changed) ? r.negotiation.changed : [],
        trialOver: !!r.trialOver,
        batchId: r.negotiation?.batchId ?? undefined,
        daysAgo: Math.floor(hoursSince(r.createdAt) / 24),
        terms,
      } as import("./proposals").SentProposal;
    });
}

// ---------------------------------------------------------------- Recruit Match (/recruit-match, como la web)
export const SALARY_RANGES: { value: string; label: string }[] = [
  { value: "LT_250", label: "< €250" },
  { value: "R_250_500", label: "€250 - €500" },
  { value: "R_500_750", label: "€500 - €750" },
  { value: "R_750_1000", label: "€750 - €1.000" },
  { value: "R_1000_1500", label: "€1.000 - €1.500" },
  { value: "R_1500_2000", label: "€1.500 - €2.000" },
  { value: "R_2000_3000", label: "€2.000 - €3.000" },
  { value: "R_3000_5000", label: "€3.000 - €5.000" },
  { value: "GT_5000", label: "€5.000 - €10.000" },
  { value: "R_10000_25000", label: "€10.000 - €25.000" },
  { value: "GT_25000", label: "> €25.000" },
];
export type MatchQuery = {
  position: string;
  profileKind: "FOOTBALLER" | "STAFF";
  minAge?: number;
  maxAge?: number;
  citizenshipMode?: string; // EU_ONLY | EU_AND_NON_EU | NATIONALITIES
  nationalities?: string[]; // "*" = todas (no filtra)
  leagueId?: string;
  leagueLevel?: number;
  availabilityType?: string; // IMMEDIATE | WITHIN_3_MONTHS | BY_DATE
  availableBy?: string; // AAAA-MM-DD con BY_DATE
  budgetMin?: string;
  budgetMax?: string;
  offset?: number;
  limit?: number;
  // Solo para elegir ligas en la app: NO viajan al servidor (no los acepta).
  genre?: string;
  sport?: string;
  leagueCountry?: string;
};
export type MatchRow = {
  user: SearchUser;
  score: number | null;
  breakdown: { key: string; status: "match" | "partial" | "miss" | "unknown"; points: number; weight: number; label?: string }[];
  league: string;
  clubLogo: string | null;
  salary: string | null; // tramo de pretensión (valor de SALARY_RANGES)
  marketValue: string | null;
};
export type MatchCriteria = Record<string, unknown> & { position?: string; profileKind?: string };
export type MatchResponse = { rows: MatchRow[]; total: number; locked: boolean; offset: number; criteria: MatchCriteria | null };
const isStaffPuesto = (p?: string | null) => {
  const v = String(p ?? "").trim().toLowerCase();
  return !!v && v !== "jugador";
};
const matchRows = (r: any): MatchResponse => ({
  total: Number(r?.total ?? 0),
  offset: Number(r?.offset ?? 0),
  criteria: r?.criteria ?? null,
  locked: !!r?.compatibilityLocked,
  rows: (Array.isArray(r?.results) ? r.results : [])
    .filter((x: any) => x?.player?.id)
    .map((x: any) => {
      const pl = x.player;
      // La búsqueda no trae el rol: todos son perfiles de jugador/staff (como hace la web).
      const user = searchUserFrom({ ...pl, role: "PLAYER", puesto: isStaffPuesto(pl.puesto) ? pl.puesto : "Jugador" });
      const tray = Array.isArray(pl.trayectorias) ? pl.trayectorias : [];
      const cur = tray.find((t: any) => !t.fechaFinalizacion) ?? tray[0];
      if (cur?.club && !user.club) user.club = cur.club;
      return {
        user,
        score: typeof x.score === "number" ? x.score : null,
        breakdown: Array.isArray(x.breakdown) ? x.breakdown : [],
        league: [pl.currentLeagueName, pl.currentLeagueCountry].filter(Boolean).join(" · "),
        clubLogo: cur?.clubPageLogo ?? null,
        salary: pl.expectedSalary ?? null,
        marketValue: pl.marketValue ?? null,
      };
    }),
});
const MATCH_UI_ONLY = new Set(["genre", "sport", "leagueCountry"]);
export async function matchSearch(q: MatchQuery, source: "AI" | "MANUAL" = "MANUAL"): Promise<MatchResponse> {
  const qs = Object.entries({ limit: 20, ...q, source })
    .filter(([k, v]) => !MATCH_UI_ONLY.has(k) && v !== undefined && v !== "" && v !== null)
    .filter(([, v]) => !Array.isArray(v) || (v.length > 0 && !v.includes("*")))
    .map(([k, v]) => `${k}=${encodeURIComponent(Array.isArray(v) ? v.join(",") : String(v))}`)
    .join("&");
  return matchRows(await request<any>("GET", `/recruit-match/search?${qs}`));
}
export async function matchFeatured(kind: "FOOTBALLER" | "STAFF"): Promise<MatchResponse> {
  return matchRows(await request<any>("GET", `/recruit-match/featured?profileKind=${kind}`));
}
// Chat con IA: convierte lo que escribe el reclutador en filtros (no busca).
export type MatchParse = {
  reply: string;
  filters: Partial<MatchQuery>;
  league: { leagueId: string; name: string; leagueCountry?: string; division?: string; leagueLevel?: number; logoUrl?: string | null } | null;
};
export async function matchParse(message: string, history: { role: "user" | "assistant"; content: string }[], current: Record<string, unknown>): Promise<MatchParse> {
  const r = await request<any>("POST", "/recruit-match/parse", { message, history, current });
  return { reply: String(r?.reply ?? ""), filters: r?.filters ?? {}, league: r?.league ?? null };
}
export function matchProfileView(playerId: string) {
  request("POST", "/recruit-match/profile-view", { playerId }).catch(() => undefined);
}
export function matchEvent(type: "ALERT_SAVED" | "OFFER_PUBLISHED", jobId?: string) {
  request("POST", "/recruit-match/events", jobId ? { type, jobId } : { type }).catch(() => undefined);
}
export async function createAlertFromSearch(criteria: MatchCriteria, profileKind: "PLAYER" | "STAFF") {
  return request("POST", "/talent-alerts", { source: "SEARCH", criteria, profileKind });
}
// Ligas para "Liga mínima": países con ligas y las ligas de un país (género y deporte).
export type FilterLeague = { id: string; name: string; division: string | null; logoUrl: string | null };
export async function fetchLeagueCountries(): Promise<string[]> {
  const r = await request<any>("GET", "/organization-pages/league-countries");
  return Array.isArray(r) ? r.map(String) : [];
}
export async function fetchLeaguesForFilter(country: string, genre?: string, sport?: string): Promise<FilterLeague[]> {
  const qs = [`country=${encodeURIComponent(country)}`, genre ? `genre=${encodeURIComponent(genre)}` : "", sport ? `sport=${encodeURIComponent(sport)}` : ""].filter(Boolean).join("&");
  const r = await request<any>("GET", `/organization-pages/leagues-for-filter?${qs}`);
  return (Array.isArray(r) ? r : []).map((l: any) => ({ id: String(l.id), name: String(l.name ?? ""), division: l.division ?? null, logoUrl: l.logoUrl ?? null }));
}
// Qué incluye el plan Recruit de quien busca (filtros, topes, compatibilidad, alertas).
export type RecruitCaps = {
  canSearch: boolean;
  maxResults: number | null;
  allowedFilters: string[];
  canSeeCompatibility: boolean;
  canViewContacts: boolean;
  canUseShortlist: boolean;
  canReceiveAlerts: boolean;
};
export type RecruitEntitlements = { tier: string; expiresAt: string | null; credits: number | null; caps: RecruitCaps };
export async function fetchRecruitEntitlements(): Promise<RecruitEntitlements | null> {
  const e = await request<any>("GET", "/recruit-entitlements/me").catch(() => null);
  if (!e?.capabilities) return null;
  const c = e.capabilities;
  return {
    tier: String(e.plan?.tier ?? "FREE"),
    expiresAt: e.plan?.expiresAt ?? null,
    credits: e.credits ? Number(e.credits.balance ?? e.credits.remaining ?? 0) : null,
    caps: {
      canSearch: c.canSearch !== false,
      maxResults: typeof c.maxResults === "number" ? c.maxResults : null,
      allowedFilters: Array.isArray(c.allowedFilters) ? c.allowedFilters : [],
      canSeeCompatibility: !!c.canSeeCompatibility,
      canViewContacts: !!c.canViewContacts,
      canUseShortlist: !!c.canUseShortlist,
      canReceiveAlerts: !!c.canReceiveAlerts,
    },
  };
}

// ---------------------------------------------------------------- mis páginas (club, agencia…), como /pages/mine de la web
export type MyOrgPage = {
  id: string;
  slug: string;
  type: string;
  name: string;
  status: "DRAFT" | "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "DEACTIVATED";
  rejectionReason: string;
  country: string;
  region: string;
  foundationYear: string;
  description: string;
  logoUrl: string;
  bannerUrl: string;
  website: string;
  contactEmail: string;
  phone: string;
  leagueId: string;
  stadiumName: string;
  stadiumCapacity: string;
  stadiumYear: string;
  stadiumSurface: string;
  stadiumPhotoUrl: string;
  socialMedia: Record<string, string>;
  photoUrls: string[];
};

const ostr = (v: any) => (v === null || v === undefined ? "" : String(v));
export function myOrgFrom(p: any): MyOrgPage {
  return {
    id: ostr(p.id),
    slug: ostr(p.slug),
    type: ostr(p.type) || "CLUB",
    name: ostr(p.name),
    status: p.status ?? "APPROVED",
    rejectionReason: ostr(p.rejectionReason),
    country: ostr(p.country),
    region: ostr(p.region),
    foundationYear: ostr(p.foundationYear),
    description: ostr(p.description),
    logoUrl: ostr(p.logoUrl),
    bannerUrl: ostr(p.bannerUrl),
    website: ostr(p.website),
    contactEmail: ostr(p.contactEmail),
    phone: ostr(p.phone),
    leagueId: ostr(p.leagueId),
    stadiumName: ostr(p.stadiumName),
    stadiumCapacity: p.stadiumCapacity ? String(p.stadiumCapacity) : "",
    stadiumYear: ostr(p.stadiumYear),
    stadiumSurface: ostr(p.stadiumSurface),
    stadiumPhotoUrl: ostr(p.stadiumPhotoUrl),
    socialMedia: p.socialMedia && typeof p.socialMedia === "object" ? p.socialMedia : {},
    photoUrls: Array.isArray(p.photoUrls) ? p.photoUrls.filter(Boolean) : [],
  };
}

export async function fetchMyOrgPages(): Promise<MyOrgPage[]> {
  const r = await request<any>("GET", "/organization-pages/mine");
  const list = Array.isArray(r) ? r : (r?.data ?? []);
  const seen = new Set<string>();
  return list.filter((p: any) => p?.id && !seen.has(p.id) && (seen.add(p.id), true)).map(myOrgFrom);
}

export type OrgDuplicate = { id: string; name: string; country: string; score: number };
export async function checkOrgDuplicates(name: string, type: string, country: string) {
  const q = `type=${encodeURIComponent(type)}&name=${encodeURIComponent(name)}&country=${encodeURIComponent(country)}`;
  const r = await request<any>("GET", `/organization-pages/check-duplicates?${q}`);
  return {
    matches: ((r?.matches ?? []) as any[]).map((m) => ({ id: ostr(m.id), name: ostr(m.name), country: ostr(m.country), score: Number(m.score) || 0 })) as OrgDuplicate[],
    willBePending: !!r?.willBePending,
  };
}

// Alta rápida, como la web: tipo, nombre y país. El resto se completa editando.
export async function createOrgPage(type: string, name: string, country: string): Promise<MyOrgPage> {
  return myOrgFrom(await request<any>("POST", "/organization-pages", { type, name: name.trim(), country: country.trim() }));
}

// Guardar la edición: mismo cuerpo que arma el asistente de la web.
export async function updateOrgPage(p: MyOrgPage, allowCover: boolean): Promise<MyOrgPage> {
  const body: Record<string, any> = { name: p.name.trim() };
  const put = (k: string, v: string) => {
    if (v.trim()) body[k] = v.trim();
  };
  put("country", p.country);
  put("region", p.region);
  put("foundationYear", p.foundationYear);
  put("description", p.description);
  put("logoUrl", p.logoUrl);
  if (allowCover) body.bannerUrl = p.bannerUrl.trim();
  else put("bannerUrl", p.bannerUrl);
  put("website", p.website);
  put("contactEmail", p.contactEmail);
  put("phone", p.phone);
  if (p.type === "CLUB") {
    body.leagueId = p.leagueId || null;
    const cap = parseInt(p.stadiumCapacity.replace(/\D/g, ""), 10);
    body.stadiumName = p.stadiumName.trim() || null;
    body.stadiumCapacity = Number.isFinite(cap) && cap > 0 ? cap : null;
    body.stadiumYear = p.stadiumYear.trim() || null;
    body.stadiumSurface = p.stadiumSurface.trim() || null;
    body.stadiumPhotoUrl = p.stadiumPhotoUrl.trim() || null;
  }
  const social = Object.entries(p.socialMedia).filter(([, v]) => typeof v === "string" && v.trim());
  if (social.length) body.socialMedia = Object.fromEntries(social.map(([k, v]) => [k, v.trim()]));
  body.photoUrls = p.photoUrls.map((u) => u.trim()).filter(Boolean);
  return myOrgFrom(await request<any>("PATCH", `/organization-pages/${p.id}`, body));
}

export async function republishOrgPage(id: string): Promise<MyOrgPage> {
  return myOrgFrom(await request<any>("POST", `/organization-pages/${id}/republish`));
}

// Ligas aprobadas del país, para elegir la liga del club (como la web).
export async function fetchLeaguesOfCountry(country: string): Promise<OrgOption[]> {
  const r = await request<any>("GET", `/organization-pages?type=LEAGUE&limit=100&country=${encodeURIComponent(country)}`);
  const list = (Array.isArray(r) ? r : (r?.data ?? [])) as any[];
  const seen = new Set<string>();
  return list
    .filter((l) => l?.id && (l.status ?? "APPROVED") === "APPROVED" && !seen.has(l.id) && (seen.add(l.id), true))
    .map((l) => ({ id: l.id, name: l.name ?? "", type: "LEAGUE", logo: l.logoUrl ?? null }));
}

// ---------------------------------------------------------------- informes de scouting (/mis-informes de la web)
export type ScoutAccess = {
  paid: boolean;
  agencyPlan: boolean;
  limits: { follows: number | null; reports: number | null; requests: number | null; compare: number; pdf: boolean };
  used: { follows: number; reports: number; requests: number };
};
export type ReportDetails = {
  group?: "GK" | "DEF" | "MID" | "ATT" | null;
  attrs?: Record<string, number>;
  positionPlayed?: string | null;
  minutesSeen?: number | null;
  timesSeen?: number | null;
  seenAs?: "VIDEO" | "LIVE" | null;
  foot?: "LEFT" | "RIGHT" | "BOTH" | null;
  build?: "SLIM" | "ATHLETIC" | "STRONG" | null;
  levelNow?: string | null;
  levelPotential?: string | null;
  confidence?: "LOW" | "MEDIUM" | "HIGH" | null;
  summary?: string | null;
  moments?: { minute: number; note: string; good: boolean }[];
};
export type LiveReport = {
  id: string;
  playerId: string;
  matchId: string | null;
  matchLabel: string | null;
  seenMatch: string | null;
  seenDate: string | null;
  ratings: Record<string, number>;
  details: ReportDetails;
  strengths: string;
  weaknesses: string;
  verdict: string | null;
  isPublic: boolean;
  updatedAt: string;
  authorName: string;
  mine: boolean;
  playerName: string;
  playerImg: string | null;
  playerPosition: string | null;
};
export type PlayerMatch = { id: string; date: string; rival: string; result: string | null };

export function reportFrom(r: any): LiveReport {
  return {
    id: String(r.id),
    playerId: String(r.playerId ?? ""),
    matchId: r.matchId ?? null,
    matchLabel: r.matchLabel ?? null,
    seenMatch: r.seenMatch ?? null,
    seenDate: r.seenDate ?? null,
    ratings: r.ratings && typeof r.ratings === "object" ? r.ratings : {},
    details: r.details && typeof r.details === "object" ? r.details : {},
    strengths: r.strengths ?? "",
    weaknesses: r.weaknesses ?? "",
    verdict: r.verdict ?? null,
    isPublic: !!r.isPublic,
    updatedAt: r.updatedAt ?? r.createdAt ?? "",
    authorName: r.authorName ?? "",
    mine: r.mine !== false,
    playerName: `${r.playerName ?? ""} ${r.playerLastname ?? ""}`.trim(),
    playerImg: r.playerImg ?? null,
    playerPosition: r.playerPosition ?? null,
  };
}

// Si el servidor dice "llegaste al límite de tu plan" (SCOUT_LIMIT_…).
export function scoutLimitFrom(e: any): { kind: string; max: number; paid: boolean } | null {
  const d = e?.data;
  if (!d?.code || !String(d.code).startsWith("SCOUT_LIMIT_")) return null;
  return { kind: d.kind ?? String(d.code).slice(12).toLowerCase(), max: Number(d.max ?? 0), paid: !!d.paid };
}

export async function fetchScoutAccess(): Promise<ScoutAccess | null> {
  try {
    const a = await request<ScoutAccess>("GET", "/scouting/me/access");
    // Si el servidor responde algo inesperado, se trata como "sin datos" en vez de romper la pantalla.
    return a && a.limits && a.used ? a : null;
  } catch {
    return null;
  }
}

export async function fetchMyReports(scope: "mine" | "team") {
  const r = await request<any>("GET", `/scouting/me/reports?scope=${scope}`);
  const seen = new Set<string>();
  return {
    items: ((r?.items ?? []) as any[]).filter((x) => x?.id && !seen.has(x.id) && (seen.add(x.id), true)).map(reportFrom),
    teams: (Array.isArray(r?.teams) ? r.teams : []) as string[],
    hasTeam: !!r?.hasTeam,
    teamLocked: (Array.isArray(r?.teamLocked) ? r.teamLocked : []) as string[],
  };
}

export async function fetchPlayerMatches(playerId: string): Promise<PlayerMatch[]> {
  try {
    const r = await request<any>("GET", `/scouting/players/${playerId}/matches`);
    return (Array.isArray(r) ? r : [])
      .filter((m: any) => m?.id)
      .map((m: any) => ({ id: String(m.id), date: String(m.date ?? ""), rival: String(m.rival ?? ""), result: m.result ?? null }));
  } catch {
    return [];
  }
}

export type ReportBody = {
  matchId: string | null;
  seenMatch: string;
  seenDate: string;
  ratings: Record<string, number>;
  strengths: string;
  weaknesses: string;
  verdict: string | null;
  isPublic: boolean;
  details: ReportDetails;
};
export async function saveReport(playerId: string, reportId: string | null, body: ReportBody): Promise<LiveReport> {
  const r = reportId
    ? await request<any>("PUT", `/scouting/reports/${reportId}`, body)
    : await request<any>("POST", `/scouting/players/${playerId}/reports`, body);
  return reportFrom(r);
}

export async function deleteReport(id: string) {
  await request("DELETE", `/scouting/reports/${id}`);
}

export async function setReportPublic(id: string, isPublic: boolean): Promise<boolean> {
  const r = await request<any>("PATCH", `/scouting/reports/${id}/public`, { isPublic });
  return !!r?.isPublic;
}

// ---------------------------------------------------------------- Mi club: lo que busca el club (/mi-club de la web)
export type ClubNeeds = {
  season: string;
  positions: string[];
  minAge: number | null;
  maxAge: number | null;
  citizenshipMode: "EU_ONLY" | "EU_AND_NON_EU";
  budgetMax: string | null;
  availabilityType: "IMMEDIATE" | "WITHIN_3_MONTHS" | null;
  notes: string | null;
  updatedAt?: string;
};
export type MyClubRow = { id: string; name: string; slug: string; logoUrl: string | null; country: string; owner: boolean; needs: ClubNeeds | null; needsUpdatedAt: string | null };
export const EMPTY_CLUB_NEEDS: ClubNeeds = {
  season: "",
  positions: [],
  minAge: null,
  maxAge: null,
  citizenshipMode: "EU_AND_NON_EU",
  budgetMax: null,
  availabilityType: null,
  notes: null,
};
export function currentSeason() {
  const d = new Date();
  const y = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}/${String(y + 1).slice(2)}`;
}

export async function fetchMyClubs(): Promise<MyClubRow[]> {
  const r = await request<any>("GET", "/scouting/me/clubs");
  const seen = new Set<string>();
  return (Array.isArray(r) ? r : [])
    .filter((c: any) => c?.id && !seen.has(c.id) && (seen.add(c.id), true))
    .map((c: any) => ({
      id: String(c.id),
      name: c.name ?? "",
      slug: c.slug ?? "",
      logoUrl: c.logoUrl ?? null,
      country: c.country ?? "",
      owner: !!c.owner,
      needs: c.needs ? { ...EMPTY_CLUB_NEEDS, ...c.needs } : null,
      needsUpdatedAt: c.needsUpdatedAt ?? null,
    }));
}
// Jugadores de la liga del club del staff, la de arriba y la de abajo (GET /scouting/me/nearby-league).
// null = el servidor todavía no lo tiene (o el usuario no tiene club con liga cargada).
export type NearbyGroup = {
  level: number;
  relation: "up" | "same" | "down";
  leagues: { id: string; name: string; logoUrl: string | null }[];
  total: number;
  players: (SearchUser & { available: boolean })[];
};
export type NearbyLeague = {
  club: { id: string; name: string; logoUrl: string | null } | null;
  league: { id: string; name: string; logoUrl: string | null; country: string; level: number } | null;
  limited: boolean;
  groups: NearbyGroup[];
};
export async function fetchNearbyLeague(q: { jobId?: string; position?: string }): Promise<NearbyLeague | null> {
  const qs = new URLSearchParams();
  if (q.jobId) qs.set("jobId", q.jobId);
  if (q.position) qs.set("position", q.position);
  const r = await request<any>("GET", `/scouting/me/nearby-league?${qs.toString()}`).catch(() => null);
  if (!r?.league || !Array.isArray(r.groups)) return null;
  return {
    club: r.club ?? null,
    league: r.league,
    limited: !!r.limited,
    groups: r.groups.map((g: any) => ({
      level: Number(g.level),
      relation: g.relation === "up" || g.relation === "down" ? g.relation : "same",
      leagues: Array.isArray(g.leagues) ? g.leagues : [],
      total: Number(g.total) || 0,
      players: (Array.isArray(g.players) ? g.players : []).map((u: any) => ({ ...searchUserFrom(u), available: !!u.available })),
    })),
  };
}

export async function saveClubNeeds(pageId: string, needs: ClubNeeds): Promise<ClubNeeds> {
  const r = await request<any>("PUT", `/scouting/clubs/${pageId}/needs`, { ...needs, season: needs.season || currentSeason() });
  return { ...EMPTY_CLUB_NEEDS, ...r };
}
export async function clearClubNeeds(pageId: string) {
  await request("DELETE", `/scouting/clubs/${pageId}/needs`);
}
// Lo que busca el club → búsqueda del Recruit Match para un puesto (igual que la web).
export function needsToMatch(n: ClubNeeds, position: string, limit = 3): MatchQuery {
  return {
    position,
    profileKind: "FOOTBALLER",
    genre: "Masculino",
    sport: "Fútbol 11",
    minAge: n.minAge ?? undefined,
    maxAge: n.maxAge ?? undefined,
    citizenshipMode: n.citizenshipMode,
    budgetMax: n.budgetMax || undefined,
    availabilityType: n.availabilityType ?? undefined,
    limit,
    offset: 0,
  };
}
// Asociarse a su club (como el paso del club al registrarse).
export async function fetchClubOptions(country: string, q: string): Promise<OrgOption[]> {
  const qs = `country=${encodeURIComponent(country)}${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`;
  const r = await request<any>("GET", `/user/club-options?${qs}`);
  const seen = new Set<string>();
  return (Array.isArray(r) ? r : [])
    .filter((c: any) => c?.id && !seen.has(c.id) && (seen.add(c.id), true))
    .map((c: any) => ({ id: String(c.id), name: c.name ?? "", type: "CLUB", logo: c.logoUrl ?? null }));
}
export async function setCurrentClub(body: { clubPageId: string } | { clubName: string; country: string }): Promise<boolean> {
  const r = await request<any>("PUT", "/user/current-club", body);
  return !!r?.linked;
}

// ---------------------------------------------------------------- comparar jugadores (/comparar de la web)
export type Season = {
  season: string;
  club: string;
  matches: number;
  starts?: number | null;
  minutes?: number | null;
  goals?: number | null;
  assists?: number | null;
  cleanSheets?: number | null;
  goalsConceded?: number | null;
};
export type CompareData = {
  user: any; // GET /user/:id tal cual
  seasons: Season[];
  matches: { id: string; videoUrl: string }[];
  reportScores: number[]; // nota de cada informe (escala 1–5)
};
const listOrEmpty = async (path: string) => {
  try {
    const r = await request<any>("GET", path);
    return Array.isArray(r) ? r : [];
  } catch {
    return [];
  }
};
export async function fetchCompareData(id: string, scout: boolean): Promise<CompareData> {
  const [user, seasons, matches, reports] = await Promise.all([
    request<any>("GET", `/user/${id}`),
    listOrEmpty(`/scouting/players/${id}/seasons`),
    listOrEmpty(`/scouting/players/${id}/matches`),
    scout ? listOrEmpty(`/scouting/players/${id}/reports`) : Promise.resolve([]),
  ]);
  const scores = (reports as any[])
    .map((x) => {
      const vals = [...Object.values(x?.ratings ?? {}), ...Object.values(x?.details?.attrs ?? {})].filter(
        (v): v is number => typeof v === "number" && v >= 1 && v <= 5,
      );
      return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    })
    .filter((n): n is number => n !== null);
  return {
    user,
    seasons: seasons as Season[],
    matches: (matches as any[]).filter((m) => m?.videoUrl).map((m) => ({ id: String(m.id ?? m.videoUrl), videoUrl: String(m.videoUrl) })),
    reportScores: scores,
  };
}

// ---------------------------------------------------------------- agencia: crear / editar un jugador de la cartera
// (POST/PUT /user/:agencyId/portfolio/player, el mismo formulario que la web)
export type PortfolioPlayerForm = {
  kind: "player" | "staff";
  name: string;
  lastname: string;
  email: string;
  sendInvitation: boolean;
  genre: string;
  birthday: string; // "DD/MM/AAAA"
  phone: string;
  nationality: string;
  secondNationality: string;
  secondNationalityEuPassport: boolean;
  pasaporteUe: string; // "Si" | "No" | ""
  residence: string; // ubicacionActual
  puesto: string; // rol de staff
  primaryPosition: string;
  secondaryPosition: string;
  skillfulFoot: string;
  height: string;
  weight: string;
  imgUrl: string;
  videos: string[];
  photos: string[];
  social: Record<string, string>;
  career: import("./career").CareerEntry[];
};
export const EMPTY_PORTFOLIO_FORM: PortfolioPlayerForm = {
  kind: "player",
  name: "",
  lastname: "",
  email: "",
  sendInvitation: true,
  genre: "",
  birthday: "",
  phone: "",
  nationality: "",
  secondNationality: "",
  secondNationalityEuPassport: false,
  pasaporteUe: "",
  residence: "",
  puesto: "",
  primaryPosition: "",
  secondaryPosition: "",
  skillfulFoot: "",
  height: "",
  weight: "",
  imgUrl: "",
  videos: [],
  photos: [],
  social: {},
  career: [],
};
export function portfolioFormFrom(u: any): PortfolioPlayerForm {
  const puesto = String(u.puesto ?? "");
  const staff = !!puesto && puesto.toLowerCase() !== "jugador";
  return {
    ...EMPTY_PORTFOLIO_FORM,
    kind: staff ? "staff" : "player",
    name: u.name ?? "",
    lastname: u.lastname ?? "",
    email: u.email ?? "",
    genre: u.genre ?? "",
    birthday: isoToDmy(u.birthday),
    phone: u.phone ?? "",
    nationality: u.nationality ?? "",
    secondNationality: u.secondNationality ?? "",
    secondNationalityEuPassport: !!u.secondNationalityEuPassport,
    pasaporteUe: u.pasaporteUe ?? "",
    residence: u.ubicacionActual ?? "",
    puesto: staff ? puesto : "",
    primaryPosition: u.primaryPosition ?? "",
    secondaryPosition: u.secondaryPosition ?? "",
    skillfulFoot: u.skillfulFoot ?? "",
    height: u.height ? String(u.height) : "",
    weight: u.weight ? String(u.weight) : "",
    imgUrl: u.imgUrl ?? "",
    videos: Array.isArray(u.videoUrls) ? u.videoUrls.filter(Boolean) : [],
    photos: Array.isArray(u.photoUrls) ? u.photoUrls.filter(Boolean) : [],
    social: u.socialMedia && typeof u.socialMedia === "object" ? u.socialMedia : {},
    career: profileFromApi(u).career ?? [],
  };
}
export const ageFromDmy = (v: string): number | undefined => {
  const iso = dmyToIso(v);
  if (!iso) return undefined;
  const b = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(+b)) return undefined;
  const now = new Date();
  let a = now.getFullYear() - b.getFullYear();
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) a--;
  return a;
};
// ---------------------------------------------------------------- cartera: carga rápida con IA
// La agencia sube una captura del perfil del jugador (o pega un enlace o un texto) y el servidor
// devuelve los datos para el formulario. No crea nada: la agencia revisa y confirma.
export type ExtractedPortfolioPlayer = {
  kind: "player" | "staff";
  name: string | null;
  lastname: string | null;
  birthday: string | null;
  age: number | null;
  genre: string | null;
  nationality: string | null;
  secondNationality: string | null;
  residence: string | null;
  primaryPosition: string | null;
  secondaryPosition: string | null;
  puesto: string | null;
  skillfulFoot: string | null;
  height: number | null;
  weight: number | null;
  career: { club: string; country: string | null; league: string | null; fromYear: number | null; toYear: number | null }[];
  socials: { transfermarkt: string | null; instagram: string | null; x: string | null; youtube: string | null };
};
export async function extractPortfolioPlayer(input: { imageUrl?: string; url?: string; text?: string }): Promise<ExtractedPortfolioPlayer> {
  const r = await request<any>("POST", "/portfolio-import/extract", input);
  if (!r?.player) throw new ApiError(500, "extract");
  return r.player as ExtractedPortfolioPlayer;
}
// Pasa lo leído al formulario de la cartera. Devuelve también cuántos datos se completaron.
export function formFromExtracted(x: ExtractedPortfolioPlayer, base: PortfolioPlayerForm): { form: PortfolioPlayerForm; filled: number } {
  const f: PortfolioPlayerForm = { ...base, social: { ...base.social } };
  let filled = 0;
  const put = <K extends keyof PortfolioPlayerForm>(k: K, v: PortfolioPlayerForm[K] | null | undefined | "") => {
    if (v === null || v === undefined || v === "") return;
    (f as any)[k] = v;
    filled++;
  };
  f.kind = x.kind === "staff" ? "staff" : "player";
  put("name", x.name ?? "");
  put("lastname", x.lastname ?? "");
  put("birthday", x.birthday ?? "");
  put("genre", x.genre ?? "");
  put("nationality", x.nationality ?? "");
  put("secondNationality", x.secondNationality ?? "");
  put("residence", x.residence ?? "");
  if (f.kind === "staff") put("puesto", x.puesto ?? "");
  else {
    put("primaryPosition", x.primaryPosition ?? "");
    put("secondaryPosition", x.secondaryPosition ?? "");
    put("skillfulFoot", x.skillfulFoot ?? "");
  }
  if (x.height) put("height", String(x.height));
  if (x.weight) put("weight", String(x.weight));
  // Trayectoria: del más nuevo al más viejo. Solo el primero puede quedar "hasta hoy"; a los demás
  // sin fecha de fin se les pone el año en que empezó el siguiente.
  const career = x.career.map((c, i) => {
    const newer = i > 0 ? x.career[i - 1] : null;
    const toYear = c.toYear ?? (i === 0 ? null : newer?.fromYear ?? c.fromYear);
    return {
      id: `ai-${i}-${Math.random().toString(36).slice(2, 8)}`,
      club: c.club,
      country: c.country ?? "",
      league: c.league ?? "",
      start: c.fromYear ? `07/${c.fromYear}` : "",
      end: toYear ? `06/${toYear}` : "",
      category: "",
    };
  });
  if (career.length) {
    f.career = career;
    filled++;
  }
  for (const k of ["transfermarkt", "instagram", "x", "youtube"] as const) {
    const v = x.socials?.[k];
    if (v) {
      f.social[k] = v;
      filled++;
    }
  }
  return { form: f, filled };
}

export async function savePortfolioPlayer(agencyId: string, f: PortfolioPlayerForm, playerId?: string): Promise<any> {
  const body: Record<string, any> = { name: f.name.trim(), lastname: f.lastname.trim() };
  if (!playerId) {
    body.sendInvitation = f.sendInvitation;
    if (f.email.trim()) body.email = f.email.trim().toLowerCase();
  }
  const text: Record<string, string> = {
    genre: f.genre,
    phone: f.phone,
    nationality: f.nationality,
    secondNationality: f.secondNationality,
    pasaporteUe: f.pasaporteUe,
    ubicacionActual: f.residence,
    puesto: f.kind === "player" ? "Jugador" : f.puesto,
    primaryPosition: f.kind === "player" ? f.primaryPosition : "",
    secondaryPosition: f.kind === "player" ? f.secondaryPosition : "",
    skillfulFoot: f.kind === "player" ? f.skillfulFoot : "",
  };
  for (const [k, v] of Object.entries(text)) if (v.trim()) body[k] = v.trim();
  // La foto: si es del teléfono, se sube primero.
  if (f.imgUrl) body.imgUrl = /^https?:\/\//.test(f.imgUrl) ? f.imgUrl : await uploadImage(f.imgUrl);
  if (f.height) body.height = Number(f.height);
  if (f.weight) body.weight = Number(f.weight);
  if (f.secondNationalityEuPassport) body.secondNationalityEuPassport = true;
  const iso = dmyToIso(f.birthday);
  if (iso) {
    body.birthday = iso;
    const age = ageFromDmy(f.birthday);
    if (age !== undefined) body.age = age;
  }
  const videos = f.videos.map((v) => v.trim()).filter(Boolean);
  if (videos.length) body.videoUrls = videos;
  const photos: string[] = [];
  for (const ph of f.photos.filter(Boolean)) photos.push(/^https?:\/\//.test(ph) ? ph : await uploadImage(ph));
  if (photos.length) body.photoUrls = photos;
  const social = Object.fromEntries(Object.entries(f.social).filter(([, v]) => typeof v === "string" && v.trim()).map(([k, v]) => [k, v.trim()]));
  if (Object.keys(social).length) body.socialMedia = social;
  if (f.career.length)
    body.trayectorias = f.career.map((c) => ({
      club: c.club,
      nacionalidadTrayectoria: c.country || undefined,
      liga: c.league || undefined,
      fechaInicio: myToIso(c.start) ?? undefined,
      fechaFinalizacion: c.end ? (myToIso(c.end) ?? undefined) : undefined,
      categoriaEquipo: c.category || undefined,
      nivelCompetencia: c.level || undefined,
      logros: c.achievements || undefined,
      ...pageLinks(c),
    }));
  const base = `/user/${encodeURIComponent(agencyId)}/portfolio/player`;
  return playerId ? request<any>("PUT", `${base}/${encodeURIComponent(playerId)}`, body) : request<any>("POST", base, body);
}

// ---------------------------------------------------------------- admin (panel de admin y CRM de la web)
export type AttentionItem = { key: string; section: string; panel: "admin" | "crm"; label: string; count: number; tone: "urgent" | "normal" };
export async function fetchAttention(): Promise<{ total: number; items: AttentionItem[] }> {
  const r = await request<any>("GET", "/admin-team/attention");
  return { total: Number(r?.total) || 0, items: Array.isArray(r?.items) ? r.items : [] };
}

export type CrmTask = {
  id: string;
  title: string;
  notes: string | null;
  dueDate: string | null;
  dueTime: string | null;
  done: boolean;
  priority: "LOW" | "NORMAL" | "HIGH";
  pageName: string | null;
  recruiterName: string | null;
};
export async function fetchCrmToday(): Promise<{ today: string; tasks: CrmTask[] }> {
  const r = await request<any>("GET", "/org-crm/tasks/today");
  const seen = new Set<string>();
  return {
    today: String(r?.today ?? ""),
    tasks: ((r?.tasks ?? []) as any[]).filter((x) => x?.id && !seen.has(x.id) && (seen.add(x.id), true)),
  };
}
export async function updateCrmTask(id: string, patch: Partial<Pick<CrmTask, "done" | "dueDate">>) {
  return request<any>("PATCH", `/org-crm/tasks/${id}`, patch);
}

export type PendingJob = {
  offer: Offer;
  tier: "BASIC" | "PREMIUM";
  createdAt: string;
  recruiter: { id: string; name: string; email: string; phone: string; img: string | null } | null;
};
export async function fetchPendingJobs(salaryOpen: string): Promise<PendingJob[]> {
  const r = await request<any>("GET", "/jobs/pending");
  const seen = new Set<string>();
  return (Array.isArray(r) ? r : [])
    .filter((j: any) => j?.id && !seen.has(j.id) && (seen.add(j.id), true))
    .map((j: any) => ({
      offer: offerFromApi(j, { salaryOpen }),
      tier: String(j.tier ?? "").toUpperCase() === "PREMIUM" ? "PREMIUM" : "BASIC",
      createdAt: j.createdAt ?? "",
      recruiter: j.recruiter
        ? {
            id: String(j.recruiter.id ?? ""),
            name: [j.recruiter.name, j.recruiter.lastname].filter(Boolean).join(" ").trim() || j.recruiter.nameAgency || "",
            email: j.recruiter.email ?? "",
            phone: j.recruiter.phone ?? "",
            img: j.recruiter.imgUrl ?? null,
          }
        : null,
    }));
}
export async function approveJob(id: string, tier: "BASIC" | "PREMIUM") {
  return request("POST", `/jobs/${id}/approve`, { tier });
}
export async function rejectJob(id: string) {
  return request("POST", `/jobs/${id}/reject`);
}

// ---------------------------------------------------------------- admin: reclutadores del CRM (/admin/crm → Reclutadores)
export type CrmRecruiterHit = { id: string; name: string; organization: string; instagram: string; email: string; status: string };
export async function searchCrmRecruiters(q: string): Promise<CrmRecruiterHit[]> {
  const r = await request<any>("GET", `/org-crm/recruiters?q=${encodeURIComponent(q.trim())}&limit=5`);
  return ((r?.data ?? []) as any[]).map((x) => ({
    id: String(x.id),
    name: x.name ?? "",
    organization: x.organization ?? x.pageName ?? "",
    instagram: x.instagram ?? "",
    email: x.email ?? "",
    status: x.status ?? "",
  }));
}
export type CrmRecruiterInput = {
  name: string;
  kind: string;
  source: string;
  organization: string;
  pageId: string | null;
  country: string;
  instagram: string;
  email: string;
  phone: string;
  linkedin: string;
  notes: string;
};
export async function createCrmRecruiter(f: CrmRecruiterInput): Promise<string> {
  const body: Record<string, any> = { name: f.name.trim(), kind: f.kind, source: f.source || null };
  for (const k of ["organization", "country", "instagram", "email", "phone", "linkedin", "notes"] as const) if (f[k].trim()) body[k] = f[k].trim();
  if (f.pageId) body.pageId = f.pageId;
  const r = await request<any>("POST", "/org-crm/recruiters", body);
  return String(r?.recruiter?.id ?? "");
}
// Anotar en su historial que ya le escribiste (lo pasa a "Contactado", como en la web).
export async function addCrmActivity(recruiterId: string, type: string, content: string) {
  return request("POST", `/org-crm/recruiters/${recruiterId}/activities`, { type, content: content || undefined });
}

// ---------------------------------------------------------------- admin: soporte (PanelAdmin → Soporte)
export type SupportStatus = "AI" | "ESCALATED" | "ANSWERED" | "RESOLVED";
export type SupportCaseRow = {
  id: string;
  status: SupportStatus;
  reason: string;
  summary: string;
  adminUnread: boolean;
  updatedAt: string;
  escalatedAt: string | null;
  userId: string;
  userName: string;
  email: string;
  img: string | null;
  lastUserMessage: string;
};
export type SupportMessage = { id: string; role: "USER" | "AI" | "ADMIN"; body: string; imageUrl: string | null; createdAt: string };
const caseRow = (c: any): SupportCaseRow => ({
  id: String(c.id),
  status: c.status,
  reason: c.reason ?? "",
  summary: c.summary ?? "",
  adminUnread: !!c.adminUnread,
  updatedAt: c.updatedAt ?? c.createdAt ?? "",
  escalatedAt: c.escalatedAt ?? null,
  userId: String(c.userId ?? ""),
  userName: c.userName ?? c.email ?? "",
  email: c.email ?? "",
  img: c.imgUrl ?? null,
  lastUserMessage: c.lastUserMessage ?? "",
});
export async function fetchSupportCases(status: SupportStatus | null): Promise<SupportCaseRow[]> {
  const r = await request<any>("GET", `/support/admin/cases${status ? `?status=${status}` : ""}`);
  const seen = new Set<string>();
  return (Array.isArray(r) ? r : []).filter((c: any) => c?.id && !seen.has(c.id) && (seen.add(c.id), true)).map(caseRow);
}
export async function fetchSupportCase(id: string): Promise<{ row: SupportCaseRow; messages: SupportMessage[] }> {
  const r = await request<any>("GET", `/support/admin/cases/${id}`);
  return {
    row: caseRow({ ...r, id }),
    messages: ((r?.messages ?? []) as any[]).map((m) => ({ id: String(m.id), role: m.role, body: m.body ?? "", imageUrl: m.imageUrl ?? null, createdAt: m.createdAt ?? m.created_at ?? "" })),
  };
}
export async function replySupportCase(id: string, body: string) {
  return request("POST", `/support/admin/cases/${id}/reply`, { body });
}
export async function draftSupportReply(id: string, idea: string): Promise<string> {
  const r = await request<any>("POST", `/support/admin/cases/${id}/draft`, { idea });
  return String(r?.text ?? "");
}
export async function resolveSupportCase(id: string) {
  return request("POST", `/support/admin/cases/${id}/resolve`);
}

// ---------------------------------------------------------------- admin: verificaciones de perfil
export type VerificationRow = {
  id: string;
  playerId: string;
  playerName: string;
  email: string;
  puesto: string;
  message: string;
  attachmentUrl: string;
  isPriority: boolean;
  createdAt: string;
};
export async function fetchPendingVerifications(): Promise<VerificationRow[]> {
  const r = await request<any>("GET", "/user/verification-requests/pending");
  const seen = new Set<string>();
  return (Array.isArray(r) ? r : [])
    .filter((v: any) => v?.id && !seen.has(v.id) && (seen.add(v.id), true))
    .map((v: any) => ({
      id: String(v.id),
      playerId: String(v.playerId ?? v.player?.id ?? ""),
      playerName: [v.player?.name, v.player?.lastname].filter(Boolean).join(" ").trim() || v.player?.email || "",
      email: v.player?.email ?? "",
      puesto: v.player?.puesto ?? "",
      message: v.message ?? "",
      attachmentUrl: v.attachmentUrl ?? "",
      isPriority: !!v.isPriority,
      createdAt: v.createdAt ?? "",
    }))
    .sort((a, b) => Number(b.isPriority) - Number(a.isPriority));
}
export async function processVerification(id: string, status: "APPROVED" | "REJECTED", adminComments?: string) {
  return request("PUT", `/user/verification-request/${id}/process`, { status, adminComments: adminComments || undefined });
}

// ---------------------------------------------------------------- admin: métricas rápidas (PanelAdmin → Crecimiento)
type Pair = { cur: number; prev: number };
type Series = { cur: { day: string; n: number }[]; prev: number[] };
export type Growth = {
  series?: { registrations: Series; applications: Series; offers: Series; newPayers: Series; revenue: Series };
  people: { registrations: Pair; active7: number; active30: number; paid: number; total: number };
  marketplace: { offers: Pair; applications: Pair; proposals: Pair; signings: Pair; open: number; openNoCandidates: number };
  money: { newPayers: Pair; paidNow: number };
};
export async function fetchGrowth(days: 7 | 30 | 90): Promise<Growth> {
  return request<Growth>("GET", `/growth/admin?days=${days}`);
}

// ---------------------------------------------------------------- admin: ofertas (PanelAdmin → Ofertas)
export type AdminOfferRow = {
  id: string;
  title: string;
  location: string;
  country: string;
  status: "OPEN" | "PENDING" | "CLOSED" | "SCHEDULED" | string;
  tier: string;
  img: string | null;
  createdAt: string;
  scheduledAt: string | null;
  recruiterName: string;
  applicants: number;
  fresh: number;
};
export async function fetchAdminOffers(status: "OPEN" | "CLOSED", page = 1): Promise<{ rows: AdminOfferRow[]; total: number }> {
  const r = await request<any>("GET", `/jobs/admin/overview?status=${status}&page=${page}&limit=20&sort=recent`);
  const seen = new Set<string>();
  return {
    total: Number(r?.total) || 0,
    rows: ((r?.data ?? []) as any[])
      .filter((j) => j?.id && !seen.has(j.id) && (seen.add(j.id), true))
      .map((j) => ({
        id: String(j.id),
        title: j.title ?? "",
        location: j.location ?? "",
        country: j.nationality ?? "",
        status: j.status,
        tier: j.tier ?? "BASIC",
        img: j.imgUrl ?? null,
        createdAt: j.createdAt ?? "",
        scheduledAt: null,
        recruiterName: j.recruiterName ?? "",
        applicants: Number(j.applicants) || 0,
        fresh: Number(j.fresh) || 0,
      })),
  };
}
// Programadas: la web las saca del listado completo del admin (trae la fecha de publicación).
export async function fetchScheduledOffers(): Promise<AdminOfferRow[]> {
  const r = await request<any>("GET", "/jobs/admin/all");
  return ((Array.isArray(r) ? r : []) as any[])
    .filter((j) => j?.status === "SCHEDULED")
    .map((j) => ({
      id: String(j.id),
      title: j.title ?? "",
      location: j.location ?? "",
      country: j.nationality ?? "",
      status: "SCHEDULED",
      tier: j.tier ?? "BASIC",
      img: j.imgUrl ?? null,
      createdAt: j.createdAt ?? "",
      scheduledAt: j.scheduledAt ?? null,
      recruiterName: [j.recruiter?.name, j.recruiter?.lastname].filter(Boolean).join(" "),
      applicants: 0,
      fresh: 0,
    }))
    .sort((a, b) => String(a.scheduledAt).localeCompare(String(b.scheduledAt)));
}
export async function scheduleJob(id: string, scheduledAt: string, tier: "BASIC" | "PREMIUM") {
  return request("POST", `/jobs/${id}/schedule`, { scheduledAt, tier });
}
export async function unscheduleJob(id: string) {
  return request("POST", `/jobs/${id}/unschedule`);
}
export async function fetchJobById(id: string, salaryOpen: string): Promise<Offer> {
  return offerFromApi(await request<any>("GET", `/jobs/${id}`), { salaryOpen });
}

// ---------------------------------------------------------------- admin: verificaciones (todas, con estado)
export type VerificationFull = VerificationRow & { status: "PENDING" | "APPROVED" | "REJECTED"; adminComments: string; adminName: string; updatedAt: string };
export async function fetchAllVerifications(): Promise<VerificationFull[]> {
  const r = await request<any>("GET", "/user/verification-requests/all");
  const seen = new Set<string>();
  return (Array.isArray(r) ? r : [])
    .filter((v: any) => v?.id && !seen.has(v.id) && (seen.add(v.id), true))
    .map((v: any) => ({
      id: String(v.id),
      playerId: String(v.playerId ?? v.player?.id ?? ""),
      playerName: [v.player?.name, v.player?.lastname].filter(Boolean).join(" ").trim() || v.player?.email || "",
      email: v.player?.email ?? "",
      puesto: v.player?.puesto ?? "",
      message: v.message ?? "",
      attachmentUrl: v.attachmentUrl ?? "",
      isPriority: !!v.isPriority,
      createdAt: v.createdAt ?? "",
      status: v.status ?? "PENDING",
      adminComments: v.adminComments ?? "",
      adminName: [v.admin?.name, v.admin?.lastname].filter(Boolean).join(" "),
      updatedAt: v.updatedAt ?? v.createdAt ?? "",
    }));
}

// ---------------------------------------------------------------- admin: ventas (PanelAdmin → Ventas)
export type CheckoutState = "NOT_SUBSCRIBED" | "SUBSCRIBED" | "PAID_INACTIVE" | "NO_ACCOUNT";
export type CheckoutLead = {
  email: string;
  attempts: number;
  lastAt: string;
  planLabel: string;
  userId: string | null;
  name: string;
  role: string;
  currentPlan: string | null;
  lang: string;
  state: CheckoutState;
  contactedAt: string | null;
};
export async function fetchCheckoutLeads(days: number, state: CheckoutState | ""): Promise<{ total: number; rows: CheckoutLead[] }> {
  const r = await request<any>("GET", `/user/admin/activity/checkout/leads?days=${days}&page=1&limit=50${state ? `&state=${state}` : ""}`);
  return {
    total: Number(r?.total) || 0,
    rows: ((r?.rows ?? []) as any[]).map((l) => ({
      email: l.email ?? "",
      attempts: Number(l.attempts) || 0,
      lastAt: l.lastAt ?? "",
      planLabel: l.lastPlanLabel ?? "",
      userId: l.userId ?? null,
      name: [l.name, l.lastname].filter(Boolean).join(" ").trim(),
      role: l.role ?? "",
      currentPlan: l.currentPlan ?? null,
      lang: ["es", "en", "it", "pt"].includes(String(l.lang)) ? l.lang : "es",
      state: l.state,
      contactedAt: l.contactedAt ?? null,
    })),
  };
}
export async function fetchCheckoutFunnel(days: number): Promise<{ clicks: number; people: number; paidPeople: number; abandoned: number }> {
  const r = await request<any>("GET", `/user/admin/activity/checkout?days=${days}`);
  const t = r?.totals ?? {};
  return { clicks: Number(t.clicks) || 0, people: Number(t.people) || 0, paidPeople: Number(t.paidPeople) || 0, abandoned: Number(t.abandoned) || 0 };
}
export async function sendCheckoutMail(email: string, subject: string, body: string, lang: string) {
  return request("POST", "/user/admin/activity/checkout/send-mail", { email, subject, body, lang });
}
export async function markCheckoutContacted(email: string, undo = false) {
  return request("POST", "/user/admin/activity/checkout/contacted", { email, undo });
}

// ---------------------------------------------------------------- admin: editar la trayectoria de otro usuario
// (PUT /user/:id, como "Editar perfil (admin)" de la web). Se conservan los vínculos con páginas de club/liga
// de cada experiencia que ya existía, salvo que se haya cambiado ese club o esa liga.
export async function fetchUserCareerRaw(userId: string): Promise<{ raw: any; career: import("./career").CareerEntry[] }> {
  const raw = await request<any>("GET", `/user/${encodeURIComponent(userId)}`);
  return { raw, career: profileFromApi(raw).career ?? [] };
}
export async function saveUserCareer(userId: string, raw: any, career: import("./career").CareerEntry[]) {
  const prev: any[] = Array.isArray(raw?.trayectorias)
    ? raw.trayectorias.map((x: any) => {
        try {
          return typeof x === "string" ? JSON.parse(x) : x;
        } catch {
          return {};
        }
      })
    : [];
  const trayectorias = career.map((c) => {
    const m = /^api(\d+)$/.exec(c.id);
    const base = m ? { ...(prev[Number(m[1])] ?? {}) } : {};
    if (base.club && base.club !== c.club) {
      delete base.clubPageId;
      delete base.clubPageSlug;
      delete base.clubPageLogo;
    }
    if (base.liga && base.liga !== c.league) {
      delete base.ligaPageId;
      delete base.ligaPageSlug;
      delete base.ligaPageLogo;
    }
    const out: Record<string, any> = {
      ...base,
      club: c.club,
      nacionalidadTrayectoria: c.country || undefined,
      liga: c.league || undefined,
      fechaInicio: myToIso(c.start) ?? undefined,
      fechaFinalizacion: c.end ? (myToIso(c.end) ?? undefined) : null,
      categoriaEquipo: c.category || undefined,
      nivelCompetencia: c.level || undefined,
      logros: c.achievements || undefined,
    };
    for (const [k, v] of Object.entries(pageLinks(c))) if (v !== undefined) out[k] = v;
    if (c.logo && !out.clubPageLogo) out.clubPageLogo = c.logo;
    for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
    return out;
  });
  await request("PUT", `/user/${encodeURIComponent(userId)}`, { trayectorias });
}

// ---------------------------------------------------------------- admin: carga de clubes (PanelAdmin → Carga de clubes)
// Clubes y ligas que los jugadores escribieron en su trayectoria y todavía no existen.
export type PendingSuggestion = { id: string; name: string; slug: string; logoUrl: string | null; pending: boolean; score: number };
export type PendingPage = {
  id: string;
  type: string;
  name: string;
  country: string | null;
  logoUrl: string | null;
  leagueId: string | null;
  leagueName: string | null;
  leagueAuto: boolean | null;
  players: number;
  variants: string[];
  autoNote?: string | null;
  division?: string | null;
  category?: string | null;
  genre?: string | null;
  leagueTier?: string | null;
  parentName?: string | null;
  suggestions: PendingSuggestion[];
};
export type PageResearch = {
  category: "Primera" | "Juvenil" | "Reserva" | null;
  division: string | null;
  genre: "Femenino" | null;
  summary: string;
  sourceUrl: string | null;
  confidence: "alta" | "media" | "baja";
};
export type FoundPage = { id: string; name: string; type: string; country: string | null; logoUrl: string | null; division: string | null; pending: boolean };
export type QueuePart = { name: string; state: "linked" | "pending" | "unlinked" } | null;
export type QueuePlayer = {
  id: string;
  name: string;
  email: string;
  photo: string | null;
  requestedAt: string;
  requested?: boolean;
  source: "PRO" | "CAREER_VERIFIED";
  entries: { club: QueuePart; liga: QueuePart; country: string | null; from: string | null; to: string | null }[];
  pendingPages: number;
  unlinked: number;
};

export async function fetchPendingPages(o: { page?: number; limit?: number; type?: string; country?: string; q?: string; userId?: string }) {
  const p = new URLSearchParams({ page: String(o.page ?? 1), limit: String(o.limit ?? 30) });
  if (o.type) p.set("type", o.type);
  if (o.country) p.set("country", o.country);
  if (o.q) p.set("q", o.q);
  if (o.userId) p.set("userId", o.userId);
  const r = await request<any>("GET", `/organization-pages/admin/auto-pending?${p}`);
  return { items: (r?.items ?? []) as PendingPage[], total: Number(r?.total) || 0, countries: (r?.countries ?? []) as string[] };
}
export async function searchPagesForLoad(q: string, type: string, country?: string | null): Promise<FoundPage[]> {
  const p = new URLSearchParams({ q, type });
  if (country) p.set("country", country);
  const r = await request<any>("GET", `/organization-pages/admin/auto-pending/search?${p}`);
  return Array.isArray(r) ? r : [];
}
export function approvePendingPage(id: string, body: Record<string, unknown>) {
  return request<any>("POST", `/organization-pages/admin/auto-pending/${encodeURIComponent(id)}/approve`, body);
}
export function mergePendingPage(id: string, targetId: string) {
  return request<any>("POST", `/organization-pages/admin/auto-pending/${encodeURIComponent(id)}/merge`, { targetId });
}
export function discardPendingPage(id: string) {
  return request<any>("POST", `/organization-pages/admin/auto-pending/${encodeURIComponent(id)}/discard`, {});
}
export function researchPendingPage(id: string) {
  return request<PageResearch>("POST", `/organization-pages/admin/auto-pending/${encodeURIComponent(id)}/research`);
}
export async function fetchCareerQueue(): Promise<QueuePlayer[]> {
  const r = await request<any>("GET", "/organization-pages/admin/auto-pending/queue");
  return Array.isArray(r?.items) ? r.items : [];
}
export function addToCareerQueue(to: string) {
  return request<any>("POST", "/organization-pages/admin/auto-pending/queue/add", { to });
}
export function processPlayerCareer(userId: string) {
  return request<{ linked?: number; pending?: number }>("POST", `/organization-pages/admin/auto-pending/player/${encodeURIComponent(userId)}/process`);
}
// Verifica la trayectoria y le avisa al jugador por mensaje (como "Verificar y avisar al jugador" de la web).
export async function verifyPlayerCareer(userId: string) {
  await request<any>("POST", `/user/${encodeURIComponent(userId)}/trajectory-verify`);
  await request<any>("POST", "/messages/career-verified", { to: userId }).catch(() => undefined);
}

// ---------------------------------------------------------------- trayectoria: buscar clubes y ligas reales (como la web)
export type CareerOrg = { id: string; name: string; slug: string; country: string | null; logoUrl: string | null; type: string | null };
// Clubes, academias, escuelas, selecciones… de un país (o de todos). Sin agencias, salvo para agentes.
export async function searchCareerOrgs(q: string, country: string, includeAgency = false): Promise<CareerOrg[]> {
  const p = new URLSearchParams({ limit: q.trim() ? "25" : "40" });
  if (q.trim()) p.set("q", q.trim());
  if (country) p.set("country", country);
  const r = await request<any>("GET", `/organization-pages?${p}`);
  const rows: any[] = Array.isArray(r?.data) ? r.data : Array.isArray(r) ? r : [];
  const seen = new Set<string>();
  return rows
    .filter((x) => x?.id && !seen.has(x.id) && (seen.add(x.id), true))
    .map((x) => ({ id: x.id, name: x.name ?? "", slug: x.slug ?? "", country: x.country ?? null, logoUrl: x.logoUrl ?? null, type: x.type ?? null }))
    .filter((x) => x.type !== "LEAGUE" && (includeAgency || x.type !== "AGENCY"))
    .sort((a, b) => (q.trim() ? 0 : Number(!!b.logoUrl) - Number(!!a.logoUrl)) || a.name.localeCompare(b.name));
}
export type CareerLeague = { id: string; name: string; division: string | null; logoUrl: string | null };
export async function fetchCareerLeagues(country: string): Promise<CareerLeague[]> {
  const r = await request<any>("GET", `/organization-pages/leagues-for-filter?country=${encodeURIComponent(country)}`);
  return (Array.isArray(r) ? r : []).map((l: any) => ({ id: l.id, name: l.name ?? "", division: l.division ?? null, logoUrl: l.logoUrl ?? null }));
}
export async function fetchPageSlug(id: string): Promise<string | undefined> {
  const r = await request<any>("GET", `/organization-pages/${encodeURIComponent(id)}`).catch(() => null);
  return r?.slug || undefined;
}

// ---------------------------------------------------------------- fichajes (como futbolink.net/fichajes)
export type SigningType = "TRASPASO" | "CESION" | "LIBRE" | "BAJA";
export type LiveSigning = {
  id: string;
  playerId?: string | null;
  playerName: string;
  playerPosition?: string | null;
  playerAge: number;
  playerImgUrl?: string | null;
  playerNationality?: string | null;
  playerSecondNationality?: string | null;
  fromClubName?: string | null;
  fromLogo?: string | null;
  fromCountry?: string | null;
  fromLeague?: string | null;
  fromLeagueLogo?: string | null;
  toClubName: string;
  toLogo?: string | null;
  toCountry?: string | null;
  toLeague?: string | null;
  toLeagueLogo?: string | null;
  fromClubSlug?: string | null;
  toClubSlug?: string | null;
  agencyUserId?: string | null;
  type: SigningType;
  signingDate: string;
  window: string;
  agencyName?: string | null;
  agencyImgUrl?: string | null;
  viewsCount: number;
  likesCount?: number;
  liked?: boolean;
  recentLikers?: { id: string; imgUrl?: string | null; name?: string | null }[];
};
export type SigningsSummary = {
  windows: string[];
  currentWindow: string | null;
  week: number;
  windowCount: number;
  agencies: number;
  countries: string[];
  leagues: { country: string | null; league: string }[];
  positions: string[];
};
export type SigningsQuery = { window?: string; country?: string; league?: string; position?: string; q?: string; tab?: "latest" | "views" | "loans" | "free"; page?: number };

export async function fetchSigningsSummary(window?: string): Promise<SigningsSummary> {
  return request<SigningsSummary>("GET", `/fichajes/summary${window ? `?window=${encodeURIComponent(window)}` : ""}`);
}
export async function fetchSignings(qy: SigningsQuery): Promise<{ items: LiveSigning[]; total: number }> {
  const qs = new URLSearchParams();
  if (qy.window && qy.window !== "all") qs.set("window", qy.window);
  if (qy.country) qs.set("country", qy.country);
  if (qy.league) qs.set("league", qy.league);
  if (qy.position) qs.set("position", qy.position);
  if (qy.q) qs.set("q", qy.q);
  if (qy.tab === "views") qs.set("sort", "views");
  if (qy.tab === "loans") qs.set("type", "CESION");
  if (qy.tab === "free") qs.set("type", "LIBRE");
  qs.set("page", String(qy.page ?? 1));
  qs.set("limit", "20");
  const r = await request<any>("GET", `/fichajes?${qs}`);
  return { items: Array.isArray(r?.items) ? r.items : [], total: Number(r?.total) || 0 };
}
export async function fetchSigningsTopWeek(): Promise<LiveSigning[]> {
  const r = await request<any>("GET", "/fichajes/top-week");
  return Array.isArray(r) ? r : [];
}
export async function fetchSigningsRanking(window: string): Promise<{ agencyUserId?: string | null; agencyImgUrl?: string | null; name: string; count: number }[]> {
  const r = await request<any>("GET", `/fichajes/ranking?window=${encodeURIComponent(window)}`);
  return Array.isArray(r?.items) ? r.items : [];
}
export function likeSigning(id: string) {
  return request<{ liked?: boolean; likesCount?: number }>("POST", `/fichajes/${encodeURIComponent(id)}/like`);
}
export function viewSigning(id: string) {
  return request<any>("POST", `/fichajes/${encodeURIComponent(id)}/view`).catch(() => undefined);
}

// ---------------------------------------------------------------- Coach (soporte con IA, el mismo chat de la web)
export type CoachMessage = { id: string; role: "USER" | "AI" | "ADMIN"; body: string; imageUrl?: string | null; action?: "OFFER_CANCEL" | null; createdAt: string };
export type CoachCase = { id: string; status: "AI" | "ESCALATED" | "ANSWERED" | "RESOLVED"; messages: CoachMessage[] };
export async function fetchCoachMe(): Promise<{ enabled: boolean; unread: number }> {
  const r = await request<any>("GET", "/support/me");
  return { enabled: !!r?.enabled, unread: Number(r?.unread) || 0 };
}
export async function fetchCoachCase(): Promise<CoachCase | null> {
  const r = await request<any>("GET", "/support/case");
  return r && r.id ? { ...r, messages: Array.isArray(r.messages) ? r.messages : [] } : null;
}
export async function sendCoachMessage(text: string, imageUrl?: string): Promise<CoachCase> {
  const r = await request<any>("POST", "/support/message", imageUrl ? { text, imageUrl } : { text });
  return { ...r, messages: Array.isArray(r?.messages) ? r.messages : [] };
}
export function closeCoachCase(id: string) {
  return request<{ ok: true }>("POST", `/support/cases/${encodeURIComponent(id)}/close`);
}
export function respondCoachCancelOffer(id: string, confirm: boolean) {
  return request<CoachCase>("POST", `/support/cases/${encodeURIComponent(id)}/cancel-offer`, { confirm });
}
export function escalateCoachCase(id: string) {
  return request<CoachCase>("POST", `/support/cases/${encodeURIComponent(id)}/unresolved`);
}

// ---------------------------------------------------------------- cambiar el mail de la cuenta (código al mail nuevo)
export function requestEmailChange(newEmail: string, password: string) {
  return request<{ ok: true; expiresInMinutes: number }>("POST", "/account/email-change/request", { newEmail, password });
}
export function confirmEmailChange(code: string) {
  return request<{ ok: true; email: string }>("POST", "/account/email-change/confirm", { code });
}

// ---------------------------------------------------------------- verificado de verdad (como la web)
// El sello sale solo si el admin aprobó la verificación (users.isVerified). Se pide por perfil
// (igual que la web) y se guarda para no repetir el pedido.
const verifiedCache = new Map<string, boolean>();
const verifiedPending = new Map<string, Promise<boolean>>();
export const cachedIsVerified = (id: string): boolean | null => (verifiedCache.has(id) ? verifiedCache.get(id)! : null);
export function fetchIsVerified(id: string): Promise<boolean> {
  if (verifiedCache.has(id)) return Promise.resolve(verifiedCache.get(id)!);
  const pending = verifiedPending.get(id);
  if (pending) return pending;
  const p = request<any>("GET", `/user/${encodeURIComponent(id)}/verification-status`)
    .then((r) => r?.isVerified === true)
    .catch(() => false)
    .then((v) => {
      verifiedCache.set(id, v);
      verifiedPending.delete(id);
      return v;
    });
  verifiedPending.set(id, p);
  return p;
}

// ---------------------------------------------------------------- top 10 más vistos de la semana (Explorar)
export type MostViewed = { id: string; rank: number; name: string; position: string; nationality: string; imgUrl: string | null; age: number; views: number };
export async function fetchMostViewedWeek(): Promise<MostViewed[]> {
  const r = await request<any>("GET", "/weekly-top/most-viewed").catch(() => null);
  return (Array.isArray(r) ? r : [])
    .filter((x: any) => x?.id)
    .slice(0, 10)
    .map((x: any, i: number) => ({
      id: String(x.id),
      rank: Number(x.rank) || i + 1,
      name: [x.name, x.lastname].filter(Boolean).join(" ").trim(),
      position: x.primaryPosition ?? "",
      nationality: x.nationality ?? "",
      imgUrl: x.imgUrl || null,
      age: Number(x.age) || 0,
      views: Number(x.views) || 0,
    }));
}

// ---------------------------------------------------------------- configuración (como futbolink.net/configuracion)
export type MySub = { id: string; family: "visibility" | "recruit"; plan: string; cancelAtPeriodEnd: boolean; currentPeriodEnd: string | null; interval?: "month" | "year" | null };
export async function fetchMySubscriptions(): Promise<{ enabled: boolean; subs: MySub[] }> {
  const r = await request<any>("GET", "/payments/subscription/mine").catch(() => null);
  return { enabled: !!r?.enabled, subs: Array.isArray(r?.subscriptions) ? r.subscriptions : [] };
}
export async function fetchPlayerSubscription(userId: string): Promise<{ type: string; active: boolean; expiresAt: string | null } | null> {
  const r = await request<any>("GET", `/user/${encodeURIComponent(userId)}/subscription`).catch(() => null);
  if (!r) return null;
  return { type: String(r.subscriptionType ?? "Amateur"), active: !!r.isActive, expiresAt: r.expiresAt ?? null };
}
export async function subscriptionAction(path: "cancel-at-period-end" | "resume"): Promise<MySub[]> {
  const r = await request<any>("POST", `/payments/subscription/${path}`);
  return Array.isArray(r?.subscriptions) ? r.subscriptions : [];
}
export function sendCancellationReason(reason: string, detail?: string) {
  return request("POST", "/growth/cancellation-reason", { reason, detail: reason === "OTHER" ? detail : undefined }).catch(() => undefined);
}
export async function billingPortalUrl(): Promise<string> {
  const r = await request<any>("POST", "/payments/billing-portal").catch(() => null);
  return r?.url || "https://billing.stripe.com/p/login/28E00j1FVcrleEBayigbm00";
}
export async function fetchIntent(): Promise<{ isStaff: boolean; intent: string }> {
  const s = await request<any>("GET", "/user/onboarding-status").catch(() => null);
  return { isStaff: !!s?.isStaff, intent: s?.intent ?? "" };
}
export function saveIntent(intent: string) {
  return request("PUT", "/user/search-intent", { intent });
}
export async function fetchSearchVisibility(userId: string): Promise<boolean> {
  const u = await request<any>("GET", `/user/${encodeURIComponent(userId)}`).catch(() => null);
  return u?.showInSearchEngines !== false;
}
export function saveSearchVisibility(userId: string, on: boolean) {
  return request("PATCH", `/user/${encodeURIComponent(userId)}/notification-preferences`, { showInSearchEngines: on });
}
export type TalentAlertRow = { id: string; source: "JOB" | "SEARCH"; jobId?: string | null; title: string; profileKind: "PLAYER" | "STAFF"; active: boolean; createdAt: string };
// "Avisarme de perfiles nuevos" sobre una oferta propia (como el botón de alerta de la web).
export function createAlertFromJob(jobId: string): Promise<TalentAlertRow> {
  return request<TalentAlertRow>("POST", "/talent-alerts", { source: "JOB", jobId });
}
export async function fetchTalentAlerts(): Promise<TalentAlertRow[]> {
  const r = await request<any>("GET", "/talent-alerts").catch(() => []);
  return Array.isArray(r) ? r : [];
}
export function deleteTalentAlert(id: string) {
  return request("DELETE", `/talent-alerts/${encodeURIComponent(id)}`);
}
export async function fetchDeletionInfo(): Promise<{ email: string; hasPassword: boolean; isAdmin: boolean; activeSubscription: boolean } | null> {
  return request<any>("GET", "/account/deletion-info").catch(() => null);
}
export function deleteAccount(body: { password?: string; confirmation?: string; reason?: string; feedback?: string }) {
  return request("POST", "/account/delete", body);
}

// Plan de visibilidad del jugador: el valor interno de la web no es el nombre que se ve
// (Amateur = Gratis, Semiprofesional = Amateur, Profesional = Semiprofesional, Elite = Profesional).
export function visibilityFromTier(tier?: string | null): "free" | "amateur" | "semiprofesional" | "profesional" {
  const v = String(tier ?? "").trim().toLowerCase().replace(/[\s_-]+/g, "");
  if (v === "semiprofesional" || v === "semiprofessional") return "amateur";
  if (v === "profesional" || v === "professional") return "semiprofesional";
  if (v === "elite") return "profesional";
  return "free";
}


// ---------------------------------------------------------------- Invitar amigos / Tu mes / Tu año (reales)
import type { PlayerNumbers, RecruiterNumbers, Referrals, ReferralStatus } from "./growth";

export async function fetchReferrals(): Promise<Referrals | null> {
  try {
    const r = await request<any>("GET", "/referrals/me");
    if (!r?.code) return null;
    const day = 86400000;
    return {
      code: String(r.code),
      totals: { invited: r.totals?.invited ?? 0, subscribed: r.totals?.subscribed ?? 0, freeMonths: r.totals?.freeMonths ?? 0 },
      items: (Array.isArray(r.items) ? r.items : []).map((i: any) => ({
        name: String(i?.name ?? ""),
        status: (i?.status ?? "REGISTERED") as ReferralStatus,
        daysAgo: i?.createdAt ? Math.max(0, Math.floor((Date.now() - new Date(i.createdAt).getTime()) / day)) : 0,
      })),
    };
  } catch {
    return null;
  }
}

export type ReviewData = {
  available: boolean;
  year: number | null;
  kind: "PLAYER" | "STAFF" | "RECRUITER" | null;
  player?: PlayerNumbers;
  recruiter?: RecruiterNumbers;
  platform?: { offers: number; signings: number; proposals: number };
};

function reviewFromApi(r: any): ReviewData | null {
  if (!r || typeof r !== "object" || Array.isArray(r)) return null;
  const p = r.player;
  const rc = r.recruiter;
  return {
    available: !!r.available,
    year: typeof r.year === "number" ? r.year : null,
    kind: r.kind ?? null,
    player: p
      ? {
          visits: p.visits ?? 0,
          impressions: p.impressions ?? 0,
          recruiterViewers: p.recruiterViewers ?? 0,
          topCountries: (Array.isArray(p.topCountries) ? p.topCountries : []).map((c: any) => (typeof c === "string" ? c : c?.country)).filter(Boolean),
          interest: p.interest ?? 0,
          proposals: p.proposals ?? 0,
          applications: p.applications ?? 0,
          topPercent: typeof p.topPercent === "number" ? p.topPercent : null,
          bestMonth: p.bestMonth ?? undefined,
        }
      : undefined,
    recruiter: rc
      ? { offers: rc.offers ?? 0, candidates: rc.candidates ?? 0, proposalsSent: rc.proposalsSent ?? 0, profilesViewed: rc.profilesViewed ?? 0, signings: rc.signings ?? 0 }
      : undefined,
    platform: r.platform ?? undefined,
  };
}

// Últimos 30 días (siempre disponible).
export async function fetchMonthReview(): Promise<ReviewData | null> {
  return request<any>("GET", "/year-in-review/month/me").then(reviewFromApi).catch(() => null);
}
// El año (se abre del 1/12 al 31/1).
export async function fetchYearReview(): Promise<ReviewData | null> {
  return request<any>("GET", "/year-in-review/me").then(reviewFromApi).catch(() => null);
}

// ---------------------------------------------------------------- propuesta del jugador al reclutador
// Como la web: el jugador puede enviar su propuesta cuando el reclutador marcó "Me interesa" en su postulación.
// Regla de FutboLink para la app: solo si la búsqueda la publicó staff de un club (no una agencia ni un agente).
export type PlayerProposalInfo = {
  eligible: boolean;
  reason: string | null;
  recruiterVerified: boolean;
  jobId?: string;
  jobTitle?: string;
  jobSalary?: string | null;
  jobCurrency?: string | null;
};

const AGENT_PUESTOS = /agente|agent|representante|intermediario|procurat|empres[aá]rio/i;

export function publisherKindOf(u: any): "club" | "agency" {
  const role = String(u?.role ?? "").toUpperCase();
  return role === "AGENCY" || AGENT_PUESTOS.test(String(u?.puesto ?? "")) || (!!u?.nameAgency && role === "RECRUITER") ? "agency" : "club";
}

// ¿Quién publicó? Solo para decidir si se puede negociar directo; nunca se muestra al jugador.
const publisherKindCache = new Map<string, "club" | "agency">();
export async function fetchPublisherKind(userId: string): Promise<"club" | "agency"> {
  const hit = publisherKindCache.get(userId);
  if (hit) return hit;
  const u = await request<any>("GET", `/user/${encodeURIComponent(userId)}`);
  const kind = publisherKindOf(u);
  publisherKindCache.set(userId, kind);
  return kind;
}

export async function fetchPlayerProposalInfo(recruiterId: string, jobId?: string): Promise<PlayerProposalInfo> {
  const qs = jobId ? `?jobId=${encodeURIComponent(jobId)}` : "";
  const r = await request<any>("GET", `/messages/player-proposals/eligibility/${encodeURIComponent(recruiterId)}${qs}`);
  return {
    eligible: !!r?.eligible,
    reason: r?.reason ?? null,
    recruiterVerified: !!r?.recruiterVerified,
    jobId: r?.jobId,
    jobTitle: r?.jobTitle,
    jobSalary: r?.jobSalary ?? null,
    jobCurrency: r?.jobCurrency ?? null,
  };
}

export async function sendPlayerProposal(body: {
  recruiterId: string;
  jobId?: string;
  message?: string;
  offer: { salaryAmount: number | null; salaryCurrency: string | null; salaryPeriod: string | null; housing: boolean | null; flights: boolean | null; perDiem: boolean | null; duration: string; startDate: string | null };
}) {
  await request("POST", "/messages/player-proposals", body);
}

// Totales del perfil (como la web): visitas, "me interesa" y guardados.
export type Engagement = { visits: number; interested: number; saved: number };
export async function fetchEngagement(userId: string): Promise<Engagement | null> {
  try {
    const r = await request<any>("GET", `/user/${encodeURIComponent(userId)}/engagement`);
    if (!r || typeof r !== "object" || Array.isArray(r)) return null;
    return { visits: Number(r.visits?.total ?? r.visits ?? 0) || 0, interested: Number(r.interested ?? 0) || 0, saved: Number(r.saved ?? 0) || 0 };
  } catch {
    return null;
  }
}

// Reputación (como la web): la del jugador viene en el panel del Mercado; la de quien recluta, aparte.
// Solo la ve quien la tiene.
export type Reputation = {
  kind?: "PLAYER" | "RECRUITER" | "AGENCY";
  score: number;
  level: "HIGH" | "MEDIUM" | "LOW";
  factors: { key: string; points: number; max: number }[];
  next: string | null;
  answered: number;
  ignored: number;
  applied?: number;
  matching?: number;
  offers?: number;
  sent?: number;
  penalty?: number;
  genderPenalty?: number;
  wrongGenderApplied?: number;
  xp?: { total: number; level: number; maxLevel: number; inLevel: number; levelSize: number; toNext: number; maxed: boolean };
  scope?: "CLUB" | "MULTI";
  missions?: { week: string; items: { key: string; kind: string; progress: number; target: number; done: boolean; xp: number }[] };
};
export async function fetchReputation(seeker: boolean): Promise<Reputation | null> {
  try {
    const r = seeker ? (await request<any>("GET", "/market/seeker-panel"))?.reputation : await request<any>("GET", "/market/reputation");
    return r && typeof r.score === "number" ? (r as Reputation) : null;
  } catch {
    return null;
  }
}
export async function setRecruitScope(scope: "CLUB" | "MULTI") {
  await request("PUT", "/market/recruit-scope", { scope });
}

// ---------------------------------------------------------------- buscar representante (app)
// GET /agents/discover: agentes por secciones (o búsqueda) con cartera, actividad, verificado,
// si puede postular y qué tanto responde. Si el servidor todavía no lo tiene, se arma con
// /user/search-agents (sin números).
export type AgentCardLive = {
  id: string;
  name: string;
  imgUrl: string | null;
  country: string | null;
  verified: boolean;
  players: number;
  lastActiveAt: string | null;
  createdAt: string | null;
  canApply: boolean;
  responseRate: number | null;
  pageSlug: string | null;
};
export type AgentDiscover = {
  results?: AgentCardLive[];
  country?: string | null;
  recommended?: AgentCardLive[];
  nearYou?: AgentCardLive[];
  mostPlayers?: AgentCardLive[];
  activeWeek?: AgentCardLive[];
  newcomers?: AgentCardLive[];
  basic?: boolean; // sin números (servidor viejo)
};
export async function fetchAgentsDiscover(q: string): Promise<AgentDiscover> {
  const qs = q.trim().length >= 2 ? `?q=${encodeURIComponent(q.trim())}` : "";
  try {
    return await request<AgentDiscover>("GET", `/agents/discover${qs}`);
  } catch (e) {
    if ((e as ApiError)?.status !== 404) throw e;
    const r = await searchAgents(q, 1, 40);
    const cards: AgentCardLive[] = r.items.map((a) => ({
      id: a.id,
      name: a.name,
      imgUrl: a.imgUrl,
      country: a.country || null,
      verified: false,
      players: 0,
      lastActiveAt: null,
      createdAt: null,
      canApply: false,
      responseRate: null,
      pageSlug: a.slug ?? null,
    }));
    return { results: cards, basic: true };
  }
}
export type AgentProfileLive = AgentCardLive & {
  socials: Record<string, string>;
  languages: { language: string; level: string }[];
  worksIn: string | null;
  page: {
    id: string;
    slug: string;
    name: string;
    logoUrl: string | null;
    bannerUrl: string | null;
    description: string | null;
    website: string | null;
    country: string | null;
    region: string | null;
    foundationYear: string | null;
  } | null;
  portfolio: { id: string; name: string; imgUrl: string | null; position: string | null; nationality: string | null; age: number | null; club: string | null; league: string | null }[];
};
export async function fetchAgentProfile(id: string): Promise<AgentProfileLive> {
  return request<AgentProfileLive>("GET", `/agents/${encodeURIComponent(id)}/profile`);
}

// Agentes y agencias para pedir representación (como la web: cuentas de agentes y páginas de agencias).
export type AgentResult = { id: string; name: string; imgUrl: string | null; source: "user" | "page"; country: string; slug?: string };
export async function searchAgents(q: string, page = 1, limit = 24): Promise<{ items: AgentResult[]; total: number }> {
  const qs = `q=${encodeURIComponent(q.trim())}&page=${page}&limit=${limit}`;
  const r = await request<any>("GET", `/user/search-agents?${qs}`);
  const list: any[] = Array.isArray(r?.data) ? r.data : Array.isArray(r) ? r : [];
  return {
    items: list.map((a) => ({
      id: String(a.id),
      name: a.source === "page" ? a.nameAgency || a.name : a.nameAgency || [a.name, a.lastname].filter(Boolean).join(" "),
      imgUrl: a.imgUrl ?? null,
      source: a.source === "page" ? "page" : "user",
      country: a.country || a.nationality || "",
      slug: a.pageSlug,
    })),
    total: Number(r?.total) || list.length,
  };
}


// ---------------------------------------------------------------- páginas de clubes, ligas y agencias (completas, como la web)
export type OrgPageFull = {
  id: string;
  type: "CLUB" | "LEAGUE" | "AGENCY" | "ACADEMY" | "FEDERATION" | string;
  name: string;
  slug: string;
  country: string;
  region: string;
  province: string;
  foundationYear: string;
  description: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  photoUrls: string[];
  website: string;
  socialMedia: Record<string, string>;
  ownerId: string | null;
  isVerified: boolean;
  division: string;
  groupName: string;
  category: string;
  leagueTier: string;
  leagueScope: string;
  genre: string;
  sport: string;
  stadium: { name: string; capacity: number | null; year: string; surface: string; photoUrl: string | null } | null;
  league: { id: string; name: string; logoUrl: string | null; division: string; country: string } | null;
  views: number;
};
const pageFrom = (p: any): OrgPageFull => ({
  id: String(p.id),
  type: String(p.type ?? ""),
  name: String(p.name ?? ""),
  slug: String(p.slug ?? ""),
  country: String(p.country ?? ""),
  region: String(p.region ?? ""),
  province: String(p.province ?? ""),
  foundationYear: p.foundationYear ? String(p.foundationYear) : "",
  description: String(p.description ?? ""),
  logoUrl: p.logoUrl || null,
  bannerUrl: p.bannerUrl || null,
  photoUrls: Array.isArray(p.photoUrls) ? p.photoUrls.filter(Boolean) : [],
  website: String(p.website ?? ""),
  socialMedia: p.socialMedia && typeof p.socialMedia === "object" ? p.socialMedia : {},
  ownerId: p.ownerId ?? p.owner?.id ?? null,
  isVerified: !!p.isVerified,
  division: String(p.division ?? ""),
  groupName: String(p.groupName ?? ""),
  category: String(p.category ?? ""),
  leagueTier: String(p.leagueTier ?? ""),
  leagueScope: String(p.leagueScope ?? ""),
  genre: String(p.genre ?? ""),
  sport: String(p.sport ?? ""),
  stadium: p.stadiumName?.trim()
    ? { name: p.stadiumName.trim(), capacity: Number(p.stadiumCapacity) || null, year: String(p.stadiumYear ?? ""), surface: String(p.stadiumSurface ?? ""), photoUrl: p.stadiumPhotoUrl || null }
    : null,
  league: p.league?.id
    ? { id: String(p.league.id), name: String(p.league.name ?? ""), logoUrl: p.league.logoUrl || null, division: String(p.league.division ?? ""), country: String(p.league.country ?? "") }
    : null,
  views: Number(p.viewsCount) || 0,
});
export async function fetchOrgPageFull(id: string): Promise<OrgPageFull> {
  return pageFrom(await request<any>("GET", `/organization-pages/${encodeURIComponent(id)}`));
}
export async function fetchOrgEngagement(id: string): Promise<{ followers: number; following: boolean } | null> {
  const r = await request<any>("GET", `/organization-pages/${encodeURIComponent(id)}/engagement`).catch(() => null);
  return r ? { followers: Number(r.followers) || 0, following: !!r.following } : null;
}
export async function setOrgFollow(id: string, on: boolean) {
  await request(on ? "POST" : "DELETE", `/organization-pages/${encodeURIComponent(id)}/follow`);
}
// Ligas del mismo país, género y deporte (para la escalera de divisiones).
export async function fetchSiblingLeagues(p: OrgPageFull): Promise<OrgPageFull[]> {
  const qs = new URLSearchParams({ type: "LEAGUE", country: p.country, genre: p.genre || "Masculino", sport: p.sport || "Fútbol 11", limit: "50" });
  const r = await request<any>("GET", `/organization-pages?${qs.toString()}`).catch(() => null);
  return (Array.isArray(r?.data) ? r.data : []).map(pageFrom);
}
// Clubes de una liga, con su grupo (Girone A…) y región.
export async function fetchLeagueClubs(leagueId: string): Promise<OrgPageFull[]> {
  const r = await request<any>("GET", `/organization-pages?type=CLUB&leagueId=${encodeURIComponent(leagueId)}&limit=200`).catch(() => null);
  return (Array.isArray(r?.data) ? r.data : []).map(pageFrom);
}
// Plantel: jugadores con este club en su trayectoria actual, con su categoría (Primera, Juveniles…).
export async function fetchClubSquad(id: string): Promise<(SearchUser & { category: string })[]> {
  const r = await request<any[]>("GET", `/organization-pages/${encodeURIComponent(id)}/squad`).catch(() => []);
  return (Array.isArray(r) ? r : []).map((u) => ({ ...searchUserFrom(u), category: String(u.squadCategory ?? "") }));
}
// Búsquedas abiertas del club o de la liga (las mismas que muestra la web en la página).
export async function fetchPageOffers(kind: "club" | "league", id: string, labels: { salaryOpen: string }): Promise<Offer[]> {
  const param = kind === "league" ? "leagueId" : "organizationPageId";
  const r = await request<any>("GET", `/jobs?${param}=${encodeURIComponent(id)}&page=1&limit=50`).catch(() => null);
  const list: any[] = Array.isArray(r?.data) ? r.data : Array.isArray(r) ? r : [];
  return list.map((j) => offerFromApi(j, labels));
}
// Qué busca el club (si lo cargó y la plataforma lo muestra).
export async function fetchPublicClubNeeds(id: string): Promise<ClubNeeds | null> {
  const r = await request<any>("GET", `/scouting/clubs/${encodeURIComponent(id)}/needs`).catch(() => null);
  return r && Array.isArray(r.positions) ? ({ ...EMPTY_CLUB_NEEDS, ...r } as ClubNeeds) : null;
}
