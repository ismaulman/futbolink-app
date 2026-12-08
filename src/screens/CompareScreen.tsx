import { Ionicons } from "@expo/vector-icons";
import { ReactNode } from "react";
import Flag from "../components/Flag";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import { MOCK_PLAYERS, Player } from "../data";
import { tc } from "../i18n";
import { ClubNeeds, MAX_COMPARE, MY_CLUB, ScoutReport, fitWith, overallScore } from "../scouting";
import { COLORS, RADIUS } from "../theme";

type Props = {
  ids: string[];
  onChange: (ids: string[]) => void;
  reports: ScoutReport[];
  needs: ClubNeeds | null;
  onOpenPlayer: (player: Player) => void;
  onFindPlayers: () => void;
  onBack: () => void;
};

const COL = 132;

// Comparar jugadores (/comparar): hasta 3 lado a lado, con sus datos, la nota de mis
// informes y cuánto encaja cada uno con lo que busca mi club. Se resalta al mejor de cada fila.
export default function CompareScreen({ ids, onChange, reports, needs, onOpenPlayer, onFindPlayers, onBack }: Props) {
  const { t } = useTranslation();
  const players = ids.map((id) => MOCK_PLAYERS.find((p) => p.id === id)).filter((p): p is Player => !!p);
  const candidates = MOCK_PLAYERS.filter((p) => !ids.includes(p.id));

  const myScore = (p: Player) => {
    const scores = reports
      .filter((r) => r.playerId === p.id)
      .map((r) => overallScore(r.ratings))
      .filter((v): v is number => v !== null);
    return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
  };
  const fit = (p: Player) => (needs && needs.positions.length ? fitWith(p, needs) : null);

  // Filas numéricas: se marca al mejor (si hay más de uno con datos).
  const best = (vals: (number | null)[]) => {
    const nums = vals.filter((v): v is number => v !== null);
    if (nums.length < 2) return null;
    const max = Math.max(...nums);
    return nums.filter((n) => n === max).length === 1 ? max : null;
  };

  const Row = ({ label, cells, highlight }: { label: string; cells: ReactNode[]; highlight?: (number | null)[] }) => {
    const top = highlight ? best(highlight) : null;
    return (
      <View style={styles.tr}>
        <Text style={styles.rowLabel}>{label}</Text>
        {cells.map((c, i) => (
          <View key={i} style={[styles.cell, top !== null && highlight?.[i] === top && styles.cellBest]}>
            {typeof c === "string" || typeof c === "number" ? <Text style={styles.cellText}>{c}</Text> : c}
          </View>
        ))}
      </View>
    );
  };

  const scores = players.map(myScore);
  const fits = players.map(fit);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={t("scout.compareTitle")}
        onBack={onBack}
        right={
          players.length > 0 ? (
            <Pressable onPress={() => onChange([])} hitSlop={6}>
              <Text style={styles.clear}>{t("scout.clearAll")}</Text>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.hint}>{t("scout.compareSub")}</Text>

        {players.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="git-compare-outline" size={26} color={COLORS.primaryDark} />
            <Text style={styles.emptyText}>{t("scout.compareEmpty")}</Text>
            <Pressable onPress={onFindPlayers} style={({ pressed }) => [styles.secondary, pressed && styles.dim]}>
              <Text style={styles.secondaryText}>{t("scout.findPlayers")}</Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.table}>
            <View>
              <View style={styles.tr}>
                <View style={styles.rowLabelBox} />
                {players.map((p) => (
                  <View key={p.id} style={styles.head}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{p.name.charAt(0)}</Text>
                    </View>
                    <Pressable onPress={() => onOpenPlayer(p)}>
                      <Text style={styles.name} numberOfLines={2}>
                        {p.name}
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => onChange(ids.filter((x) => x !== p.id))} hitSlop={6}>
                      <Text style={styles.remove}>{t("scout.remove")}</Text>
                    </Pressable>
                  </View>
                ))}
              </View>

              <Text style={styles.group}>{t("scout.basics")}</Text>
              <Row label={t("scout.position")} cells={players.map((p) => tc(p.position))} />
              <Row label={t("scout.age")} cells={players.map((p) => String(p.age))} />
              <Row label={t("scout.nationality")} cells={players.map((p) => `$<Flag country={p.country} size={13} /> ${p.country}`)} />
              <Row label={t("scout.height")} cells={players.map((p) => p.height)} />
              <Row label={t("scout.verified")} cells={players.map((p) => (p.verified ? t("common.yes") : t("common.no")))} />
              <Row label={t("scout.views")} cells={players.map((p) => p.views.toLocaleString())} highlight={players.map((p) => p.views)} />
              <Row label={t("scout.videos")} cells={players.map((p) => String(p.videos))} highlight={players.map((p) => p.videos)} />

              <Text style={styles.group}>{t("scout.reportsTitle")}</Text>
              <Row
                label={t("scout.myScore")}
                cells={scores.map((s) => (s === null ? t("scout.noData") : s.toFixed(1)))}
                highlight={scores}
              />
              {needs && needs.positions.length > 0 && (
                <Row
                  label={MY_CLUB.name}
                  cells={fits.map((f) => (f ? t("scout.fitLine", { ok: f.ok, total: f.total }) : "—"))}
                  highlight={fits.map((f) => (f ? f.ok : null))}
                />
              )}
            </View>
          </ScrollView>
        )}

        {(!needs || needs.positions.length === 0) && players.length > 0 && <Text style={styles.note}>{t("scout.setNeeds")}</Text>}

        {players.length < MAX_COMPARE && candidates.length > 0 && (
          <>
            <Text style={styles.section}>{t("scout.addPlayer")}</Text>
            {candidates.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => onChange([...ids, p.id].slice(0, MAX_COMPARE))}
                style={({ pressed }) => [styles.pick, pressed && styles.pressed]}
              >
                <View style={styles.flex}>
                  <Text style={styles.pickName}>
                    <Flag country={p.country} size={13} /> {p.name}
                  </Text>
                  <Text style={styles.pickMeta}>
                    {tc(p.position)} · {p.age}
                  </Text>
                </View>
                <Ionicons name="add-circle-outline" size={22} color={COLORS.primaryDark} />
              </Pressable>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  flex: { flex: 1 },
  hint: { fontSize: 14, color: COLORS.muted, lineHeight: 20 },
  clear: { fontSize: 14, fontWeight: "500", color: COLORS.primaryDark },
  empty: {
    marginTop: 18,
    alignItems: "center",
    gap: 10,
    padding: 20,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
  },
  emptyText: { fontSize: 14, color: COLORS.muted, textAlign: "center", lineHeight: 20 },
  secondary: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
  dim: { opacity: 0.85 },
  table: { marginTop: 16 },
  tr: { flexDirection: "row", alignItems: "stretch", borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  rowLabelBox: { width: 110 },
  rowLabel: { width: 110, fontSize: 12, color: COLORS.muted, paddingVertical: 10, paddingRight: 8 },
  head: { width: COL, alignItems: "center", paddingVertical: 10, paddingHorizontal: 6, gap: 6 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 16, fontWeight: "600", color: COLORS.primaryDark },
  name: { fontSize: 13, fontWeight: "600", color: COLORS.ink, textAlign: "center" },
  remove: { fontSize: 12, color: COLORS.muted },
  group: { fontSize: 11, fontWeight: "600", color: COLORS.subtle, textTransform: "uppercase", marginTop: 14, marginBottom: 2 },
  cell: { width: COL, paddingVertical: 10, paddingHorizontal: 6, justifyContent: "center" },
  cellBest: { backgroundColor: COLORS.primarySoft },
  cellText: { fontSize: 13, color: COLORS.ink },
  note: { fontSize: 13, color: COLORS.muted, marginTop: 12, lineHeight: 19 },
  section: { fontSize: 16, fontWeight: "500", color: COLORS.ink, marginTop: 22, marginBottom: 4 },
  pick: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  pressed: { backgroundColor: COLORS.surface },
  pickName: { fontSize: 15, color: COLORS.ink },
  pickMeta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
});
