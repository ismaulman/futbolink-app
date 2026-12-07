// Invitaciones (referidos) y resúmenes "Tu mes" / "Tu año".
// Formas alineadas con /referrals/me y /year-in-review de la web; datos de ejemplo.

// ---------- Invitar amigos
export type ReferralStatus = "REGISTERED" | "CONVERTED" | "REWARD_PENDING" | "REWARDED";

export type Referrals = {
  code: string;
  totals: { invited: number; subscribed: number; freeMonths: number };
  items: { name: string; status: ReferralStatus; daysAgo: number }[];
};

export const MY_REFERRALS: Referrals = {
  code: "LUCAS24",
  totals: { invited: 3, subscribed: 1, freeMonths: 1 },
  items: [
    { name: "Martín Sosa", status: "REWARDED", daysAgo: 12 },
    { name: "Federico Ruiz", status: "REGISTERED", daysAgo: 4 },
    { name: "Nicolás Paz", status: "REGISTERED", daysAgo: 1 },
  ],
};

export const referralLink = (code: string) => `https://www.futbolink.net/?ref=${code}`;

// ---------- Tu mes / Tu año
export type PlayerNumbers = {
  visits: number;
  impressions: number;
  recruiterViewers: number;
  topCountries: string[];
  interest: number;
  proposals: number;
  applications: number;
  topPercent: number | null;
  bestMonth?: { month: number; visits: number }; // solo en el año (1-12)
};

export type RecruiterNumbers = {
  offers: number;
  candidates: number;
  proposalsSent: number;
  profilesViewed: number;
  signings: number;
};

export type Review = { player?: PlayerNumbers; recruiter?: RecruiterNumbers };

export const MONTH_REVIEW: { player: PlayerNumbers; recruiter: RecruiterNumbers } = {
  player: {
    visits: 86,
    impressions: 412,
    recruiterViewers: 9,
    topCountries: ["Italia", "España", "Argentina"],
    interest: 4,
    proposals: 2,
    applications: 3,
    topPercent: 15,
  },
  recruiter: { offers: 2, candidates: 37, proposalsSent: 6, profilesViewed: 140, signings: 1 },
};

export const YEAR_REVIEW: { player: PlayerNumbers; recruiter: RecruiterNumbers } = {
  player: {
    visits: 1284,
    impressions: 3950,
    recruiterViewers: 41,
    topCountries: ["Italia", "España", "Portugal"],
    interest: 23,
    proposals: 7,
    applications: 18,
    topPercent: 8,
    bestMonth: { month: 10, visits: 214 },
  },
  recruiter: { offers: 11, candidates: 268, proposalsSent: 34, profilesViewed: 1520, signings: 4 },
};

// Lo que se movió en toda la plataforma en el año.
export const PLATFORM_YEAR = { offers: 4820, proposals: 12650, signings: 610 };
