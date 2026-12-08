import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import Flag from "../components/Flag";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ChipGroup from "../components/ChipGroup";
import Field from "../components/Field";
import ScreenHeader from "../components/ScreenHeader";
import { MOCK_PLAYERS, Player } from "../data";
import { tc } from "../i18n";
import { timeAgo } from "../i18n/format";
import {
  EMPTY_REPORT,
  LEVELS,
  Level,
  RATING_KEYS,
  ScoutReport,
  VERDICTS,
  Verdict,
  overallScore,
} from "../scouting";
import { COLORS, RADIUS } from "../theme";

type Props = {
  reports: ScoutReport[];
  onChange: (reports: ScoutReport[]) => void;
  // Si se abre desde el perfil de un jugador, arranca escribiendo un informe para él.
  startWithPlayerId?: string | null;
  onOpenPlayer: (player: Player) => void;
  onBack: () => void;
};

type Draft = Omit<ScoutReport, "id" | "daysAgo"> & { id?: string };

const playerById = (id: string) => MOCK_PLAYERS.find((p) => p.id === id);

// Confirmación que funciona en el teléfono y en la web.
function confirm(message: string, cancel: string, onYes: () => void) {
  if (Platform.OS === "web") {
    if (globalThis.confirm?.(message)) onYes();
    return;
  }
  Alert.alert(message, undefined, [
    { text: cancel, style: "cancel" },
    { text: "OK", style: "destructive", onPress: onYes },
  ]);
}

function ScoreRing({ value }: { value: number | null }) {
  return (
    <View style={[styles.ring, value === null && styles.ringOff]}>
      <Text style={[styles.ringValue, value === null && styles.ringValueOff]}>{value === null ? "–" : value.toFixed(1)}</Text>
    </View>
  );
}

