import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { Image, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Negotiation, ProposalOffer, TermKey, fmtDate, money, remaining, termText } from "../proposal";
import { COLORS, RADIUS, SHADOW } from "../theme";
import Text from "./AppText";
import Crest from "./Crest";
import VerifiedBadge from "./VerifiedBadge";

type Icon = ComponentProps<typeof Ionicons>["name"];
type TermStatus = "fixed" | "agreed" | "open" | null;

type Props = {
  offer: ProposalOffer;
  senderName: string;
  senderVerified?: boolean;
  status: "OPEN" | "ACCEPTED" | "REJECTED" | "EXPIRED";
  expiresAt?: string | null;
  negotiation?: Negotiation | null;
};

// La tarjeta de la propuesta tal como la ve el jugador en la web: club, tipo y cada condición,
// con lo que cambió en una contraoferta y si está fija, acordada o en discusión.
export default function ProposalCard({ offer, senderName, senderVerified, status, expiresAt, negotiation }: Props) {
  const { t } = useTranslation();
  const prev = negotiation?.previous ?? null;
  const st = (...keys: TermKey[]): TermStatus => {
    if (!negotiation || status !== "OPEN") return null;
    if (keys.some((k) => negotiation.counters > 0 && negotiation.changed?.includes(k))) return "open";
    if (keys.every((k) => negotiation.fixed?.includes(k))) return "fixed";
    if (keys.every((k) => negotiation.agreed?.includes(k))) return "agreed";
    if (keys.some((k) => negotiation.fixed?.includes(k))) return "fixed";
    return null;
  };
  const was = (k: TermKey) =>
    prev && termText(prev, k, t) !== termText(offer, k, t) ? t("mp.counterWas", { value: termText(prev, k, t) }) : undefined;
  const has = (v: unknown) => v !== null && v !== undefined;
  const dates = [
    offer.duration,
    offer.startDate && t("mp.startOn", { date: fmtDate(offer.startDate) }),
    offer.endDate && t("mp.endsOn", { date: fmtDate(offer.endDate) }),
  ]
    .filter(Boolean)
    .join(" · ");
  const left = status === "OPEN" ? remaining(expiresAt, t) : "";

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Crest name={offer.organization.name} logo={offer.organization.logoUrl ?? null} size={48} />
        <View style={styles.flex}>
          <Text style={styles.org} numberOfLines={1}>
            {offer.organization.name}
          </Text>
          {offer.league && (
            <View style={styles.leagueRow}>
              {!!offer.league.logoUrl && <Image source={{ uri: offer.league.logoUrl }} style={styles.leagueLogo} />}
              <Text style={styles.league} numberOfLines={1}>
                {offer.league.name}
              </Text>
            </View>
          )}
        </View>
        <Text style={styles.type}>{t(`mp.type${offer.type}`)}</Text>
      </View>

      {(offer.salaryAmount !== null || was("salary")) && (
        <View style={styles.salaryBox}>
          <View style={styles.labelRow}>
            <Text style={styles.salaryLabel}>{t("mp.cardSalary")}</Text>
            <StatusChip status={st("salary")} />
          </View>
          <Text style={styles.salary}>
            {offer.salaryAmount === null ? t("mp.counterNone") : `${money(offer.salaryAmount, offer.salaryCurrency)} `}
            {offer.salaryAmount !== null && <Text style={styles.salaryPeriod}>{t(`mp.period${offer.salaryPeriod || "MONTH"}`)}</Text>}
          </Text>
          {!!was("salary") && <Text style={styles.was}>{was("salary")}</Text>}
        </View>
      )}

      <View style={styles.rows}>
        {!!offer.position && <Row icon="football-outline" label={t("mp.cardPosition")} value={offer.position} />}
        {!!offer.bonuses && <Row icon="trophy-outline" label={t("mp.cardBonuses")} value={offer.bonuses} was={was("bonuses")} status={st("bonuses")} />}
        {(has(offer.housing) || was("housing")) && <Row icon="bed-outline" label={t("mp.cardHousing")} value={termText(offer, "housing", t)} was={was("housing")} status={st("housing")} />}
        {(has(offer.flights) || was("flights")) && <Row icon="airplane-outline" label={t("mp.cardFlights")} value={termText(offer, "flights", t)} was={was("flights")} status={st("flights")} />}
        {(has(offer.perDiem) || was("perDiem")) && <Row icon="restaurant-outline" label={t("mp.cardPerDiem")} value={termText(offer, "perDiem", t)} was={was("perDiem")} status={st("perDiem")} />}
        {(has(offer.car) || was("car")) && <Row icon="car-outline" label={t("mp.cardCar")} value={termText(offer, "car", t)} was={was("car")} status={st("car")} />}
        {(has(offer.gym) || was("gym")) && <Row icon="barbell-outline" label={t("mp.cardGym")} value={termText(offer, "gym", t)} was={was("gym")} status={st("gym")} />}
        {!!dates && (
          <Row
            icon="calendar-outline"
            label={offer.endDate ? t("mp.cardDates") : t("mp.cardDuration")}
            value={dates}
            status={offer.type === "TRIAL" ? st("startDate", "endDate") : st("duration", "startDate")}
          />
        )}
        {offer.type === "TRIAL" && !!offer.afterTrial && (
          <Row icon="ribbon-outline" label={t("mp.termAfterTrial")} value={termText(offer, "afterTrial", t)} was={was("afterTrial")} status={st("afterTrial")} />
        )}
        {offer.type === "TRIAL" && !!offer.logistics && (
          <Row
            icon="map-outline"
            label={t("mp.termLogistics")}
            value={[
              termText(offer, "logistics", t),
              offer.logistics.documents?.length ? `${t("mp.logDocsToBring")}: ${offer.logistics.documents.map((d) => t(`mp.doc${d}`)).join(", ")}` : "",
            ]
              .filter(Boolean)
              .join("\n")}
            status={st("logistics")}
          />
        )}
        {!!offer.requirements && <Row icon="list-outline" label={t("mp.cardRequirements")} value={offer.requirements} />}
      </View>

      <View style={styles.foot}>
        <Text style={styles.small} numberOfLines={1}>
          {t("mp.sentBy")} <Text style={styles.bold}>{senderName}</Text>
        </Text>
        {senderVerified && <VerifiedBadge size={14} />}
        <View style={styles.flex} />
        {status === "EXPIRED" && <Text style={styles.expired}>{t("mp.expiredNoReply")}</Text>}
      </View>
    </View>
  );
}

