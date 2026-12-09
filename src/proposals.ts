// Propuestas que envió un ofertante (forma alineada con /messages/proposals/mine de la web).
// Datos de ejemplo hasta conectar la API real.

export type ProposalStage = "SENT" | "NEGOTIATING" | "AGREED" | "TRIAL" | "SIGNED" | "CLOSED";
export const PROPOSAL_STAGES: ProposalStage[] = ["SENT", "NEGOTIATING", "AGREED", "TRIAL", "SIGNED", "CLOSED"];

// Condiciones que se negocian por separado (proposalTerms.ts de la web).
export type TermKey =
  | "salary"
  | "bonuses"
  | "housing"
  | "flights"
  | "perDiem"
  | "car"
  | "gym"
  | "duration"
  | "startDate"
  | "endDate"
  | "afterTrial"
  | "logistics";

export type ProposalType = "TRIAL" | "CONTRACT";

export function termsFor(type: ProposalType): TermKey[] {
  return type === "TRIAL"
    ? ["startDate", "endDate", "housing", "flights", "perDiem", "car", "gym", "afterTrial", "logistics"]
    : ["salary", "bonuses", "housing", "flights", "perDiem", "car", "gym", "duration", "startDate"];
}

// Valor de cada condición: texto libre, o sí/no para los beneficios.
export type TermValue = string | boolean | null;

export type SentProposal = {
  id: string;
  threadId?: string; // hilo de Mensajes donde se negocia, si existe en la app
  playerId: string;
  playerName: string;
  playerImg?: string | null;
  position: string;
  agencyName?: string; // si el jugador está representado
  type: ProposalType;
  orgName: string;
  stage: ProposalStage;
  status: "OPEN" | "ACCEPTED" | "REJECTED" | "EXPIRED";
  turn: "RECIPIENT" | "SENDER"; // SENDER: me toca responder a mí
  counters: number; // contraofertas hechas
  changed: TermKey[]; // lo que el jugador pidió cambiar
  trialOver?: boolean;
  batchId?: string; // la misma propuesta enviada a varios jugadores
  daysAgo: number;
  terms: Partial<Record<TermKey, TermValue>>;
};

const CONTRACT_BASE: Partial<Record<TermKey, TermValue>> = {
  salary: "€900 / mes",
  bonuses: "€50 por gol",
  housing: true,
  flights: true,
  perDiem: false,
  car: false,
  gym: true,
  duration: "1 temporada",
  startDate: "15/01/2027",
};

export const INITIAL_SENT_PROPOSALS: SentProposal[] = [
  {
    id: "pr1",
    playerId: "p1",
    playerName: "Lucas Fernández",
    position: "Delantero Centro",
    type: "CONTRACT",
    orgName: "ASD Bari Nord",
    stage: "NEGOTIATING",
    status: "OPEN",
    turn: "SENDER",
    counters: 1,
    changed: ["salary", "car"],
    batchId: "b1",
    daysAgo: 1,
    terms: { ...CONTRACT_BASE, salary: "€1.200 / mes", car: true },
  },
  {
    id: "pr2",
    playerId: "p5",
    playerName: "Tomás Peralta",
    position: "Delantero Centro",
    agencyName: "Sports Link",
    type: "CONTRACT",
    orgName: "ASD Bari Nord",
    stage: "SENT",
    status: "OPEN",
    turn: "RECIPIENT",
    counters: 0,
    changed: [],
    batchId: "b1",
    daysAgo: 2,
    terms: CONTRACT_BASE,
  },
  {
    id: "pr3",
    playerId: "p2",
    playerName: "Matteo Rossi",
    position: "Delantero Centro",
    type: "CONTRACT",
    orgName: "ASD Bari Nord",
    stage: "AGREED",
    status: "ACCEPTED",
    turn: "RECIPIENT",
    counters: 1,
    changed: ["housing"],
    batchId: "b1",
    daysAgo: 3,
    terms: CONTRACT_BASE,
  },
  {
    id: "pr4",
    playerId: "p3",
    playerName: "Diego Ramírez",
    position: "Mediocampista Central",
    type: "TRIAL",
    orgName: "ASD Bari Nord",
    stage: "TRIAL",
    status: "ACCEPTED",
    turn: "RECIPIENT",
    counters: 0,
    changed: [],
    trialOver: true,
    daysAgo: 6,
    terms: {
      startDate: "01/12/2026",
      endDate: "05/12/2026",
      housing: true,
      flights: false,
      perDiem: true,
      car: false,
      gym: true,
      afterTrial: "Contrato de 1 temporada",
      logistics: "Viaje a cargo del jugador; estadía a cargo del club",
    },
  },
  {
    id: "pr5",
    playerId: "p4",
    playerName: "Andrei Popescu",
    position: "Defensor Central",
    type: "CONTRACT",
    orgName: "ASD Bari Nord",
    stage: "SIGNED",
    status: "ACCEPTED",
    turn: "RECIPIENT",
    counters: 0,
    changed: [],
    daysAgo: 20,
    terms: CONTRACT_BASE,
  },
  {
    id: "pr6",
    playerId: "p6",
    playerName: "Gabriele Conti",
    position: "Lateral Izquierdo",
    type: "TRIAL",
    orgName: "ASD Bari Nord",
    stage: "CLOSED",
    status: "REJECTED",
    turn: "RECIPIENT",
    counters: 0,
    changed: [],
    daysAgo: 30,
    terms: { startDate: "10/11/2026", endDate: "14/11/2026", housing: true },
  },
];
