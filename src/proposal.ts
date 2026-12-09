// Propuestas que llegan por Mensajes (espejo de components/Messages/proposalTerms.ts de la web).

export type PaidBy = "CLUB" | "PLAYER" | "SHARED";
export type AfterTrial = {
  salaryAmount: number | null;
  salaryCurrency: string | null;
  salaryPeriod: string | null;
  duration: string;
  housing: boolean | null;
  flights: boolean | null;
  perDiem: boolean | null;
  bonuses: string;
};
export type TrialLogistics = {
  travelPaidBy: PaidBy | null;
  stayPaidBy: PaidBy | null;
  meetingPoint: string;
  documents: string[];
};
export type ProposalOffer = {
  type: "TRIAL" | "CONTRACT" | "SEASON";
  organization: { id?: string; name: string; logoUrl?: string };
  league: { id?: string; name: string; logoUrl?: string } | null;
  position?: string;
  salaryAmount: number | null;
  salaryCurrency: string | null;
  salaryPeriod: string | null;
  bonuses: string;
  housing: boolean | null;
  flights?: boolean | null;
  perDiem?: boolean | null;
  car?: boolean | null;
  gym?: boolean | null;
  duration: string;
  startDate: string | null;
  endDate?: string | null;
  requirements: string;
  afterTrial?: AfterTrial | null;
  logistics?: TrialLogistics | null;
  checklist?: Record<string, { sender: boolean; recipient: boolean }> | null; // prueba aceptada: papeles listos
};

// Después de aceptar: ¿se concretó el fichaje? (lo confirman las dos partes)
export type Signing = {
  stage: "TALKS" | "WAITING" | "SIGNED" | "FELL_THROUGH" | "DISPUTED";
  mine: "YES" | "NO" | null;
  other: "YES" | "NO" | null;
  canAnswer: boolean;
  signedAt: string | null;
  publish: { mine: boolean | null; other: boolean | null };
  canAddTrajectory?: boolean;
  trajectoryAdded?: boolean;
};

export const TERM_KEYS = [
  "salary",
  "bonuses",
  "housing",
  "flights",
  "perDiem",
  "car",
  "gym",
  "duration",
  "startDate",
  "endDate",
  "afterTrial",
  "logistics",
] as const;
export type TermKey = (typeof TERM_KEYS)[number];

export type Negotiation = {
  turn: "RECIPIENT" | "SENDER";
  counters: number;
  canAct: boolean;
  canCounter: boolean;
  previous: ProposalOffer | null;
  fixed?: TermKey[];
  agreed?: TermKey[];
  changed?: TermKey[];
  openTerms?: TermKey[];
};

export function termsFor(type: ProposalOffer["type"]): TermKey[] {
  return type === "TRIAL"
    ? ["startDate", "endDate", "housing", "flights", "perDiem", "car", "gym", "afterTrial", "logistics"]
    : ["salary", "bonuses", "housing", "flights", "perDiem", "car", "gym", "duration", "startDate"];
}

export const TERM_LABEL_KEY: Record<TermKey, string> = {
  salary: "mp.cardSalary",
  bonuses: "mp.cardBonuses",
  housing: "mp.cardHousing",
  flights: "mp.cardFlights",
  perDiem: "mp.cardPerDiem",
  car: "mp.cardCar",
  gym: "mp.cardGym",
  duration: "mp.cardDuration",
  startDate: "mp.termStart",
  endDate: "mp.termEnd",
  afterTrial: "mp.termAfterTrial",
  logistics: "mp.termLogistics",
};

export const money = (amount: number, currency: string | null) => {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "EUR", maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${amount} ${currency ?? ""}`;
  }
};

type Tr = (k: string, o?: Record<string, unknown>) => string;
export const fmtDate = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString();

export function termValue(o: ProposalOffer, k: TermKey): string {
  switch (k) {
    case "salary":
      return o.salaryAmount === null ? "" : `${o.salaryAmount} ${o.salaryCurrency} ${o.salaryPeriod}`;
    case "bonuses":
      return o.bonuses || "";
    case "housing":
    case "flights":
    case "perDiem":
    case "car":
    case "gym":
      return String(o[k] ?? "");
    case "duration":
      return o.duration || "";
    case "startDate":
      return o.startDate || "";
    case "endDate":
      return o.endDate || "";
    case "afterTrial":
      return JSON.stringify(o.afterTrial ?? null);
    case "logistics":
      return JSON.stringify(o.logistics ?? null);
  }
}
export const termHasValue = (o: ProposalOffer, k: TermKey) => {
  const v = termValue(o, k);
  return v !== "" && v !== "null";
};

export function termText(o: ProposalOffer, k: TermKey, t: Tr): string {
  const none = t("mp.counterNone");
  const yn = (v: boolean | null | undefined) => (v === null || v === undefined ? none : v ? t("mp.housingYes") : t("mp.housingNo"));
  switch (k) {
    case "salary":
      return o.salaryAmount === null ? none : `${money(o.salaryAmount, o.salaryCurrency)} ${t(`mp.period${o.salaryPeriod || "MONTH"}`)}`;
    case "bonuses":
      return o.bonuses || none;
    case "housing":
    case "flights":
    case "perDiem":
    case "car":
    case "gym":
      return yn(o[k]);
    case "duration":
      return o.duration || none;
    case "startDate":
      return o.startDate ? fmtDate(o.startDate) : none;
    case "endDate":
      return o.endDate ? fmtDate(o.endDate) : none;
    case "afterTrial": {
      const a = o.afterTrial;
      if (!a) return none;
      return [
        a.salaryAmount !== null ? `${money(a.salaryAmount, a.salaryCurrency)} ${t(`mp.period${a.salaryPeriod || "MONTH"}`)}` : "",
        a.duration,
        a.housing ? t("mp.cardHousing") : "",
        a.flights ? t("mp.cardFlights") : "",
        a.perDiem ? t("mp.cardPerDiem") : "",
        a.bonuses,
      ]
        .filter(Boolean)
        .join(" · ");
    }
    case "logistics": {
      const l = o.logistics;
      if (!l) return none;
      return [
        l.travelPaidBy ? `${t("mp.logTravel")}: ${t(`mp.paidBy${l.travelPaidBy}`)}` : "",
        l.stayPaidBy ? `${t("mp.logStay")}: ${t(`mp.paidBy${l.stayPaidBy}`)}` : "",
        l.meetingPoint,
      ]
        .filter(Boolean)
        .join(" · ");
    }
  }
}

// Tiempo que queda para contestar.
export function remaining(iso: string | null | undefined, t: Tr) {
  if (!iso) return "";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return t("mp.timeExpired");
  const h = Math.floor(ms / 3600000);
  if (h >= 24) return `${Math.floor(h / 24)} ${t("mp.unitD")} ${h % 24} ${t("mp.unitH")}`;
  if (h >= 1) return `${h} ${t("mp.unitH")}`;
  return `${Math.max(1, Math.floor(ms / 60000))} ${t("mp.unitMin")}`;
}
