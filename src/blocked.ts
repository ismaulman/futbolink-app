// Usuarios bloqueados (se guardan en el teléfono). Sus conversaciones y mensajes
// dejan de aparecer y no se les puede escribir. Para desbloquear: Ajustes.
import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";

export type BlockedUser = { id: string; name: string; at: string };

let list: BlockedUser[] = [];
let loaded = false;
const listeners = new Set<() => void>();
const KEY = "futbolink.blocked";

function file() {
  return new File(Paths.document, "blocked-users.json");
}

export function loadBlocked(): BlockedUser[] {
  if (loaded) return list;
  loaded = true;
  try {
    const raw = Platform.OS === "web" ? globalThis.localStorage?.getItem(KEY) : file().exists ? file().textSync() : null;
    const parsed = raw ? JSON.parse(raw) : [];
    list = Array.isArray(parsed) ? parsed.filter((x) => x && typeof x.id === "string") : [];
  } catch {
    list = [];
  }
  return list;
}

function save() {
  try {
    const raw = JSON.stringify(list);
    if (Platform.OS === "web") globalThis.localStorage?.setItem(KEY, raw);
    else {
      const f = file();
      if (!f.exists) f.create();
      f.write(raw);
    }
  } catch {}
  listeners.forEach((l) => l());
}

export function blockedUsers() {
  return loadBlocked();
}

export function isBlocked(id?: string | null) {
  if (!id) return false;
  return loadBlocked().some((b) => b.id === id);
}

export function blockUser(id: string, name: string) {
  loadBlocked();
  if (list.some((b) => b.id === id)) return;
  list = [...list, { id, name, at: new Date().toISOString() }];
  save();
}

export function unblockUser(id: string) {
  loadBlocked();
  list = list.filter((b) => b.id !== id);
  save();
}

export function onBlockedChange(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
