// Profesionales que aparecen en el buscador de personas (además de los jugadores),
// como en la web: el buscador trae usuarios PLAYER y RECRUITER (staff y agentes).
export type Pro = {
  id: string;
  name: string;
  kind: "staff" | "agency";
  puesto: string; // id de STAFF_PUESTOS / AGENCY_PUESTOS
  org: string; // club o agencia
  country: string;
  flag: string;
  verified: boolean;
  agentId?: string; // si es agente, su id en MOCK_AGENTS (para pedir representación)
};

export const MOCK_PROS: Pro[] = [
  { id: "pr1", name: "Gianluca Ferri", kind: "staff", puesto: "sportingDirector", org: "Cotronei 1994", country: "Italia", flag: "🇮🇹", verified: true },
  { id: "pr2", name: "Martín Olivera", kind: "staff", puesto: "coach", org: "Club Atlético Sur", country: "Argentina", flag: "🇦🇷", verified: true },
  { id: "pr3", name: "Paolo Rinaldi", kind: "staff", puesto: "scout", org: "Pizzo", country: "Italia", flag: "🇮🇹", verified: false },
  { id: "pr4", name: "Javier Molina", kind: "staff", puesto: "goalkeeperCoach", org: "CP El Ejido", country: "España", flag: "🇪🇸", verified: false },
  { id: "pr5", name: "Gol Sports Management", kind: "agency", puesto: "fifaAgent", org: "Gol Sports Management", country: "Italia", flag: "🇮🇹", verified: true, agentId: "ag1" },
  { id: "pr6", name: "Sur Talent Agency", kind: "agency", puesto: "representative", org: "Sur Talent Agency", country: "Argentina", flag: "🇦🇷", verified: true, agentId: "ag2" },
  { id: "pr7", name: "Marcos Ferreira", kind: "agency", puesto: "fifaAgent", org: "Independiente", country: "Portugal", flag: "🇵🇹", verified: false, agentId: "ag3" },
  { id: "pr8", name: "Iberia Football Partners", kind: "agency", puesto: "fifaAgent", org: "Iberia Football Partners", country: "España", flag: "🇪🇸", verified: true, agentId: "ag4" },
  { id: "pr9", name: "Lucía Benítez", kind: "agency", puesto: "representative", org: "Independiente", country: "Uruguay", flag: "🇺🇾", verified: false, agentId: "ag5" },
];
