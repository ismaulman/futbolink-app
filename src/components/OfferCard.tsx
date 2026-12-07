import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Offer } from "../data";
import { tc } from "../i18n";
import { timeAgo } from "../i18n/format";
import { COLORS, RADIUS, SHADOW } from "../theme";
import PressableScale from "../ui/PressableScale";
import Text from "./AppText";
import Crest from "./Crest";

type Props = {
  offer: Offer;
  applied: boolean;
  onOpen: () => void;
  onApply: () => void;
  saved: boolean;
  onToggleSave: () => void;
  why?: string; // "Por qué te la mostramos"
};

const EXTRA_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  Alojamiento: "home",
  Vuelos: "airplane",
  Transporte: "bus",
  Auto: "car",
  Gimnasio: "barbell",
  Viáticos: "cash",
  Comida: "restaurant",
  "Premios por rendimiento": "trophy",
};

// Tarjeta de oferta: escudo del club, puesto, sueldo destacado y beneficios con íconos.
export default function OfferCard({ offer, applied, onOpen, onApply, saved, onToggleSave, why }: Props) {
  const { t } = useTranslation();
  return (
    <PressableScale onPress={onOpen} scaleTo={0.98} style={styles.card}>
      <View style={styles.top}>
        <Crest name={offer.club} size={48} />
        <View style={styles.flex}>
          <Text style={styles.title} numberOfLines={2}>
            {offer.title}
          </Text>
          <Text style={styles.club} numberOfLines={1}>
            {offer.club} · {offer.league}
          </Text>
        </View>
        <Pressable onPress={onToggleSave} hitSlop={10} accessibilityLabel={saved ? t("offer.unsave") : t("offer.save")}>
          <Ionicons name={saved ? "bookmark" : "bookmark-outline"} size={22} color={saved ? COLORS.primary : COLORS.subtle} />
        </Pressable>
      </View>

      <View style={styles.pills}>
        <Text style={[styles.pill, styles.salary]}>{offer.salary}</Text>
        <Text style={styles.pill}>
          {offer.flag} {tc(offer.country)}
        </Text>
        <Text style={styles.pill}>{tc(offer.category)}</Text>
      </View>

      {offer.extras.length > 0 && (
        <View style={styles.extras}>
          {offer.extras.slice(0, 5).map((x) => (
            <View key={x} style={styles.extra}>
              <Ionicons name={EXTRA_ICON[x] ?? "checkmark"} size={13} color={COLORS.primaryDark} />
              <Text style={styles.extraText}>{tc(x)}</Text>
            </View>
          ))}
        </View>
      )}

      {!!why && (
        <View style={styles.whyRow}>
          <Ionicons name="sparkles" size={13} color={COLORS.primaryDark} />
          <Text style={styles.why}>{why}</Text>
        </View>
      )}

      <View style={styles.footer}>
        <Text style={styles.posted}>{timeAgo(t, offer.postedHoursAgo)}</Text>
        {applied ? (
          <View style={styles.appliedRow}>
            <Ionicons name="checkmark-circle" size={16} color={COLORS.primary} />
            <Text style={styles.appliedText}>{t("offer.applied")}</Text>
          </View>
        ) : (
          <PressableScale onPress={onApply} feel="press" style={styles.applyBtn}>
            <Text style={styles.applyText}>{t("offer.applyNow")}</Text>
          </PressableScale>
        )}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    ...SHADOW.card,
  },
  top: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  title: { fontSize: 17, fontWeight: "600", color: COLORS.ink, lineHeight: 22 },
  club: { fontSize: 14, color: COLORS.muted, marginTop: 2 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 },
  pill: {
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.ink,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    overflow: "hidden",
  },
  salary: { backgroundColor: COLORS.primarySoft, color: COLORS.primaryDark, fontWeight: "700" },
  extras: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 },
  extra: { flexDirection: "row", alignItems: "center", gap: 4 },
  extraText: { fontSize: 12, color: COLORS.muted },
  whyRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 10 },
  why: { fontSize: 12, fontWeight: "500", color: COLORS.primaryDark, flexShrink: 1 },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
  },
  posted: { fontSize: 12, color: COLORS.subtle },
  appliedRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  appliedText: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  applyBtn: { height: 38, paddingHorizontal: 18, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  applyText: { fontSize: 14, fontWeight: "600", color: COLORS.white },
});
