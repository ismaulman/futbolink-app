import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import { tc } from "../i18n";
import { COLORS, RADIUS, SHADOW } from "../theme";
import PressableScale from "../ui/PressableScale";
import { haptic } from "../ui/feedback";
import Text from "./AppText";

// Posiciones del catálogo de la web, ordenadas por línea, con sigla y lugar en la cancha (x, y en %).
type Zone = "gk" | "defense" | "midfield" | "attack";
const SPOTS: { name: string; abbr: string; zone: Zone; x: number; y: number }[] = [
  { name: "Portero", abbr: "POR", zone: "gk", x: 50, y: 92 },
  { name: "Lateral Izquierdo", abbr: "LI", zone: "defense", x: 14, y: 74 },
  { name: "Defensor Central Izquierdo", abbr: "DCI", zone: "defense", x: 37, y: 78 },
  { name: "Defensor Central Derecho", abbr: "DCD", zone: "defense", x: 63, y: 78 },
  { name: "Lateral Derecho", abbr: "LD", zone: "defense", x: 86, y: 74 },
  { name: "Mediocampista Defensivo", abbr: "MCD", zone: "midfield", x: 50, y: 62 },
  { name: "Mediocampista Izquierdo", abbr: "MI", zone: "midfield", x: 18, y: 48 },
  { name: "Mediocampista Central", abbr: "MC", zone: "midfield", x: 50, y: 48 },
  { name: "Mediocampista Derecho", abbr: "MD", zone: "midfield", x: 82, y: 48 },
  { name: "Mediocampista Ofensivo", abbr: "MCO", zone: "midfield", x: 50, y: 34 },
  { name: "Extremo Izquierdo", abbr: "EI", zone: "attack", x: 16, y: 20 },
  { name: "Delantero Centro", abbr: "DC", zone: "attack", x: 50, y: 12 },
  { name: "Extremo Derecho", abbr: "ED", zone: "attack", x: 84, y: 20 },
];
const ZONES: Zone[] = ["gk", "defense", "midfield", "attack"];
const ZONE_KEY: Record<Zone, string> = {
  gk: "field.zoneGk",
  defense: "field.zoneDefense",
  midfield: "field.zoneMidfield",
  attack: "field.zoneAttack",
};

export const abbrOf = (position: string) => SPOTS.find((s) => s.name === position)?.abbr ?? "";

type Props = {
  primary: string;
  secondary: string;
  onPrimary: (position: string) => void;
  onSecondary: (position: string) => void;
};

