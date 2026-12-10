// Links de futbolink.net (y futbolink://) que la app sabe abrir adentro, y los links para compartir.
// Mismas rutas que la web: /jobs/:id, /user-viewer/:id, /pages/:slug, /fichajes(/:id), /News(/:id)…
export const WEB = "https://futbolink.net";

export type AppLink =
  | { kind: "offer"; id: string }
  | { kind: "user"; id: string }
  | { kind: "page"; slug: string }
  | { kind: "signings"; id?: string }
  | { kind: "news"; id?: string }
  | { kind: "market" }
  | { kind: "match" }
  | { kind: "settings" }
  | { kind: "plans" }
  | { kind: "board" }
  | { kind: "proposals" }
  | { kind: "invite"; token?: string }
  | { kind: "home" };

const HOSTS = /^(www\.)?futbolink\.(net|it|com)$/i;

// Devuelve el camino (/jobs/123) de un link de la web o de la app, o null si no es nuestro.
export function pathOf(url: string): string | null {
  const s = String(url || "").trim();
  if (!s) return null;
  if (s.startsWith("/")) return s;
  const app = s.match(/^futbolink:\/\/\/?(.*)$/i);
  if (app) return "/" + app[1];
  const m = s.match(/^https?:\/\/([^/?#]+)(\/[^?#]*)?/i);
  if (!m || !HOSTS.test(m[1])) return null;
  return m[2] || "/";
}

export function parseLink(url: string): AppLink | null {
  const path = pathOf(url);
  if (path === null) return null;
  // Las rutas con idioma (/es/jobs/…, /it/…) valen igual.
  const parts = path
    .split("?")[0]
    .split("/")
    .filter(Boolean)
    .map((p) => decodeURIComponent(p));
  if (parts[0] && /^(es|en|it|pt)$/i.test(parts[0])) parts.shift();
  const [a = "", b] = parts;
  const head = a.toLowerCase();
  if ((head === "jobs" || head === "ofertas") && b) return { kind: "offer", id: b };
  if (head === "jobs" || head === "mercado") return { kind: "market" };
  if ((head === "user-viewer" || head === "perfil-og") && b) return { kind: "user", id: b };
  if (head === "pages" && b && b !== "mine") return { kind: "page", slug: b };
  if (head === "fichajes") return { kind: "signings", id: b };
  if (head === "news" || head === "news-viewer") return { kind: "news", id: b };
  if (head === "recruit-match") return { kind: "match" };
  if (head === "configuracion") return { kind: "settings" };
  if (head === "manager-subscription" || head === "subs") return { kind: "plans" };
  if (head === "mis-carpetas") return { kind: "board" };
  if (head === "mis-propuestas") return { kind: "proposals" };
  if (head === "r" || head === "invitar") return { kind: "invite", token: b };
  if (!head || head === "dashboard") return { kind: "home" };
  return null;
}

// Links para compartir (siempre los de la web: se abren en cualquier lado y, con la app, en la app).
export const shareLinks = {
  offer: (id: string) => `${WEB}/jobs/${encodeURIComponent(id)}`,
  user: (id: string) => `${WEB}/user-viewer/${encodeURIComponent(id)}`,
  page: (slug: string) => `${WEB}/pages/${encodeURIComponent(slug)}`,
};
