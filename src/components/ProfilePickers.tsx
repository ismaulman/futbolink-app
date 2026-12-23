// Piezas para completar el perfil, pensadas para el dedo: pie hábil con los pies de la web,
// altura y peso con botones − / +, e idiomas con banderas y el nivel en un toque.
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import { tc } from "../i18n";
import { FEET, LANGUAGE_LEVELS, LANGUAGES } from "../playerProfile";
import { COLORS, RADIUS } from "../theme";
import PressableScale from "../ui/PressableScale";
import { haptic } from "../ui/feedback";
import Text from "./AppText";
import FootIcons from "./FootIcons";

// ---------------------------------------------------------------- pie hábil
export function FootPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <View style={styles.feet}>
      {FEET.map((f) => {
        const on = value === f;
        return (
          <PressableScale
            key={f}
            feel="select"
            onPress={() => onChange(on ? "" : f)}
            style={[styles.foot, on && styles.footOn]}
            accessibilityLabel={tc(f)}
            accessibilityState={{ selected: on }}
          >
            {on && (
              <Animated.View entering={FadeIn.duration(150)} style={styles.footCheck}>
                <Ionicons name="checkmark" size={13} color={COLORS.white} />
              </Animated.View>
            )}
            <FootIcons foot={f} size={46} />
            <Text style={[styles.footText, on && styles.footTextOn]}>{tc(f)}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------- género (mismas tarjetas que el pie hábil)
const GENDER_ICON: Record<string, keyof typeof Ionicons.glyphMap> = { Masculino: "male", Femenino: "female", Otro: "male-female" };
export function GenderPicker({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <View style={styles.feet}>
      {options.map((g) => {
        const on = value === g;
        return (
          <PressableScale key={g} feel="select" onPress={() => onChange(on ? "" : g)} style={[styles.foot, on && styles.footOn]} accessibilityLabel={tc(g)} accessibilityState={{ selected: on }}>
            {on && (
              <Animated.View entering={FadeIn.duration(150)} style={styles.footCheck}>
                <Ionicons name="checkmark" size={13} color={COLORS.white} />
              </Animated.View>
            )}
            <Ionicons name={GENDER_ICON[g] ?? "person"} size={40} color={on ? COLORS.primaryDark : COLORS.muted} />
            <Text style={[styles.footText, on && styles.footTextOn]}>{tc(g)}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------- altura / peso
export function NumberStepper({
  label,
  unit,
  value,
  onChange,
  min,
  max,
  start,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
  min: number;
  max: number;
  start: number; // de dónde arranca el − / + si está vacío
}) {
  const n = Number(value);
  const bump = (d: number) => {
    haptic.tap();
    const base = value && !isNaN(n) ? n : start;
    onChange(String(Math.min(max, Math.max(min, value ? base + d : base))));
  };
  return (
    <View style={styles.stepper}>
      <Text style={styles.stepLabel}>{label}</Text>
      <View style={styles.stepRow}>
        <PressableScale onPress={() => bump(-1)} style={styles.stepBtn} accessibilityLabel={`${label} −`}>
          <Ionicons name="remove" size={22} color={COLORS.primaryDark} />
        </PressableScale>
        <View style={styles.stepValue}>
          <TextInput
            value={value}
            onChangeText={(v) => onChange(v.replace(/\D/g, "").slice(0, 3))}
            keyboardType="number-pad"
            placeholder="—"
            placeholderTextColor={COLORS.subtle}
            style={styles.stepInput}
            accessibilityLabel={label}
            maxLength={3}
          />
          <Text style={styles.stepUnit}>{unit}</Text>
        </View>
        <PressableScale onPress={() => bump(1)} style={styles.stepBtn} accessibilityLabel={`${label} +`}>
          <Ionicons name="add" size={22} color={COLORS.primaryDark} />
        </PressableScale>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- idiomas
type Lang = { language: string; level: string };
const LEVEL_KEYS: Record<string, string> = { Básico: "lang.basic", Intermedio: "lang.mid", Avanzado: "lang.adv", Nativo: "lang.native" };
const flagOf = (name: string) => LANGUAGES.find((l) => l.name === name)?.flag ?? "🌐";

export function LanguagePicker({ value, onChange }: { value: Lang[]; onChange: (v: Lang[]) => void }) {
  const { t } = useTranslation();
  const [more, setMore] = useState(false);
  const left = LANGUAGES.filter((x) => !value.some((l) => l.language === x.name));
  const shown = more ? left : left.slice(0, 6);

  return (
    <View>
      {value.length === 0 && <Text style={styles.langEmpty}>{t("lang.empty")}</Text>}
      {value.map((l, i) => (
        <Animated.View key={l.language} entering={FadeIn.duration(180)} exiting={FadeOut.duration(150)} layout={LinearTransition} style={styles.langCard}>
          <View style={styles.langTop}>
            <Text style={styles.flag}>{flagOf(l.language)}</Text>
            <Text style={styles.langName}>{tc(l.language)}</Text>
            <Pressable onPress={() => onChange(value.filter((_, j) => j !== i))} hitSlop={10} accessibilityLabel={t("lang.remove", { name: tc(l.language) })}>
              <Ionicons name="close-circle" size={22} color={COLORS.subtle} />
            </Pressable>
          </View>
          <View style={styles.levels}>
            {LANGUAGE_LEVELS.map((lv, k) => {
              const on = l.level === lv;
              return (
                <PressableScale
                  key={lv}
                  feel="select"
                  onPress={() => onChange(value.map((x, j) => (j === i ? { ...x, level: lv } : x)))}
                  style={[styles.level, on && styles.levelOn]}
                  accessibilityState={{ selected: on }}
                >
                  <View style={styles.bars}>
                    {[0, 1, 2, 3].map((b) => (
                      <View key={b} style={[styles.bar, { height: 5 + b * 3 }, b <= k && (on ? styles.barOnSel : styles.barOn)]} />
                    ))}
                  </View>
                  <Text style={[styles.levelText, on && styles.levelTextOn]} numberOfLines={1}>
                    {t(LEVEL_KEYS[lv] ?? lv)}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </Animated.View>
      ))}

      {left.length > 0 && (
        <>
          <Text style={styles.addTitle}>{value.length ? t("lang.addAnother") : t("lang.add")}</Text>
          <View style={styles.grid}>
            {shown.map((x) => (
              <PressableScale
                key={x.name}
                feel="select"
                onPress={() => onChange([...value, { language: x.name, level: value.length === 0 ? "Nativo" : "Intermedio" }])}
                style={styles.tile}
                accessibilityLabel={tc(x.name)}
              >
                <Text style={styles.tileFlag}>{x.flag}</Text>
                <Text style={styles.tileText} numberOfLines={1}>
                  {tc(x.name)}
                </Text>
                <Ionicons name="add" size={16} color={COLORS.primaryDark} />
              </PressableScale>
            ))}
          </View>
          {left.length > 6 && (
            <PressableScale onPress={() => setMore((v) => !v)} style={styles.more}>
              <Text style={styles.moreText}>{more ? t("lang.less") : t("lang.more", { count: left.length - 6 })}</Text>
            </PressableScale>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  feet: { flexDirection: "row", gap: 10 },
  foot: {
    flex: 1,
    alignItems: "center",
    gap: 10,
    paddingVertical: 18,
    borderRadius: RADIUS.md,
    borderWidth: 2,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  footOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  footCheck: { position: "absolute", top: 8, right: 8, width: 20, height: 20, borderRadius: 10, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  footText: { fontSize: 14, fontWeight: "600", color: COLORS.muted },
  footTextOn: { color: COLORS.primaryDark, fontWeight: "700" },
  stepper: { flex: 1 },
  stepLabel: { fontSize: 13, fontWeight: "600", color: COLORS.muted, marginBottom: 8 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  stepValue: { flex: 1, height: 56, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3 },
  stepInput: { minWidth: 44, fontSize: 24, fontWeight: "700", color: COLORS.ink, textAlign: "right", padding: 0 },
  stepUnit: { fontSize: 14, color: COLORS.muted, fontWeight: "600" },
  langEmpty: { fontSize: 15, color: COLORS.muted, marginBottom: 6 },
  langCard: { borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, padding: 14, marginBottom: 10 },
  langTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  flag: { fontSize: 26 },
  langName: { flex: 1, fontSize: 17, fontWeight: "700", color: COLORS.ink },
  levels: { flexDirection: "row", gap: 6, marginTop: 12 },
  level: { flex: 1, alignItems: "center", gap: 6, paddingVertical: 9, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface },
  levelOn: { backgroundColor: COLORS.primary },
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 2, height: 14 },
  bar: { width: 4, borderRadius: 1, backgroundColor: COLORS.border },
  barOn: { backgroundColor: COLORS.primaryDark },
  barOnSel: { backgroundColor: COLORS.white },
  levelText: { fontSize: 12, fontWeight: "600", color: COLORS.muted },
  levelTextOn: { color: COLORS.white },
  addTitle: { fontSize: 13, fontWeight: "700", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.4, marginTop: 10, marginBottom: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tile: {
    width: "48.5%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 50,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  tileFlag: { fontSize: 22 },
  tileText: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.ink },
  more: { alignSelf: "center", paddingVertical: 12 },
  moreText: { fontSize: 15, fontWeight: "600", color: COLORS.primaryDark },
});
