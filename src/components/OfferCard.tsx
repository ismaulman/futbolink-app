import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import { Offer } from "../data";
import { tc } from "../i18n";
import { timeAgo } from "../i18n/format";
import { COLORS, RADIUS, SHADOW } from "../theme";
import PressableScale from "../ui/PressableScale";
import Text from "./AppText";
import Flag from "./Flag";

type Props = {
  offer: Offer;
  applied: boolean;
  onOpen: () => void;
  onApply: () => void;
  saved: boolean;
  onToggleSave: () => void;
  why?: string;
};

// Sello dorado de oferta destacada, como en la web.
export function FeaturedSeal({ size = 18 }: { size?: number }) {
  return <Ionicons name="checkmark-circle" size={size} color="#F2B01E" />;
}

// Guardar con un pequeño "pop" y un anillo, como el botón de la web.
export function SaveButton({ saved, onPress, size = 38 }: { saved: boolean; onPress: () => void; size?: number }) {
  const scale = useSharedValue(1);
  const ring = useSharedValue(0);
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: 1 - ring.value, transform: [{ scale: 0.6 + ring.value * 0.8 }] }));
  return (
    <Pressable
      onPress={() => {
        if (!saved) {
          scale.value = withSequence(withSpring(1.35, { damping: 6, stiffness: 400 }), withSpring(1));
          ring.value = 0;
          ring.value = withTiming(1, { duration: 450 });
        }
        onPress();
      }}
      hitSlop={8}
      style={[styles.saveBtn, { width: size, height: size, borderRadius: size / 2 }]}
    >
      <Animated.View pointerEvents="none" style={[styles.ring, { borderRadius: size / 2 }, ringStyle]} />
      <Animated.View style={iconStyle}>
        <Ionicons name={saved ? "bookmark" : "bookmark-outline"} size={size * 0.5} color={saved ? COLORS.primary : COLORS.ink} />
      </Animated.View>
    </Pressable>
  );
}

// Tarjeta de oferta como la del Mercado de la web: logo, título (con sello si es
// destacada), país con bandera, lugar · categoría · salario, guardar y aplicar.
export default function OfferCard({ offer, applied, onOpen, onApply, saved, onToggleSave }: Props) {
  const { t } = useTranslation();
  const [broken, setBroken] = useState(false);
  const rest = [offer.region, tc(offer.category)].filter(Boolean).join(" · ");
  const initials = offer.title
    .replace(/[^\p{L}\s]/gu, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <PressableScale onPress={onOpen} scaleTo={0.98} style={styles.card}>
      <View style={styles.top}>
        {offer.logo && !broken ? (
          <Image source={{ uri: offer.logo }} style={styles.logo} resizeMode="contain" onError={() => setBroken(true)} />
        ) : (
          <View style={styles.fallback}>
            <Text style={styles.fallbackText}>{initials || "F"}</Text>
          </View>
        )}
        <View style={styles.flex}>
          <View style={styles.titleRow}>
            {offer.featured && <FeaturedSeal />}
            <Text style={styles.title} numberOfLines={2}>
              {offer.title}
            </Text>
          </View>
          {!!offer.country && (
            <View style={styles.countryRow}>
              <Flag country={offer.country} size={15} />
              <Text style={styles.country}>{tc(offer.country)}</Text>
            </View>
          )}
          {!!rest && (
            <Text style={styles.meta} numberOfLines={1}>
              {rest}
            </Text>
          )}
        </View>
        <SaveButton saved={saved} onPress={onToggleSave} />
      </View>

      <View style={styles.bottom}>
        <View style={styles.flex}>
          <Text style={styles.salary} numberOfLines={1}>
            {offer.salary || t("api.salaryOpen")}
          </Text>
          <Text style={styles.posted}>{timeAgo(t, offer.postedHoursAgo)}</Text>
        </View>
        {applied ? (
          <View style={styles.appliedRow}>
            <Ionicons name="checkmark-circle" size={17} color={COLORS.primary} />
            <Text style={styles.appliedText}>{t("offer.applied")}</Text>
          </View>
        ) : (
          <PressableScale onPress={onApply} feel="press" style={styles.applyBtn}>
            <Ionicons name="paper-plane-outline" size={15} color={COLORS.white} />
            <Text style={styles.applyText}>{t("offer.applyShort")}</Text>
          </PressableScale>
        )}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { backgroundColor: COLORS.white, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, padding: 14, ...SHADOW.card },
  top: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  logo: { width: 60, height: 60 },
  fallback: { width: 56, height: 56, borderRadius: 14, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  fallbackText: { fontSize: 17, fontWeight: "800", color: COLORS.primaryDark },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 5 },
  title: { flex: 1, fontSize: 16, lineHeight: 21, fontWeight: "700", color: COLORS.ink },
  countryRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 5 },
  country: { fontSize: 13, fontWeight: "500", color: COLORS.muted },
  meta: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  saveBtn: { alignItems: "center", justifyContent: "center", backgroundColor: COLORS.surface },
  ring: { ...StyleSheet.absoluteFill, borderWidth: 2, borderColor: COLORS.primary },
  bottom: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  salary: { fontSize: 16, fontWeight: "700", color: COLORS.primaryDark },
  posted: { fontSize: 12, color: COLORS.subtle, marginTop: 1 },
  applyBtn: { flexDirection: "row", alignItems: "center", gap: 6, height: 40, paddingHorizontal: 16, borderRadius: RADIUS.sm, backgroundColor: COLORS.primary },
  applyText: { fontSize: 14, fontWeight: "700", color: COLORS.white },
  appliedRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  appliedText: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
});
