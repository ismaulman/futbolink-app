// Qué tan completo está el perfil, con los MISMOS campos y pesos que la web
// (back/src/modules/user/profile-completeness.ts). Idiomas, licencias, fotos extra y
// Compatibilidad son opcionales: no suman ni restan.
import { Profile, Role } from "./data";

export type ProgressKey =
  | "photo"
  | "birthday"
  | "country"
  | "location"
  | "gender"
  | "position"
  | "career"
  | "video"
  | "phone"
  | "foot"
  | "body"
  | "social"
  | "cv"
  | "currentClub";

const PLAYER: [ProgressKey, number][] = [
  ["photo", 12],
  ["birthday", 12],
  ["country", 12],
  ["location", 10],
  ["gender", 6],
  ["position", 12],
  ["career", 12],
  ["video", 8],
  ["phone", 4],
  ["foot", 4],
  ["body", 4],
  ["social", 2],
  ["cv", 2],
];
const STAFF: [ProgressKey, number][] = [
  ["photo", 20],
  ["birthday", 15],
  ["country", 15],
  ["location", 12],
  ["gender", 6],
  ["currentClub", 20],
  ["phone", 8],
  ["social", 4],
];

export function isFieldDone(key: ProgressKey, p: Profile): boolean {
  switch (key) {
    case "photo":
      return p.hasPhoto || !!p.photoUri;
    case "birthday":
      return /^\d{2}\/\d{2}\/\d{4}$/.test(p.birthday);
    case "country":
      return !!p.nationality.trim();
    case "location":
      return !!p.location.trim();
    case "gender":
      return !!p.gender;
    case "position":
      return !!p.position;
    case "career":
      return p.career.length > 0;
    case "video":
      return p.videoUrls.length > 0;
    case "phone":
      return !!p.phone.trim();
    case "foot":
      return !!p.foot;
    case "body":
      return !!p.heightCm;
    case "social":
      return !!p.social.trim() || Object.values(p.socials).some((v) => !!v?.trim());
    case "cv":
      return !!p.cvName;
    case "currentClub":
      return p.career.some((c) => !c.end);
  }
}

export function completeness(role: Role, _name: string, profile: Profile) {
  const schema = role === "player" ? PLAYER : STAFF;
  const total = schema.reduce((a, [, w]) => a + w, 0);
  const items = schema.map(([key, weight]) => ({ key, weight, done: isFieldDone(key, profile) }));
  const done = items.filter((i) => i.done).reduce((a, i) => a + i.weight, 0);
  return {
    percent: Math.round((done / total) * 100),
    // Lo que falta, primero lo que más pesa.
    missing: items.filter((i) => !i.done).sort((a, b) => b.weight - a.weight),
    items,
  };
}