// Cancha mínima (vista desde arriba) con las posiciones elegidas.
export function MiniPitch({ primary, secondary, onPick }: { primary: string; secondary?: string; onPick?: (name: string) => void }) {
  return (
    <View style={styles.pitch}>
      <View style={styles.halfway} />
      <View style={styles.circle} />
      <View style={[styles.box, styles.boxTop]} />
      <View style={[styles.box, styles.boxBottom]} />
      {SPOTS.map((s) => {
        const isP = s.name === primary;
        const isS = s.name === secondary;
        return (
          <Pressable
            key={s.name}
            disabled={!onPick}
            onPress={() => onPick?.(s.name)}
            hitSlop={6}
            style={[styles.spot, { left: `${s.x}%`, top: `${s.y}%` }, isP && styles.spotP, isS && styles.spotS]}
          >
            <Text style={[styles.spotText, (isP || isS) && styles.spotTextOn]}>{s.abbr}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Elegir posición principal y secundaria: pestañas, cancha para ver dónde queda,
// y la lista por líneas con sigla (como en las fichas de los clubes).
export default function PositionField({ primary, secondary, onPrimary, onSecondary }: Props) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<"primary" | "secondary">(primary ? "secondary" : "primary");

  const pick = (name: string) => {
    haptic.select();
    if (mode === "primary") {
      onPrimary(name);
      if (secondary === name) onSecondary("");
      if (!secondary) setMode("secondary");
    } else {
      if (name === primary) return;
      onSecondary(secondary === name ? "" : name);
    }
  };

  return (
    <View>
      <View style={styles.segment}>
        {(["primary", "secondary"] as const).map((m) => {
          const on = mode === m;
          const value = m === "primary" ? primary : secondary;
          return (
            <Pressable key={m} onPress={() => setMode(m)} style={[styles.seg, on && styles.segOn]}>
              <Text style={[styles.segLabel, on && styles.segLabelOn]}>{t(m === "primary" ? "field.primary" : "field.secondary")}</Text>
              <Text style={[styles.segValue, !value && styles.segEmpty]} numberOfLines={1}>
                {value ? tc(value) : t("field.notChosen")}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <MiniPitch primary={primary} secondary={secondary} onPick={pick} />

      {ZONES.map((z) => (
        <View key={z} style={styles.group}>
          <Text style={styles.groupTitle}>{t(ZONE_KEY[z])}</Text>
          <View style={styles.groupCard}>
            {SPOTS.filter((s) => s.zone === z).map((s, i, arr) => {
              const isP = s.name === primary;
              const isS = s.name === secondary;
              const disabled = mode === "secondary" && isP;
              return (
                <PressableScale
                  key={s.name}
                  feel="none"
                  scaleTo={0.99}
                  disabled={disabled}
                  onPress={() => pick(s.name)}
                  style={[styles.row, i < arr.length - 1 && styles.divider, disabled && styles.rowOff]}
                >
                  <View style={[styles.abbr, isP && styles.abbrP, isS && styles.abbrS]}>
                    <Text style={[styles.abbrText, isP && styles.abbrTextOn, isS && styles.abbrTextS]}>{s.abbr}</Text>
                  </View>
                  <Text style={styles.rowText}>{tc(s.name)}</Text>
                  {(isP || isS) && (
                    <Animated.View entering={FadeIn.duration(150)} layout={LinearTransition}>
                      <Text style={isP ? styles.tagP : styles.tagS}>{t(isP ? "field.primary" : "field.secondary")}</Text>
                    </Animated.View>
                  )}
                  {!isP && !isS && <Ionicons name="ellipse-outline" size={20} color={COLORS.border} />}
                </PressableScale>
              );
            })}
          </View>
        </View>
      ))}

      {!!secondary && (
        <Pressable onPress={() => onSecondary("")} style={styles.clear} hitSlop={6}>
          <Text style={styles.clearText}>{t("field.clearSecondary")}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: "row", gap: 8, marginBottom: 14 },
  seg: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  segOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  segLabel: { fontSize: 12, fontWeight: "600", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.4 },
  segLabelOn: { color: COLORS.primaryDark },
  segValue: { fontSize: 15, fontWeight: "600", color: COLORS.ink, marginTop: 2 },
  segEmpty: { color: COLORS.subtle, fontWeight: "400" },
  pitch: {
    height: 220,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.pitch,
    overflow: "hidden",
    marginBottom: 8,
    ...SHADOW.card,
  },
  halfway: { position: "absolute", left: 0, right: 0, top: "50%", height: 1, backgroundColor: COLORS.pitchLine },
  circle: {
    position: "absolute",
    left: "50%",
    top: "50%",
    width: 56,
    height: 56,
    marginLeft: -28,
    marginTop: -28,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.pitchLine,
  },
  box: { position: "absolute", left: "28%", right: "28%", height: "14%", borderWidth: 1, borderColor: COLORS.pitchLine },
  boxTop: { top: -1 },
  boxBottom: { bottom: -1 },
  spot: {
    position: "absolute",
    width: 34,
    height: 22,
    marginLeft: -17,
    marginTop: -11,
    borderRadius: 11,
    backgroundColor: COLORS.pitchSpot,
    alignItems: "center",
    justifyContent: "center",
  },
  spotP: { backgroundColor: COLORS.white },
  spotS: { backgroundColor: COLORS.primaryBorder },
  spotText: { fontSize: 10, fontWeight: "700", color: COLORS.white },
  spotTextOn: { color: COLORS.brand },
  group: { marginTop: 16 },
  groupTitle: { fontSize: 12, fontWeight: "600", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 8, marginLeft: 2 },
  groupCard: { borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden", backgroundColor: COLORS.white },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: COLORS.white },
  rowOff: { opacity: 0.4 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  abbr: { width: 44, height: 28, borderRadius: 8, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  abbrP: { backgroundColor: COLORS.primary },
  abbrS: { backgroundColor: COLORS.primarySoft },
  abbrText: { fontSize: 12, fontWeight: "700", color: COLORS.muted },
  abbrTextOn: { color: COLORS.white },
  abbrTextS: { color: COLORS.primaryDark },
  rowText: { flex: 1, fontSize: 15, color: COLORS.ink },
  tagP: { fontSize: 12, fontWeight: "600", color: COLORS.primaryDark },
  tagS: { fontSize: 12, fontWeight: "600", color: COLORS.muted },
  clear: { alignSelf: "center", marginTop: 14 },
  clearText: { fontSize: 14, fontWeight: "500", color: COLORS.muted },
});
