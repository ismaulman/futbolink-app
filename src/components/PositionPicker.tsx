// Elegir la posición en el perfil: una cancha de verdad (vertical, con sus líneas y franjas),
// botones grandes para tocar con el dedo y arriba, bien claro, qué elegiste: 1 principal y
// 2 secundaria (opcional). Las posiciones y su lugar en la cancha son las mismas que la web.
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInDown, ZoomIn } from "react-native-reanimated";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import { useTranslation } from "react-i18next";
import { tc } from "../i18n";
import { COLORS, RADIUS, SHADOW } from "../theme";
import PressableScale from "../ui/PressableScale";
import { haptic } from "../ui/feedback";
import Text from "./AppText";

const BLUE = "#2563eb"; // secundaria (igual que la web)
type Zone = "gk" | "defense" | "midfield" | "attack";
// x = lado (0 izquierda, 100 derecha), y = profundidad (0 ataque, 100 arco propio). Coordenadas de la web.
const SPOTS: { name: string; abbr: string; zone: Zone; x: number; y: number }[] = [
  { name: "Delantero Centro", abbr: "DC", zone: "attack", x: 50, y: 13 },
  { name: "Extremo Izquierdo", abbr: "EI", zone: "attack", x: 15, y: 30 },
  { name: "Extremo Derecho", abbr: "ED", zone: "attack", x: 85, y: 30 },
  { name: "Mediocampista Ofensivo", abbr: "MCO", zone: "midfield", x: 50, y: 34 },
  { name: "Mediocampista Izquierdo", abbr: "MI", zone: "midfield", x: 22, y: 50 },
  { name: "Mediocampista Central", abbr: "MC", zone: "midfield", x: 50, y: 50 },
  { name: "Mediocampista Derecho", abbr: "MD", zone: "midfield", x: 78, y: 50 },
  { name: "Mediocampista Defensivo", abbr: "MCD", zone: "midfield", x: 50, y: 65 },
  { name: "Lateral Izquierdo", abbr: "LI", zone: "defense", x: 14, y: 76 },
  { name: "Defensor Central Izquierdo", abbr: "DCI", zone: "defense", x: 36, y: 81 },
  { name: "Defensor Central Derecho", abbr: "DCD", zone: "defense", x: 64, y: 81 },
  { name: "Lateral Derecho", abbr: "LD", zone: "defense", x: 86, y: 76 },
  { name: "Portero", abbr: "PT", zone: "gk", x: 50, y: 94 },
];
const ZONES: { zone: Zone; key: string }[] = [
  { zone: "gk", key: "field.zoneGk" },
  { zone: "defense", key: "field.zoneDefense" },
  { zone: "midfield", key: "field.zoneMidfield" },
  { zone: "attack", key: "field.zoneAttack" },
];

type Props = {
  primary: string;
  secondary: string;
  onPrimary: (position: string) => void;
  onSecondary: (position: string) => void;
};

// Las líneas de la cancha (proporción 100 x 128, un poco más ancha que una cancha real
// para que entren los botones).
function PitchLines() {
  const W = 100;
  const H = 128;
  const line = { stroke: "rgba(255,255,255,0.85)", strokeWidth: 0.6, fill: "none" } as const;
  const box = (top: boolean) => {
    const y = top ? 2 : H - 2;
    const s = top ? 1 : -1;
    return (
      <>
        <Rect x={W / 2 - 24} y={top ? y : y - 17} width={48} height={17} {...line} />
        <Rect x={W / 2 - 11} y={top ? y : y - 6} width={22} height={6} {...line} />
        <Path d={`M ${W / 2 - 8} ${y + s * 17} A 9 9 0 0 ${top ? 0 : 1} ${W / 2 + 8} ${y + s * 17}`} {...line} />
        <Circle cx={W / 2} cy={y + s * 12} r={0.7} fill="rgba(255,255,255,0.85)" />
      </>
    );
  };
  return (
    <Svg viewBox={`0 0 ${W} ${H}`} style={StyleSheet.absoluteFill} preserveAspectRatio="none">
      {Array.from({ length: 8 }, (_, i) => (
        <Rect key={i} x={0} y={(i * H) / 8} width={W} height={H / 8} fill={i % 2 ? "#2f7a24" : "#358a29"} />
      ))}
      <Rect x={2} y={2} width={W - 4} height={H - 4} rx={1.5} {...line} />
      <Line x1={2} y1={H / 2} x2={W - 2} y2={H / 2} {...line} />
      <Circle cx={W / 2} cy={H / 2} r={11} {...line} />
      <Circle cx={W / 2} cy={H / 2} r={0.8} fill="rgba(255,255,255,0.85)" />
      {box(true)}
      {box(false)}
    </Svg>
  );
}

