import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Offer } from "../data";
import { tc } from "../i18n";
import { timeAgo } from "../i18n/format";
import { COLORS, RADIUS, SHADOW } from "../theme";
import PressableScale from "../ui/PressableScale";
import Text from "./AppText";

type Props = {
  offer: Offer;
  applied: boolean;
  onOpen: () => void;
  onApply: () => void;
  saved: boolean;
  onToggleSave: () => void;
  why?: string; // "Por qué te la mostramos"
};

// Tarjeta de oferta igual a la de la web (cardOffer): imagen/logo, país y categoría,
// título, posición, datos (contrato, edad, pasaporte UE, tipo), salario y botones.
export default function OfferCard({ offer, applied, onOpen, onApply, saved, onToggleSave, why }: Props) {
  const { t } = useTranslation();
  const [broken, setBroken] = useState(false);
  const dash = "—";
  const age =
    offer.minAge && offer.maxAge
      ? t("offer.ageRange", { min: offer.minAge, max: offer.maxAge })
      : offer.minAge
        ? t("offer.ageFrom", { min: offer.minAge })
        : offer.maxAge
          ? t("offer.ageTo", { max: offer.maxAge })
          : dash;
  const position = offer.positions.map((p) => tc(p)).join(", ");

  return (
    <PressableScale onPress={onOpen} scaleTo={0.98} style={styles.card}>
      {/* Imagen */}
      <View style={styles.media}>
        {offer.logo && !broken ? (
          <Image source={{ uri: offer.logo }} style={styles.mediaImg} resizeMode="contain" onError={() => setBroken(true)} />
        ) : (
          <View style={styles.fallback}>
            <Text style={styles.fallbackText}>F</Text>
          </View>
        )}
        <Text style={styles.badge}>{offer.type === "staff" ? t("offer.badgeStaff") : t("offer.badge")}</Text>
        <Pressable onPress={onToggleSave} hitSlop={10} style={styles.save} accessibilityLabel={saved ? t("offer.unsave") : t("offer.save")}>
          <Ionicons name={saved ? "bookmark" : "bookmark-outline"} size={19} color={saved ? COLORS.primary : COLORS.ink} />
        </Pressable>
      </View>

      <View style={styles.body}>
        {/* País + categoría */}
        <View style={styles.metaRow}>
          {!!offer.country && (
            <Text style={styles.country}>
              {offer.flag} {tc(offer.country)}
            </Text>
          )}
          {!!offer.category && (
            <>
              <Text style={styles.dot}>•</Text>
              <Text style={styles.category}>{tc(offer.category).toUpperCase()}</Text>
            </>
          )}
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {offer.title}
        </Text>
        {!!position && (
          <Text style={styles.position} numberOfLines={1}>
            {position}
          </Text>
        )}

        {/* Datos */}
        <View style={styles.grid}>
          <Cell label={t("offer.contractDuration")} value={offer.contractDuration || dash} />
          <Cell label={t("offer.age")} value={age} />
          <Cell label={t("offer.euPassport")} value={offer.euPassport ? tc(offer.euPassport) : dash} accent={offer.euPassport === "Si"} />
          <Cell label={t("offer.contract")} value={offer.contractTypes || dash} />
        </View>

        {!!why && (
          <View style={styles.whyRow}>
            <Ionicons name="sparkles" size={13} color={COLORS.primaryDark} />
            <Text style={styles.why}>{why}</Text>
          </View>
        )}

        {/* Salario + botones */}
        <View style={styles.bottom}>
          <View style={styles.flex}>
            <Text style={styles.salaryLabel}>{t("offer.salary").toUpperCase()}</Text>
            <Text style={styles.salary} numberOfLines={1}>
              {offer.salary || t("offer.consult")}
            </Text>
          </View>
          {applied ? (
            <View style={styles.appliedRow}>
              <Ionicons name="checkmark-circle" size={16} color={COLORS.primary} />
              <Text style={styles.appliedText}>{t("offer.applied")}</Text>
            </View>
          ) : (
            <PressableScale onPress={onApply} feel="press" style={styles.applyBtn}>
              <Text style={styles.applyText}>{t("offer.applyShort")}</Text>
            </PressableScale>
          )}
        </View>
        <Text style={styles.posted}>{timeAgo(t, offer.postedHoursAgo)}</Text>
      </View>
    </PressableScale>
  );
}

function Cell({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={styles.cell}>
      <Text style={styles.cellLabel}>{label}</Text>
      <Text style={[styles.cellValue, accent && styles.cellAccent]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { backgroundColor: COLORS.white, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden", ...SHADOW.card },
  media: { height: 150, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  mediaImg: { width: "100%", height: "100%", padding: 18 },
  fallback: { width: 64, height: 64, borderRadius: 16, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  fallbackText: { fontSize: 24, fontWeight: "700", color: COLORS.primaryDark },
  badge: { position: "absolute", left: 12, top: 12, backgroundColor: COLORS.primary, color: COLORS.white, fontSize: 10, fontWeight: "700", letterSpacing: 0.6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, overflow: "hidden" },
  save: { position: "absolute", right: 10, top: 10, width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center", ...SHADOW.card },
  body: { padding: 16 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 6 },
  country: { fontSize: 12, fontWeight: "500", color: COLORS.muted },
  dot: { fontSize: 12, color: COLORS.border },
  category: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark, letterSpacing: 0.5 },
  title: { fontSize: 17, lineHeight: 23, fontWeight: "700", color: COLORS.ink },
  position: { fontSize: 14, fontWeight: "500", color: COLORS.muted, marginTop: 3 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 14, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.border, rowGap: 8 },
  cell: { width: "50%", paddingRight: 8 },
  cellLabel: { fontSize: 11, color: COLORS.subtle },
  cellValue: { fontSize: 13, fontWeight: "600", color: COLORS.ink, marginTop: 1 },
  cellAccent: { color: COLORS.primaryDark },
  whyRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  why: { flex: 1, fontSize: 12, color: COLORS.primaryDark },
  bottom: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14 },
  salaryLabel: { fontSize: 10, fontWeight: "600", color: COLORS.subtle, letterSpacing: 0.6 },
  salary: { fontSize: 18, fontWeight: "700", color: COLORS.primaryDark, marginTop: 1 },
  applyBtn: { height: 40, paddingHorizontal: 20, borderRadius: RADIUS.sm, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  applyText: { fontSize: 14, fontWeight: "700", color: COLORS.white },
  appliedRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  appliedText: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  posted: { fontSize: 11, color: COLORS.subtle, textAlign: "right", marginTop: 10 },
});