// Informes de scouting (/mis-informes): lista con filtro por recomendación y búsqueda,
// tarjeta plegable con la nota, niveles y áreas, y el editor para crear o modificar.
export default function ReportsScreen({ reports, onChange, startWithPlayerId, onOpenPlayer, onBack }: Props) {
  const { t } = useTranslation();
  const [verdict, setVerdict] = useState<Verdict | "">("");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(
    startWithPlayerId ? { ...EMPTY_REPORT, playerId: startWithPlayerId } : null,
  );

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return reports.filter((r) => {
      const name = playerById(r.playerId)?.name.toLowerCase() ?? "";
      return (!verdict || r.verdict === verdict) && (!needle || name.includes(needle));
    });
  }, [reports, verdict, q]);

  // ------------------------------------------------------------ editor
  if (draft) {
    const player = draft.playerId ? playerById(draft.playerId) : undefined;
    const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));
    const canSave =
      !!draft.playerId &&
      (Object.keys(draft.ratings).length > 0 || !!draft.summary.trim() || !!draft.verdict);
    const save = () => {
      if (!canSave) return;
      if (draft.id) {
        onChange(reports.map((r) => (r.id === draft.id ? { ...r, ...draft, daysAgo: 0 } as ScoutReport : r)));
      } else {
        const created: ScoutReport = { ...draft, id: "r" + Date.now(), daysAgo: 0 } as ScoutReport;
        onChange([created, ...reports]);
        setOpenId(created.id);
      }
      setDraft(null);
    };
    const levelOptions = LEVELS.map((l) => ({ value: l, label: t("scout." + l) }));

    return (
      <View style={styles.screen}>
        <ScreenHeader title={draft.id ? t("scout.editReport") : t("scout.newReport")} onBack={() => setDraft(null)} />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {player ? (
            <View style={styles.playerBox}>
              <Text style={styles.playerName}>
                <Flag country={player.country} size={13} /> {player.name}
              </Text>
              <Text style={styles.playerMeta}>
                {tc(player.position)} · {player.age} · {player.club}
              </Text>
            </View>
          ) : (
            <>
              <Text style={styles.label}>{t("scout.findPlayers")}</Text>
              {MOCK_PLAYERS.map((p) => (
                <Pressable key={p.id} onPress={() => set("playerId", p.id)} style={({ pressed }) => [styles.pick, pressed && styles.pressed]}>
                  <Text style={styles.pickName}>
                    <Flag country={p.country} size={13} /> {p.name}
                  </Text>
                  <Text style={styles.playerMeta}>{tc(p.position)}</Text>
                </Pressable>
              ))}
            </>
          )}

          {player && (
            <>
              <Field
                label={t("scout.context")}
                value={draft.context}
                onChangeText={(v) => set("context", v)}
                placeholder="vs … · dd/mm/aaaa"
              />

              <Text style={styles.label}>{t("scout.ratings")}</Text>
              {RATING_KEYS.map((k) => (
                <View key={k} style={styles.rateRow}>
                  <Text style={styles.rateLabel}>{t("scout.r_" + k)}</Text>
                  <View style={styles.dots}>
                    {[1, 2, 3, 4, 5].map((n) => {
                      const on = (draft.ratings[k] ?? 0) >= n;
                      return (
                        <Pressable
                          key={n}
                          hitSlop={4}
                          onPress={() => {
                            const next = { ...draft.ratings };
                            if (next[k] === n) delete next[k];
                            else next[k] = n;
                            set("ratings", next);
                          }}
                          style={[styles.dot, on && styles.dotOn]}
                        >
                          <Text style={[styles.dotText, on && styles.dotTextOn]}>{n}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}

              <ChipGroup
                label={t("scout.verdict")}
                options={VERDICTS.map((v) => ({ value: v, label: t("scout.v_" + v) }))}
                value={draft.verdict ?? ""}
                onChange={(v) => set("verdict", draft.verdict === v ? null : (v as Verdict))}
              />
              <ChipGroup
                label={t("scout.levelNow")}
                options={levelOptions}
                value={draft.levelNow ?? ""}
                onChange={(v) => set("levelNow", v as Level)}
              />
              <ChipGroup
                label={t("scout.levelPotential")}
                options={levelOptions}
                value={draft.levelPotential ?? ""}
                onChange={(v) => set("levelPotential", v as Level)}
              />

              <Field label={t("scout.summary")} value={draft.summary} onChangeText={(v) => set("summary", v)} placeholder={t("scout.summaryPh")} />
              <Field
                label={t("scout.strengths")}
                value={draft.strengths}
                onChangeText={(v) => set("strengths", v)}
                placeholder={t("scout.strengthsPh")}
                multiline
                style={styles.multi}
              />
              <Field
                label={t("scout.weaknesses")}
                value={draft.weaknesses}
                onChangeText={(v) => set("weaknesses", v)}
                placeholder={t("scout.weaknessesPh")}
                multiline
                style={styles.multi}
              />

              <Pressable onPress={() => set("isPublic", !draft.isPublic)} style={styles.check}>
                <Ionicons name={draft.isPublic ? "checkbox" : "square-outline"} size={20} color={draft.isPublic ? COLORS.primary : COLORS.subtle} />
                <Text style={styles.checkText}>{t("scout.isPublic")}</Text>
              </Pressable>

              <Pressable disabled={!canSave} onPress={save} style={({ pressed }) => [styles.primary, !canSave && styles.off, pressed && styles.dim]}>
                <Text style={styles.primaryText}>{t("scout.saveReport")}</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </View>
    );
  }

  // ------------------------------------------------------------ lista
  const levelIdx = (l: Level | null) => (l ? LEVELS.indexOf(l) : -1);

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("scout.reportsTitle")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={styles.hint}>{t("scout.pageReportsSub")}</Text>

        <Pressable onPress={() => setDraft({ ...EMPTY_REPORT, playerId: "" })} style={({ pressed }) => [styles.primary, pressed && styles.dim]}>
          <Ionicons name="create-outline" size={17} color={COLORS.white} />
          <Text style={styles.primaryText}>{t("scout.newReport")}</Text>
        </Pressable>

        <View style={styles.search}>
          <Ionicons name="search" size={15} color={COLORS.subtle} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t("scout.searchPlayer")}
            placeholderTextColor={COLORS.subtle}
            style={styles.searchInput}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {(["", ...VERDICTS] as (Verdict | "")[]).map((v) => {
            const on = verdict === v;
            return (
              <Pressable key={v || "all"} onPress={() => setVerdict(v)} style={[styles.chip, on && styles.chipOn]}>
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{v ? t("scout.v_" + v) : t("scout.all")}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {shown.length === 0 ? (
          <Text style={styles.empty}>{t("scout.emptyMine")}</Text>
        ) : (
          shown.map((r) => {
            const p = playerById(r.playerId);
            const open = openId === r.id;
            const score = overallScore(r.ratings);
            return (
              <View key={r.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <ScoreRing value={score} />
                  <View style={styles.flex}>
                    <Pressable onPress={() => p && onOpenPlayer(p)}>
                      <Text style={styles.cardName}>{p?.name ?? "—"}</Text>
                    </Pressable>
                    {p && <Text style={styles.playerMeta}>{tc(p.position)}</Text>}
                    <Text style={styles.playerMeta}>{r.context || t("scout.generalReport")}</Text>
                    <Text style={styles.small}>
                      {t("scout.you")} · {timeAgo(t, r.daysAgo * 24)}
                    </Text>
                    <View style={styles.badges}>
                      {r.verdict && (
                        <Text style={[styles.pill, r.verdict === "SIGN" ? styles.pillSign : r.verdict === "FOLLOW" ? styles.pillFollow : styles.pillDiscard]}>
                          {t("scout.v_" + r.verdict)}
                        </Text>
                      )}
                      <View style={styles.vis}>
                        <Ionicons name={r.isPublic ? "eye-outline" : "lock-closed-outline"} size={11} color={r.isPublic ? COLORS.primaryDark : COLORS.subtle} />
                        <Text style={[styles.small, r.isPublic && { color: COLORS.primaryDark }]}>
                          {r.isPublic ? t("scout.publicBadge") : t("scout.privateBadge")}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                {!!r.summary && <Text style={styles.quote}>“{r.summary}”</Text>}

                {(r.levelNow || r.levelPotential) && (
                  <View style={styles.levels}>
                    <View style={styles.levelBar}>
                      {LEVELS.map((l, i) => {
                        const now = i <= levelIdx(r.levelNow);
                        const pot = !now && i <= levelIdx(r.levelPotential);
                        return <View key={l} style={[styles.seg, now ? styles.segNow : pot ? styles.segPot : null]} />;
                      })}
                    </View>
                    <Text style={styles.levelText}>
                      {r.levelNow ? `${t("scout.levelNow")}: ${t("scout." + r.levelNow)}` : ""}
                      {r.levelNow && r.levelPotential ? "   " : ""}
                      {r.levelPotential ? `${t("scout.levelPotential")}: ${t("scout." + r.levelPotential)}` : ""}
                    </Text>
                  </View>
                )}

                {open && (
                  <View style={styles.more}>
                    {RATING_KEYS.filter((k) => r.ratings[k]).map((k) => (
                      <View key={k} style={styles.barRow}>
                        <Text style={styles.barLabel}>{t("scout.r_" + k)}</Text>
                        <View style={styles.barTrack}>
                          <View style={[styles.barFill, { width: `${((r.ratings[k] ?? 0) / 5) * 100}%` }]} />
                        </View>
                        <Text style={styles.barValue}>{r.ratings[k]}</Text>
                      </View>
                    ))}
                    {!!r.strengths && (
                      <>
                        <Text style={styles.subTitle}>{t("scout.strengths")}</Text>
                        <Text style={styles.body}>{r.strengths}</Text>
                      </>
                    )}
                    {!!r.weaknesses && (
                      <>
                        <Text style={styles.subTitle}>{t("scout.weaknesses")}</Text>
                        <Text style={styles.body}>{r.weaknesses}</Text>
                      </>
                    )}
                  </View>
                )}

                <View style={styles.actions}>
                  <Pressable onPress={() => setOpenId(open ? null : r.id)} hitSlop={6}>
                    <Text style={styles.link}>{open ? t("scout.showLess") : t("scout.showMore")}</Text>
                  </Pressable>
                  <View style={styles.icons}>
                    <Pressable
                      hitSlop={6}
                      onPress={() => onChange(reports.map((x) => (x.id === r.id ? { ...x, isPublic: !x.isPublic } : x)))}
                    >
                      <Ionicons name={r.isPublic ? "eye-off-outline" : "eye-outline"} size={18} color={COLORS.muted} />
                    </Pressable>
                    <Pressable hitSlop={6} onPress={() => setDraft({ ...r })}>
                      <Ionicons name="pencil-outline" size={18} color={COLORS.muted} />
                    </Pressable>
                    <Pressable
                      hitSlop={6}
                      onPress={() => confirm(t("scout.confirmDelete"), t("common.cancel"), () => onChange(reports.filter((x) => x.id !== r.id)))}
                    >
                      <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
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
  content: { padding: 16, paddingBottom: 40 },
  flex: { flex: 1, minWidth: 0 },
  hint: { fontSize: 14, color: COLORS.muted, lineHeight: 20 },
  primary: {
    marginTop: 14,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryText: { fontSize: 15, fontWeight: "500", color: COLORS.white },
  off: { opacity: 0.4 },
  dim: { opacity: 0.85 },
  pressed: { backgroundColor: COLORS.surface },
  search: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    backgroundColor: COLORS.surface,
  },
  searchInput: { flex: 1, height: 40, fontSize: 14, color: COLORS.ink },
  chips: { gap: 6, paddingVertical: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipOn: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  chipText: { fontSize: 13, fontWeight: "500", color: COLORS.muted },
  chipTextOn: { color: COLORS.white },
  empty: {
    fontSize: 14,
    color: COLORS.muted,
    lineHeight: 20,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 18,
    backgroundColor: COLORS.surface,
  },
  card: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 14, marginBottom: 12 },
  cardTop: { flexDirection: "row", gap: 12 },
  ring: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  ringOff: { borderColor: COLORS.border },
  ringValue: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  ringValueOff: { color: COLORS.subtle },
  cardName: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  playerMeta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  small: { fontSize: 11, color: COLORS.subtle, marginTop: 2 },
  badges: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6 },
  pill: {
    fontSize: 11,
    fontWeight: "600",
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    overflow: "hidden",
  },
  pillSign: { backgroundColor: COLORS.primarySoft, color: COLORS.primaryDark },
  pillFollow: { backgroundColor: COLORS.amberSoft, color: COLORS.amber },
  pillDiscard: { backgroundColor: COLORS.divider, color: COLORS.muted },
  vis: { flexDirection: "row", alignItems: "center", gap: 3 },
  quote: {
    marginTop: 12,
    fontSize: 14,
    fontStyle: "italic",
    color: COLORS.ink,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  levels: { marginTop: 12 },
  levelBar: { flexDirection: "row", gap: 3 },
  seg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.divider },
  segNow: { backgroundColor: COLORS.brand },
  segPot: { backgroundColor: COLORS.primaryBorder },
  levelText: { fontSize: 12, color: COLORS.muted, marginTop: 6 },
  more: { marginTop: 12, borderTopWidth: 1, borderTopColor: COLORS.divider, paddingTop: 12 },
  barRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  barLabel: { width: 90, fontSize: 12, color: COLORS.muted },
  barTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.divider, overflow: "hidden" },
  barFill: { height: 6, backgroundColor: COLORS.primary },
  barValue: { width: 14, fontSize: 12, fontWeight: "600", color: COLORS.ink, textAlign: "right" },
  subTitle: { fontSize: 13, fontWeight: "600", color: COLORS.ink, marginTop: 10 },
  body: { fontSize: 13, color: COLORS.muted, marginTop: 3, lineHeight: 19 },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  link: { fontSize: 13, fontWeight: "500", color: COLORS.primaryDark },
  icons: { flexDirection: "row", gap: 18 },
  // editor
  playerBox: { padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, marginBottom: 14 },
  playerName: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  label: { fontSize: 13, fontWeight: "500", color: COLORS.ink, marginTop: 6, marginBottom: 8 },
  pick: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  pickName: { fontSize: 15, color: COLORS.ink },
  rateRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  rateLabel: { fontSize: 14, color: COLORS.ink },
  dots: { flexDirection: "row", gap: 6 },
  dot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  dotOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  dotText: { fontSize: 13, color: COLORS.muted },
  dotTextOn: { color: COLORS.white, fontWeight: "600" },
  multi: { minHeight: 80, textAlignVertical: "top" },
  check: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginTop: 6 },
  checkText: { flex: 1, fontSize: 13, color: COLORS.ink, lineHeight: 19 },
});
