import Constants, { ExecutionEnvironment } from "expo-constants";
import { Platform } from "react-native";
import * as api from "./api";

// Avisos con la app cerrada (push). Necesita la versión instalada de la app (no Expo Go) y el
// proyecto en expo.dev: hasta entonces todo esto se queda quieto, sin errores.
const projectId: string | undefined = (Constants.expoConfig?.extra as any)?.eas?.projectId ?? (Constants as any).easConfig?.projectId;
export const pushAvailable = Platform.OS !== "web" && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient && !!projectId;

// Se carga solo cuando hace falta (en Expo Go el módulo de push avisa que no está disponible).
const N = () => require("expo-notifications") as typeof import("expo-notifications");

let started = false;

// Qué hacer al tocar un aviso: recibe lo que mandó el servidor (camino de la web o id del aviso).
export type PushTap = {
  path?: string;
  notificationId?: string;
  threadId?: string;
  jobId?: string;
  playerId?: string;
  // Avisos para volver: a qué pantalla de la app llevan (mercado, oportunidades, puesto, inicio, buscar, publicar, portfolio).
  screen?: string;
};

export function startPush(onTap: (data: PushTap) => void) {
  if (!pushAvailable || started) return;
  started = true;
  const Notifications = N();
  // Con la app abierta igual se muestra el aviso arriba.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: true, shouldShowBanner: true, shouldShowList: true }),
  });
  Notifications.addNotificationResponseReceivedListener((r) => onTap((r.notification.request.content.data ?? {}) as PushTap));
  // Si la app se abrió tocando un aviso.
  Notifications.getLastNotificationResponseAsync()
    .then((r) => r && onTap((r.notification.request.content.data ?? {}) as PushTap))
    .catch(() => undefined);
}

// Pide permiso (una vez) y manda el token al servidor para que pueda enviar avisos a este teléfono.
export async function registerPush(): Promise<string | null> {
  if (!pushAvailable) return null;
  const Notifications = N();
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "FutboLink",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#16a34a",
      });
    }
    const current = await Notifications.getPermissionsAsync();
    let status = current.status;
    if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return null;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.registerPushToken(token, Platform.OS);
    return token;
  } catch {
    return null;
  }
}

// Al cerrar sesión: este teléfono deja de recibir los avisos de esa cuenta.
export async function unregisterPush() {
  if (!pushAvailable) return;
  try {
    const { data: token } = await N().getExpoPushTokenAsync({ projectId });
    await api.unregisterPushToken(token);
  } catch {}
}

// El número del ícono de la app sigue a los avisos sin leer.
export function setBadge(n: number) {
  if (!pushAvailable) return;
  N().setBadgeCountAsync(n).catch(() => undefined);
}
