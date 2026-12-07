import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import { parseMonth } from "../career";
import { COLORS, RADIUS } from "../theme";
import PressableScale from "./PressableScale";
import { haptic } from "./feedback";

type Props = { label: string; value: string; onChange: (v: string) => void; disabled?: boolean };

// Mes y año sin teclado: se toca el campo y aparece el año (‹ 2024 ›) y los 12 meses.
export default function MonthYearField({ label, value, onChange, disabled }: Props) {
  const { t, i18n } = useTranslation();
  const parsed = parseMonth(value);
  const now = new Date().getFullYear();
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(parsed?.year ?? now);

  const monthName = (m: number, style: "short" | "long" = "short") => {
    try {
      const s = new Date(2000, m - 1, 1).toLocaleString(i18n.language, { month: style });
      return s.charAt(0).toUpperCase() + s.slice(1).replace(".", "");
    } catch {
      return String(m);
    }
  };

  return (
    <View style={styles.wrap}>
      <PressableScale
        disabled={disabled}
        onPress={() => setOpen((o) => !o)}
        scaleTo={0.99}
        style={[styles.field, open && styles.fieldOpen, disabled && styles.off]}
      >
        <View style={styles.flex}>
          <Text style={styles.label}>{label}</Text>
          <Text style={[styles.value, !parsed && styles.placeholder]}>
            {parsed ? `${monthName(parsed.month, "long")} ${parsed.year}` : t("career.choose")}
          </Text>
        </View>
        <Ionicons name={open ? "chevron-up" : "calendar-outline"} size={18} color={COLORS.muted} />
      </PressableScale>

      {open && !disabled && (
        <Animated.View entering={FadeIn.duration(160)} style={styles.panel}>
          <View style={styles.yearRow}>
            <Pressable onPress={() => setYear((y) => y - 1)} hitSlop={10} style={styles.arrow}>
              <Ionicons name="chevron-back" size={20} color={COLORS.ink} />
            </Pressable>
            <Text style={styles.year}>{year}</Text>
            <Pressable onPress={() => setYear((y) => Math.min(now, y + 1))} hitSlop={10} style={[styles.arrow, year >= now && styles.off]}>
              <Ionicons name="chevron-forward" size={20} color={COLORS.ink} />
            </Pressable>
          </View>
          <View style={styles.grid}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
              const on = parsed?.month === m && parsed?.year === year;
              return (
                <Pressable
                  key={m}
                  onPress={() => {
                    haptic.select();
                    onChange(`${String(m).padStart(2, "0")}/${year}`);
                    setOpen(false);
                  }}
                  style={[styles.month, on && styles.monthOn]}
                >
                  <Text style={[styles.monthText, on && styles.monthTextOn]}>{monthName(m)}</Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: "stretch" },
  flex: { flex: 1 },
  field: {
    height: 58,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  fieldOpen: { borderColor: COLORS.primary, backgroundColor: COLORS.white },
  off: { opacity: 0.4 },
  label: { fontSize: 12, color: COLORS.muted },
  value: { fontSize: 16, color: COLORS.ink, marginTop: 2 },
  placeholder: { color: COLORS.subtle },
  panel: {
    marginTop: 8,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  yearRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  arrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  year: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  month: { width: "23.5%", height: 38, borderRadius: RADIUS.sm, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.surface },
  monthOn: { backgroundColor: COLORS.primary },
  monthText: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
  monthTextOn: { color: COLORS.white, fontWeight: "600" },
});
