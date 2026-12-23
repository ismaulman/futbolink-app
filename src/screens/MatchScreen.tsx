import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import PlayerRow from "../components/PlayerRow";
import { abbrOf } from "../components/PositionField";
import ScreenHeader from "../components/ScreenHeader";
import { Player, POSITIONS } from "../data";
import { tc } from "../i18n";
import { DimensionStatus, MatchCriteria, runMatch } from "../match";
import { COLORS, RADIUS } from "../theme";
import { haptic } from "../ui/feedback";

type Props = {
  onOpenPlayer: (player: Player) => void;
  onBack: () => void;
};

const DOT: Record<DimensionStatus, string> = { match: COLORS.primary, partial: "#F59E0B", miss: "#EF4444" };
const AGES: { id: string; min?: number; max?: number }[] = [
  { id: "u21", max: 21 },
  { id: "22_25", min: 22, max: 25 },
  { id: "26_30", min: 26, max: 30 },
  { id: "30p", min: 31 },
];

// Recruit Match (modo demo): elegís la posición y los resultados aparecen solos, ordenados por
// compatibilidad. Edad, pasaporte y categoría se suman al toque.
export default function MatchScreen({ onOpenPlayer, onBack }: Props) {
  const { t } = useTranslation();
  const [position, setPosition] = useState("");
  const [age, setAge] = useState("");
  const [eu, setEu] = useState(false);
  const [category, setCategory] = useState<"" | "Amateur" | "Semiprofesional" | "Profesional">("");

  const results = useMemo(() => {
    if (!position) return null;
    const band = AGES.find((a) => a.id === age);
    const criteria: MatchCriteria = { position, minAge: band?.min, maxAge: band?.max, euPassport: eu, category };
    return runMatch(criteria);
  }, [position, age, eu, category]);

  const Chip = ({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) => (
    <Pressable onPress={() => (haptic.select(), onPress())} style={[styles.chip, on && styles.chipOn]} accessibilityState={{ selected: on }}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
      {on && <Ionicons name="close" size={14} color={COLORS.white} />}
    </Pressable>
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("match.title")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={styles.label}>{t("rm.pickPosition")}</Text>
        <View style={styles.grid}>
          {POSITIONS.filter((p) => p !== "Todas").map((p) => {
            const on = position === p;
            return (
              <Pressable key={p} onPress={() => (haptic.select(), setPosition(on ? "" : p))} style={[styles.pos, on && styles.posOn]} accessibilityState={{ selected: on }} accessibilityLabel={tc(p)}>
                <Text style={[styles.abbr, on && { color: COLORS.white }]}>{abbrOf(p)}</Text>
                <Text style={[styles.posText, on && { color: COLORS.white, fontWeight: "600" }]} numberOfLines={2}>
                  {tc(p)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsWrap} contentContainerStyle={styles.chips}>
          {AGES.map((a) => (
            <Chip key={a.id} on={age === a.id} label={t(`bs.age_${a.id}`)} onPress={() => setAge(age === a.id ? "" : a.id)} />
          ))}
          <Chip on={eu} label={t("bs.euShort")} onPress={() => setEu((v) => !v)} />
          {(["Profesional", "Semiprofesional", "Amateur"] as const).map((c) => (
            <Chip key={c} on={category === c} label={tc(c)} onPress={() => setCategory(category === c ? "" : c)} />
          ))}
        </ScrollView>

        {results === null ? (
          <View style={styles.empty}>
            <Ionicons name="sparkles-outline" size={26} color={COLORS.subtle} />
            <Text style={styles.emptyText}>{t("match.intro")}</Text>
          </View>
        ) : (
          <>
            <Text style={styles.count}>{t("search.count", { count: results.length })}</Text>
            <View style={styles.list}>
              {results.map(({ player, score, breakdown }, i) => (
                <View key={player.id}>
                  <PlayerRow
                    first={i === 0}
                    onPress={() => onOpenPlayer(player)}
                    p={{ id: player.id, name: player.name, photo: player.photo ?? null, position: player.position, isPlayer: true, age: player.age, country: player.country, club: player.club, verified: player.verified, score }}
                  />
                  <View style={styles.dots}>
                    {breakdown.map((d) => (
                      <View key={d.key} style={[styles.dot, { backgroundColor: DOT[d.status] }]} />
                    ))}
                  </View>
                </View>
              ))}
            </View>
            <Text style={styles.disclaimer}>{t("match.disclaimer")}</Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  label: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  pos: { width: "31.5%", minHeight: 58, paddingHorizontal: 6, paddingVertical: 8, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center", gap: 2 },
  posOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  abbr: { fontSize: 15, fontWeight: "800", color: COLORS.ink },
  posText: { fontSize: 11, color: COLORS.muted, textAlign: "center", lineHeight: 14 },
  chipsWrap: { marginHorizontal: -16, marginTop: 14 },
  chips: { gap: 8, paddingHorizontal: 16 },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipOn: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  chipText: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  chipTextOn: { color: COLORS.white },
  empty: { alignItems: "center", gap: 10, paddingVertical: 30, paddingHorizontal: 20 },
  emptyText: { fontSize: 14, color: COLORS.muted, textAlign: "center", lineHeight: 20 },
  count: { fontSize: 13, color: COLORS.muted, marginTop: 18 },
  list: { marginTop: 8, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, paddingHorizontal: 12 },
  dots: { flexDirection: "row", gap: 4, marginLeft: 62, marginTop: -6, paddingBottom: 10 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  disclaimer: { fontSize: 12, color: COLORS.muted, marginTop: 14, lineHeight: 17 },
});
