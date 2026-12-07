import { ImageSourcePropType } from "react-native";
import { R2_IMAGES } from "./realData";

export type SuccessCase = {
  id: string;
  name: string;
  role: string; // posición, edad o nacionalidad, como en la web
  flag: string;
  testimonial: string; // resumen de la historia
  image: ImageSourcePropType;
  club?: string; // club al que llegó
  league?: string;
  clubFlag?: string;
  from?: string; // de dónde venía
  date: string; // AAAA-MM
};

// Casos de éxito publicados hoy en futbolink.net, del más nuevo al más viejo.
export const SUCCESS_CASES: SuccessCase[] = [
  {
    id: "d65698a9",
    name: "Adrián Cadena Almeida",
    role: "Extremo · 19 años",
    flag: "🇪🇨",
    testimonial: "Se postuló a una oferta publicada en FutboLink y dio el salto de Ecuador al fútbol italiano.",
    image: { uri: `${R2_IMAGES}d9df3168-0100-4392-b814-52910fb76600.png` },
    club: "Cotronei 1994",
    league: "Promozione · Calabria",
    clubFlag: "🇮🇹",
    from: "CD Patrón Mejía",
    date: "2026-10",
  },
  {
    id: "64d62db5",
    name: "Agustín Abriatta",
    role: "Defensor central · Argentino",
    flag: "🇦🇷",
    testimonial: "Armó su perfil, se postuló a varias ofertas y terminó firmando en un club de Molise.",
    image: { uri: `${R2_IMAGES}SuccessCases/imgUrl_64d62db5_2966.jpg` },
    club: "Forulum",
    league: "Eccellenza · Molise",
    clubFlag: "🇮🇹",
    from: "CF Lloret",
    date: "2026-01",
  },
  {
    id: "7911a209",
    name: "Facundo Espíndola",
    role: "Extremo · 24 años",
    flag: "🇦🇷",
    testimonial: "Registrarse en FutboLink le abrió la puerta para jugar en Europa.",
    image: { uri: `${R2_IMAGES}SuccessCases/imgUrl_7911a209_2964.png` },
    club: "Terre di Acaya e Roca",
    league: "Promozione · Puglia",
    clubFlag: "🇮🇹",
    from: "9 de Julio de Rafaela",
    date: "2025-08",
  },
  {
    id: "7687ac33",
    name: "Luciano García",
    role: "22 años · Argentino",
    flag: "🇦🇷",
    testimonial: "Subió su perfil y sus videos, el club lo encontró en FutboLink y hoy juega en Italia.",
    image: { uri: `${R2_IMAGES}SuccessCases/imgUrl_7687ac33_2963.jpg` },
    club: "Terre di Acaya e Roca",
    league: "Promozione · Puglia",
    clubFlag: "🇮🇹",
    from: "Acassuso",
    date: "2025-08",
  },
  {
    id: "f829fcc1",
    name: "Ismael Aquino Quezada",
    role: "Jugador · 21 años",
    flag: "",
    testimonial: "Con FutboLink ordenó su perfil y se presenta ante los clubes de forma más profesional.",
    image: { uri: `${R2_IMAGES}SuccessCases/imgUrl_f829fcc1_2965.png` },
    date: "2025-12",
  },
];