// Cada condición puede estar fija (no se negocia), acordada o en discusión.
function StatusChip({ status }: { status?: TermStatus }) {
  const { t } = useTranslation();
  if (!status) return null;
  return (
    <Text style={[styles.chip, status === "agreed" ? styles.chipAgreed : status === "open" ? styles.chipOpen : styles.chipFixed]}>
      {t(status === "fixed" ? "mp.termFixed" : status === "agreed" ? "mp.termAgreed" : "mp.termOpen")}
    </Text>
  );
}

function Row({ icon, label, value, was, status }: { icon: Icon; label: string; value: string; was?: string; status?: TermStatus }) {
  return (
    <View style={[styles.row, !!was && styles.rowChanged]}>
      <Ionicons name={icon} size={18} color={COLORS.muted} style={{ marginTop: 1 }} />
      <View style={styles.flex}>
        <View style={styles.labelRow}>
          <Text style={styles.label}>{label}</Text>
          <StatusChip status={status} />
        </View>
        <Text style={styles.value}>{value}</Text>
        {!!was && <Text style={styles.was}>{was}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderRadius: RADIUS.lg, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, padding: 16 },
  salaryBox: { marginTop: 12, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  salaryLabel: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark },
  salary: { fontSize: 22, fontWeight: "800", color: COLORS.ink, marginTop: 2 },
  salaryPeriod: { fontSize: 14, fontWeight: "600", color: COLORS.muted },
  head: { flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider },
  org: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  leagueRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  leagueLogo: { width: 14, height: 14 },
  league: { fontSize: 12, color: COLORS.muted },
  type: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark, backgroundColor: COLORS.primarySoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, overflow: "hidden" },
  rows: { paddingTop: 6 },
  row: { flexDirection: "row", gap: 12, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider },
  rowChanged: { backgroundColor: "#FFFBEB", marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 10 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  label: { fontSize: 12, color: COLORS.muted },
  chip: { fontSize: 10, fontWeight: "700", paddingHorizontal: 6, paddingVertical: 1, borderRadius: RADIUS.pill, overflow: "hidden" },
  chipAgreed: { color: COLORS.primaryDark, backgroundColor: COLORS.primarySoft },
  chipOpen: { color: "#B45309", backgroundColor: "#FEF3C7" },
  chipFixed: { color: COLORS.muted, backgroundColor: COLORS.divider },
  value: { fontSize: 15, fontWeight: "600", color: COLORS.ink, lineHeight: 21, marginTop: 1 },
  was: { fontSize: 12, color: "#B45309", textDecorationLine: "line-through", marginTop: 1 },
  foot: { flexDirection: "row", alignItems: "center", gap: 5, paddingTop: 10, marginTop: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.divider },
  small: { fontSize: 12, color: COLORS.muted, flexShrink: 1 },
  bold: { fontWeight: "700", color: COLORS.ink },
  expires: { fontSize: 12, fontWeight: "600", color: "#B45309" },
  expired: { fontSize: 12, fontWeight: "600", color: COLORS.muted },
});