export default function PositionPicker({ primary, secondary, onPrimary, onSecondary }: Props) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const [mode, setMode] = useState<"primary" | "secondary">(primary ? "secondary" : "primary");
  const [list, setList] = useState(false);
  // Que la cancha entre en la pantalla sin tener que bajar (alto máximo 430).
  const pitchW = Math.min(width - 40, 380, (430 * 100) / 128);
  const pitchH = (pitchW * 128) / 100;
  const dot = Math.max(46, Math.min(54, pitchW / 7));

  const pick = (name: string) => {
    if (mode === "primary") {
      haptic.select();
      onPrimary(name);
      if (secondary === name) onSecondary("");
      setMode("secondary");
      return;
    }
    if (name === primary) {
      // Tocar la principal estando en "secundaria": se vuelve a elegir la principal.
      haptic.tap();
      setMode("primary");
      return;
    }
    haptic.select();
    onSecondary(secondary === name ? "" : name);
  };

  const slot = (which: "primary" | "secondary") => {
    const value = which === "primary" ? primary : secondary;
    const on = mode === which;
    const color = which === "primary" ? COLORS.primary : BLUE;
    return (
      <PressableScale
        key={which}
        onPress={() => setMode(which)}
        style={[styles.slot, on && { borderColor: color, backgroundColor: which === "primary" ? COLORS.primarySoft : "#eff6ff" }]}
        accessibilityLabel={t(which === "primary" ? "field.primary" : "field.secondary")}
      >
        <View style={[styles.slotNum, which === "primary" ? { backgroundColor: color } : { borderColor: color, borderWidth: 2, backgroundColor: COLORS.white }]}>
          <Text style={[styles.slotNumText, { color: which === "primary" ? COLORS.white : color }]}>{which === "primary" ? 1 : 2}</Text>
        </View>
        <View style={styles.flex}>
          <Text style={[styles.slotLabel, { color }]}>{t(which === "primary" ? "field.primary" : "field.secondaryOpt")}</Text>
          <Text style={[styles.slotValue, !value && styles.slotEmpty]} numberOfLines={2}>
            {value ? tc(value) : on ? t("field.tapPitch") : t("field.notChosen")}
          </Text>
        </View>
        {which === "secondary" && !!value && (
          <Pressable onPress={() => onSecondary("")} hitSlop={10} accessibilityLabel={t("field.clearSecondary")}>
            <Ionicons name="close-circle" size={22} color={COLORS.subtle} />
          </Pressable>
        )}
      </PressableScale>
    );
  };

  return (
    <View>
      <View style={styles.slots}>
        {slot("primary")}
        {slot("secondary")}
      </View>

      <Animated.Text key={mode} entering={FadeIn.duration(220)} style={styles.hint}>
        {mode === "primary" ? t("field.hintPrimary") : t("field.hintSecondary")}
      </Animated.Text>

      <View style={[styles.pitch, { width: pitchW, height: pitchH }]}>
        <PitchLines />
        {SPOTS.map((s) => {
          const isP = s.name === primary;
          const isS = s.name === secondary;
          return (
            <Pressable
              key={s.name}
              onPress={() => pick(s.name)}
              accessibilityLabel={tc(s.name)}
              style={({ pressed }) => [
                styles.dot,
                { width: dot, height: dot, borderRadius: dot / 2, left: (s.x / 100) * pitchW - dot / 2, top: (s.y / 100) * pitchH - dot / 2 },
                isP && styles.dotP,
                isS && styles.dotS,
                pressed && { transform: [{ scale: 0.92 }] },
              ]}
            >
              <Text style={[styles.dotText, isP && styles.dotTextP, isS && styles.dotTextS]}>{s.abbr}</Text>
              {(isP || isS) && (
                <Animated.View entering={ZoomIn.duration(220)} style={[styles.badge, { backgroundColor: isP ? COLORS.primaryDark : BLUE }]}>
                  <Text style={styles.badgeText}>{isP ? 1 : 2}</Text>
                </Animated.View>
              )}
            </Pressable>
          );
        })}
      </View>

      <PressableScale onPress={() => setList((v) => !v)} style={styles.listToggle}>
        <Ionicons name={list ? "chevron-up" : "list"} size={18} color={COLORS.primaryDark} />
        <Text style={styles.listToggleText}>{list ? t("field.hideList") : t("field.byName")}</Text>
      </PressableScale>

      {list && (
        <Animated.View entering={FadeInDown.duration(260)}>
          {ZONES.map((z) => (
            <View key={z.zone} style={styles.group}>
              <Text style={styles.groupTitle}>{t(z.key)}</Text>
              {SPOTS.filter((s) => s.zone === z.zone).map((s) => {
                const isP = s.name === primary;
                const isS = s.name === secondary;
                return (
                  <PressableScale key={s.name} onPress={() => pick(s.name)} style={[styles.row, isP && styles.rowP, isS && styles.rowS]}>
                    <Text style={[styles.rowAbbr, isP && { color: COLORS.primaryDark }, isS && { color: BLUE }]}>{s.abbr}</Text>
                    <Text style={styles.rowText}>{tc(s.name)}</Text>
                    {isP || isS ? (
                      <Ionicons name="checkmark-circle" size={22} color={isP ? COLORS.primary : BLUE} />
                    ) : (
                      <Ionicons name="ellipse-outline" size={22} color={COLORS.border} />
                    )}
                  </PressableScale>
                );
              })}
            </View>
          ))}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  slots: { flexDirection: "row", gap: 10 },
  slot: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    minHeight: 72,
    borderRadius: RADIUS.md,
    borderWidth: 2,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  slotNum: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  slotNumText: { fontSize: 14, fontWeight: "800" },
  slotLabel: { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.4 },
  slotValue: { fontSize: 15, fontWeight: "700", color: COLORS.ink, marginTop: 2, lineHeight: 19 },
  slotEmpty: { fontWeight: "500", color: COLORS.subtle },
  hint: { fontSize: 15, color: COLORS.muted, textAlign: "center", marginVertical: 14 },
  pitch: { alignSelf: "center", borderRadius: RADIUS.md, overflow: "hidden", ...SHADOW.card },
  dot: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.95)",
  },
  dotP: { backgroundColor: COLORS.primary, borderColor: COLORS.white, transform: [{ scale: 1.12 }] },
  dotS: { backgroundColor: COLORS.white, borderColor: BLUE, borderWidth: 3, transform: [{ scale: 1.06 }] },
  dotText: { fontSize: 14, fontWeight: "800", color: COLORS.ink },
  dotTextP: { color: COLORS.white },
  dotTextS: { color: BLUE },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: COLORS.white,
  },
  badgeText: { fontSize: 11, fontWeight: "800", color: COLORS.white },
  listToggle: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 14 },
  listToggleText: { fontSize: 15, fontWeight: "600", color: COLORS.primaryDark },
  group: { marginTop: 8 },
  groupTitle: { fontSize: 12, fontWeight: "700", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 6 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    marginBottom: 6,
  },
  rowP: { backgroundColor: COLORS.primarySoft },
  rowS: { backgroundColor: "#eff6ff" },
  rowAbbr: { width: 38, fontSize: 14, fontWeight: "800", color: COLORS.muted },
  rowText: { flex: 1, fontSize: 16, color: COLORS.ink },
});
