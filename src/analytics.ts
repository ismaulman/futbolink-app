import Constants from "expo-constants";
import { Platform } from "react-native";
import PostHog from "posthog-react-native";

// Analítica de la app con PostHog (servidores en Europa). No toca la web ni el servidor de FutboLink:
// la app le cuenta a PostHog quién entra, qué pantallas usa y qué hace. Sin clave, no hace nada.
//
// La clave del proyecto (empieza con "phc_") va en app.json → expo.extra.posthogKey.
const KEY: string = (Constants.expoConfig?.extra as any)?.posthogKey ?? "";
const HOST = "https://eu.i.posthog.com";

let client: PostHog | null = null;
if (KEY.startsWith("phc_") && Platform.OS !== "web") {
  try {
    client = new PostHog(KEY, {
      host: HOST,
      captureAppLifecycleEvents: true, // instalaciones, aperturas, actualizaciones → retención y activos
      persistence: "file",
      flushInterval: 10000, // manda cada 10 segundos
      maxBatchSize: 20,
      errorTracking: { autocapture: { uncaughtExceptions: true, unhandledRejections: true, console: false } },
    });
    client.register({ client: "app" });
    console.log("[analytics] PostHog activo");
  } catch (e) {
    console.warn("[analytics] no se pudo iniciar PostHog", e);
    client = null;
  }
} else {
  console.log(`[analytics] apagado (${Platform.OS === "web" ? "en la web no se mide" : "falta la clave en app.json"})`);
}

export const analyticsOn = () => !!client;

export function track(event: string, props?: Record<string, unknown>) {
  try {
    client?.capture(event, props as any);
  } catch {
    // la analítica nunca rompe la app
  }
}

let lastScreen = "";
export function screen(name: string, props?: Record<string, unknown>) {
  if (!name || name === lastScreen) return;
  lastScreen = name;
  try {
    client?.screen(name, props as any);
  } catch {}
}

// Quién es: id de FutboLink, nombre, mail, rol, país e idioma (para ver "quiénes" la usan).
export function identify(userId: string, props: Record<string, unknown>) {
  try {
    const clean = Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined && v !== null && v !== ""));
    client?.identify(userId, clean as any);
    client?.flush();
  } catch {}
}

export function resetAnalytics() {
  lastScreen = "";
  try {
    client?.reset();
  } catch {}
}

export function captureError(error: unknown, where?: string) {
  try {
    client?.captureException(error, where ? { where } : undefined);
  } catch {}
}

// Acciones importantes, detectadas al guardar en el servidor (así no hay que tocar cada pantalla).
// Solo se manda el nombre de la acción, nunca lo que escribió la persona.
const RULES: [string, RegExp, string][] = [
  ["POST", /^\/login$/, "login"],
  ["POST", /^\/login\/forgot-password$/, "password_reset_requested"],
  ["POST", /^\/applications$/, "applied_to_offer"],
  ["POST", /^\/applications\/recruiter-apply$/, "agency_applied_player"],
  ["PATCH", /^\/applications\/[^/]+\/interest$/, "applicant_marked"],
  ["POST", /^\/jobs$/, "offer_published"],
  ["POST", /^\/jobs\/admin\/schedule$/, "offer_scheduled"],
  ["PUT", /^\/jobs\/[^/]+$/, "offer_edited"],
  ["POST", /^\/jobs\/extract$/, "offer_ai_extract"],
  ["POST", /^\/messages\/threads\/[^/]+\/reply$/, "message_sent"],
  ["POST", /^\/messages\/threads\/[^/]+\/(respond|counter|checklist)$/, "proposal_answered"],
  ["POST", /^\/messages\/proposals$/, "proposal_sent"],
  ["PUT", /^\/user\/[^/]+$/, "profile_saved"],
  ["POST", /^\/user\/[^/]+\/verification-request$/, "verification_requested"],
  ["POST", /^\/user\/[^/]+\/representation-request(-from-player)?$/, "representation_requested"],
  ["POST", /^\/user\/[^/]+\/interest$/, "player_interest"],
  ["POST", /^\/market\/alerts$/, "job_alert_created"],
  ["POST", /^\/candidates$/, "candidate_added"],
  ["POST", /^\/scouting\/players\/[^/]+\/reports$/, "scouting_report_created"],
  ["PUT", /^\/scouting\/clubs\/[^/]+\/needs$/, "club_needs_saved"],
  ["POST", /^\/organization-pages$/, "org_page_created"],
  ["POST", /^\/user\/[^/]+\/portfolio\/player$/, "portfolio_player_added"],
];

export function trackRequest(method: string, path: string) {
  if (!client || method === "GET") return;
  const p = path.split("?")[0];
  for (const [m, re, ev] of RULES) {
    if (m === method && re.test(p)) return track(ev);
  }
}

// Privacidad: la persona puede dejar de compartir sus datos de uso (Ajustes). PostHog lo recuerda.
export const analyticsAllowed = () => !!client && !client.optedOut;
export function setAnalyticsAllowed(on: boolean) {
  try {
    if (!client) return;
    if (on) client.optIn();
    else {
      client.capture("analytics_opt_out");
      client.optOut();
    }
  } catch {}
}
