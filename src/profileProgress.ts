// Qué tan completo está el perfil (como la barra de la web) y qué falta.
import { Profile, Role } from "./data";

export type ProgressKey = "photo" | "name" | "phone" | "country" | "location" | "social" | "position" | "body" | "video";

export function completeness(role: Role, name: string, profile: Profile) {
  const items: { key: ProgressKey; done: boolean }[] = [
    { key: "photo", done: profile.hasPhoto || !!profile.photoUri },
    { key: "name", done: name.trim().length >= 2 },
    { key: "phone", done: profile.phone.trim() !== "" },
    { key: "country", done: profile.nationality.trim() !== "" },
    { key: "location", done: profile.location.trim() !== "" },
    { key: "social", done: profile.social.trim() !== "" },
  ];
  if (role === "player") {
    items.push(
      { key: "position", done: profile.position !== "" },
      { key: "body", done: profile.heightCm !== "" && profile.weightKg !== "" },
      { key: "video", done: profile.videoUrls.length > 0 },
    );
  }
  const done = items.filter((i) => i.done).length;
  return { percent: Math.round((done / items.length) * 100), missing: items.filter((i) => !i.done), items };
}
