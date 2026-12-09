import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import RealAvatar from "../components/Avatar";
import ScreenHeader from "../components/ScreenHeader";
import { PROPOSAL_STAGES, ProposalStage, SentProposal, TermKey, TermValue, termsFor } from "../proposals";
import { COLORS, RADIUS } from "../theme";

type Props = {
  loading?: boolean;
  proposals: SentProposal[];
  onOpenThread: (proposal: SentProposal) => void;
  onNew: () => void;
  onBack: () => void;
};

type Filter = ProposalStage | "ALL";

function Avatar({ name, size = 36, uri }: { name: string; size?: number; uri?: string | null }) {
  if (uri) return <RealAvatar name={name} uri={uri} size={size} />;
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={styles.avatarText}>{name.trim().charAt(0).toUpperCase() || "?"}</Text>
    </View>
  );
}

// Mis propuestas: tablero de las propuestas que envié, por estado, y comparación
// de respuestas cuando la misma propuesta fue a varios jugadores (como /mis-propuestas).
export default function ProposalsScreen({ proposals, onOpenThread, onNew, onBack, loading }: Props) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [batch, setBatch] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: proposals.filter((p) => p.stage !== "CLOSED").length };
    for (const s of PROPOSAL_STAGES) c[s] = proposals.filter((p) => p.stage === s).length;
    return c;
  }, [proposals]);

  const termText = (value: TermValue | undefined) => {
    if (value === true) return t("common.yes");
    if (value === false) return t("common.no");
    return value || "—";
  };
  const termLabel = (k: TermKey) => t("proposals." + k);
  const turnText = (p: SentProposal) =>
    p.status !== "OPEN" ? "" : p.turn === "SENDER" ? t("proposals.yourTurn") : t("proposals.theirTurn");

  // ------------------------------------------------ comparar un envío múltiple
  if (batch) {
    const rows = proposals.filter((p) => p.batchId === batch);
    const terms = rows[0] ? termsFor(rows[0].type) : [];
    return (
      <View style={styles.screen}>
        <ScreenHeader title={t("proposals.compareTitle")} onBack={() => setBatch(null)} />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.hint}>{t("proposals.compareHint")}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tableWrap}>
            <View>
              <View style={[styles.tr, styles.thead]}>
                <Text style={[styles.th, styles.colName]}>{t("proposals.player")}</Text>
                <Text style={[styles.th, styles.col]}>{t("proposals.status")}</Text>
                {terms.map((k) => (
                  <Text key={k} style={[styles.th, styles.col]}>
                    {termLabel(k)}
                  </Text>
                ))}
              </View>
              {rows.map((p) => (
                <Pressable key={p.id} onPress={() => onOpenThread(p)} style={({ pressed }) => [styles.tr, pressed && styles.pressed]}>
                  <View style={[styles.colName, styles.nameCell]}>
                    <Avatar name={p.playerName} uri={p.playerImg} size={26} />
                    <Text style={styles.td} numberOfLines={1}>
                      {p.playerName}
                    </Text>
                  </View>
                  <View style={styles.col}>
                    <Text style={styles.tdStrong}>{t("proposals." + p.stage)}</Text>
                    {!!turnText(p) && <Text style={styles.tdMuted}>{turnText(p)}</Text>}
                  </View>
                  {terms.map((k) => {
                    const changed = p.changed.includes(k) && p.status === "OPEN" && p.counters > 0;
                    return (
                      <Text key={k} style={[styles.col, styles.td, changed && styles.changed]}>
                        {termText(p.terms[k])}
                      </Text>
                    );
                  })}
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </ScrollView>
      </View>
    );
  }

  const shown = proposals.filter((p) => (filter === "ALL" ? p.stage !== "CLOSED" : p.stage === filter));

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("proposals.title")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.hint}>{t("proposals.hint")}</Text>

        <Pressable onPress={onNew} style={({ pressed }) => [styles.newBtn, pressed && { opacity: 0.85 }]}>
          <Ionicons name="paper-plane-outline" size={17} color={COLORS.white} />
          <Text style={styles.newText}>{t("proposals.new")}</Text>
        </Pressable>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {(["ALL", ...PROPOSAL_STAGES] as Filter[]).map((s) => {
            const active = filter === s;
            return (
              <Pressable key={s} onPress={() => setFilter(s)} style={[styles.chip, active && styles.chipOn]}>
                <Text style={[styles.chipText, active && styles.chipTextOn]}>
                  {t(s === "ALL" ? "proposals.active" : "proposals." + s)}
                </Text>
                <Text style={[styles.chipCount, active && styles.chipTextOn]}>{counts[s] ?? 0}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />
        ) : shown.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="paper-plane-outline" size={22} color={COLORS.primaryDark} />
            </View>
            <Text style={styles.emptyTitle}>{t("proposals.empty")}</Text>
            <Text style={styles.emptyText}>{t("proposals.emptyHint")}</Text>
          </View>
        ) : (
          shown.map((p) => {
            const inDiscussion = p.status === "OPEN" && p.counters > 0 && p.changed.length > 0;
            return (
              <View key={p.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <Avatar name={p.playerName} uri={p.playerImg} />
                  <View style={styles.cardBody}>
                    <Text style={styles.cardName} numberOfLines={1}>
                      {p.playerName}
                    </Text>
                    <Text style={styles.cardMeta} numberOfLines={1}>
                      {t("proposals.type" + p.type)} · {p.orgName}
                      {p.agencyName ? ` · ${t("proposals.viaAgency", { name: p.agencyName })}` : ""}
                    </Text>
                  </View>
                  <Text style={styles.stageBadge}>{t("proposals." + p.stage)}</Text>
                </View>

                <Text style={styles.cardLine}>
                  {p.type === "TRIAL"
                    ? `${termText(p.terms.startDate)} → ${termText(p.terms.endDate)}`
                    : termText(p.terms.salary)}
                </Text>
                {inDiscussion && (
                  <Text style={styles.discussion}>
                    {t("proposals.inDiscussion")}: {p.changed.map((k) => termLabel(k).toLowerCase()).join(", ")}
                  </Text>
                )}
                {!!turnText(p) && (
                  <Text style={p.turn === "SENDER" ? styles.myTurn : styles.cardLine}>{turnText(p)}</Text>
                )}
                {p.stage === "TRIAL" && p.trialOver && <Text style={styles.myTurn}>{t("proposals.trialOver")}</Text>}

                <View style={styles.cardFoot}>
                  <Text style={styles.date}>{t("time.daysAgo", { count: Math.max(1, p.daysAgo) })}</Text>
                  <View style={styles.actions}>
                    {p.batchId && (
                      <Pressable onPress={() => setBatch(p.batchId ?? null)} style={styles.action} hitSlop={6}>
                        <Ionicons name="git-compare-outline" size={14} color={COLORS.muted} />
                        <Text style={styles.actionMuted}>{t("proposals.compare")}</Text>
                      </Pressable>
                    )}
                    <Pressable onPress={() => onOpenThread(p)} style={styles.action} hitSlop={6}>
                      <Text style={styles.actionLink}>{t("proposals.open")} →</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 32 },
  hint: { fontSize: 14, color: COLORS.muted, lineHeight: 20 },
  newBtn: {
    marginTop: 14,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  newText: { fontSize: 15, fontWeight: "500", color: COLORS.white },
  chips: { gap: 6, paddingVertical: 14 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  chipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: "500", color: COLORS.ink },
  chipCount: { fontSize: 11, color: COLORS.muted },
  chipTextOn: { color: COLORS.white },
  empty: { alignItems: "center", paddingVertical: 40 },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: { fontSize: 16, fontWeight: "500", color: COLORS.ink, marginTop: 12 },
  emptyText: { fontSize: 14, color: COLORS.muted, marginTop: 4, textAlign: "center" },
  card: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 14,
    marginBottom: 12,
    backgroundColor: COLORS.background,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  cardBody: { flex: 1, minWidth: 0 },
  cardName: { fontSize: 15, fontWeight: "500", color: COLORS.ink },
  cardMeta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  stageBadge: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.muted,
    backgroundColor: COLORS.divider,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    overflow: "hidden",
  },
  cardLine: { fontSize: 12, color: COLORS.muted, marginTop: 8 },
  discussion: { fontSize: 12, fontWeight: "600", color: COLORS.amber, marginTop: 4 },
  myTurn: { fontSize: 12, fontWeight: "600", color: COLORS.primaryDark, marginTop: 4 },
  cardFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  date: { fontSize: 11, color: COLORS.subtle },
  actions: { flexDirection: "row", alignItems: "center", gap: 14 },
  action: { flexDirection: "row", alignItems: "center", gap: 4 },
  actionMuted: { fontSize: 13, fontWeight: "500", color: COLORS.muted },
  actionLink: { fontSize: 13, fontWeight: "500", color: COLORS.primaryDark },
  avatar: { backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 12, fontWeight: "600", color: COLORS.primaryDark },
  tableWrap: { marginTop: 16, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md },
  tr: { flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  thead: { backgroundColor: COLORS.surface },
  th: { fontSize: 10, fontWeight: "600", color: COLORS.muted, textTransform: "uppercase", paddingVertical: 10 },
  colName: { width: 150, paddingHorizontal: 10 },
  col: { width: 120, paddingHorizontal: 10, paddingVertical: 10 },
  nameCell: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10 },
  td: { fontSize: 12, color: COLORS.muted, flexShrink: 1 },
  tdStrong: { fontSize: 12, fontWeight: "600", color: COLORS.ink },
  tdMuted: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  changed: { backgroundColor: COLORS.amberSoft, color: COLORS.amberDark, fontWeight: "600" },
  pressed: { backgroundColor: COLORS.surface },
});
