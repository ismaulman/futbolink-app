import NetInfo from "@react-native-community/netinfo";
import { useEffect, useState } from "react";

// Estado de la conexión, para mostrar un aviso claro cuando no hay internet o cuando el
// servidor de FutboLink no responde, y recargar solo cuando vuelve.
export type NetState = { online: boolean; serverDown: boolean };

let state: NetState = { online: true, serverDown: false };
const listeners = new Set<(s: NetState) => void>();
const backListeners = new Set<() => void>();

function set(next: Partial<NetState>) {
  const prev = state;
  state = { ...state, ...next };
  if (prev.online === state.online && prev.serverDown === state.serverDown) return;
  listeners.forEach((l) => l(state));
  // Volvió todo (internet y servidor): avisamos para recargar lo que se vea.
  const wasBad = !prev.online || prev.serverDown;
  const isOk = state.online && !state.serverDown;
  if (wasBad && isOk) backListeners.forEach((l) => l());
}

NetInfo.addEventListener((s) => {
  // isInternetReachable puede venir null mientras se comprueba: solo cuenta un "no" seguro.
  const online = s.isConnected !== false && s.isInternetReachable !== false;
  set({ online, ...(online ? {} : { serverDown: false }) });
});

// Las llamadas al servidor informan si llegaron o no.
export function reportServer(ok: boolean) {
  if (ok) set({ serverDown: false });
  else if (state.online) set({ serverDown: true });
}

export function isOnline() {
  return state.online;
}

export function useNetState() {
  const [s, setS] = useState(state);
  useEffect(() => {
    listeners.add(setS);
    setS(state);
    return () => {
      listeners.delete(setS);
    };
  }, []);
  return s;
}

// Se llama cuando vuelve la conexión (para recargar ofertas, avisos, etc.).
export function onBackOnline(fn: () => void) {
  backListeners.add(fn);
  return () => {
    backListeners.delete(fn);
  };
}

// Reintento manual desde el aviso: vuelve a preguntar el estado y dispara la recarga.
export async function retryNow() {
  const s = await NetInfo.refresh();
  const online = s.isConnected !== false && s.isInternetReachable !== false;
  state = { ...state, online };
  listeners.forEach((l) => l(state));
  if (online) backListeners.forEach((l) => l());
}
