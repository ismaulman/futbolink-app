import { Ionicons } from "@expo/vector-icons";
import { ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import { POSITIONS } from "../data";
import { tc } from "../i18n";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

// Mismas escalas que la web (components/Scouting/proText.ts y scoutingText.ts).
const RATING_KEYS = ["technique", "physical", "tactical", "mental", "speed", "aerial"] as const;
const VERDICTS = ["SIGN", "FOLLOW", "DISCARD"] as const;
const LEVELS = ["L1", "L2", "L3", "L4", "L5", "L6"] as const;
type Group = "GK" | "DEF" | "MID" | "ATT";
const ATTRIBUTE_GROUPS: Record<Group, readonly string[]> = {
  GK: ["reflexes", "handling", "gkPositioning", "oneOnOne", "crosses", "distribution", "communication"],
  DEF: ["tackling", "marking", "positioning", "aerialDuels", "anticipation", "buildUp", "recoverySpeed"],
  MID: ["passing", "vision", "firstTouch", "ballRetention", "pressing", "workRate", "longShot"],
  ATT: ["finishing", "dribbling", "movement", "firstTouch", "heading", "linkUp", "pressing"],
};
function groupForPosition(p?: string | null): Group {
  const s = String(p ?? "").toLowerCase();
  if (/arquer|portier|goalkeeper|guarda|porter|keeper/.test(s)) return "GK";
  if (/defens|central|lateral|l[ií]bero|difens|terzin|back|zaguei|stopper|carrilero/.test(s)) return "DEF";
  if (/medio|centrocamp|median|volante|interior|pivot|pivote|midfield|m[eé]dio|regista|mezzala|enganche|trequart|mediap/.test(s)) return "MID";
  return "ATT";
}
// Nota sobre 10: promedio de áreas y atributos (1–5) × 2.
function overallScore(ratings?: Record<string, number> | null, attrs?: Record<string, number> | null): number | null {
  const vals = [...Object.values(ratings ?? {}), ...Object.values(attrs ?? {})].filter((v) => v >= 1 && v <= 5);
  if (!vals.length) return null;
  return (vals.reduce((a, b) => a + b, 0) / vals.length) * 2;
}
const PLAYER_POSITIONS = POSITIONS.filter((p) => p !== "Todas");
const VERDICT_COLOR: Record<string, { bg: string; fg: string; solid: string }> = {
  SIGN: { bg: "#EEF7EB", fg: "#2F621F", solid: COLORS.primary },
  FOLLOW: { bg: "#FFFBEB", fg: "#B45309", solid: "#F59E0B" },
  DISCARD: { bg: COLORS.surface, fg: COLORS.muted, solid: "#4B5563" },
};

export type ReportTarget = { id: string; name: string; position?: string | null };

function fmtDate(iso: string | null | undefined, lang: string) {
  if (!iso) return "";
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(+d)) return "";
  return d.toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" });
}

function confirm(message: string, cancel: string, ok: string, onYes: () => void) {
  if (Platform.OS === "web") {
    if (globalThis.confirm?.(message)) onYes();
    return;
  }
  Alert.alert(message, undefined, [
    { text: cancel, style: "cancel" },
    { text: ok, style: "destructive", onPress: onYes },
  ]);
}

function ScoreRing({ value, size = 52 }: { value: number | null; size?: number }) {
  const color = value === null ? COLORS.subtle : value >= 7 ? COLORS.primary : value >= 5 ? "#F59E0B" : "#9CA3AF";
  return (
    <View style={[styles.ring, { width: size, height: size, borderRadius: size / 2, borderColor: color }]}>
      <Text style={[styles.ringValue, { color: value === null ? COLORS.subtle : COLORS.ink }]}>{value === null ? "–" : value.toFixed(1)}</Text>
    </View>
  );
}

// ============================================================ Informes de scouting (lista real)
type Props = {
  startWith?: ReportTarget | null; // abierto desde el perfil de un jugador: arranca el editor
  onOpenPlayer: (id: string) => void;
  onOpenPlans: () => void;
  onBack: () => void;
  onEditingChange?: (open: boolean) => void; // para esconder la barra de abajo mientras se escribe
};

export default function LiveReportsScreen({ startWith, onOpenPlayer, onOpenPlans, onBack, onEditingChange }: Props) {
  const { t, i18n } = useTranslation();
  const [scope, setScope] = useState<"mine" | "team">("mine");
  const [data, setData] = useState<Awaited<ReturnType<typeof api.fetchMyReports>> | null>(null);
  const [error, setError] = useState(false);
  const [access, setAccess] = useState<api.ScoutAccess | null>(null);
  const [verdict, setVerdict] = useState("");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<{ target: ReportTarget; report: api.LiveReport | null } | null>(
    startWith ? { target: startWith, report: null } : null,
  );

  const editingOpen = !!editing;
  useEffect(() => {
    onEditingChange?.(editingOpen);
  }, [editingOpen]);
  useEffect(() => () => onEditingChange?.(false), []);

  const load = useCallback(async () => {
    try {
      setError(false);
      setData(await api.fetchMyReports(scope));
    } catch {
      setError(true);
    }
  }, [scope]);
  const loadAccess = useCallback(() => {
    api.fetchScoutAccess().then(setAccess);
  }, []);
  useEffect(() => {
    setData(null);
    load();
  }, [load]);
  useEffect(loadAccess, [loadAccess]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data?.items ?? []).filter((r) => (!verdict || r.verdict === verdict) && (!needle || r.playerName.toLowerCase().includes(needle)));
  }, [data, verdict, q]);

  const patch = (id: string, p: Partial<api.LiveReport>) =>
    setData((d) => (d ? { ...d, items: d.items.map((x) => (x.id === id ? { ...x, ...p } : x)) } : d));

  const remove = (r: api.LiveReport) =>
    confirm(t("sct.confirmDelete"), t("common.cancel", { defaultValue: "Cancelar" }), t("pro.delete"), async () => {
      try {
        await api.deleteReport(r.id);
        haptic.success();
        setData((d) => (d ? { ...d, items: d.items.filter((x) => x.id !== r.id) } : d));
        loadAccess();
      } catch {
        haptic.warning();
      }
    });

  const togglePublic = async (r: api.LiveReport) => {
    haptic.select();
    patch(r.id, { isPublic: !r.isPublic });
    try {
      patch(r.id, { isPublic: await api.setReportPublic(r.id, !r.isPublic) });
    } catch {
      patch(r.id, { isPublic: r.isPublic });
    }
  };

  if (editing) {
    return (
      <ReportEditor
        target={editing.target}
        report={editing.report}
        access={access}
        onOpenPlans={onOpenPlans}
        onClose={() => {
          setEditing(null);
          if (startWith && !data?.items.length) onBack();
        }}
        onSaved={(saved) => {
          setEditing(null);
          setOpenId(saved.id);
          setData((d) =>
            d
              ? {
                  ...d,
                  items: d.items.some((x) => x.id === saved.id)
                    ? d.items.map((x) => (x.id === saved.id ? { ...x, ...saved, playerName: saved.playerName || x.playerName, playerImg: saved.playerImg ?? x.playerImg } : x))
                    : [{ ...saved, playerName: saved.playerName || editing.target.name }, ...d.items],
                }
              : d,
          );
          loadAccess();
        }}
      />
    );
  }

  const lim = access && !access.paid && access.limits.reports !== null ? access.limits.reports : null;

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("sct.reportsTitle")} onBack={onBack} />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              loadAccess();
              setRefreshing(false);
            }}
          />
        }
      >
        <Text style={styles.sub}>{t("sct.pageReportsSub")}</Text>

        {lim !== null && access && (
          <View style={styles.planBox}>
            <View style={styles.planTop}>
              <View style={styles.freeTag}>
                <Text style={styles.freeTagText}>{t("sct.freePlan")}</Text>
              </View>
              <Text style={styles.planCount}>
                {access.used.reports}/{lim}
              </Text>
              <Pressable onPress={onOpenPlans} hitSlop={6}>
                <Text style={styles.link}>{t("sct.seePlansShort")}</Text>
              </Pressable>
            </View>
            <View style={styles.planTrack}>
              <Animated.View layout={LinearTransition} style={[styles.planFill, { width: `${Math.min(100, (access.used.reports / Math.max(1, lim)) * 100)}%` }]} />
            </View>
          </View>
        )}
        {!!data?.teamLocked.length && (
          <Pressable onPress={onOpenPlans} style={styles.lockedBox}>
            <Ionicons name="lock-closed-outline" size={16} color={COLORS.muted} />
            <Text style={styles.lockedText}>
              {t("sct.teamLockedMsg", { team: data.teamLocked.join(", ") })} <Text style={styles.link}>{t("sct.seePlansShort")} →</Text>
            </Text>
          </Pressable>
        )}

        {!!data?.hasTeam && (
          <View style={styles.segment}>
            {(["mine", "team"] as const).map((s) => (
              <Pressable key={s} onPress={() => (haptic.select(), setScope(s))} style={[styles.segBtn, scope === s && styles.segBtnOn]}>
                <Text style={[styles.segText, scope === s && styles.segTextOn]}>{s === "mine" ? t("sct.tabMine") : t("sct.tabTeam")}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {scope === "team" && !!data?.teams.length && <Text style={styles.teamOf}>{t("sct.teamOf", { team: data.teams.join(", ") })}</Text>}

        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={COLORS.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder={t("sct.searchPlayer")} placeholderTextColor={COLORS.subtle} style={styles.searchInput} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} style={{ marginHorizontal: -16 }}>
          {["", ...VERDICTS].map((v) => {
            const on = verdict === v;
            return (
              <PressableScale key={v || "all"} scaleTo={0.95} onPress={() => (haptic.select(), setVerdict(on && v ? "" : v))} style={[styles.filter, on && styles.filterOn]}>
                <Text style={[styles.filterText, on && styles.filterTextOn]}>{v ? t(`sct.v_${v}`) : t("sct.all")}</Text>
              </PressableScale>
            );
          })}
        </ScrollView>

        {data === null && !error && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />}
        {error && (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{t("rep.loadError")}</Text>
            <Button title={t("orgw.retry")} variant="outline" size="md" onPress={load} />
          </View>
        )}
        {data && shown.length === 0 && (
          <Animated.View entering={FadeIn} style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="document-text-outline" size={28} color={COLORS.primaryDark} />
            </View>
            <Text style={styles.emptyText}>{scope === "team" ? t("sct.emptyTeam") : t("sct.emptyMine")}</Text>
          </Animated.View>
        )}

        {shown.map((r, i) => (
          <ReportCard
            key={r.id}
            index={i}
            report={r}
            lang={i18n.language}
            open={openId === r.id}
            onToggle={() => (haptic.tap(), setOpenId(openId === r.id ? null : r.id))}
            onOpenPlayer={() => onOpenPlayer(r.playerId)}
            onEdit={r.mine ? () => setEditing({ target: { id: r.playerId, name: r.playerName, position: r.playerPosition }, report: r }) : undefined}
            onDelete={r.mine ? () => remove(r) : undefined}
            onTogglePublic={r.mine ? () => togglePublic(r) : undefined}
          />
        ))}
      </ScrollView>
    </View>
  );
}

// ------------------------------------------------------------ tarjeta de informe
function ReportCard({
  report: r,
  index,
  lang,
  open,
  onToggle,
  onOpenPlayer,
  onEdit,
  onDelete,
  onTogglePublic,
}: {
  report: api.LiveReport;
  index: number;
  lang: string;
  open: boolean;
  onToggle: () => void;
  onOpenPlayer: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onTogglePublic?: () => void;
}) {
  const { t } = useTranslation();
  const d = r.details;
  const groupAttrs = d.group ? ATTRIBUTE_GROUPS[d.group] ?? [] : [];
  const attrs = Object.entries(d.attrs ?? {}).filter(([k]) => groupAttrs.includes(k));
  const score = overallScore(r.ratings, Object.fromEntries(attrs));
  const context = r.matchLabel || [r.seenMatch, fmtDate(r.seenDate, lang)].filter(Boolean).join(" · ") || t("pro.generalReport");
  const vc = r.verdict ? VERDICT_COLOR[r.verdict] : null;
  const lvl = (l?: string | null) => (l ? LEVELS.indexOf(l as (typeof LEVELS)[number]) : -1);
  const pos = r.playerPosition || d.positionPlayed;

  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 6) * 45)} layout={LinearTransition} style={styles.card}>
      <Pressable onPress={onToggle}>
        <View style={styles.cardTop}>
          <ScoreRing value={score} />
          <View style={styles.flex}>
            <Pressable onPress={onOpenPlayer} hitSlop={4} style={styles.playerRow}>
              {r.playerImg ? <Image source={{ uri: r.playerImg }} style={styles.playerImg} /> : null}
              <Text style={styles.playerName} numberOfLines={1}>
                {r.playerName || "—"}
              </Text>
            </Pressable>
            {!!pos && <Text style={styles.meta}>{tc(pos)}</Text>}
            <Text style={styles.context} numberOfLines={2}>
              {context}
            </Text>
            <Text style={styles.meta}>
              {r.mine ? t("pro.you") : t("pro.by", { name: r.authorName })} · {fmtDate(r.updatedAt, lang)}
              {d.seenAs ? ` · ${t(`pro.seen_${d.seenAs}`)}` : ""}
            </Text>
          </View>
          <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={COLORS.subtle} />
        </View>
        <View style={styles.badges}>
          {vc && (
            <View style={[styles.pill, { backgroundColor: vc.bg }]}>
              <Text style={[styles.pillText, { color: vc.fg }]}>{t(`sct.v_${r.verdict}`)}</Text>
            </View>
          )}
          {r.mine && (
            <View style={[styles.pill, { backgroundColor: COLORS.surface }]}>
              <Ionicons name={r.isPublic ? "eye-outline" : "lock-closed-outline"} size={11} color={COLORS.muted} />
              <Text style={[styles.pillText, { color: COLORS.muted }]}>{r.isPublic ? t("pro.publicBadge") : t("pro.privateBadge")}</Text>
            </View>
          )}
        </View>
        {(d.levelNow || d.levelPotential) && (
          <View style={styles.levelBox}>
            <View style={styles.levelBar}>
              {LEVELS.map((l, i) => {
                const now = i <= lvl(d.levelNow);
                const pot = !now && i <= lvl(d.levelPotential);
                return <View key={l} style={[styles.levelSeg, now && { backgroundColor: COLORS.primary }, pot && { backgroundColor: COLORS.primaryBorder }]} />;
              })}
            </View>
            <Text style={styles.levelText}>
              {d.levelNow ? `${t("pro.levelNow")}: ${t(`pro.${d.levelNow}`)}` : ""}
              {d.levelNow && d.levelPotential ? "  ·  " : ""}
              {d.levelPotential ? `${t("pro.levelPotential")}: ${t(`pro.${d.levelPotential}`)}` : ""}
            </Text>
          </View>
        )}
        {!!d.summary && <Text style={styles.summary}>{d.summary}</Text>}
      </Pressable>

      {open && (
        <Animated.View entering={FadeIn.duration(220)}>
          {RATING_KEYS.some((k) => r.ratings[k]) && (
            <Section title={t("pro.areasTitle")}>
              {RATING_KEYS.filter((k) => r.ratings[k]).map((k) => (
                <Bar key={k} label={t(`pro.r_${k}`)} value={r.ratings[k]} />
              ))}
            </Section>
          )}
          {attrs.length > 0 && (
            <Section title={t("pro.attrsTitle", { group: t(`pro.group_${d.group}`) })}>
              {attrs.map(([k, v]) => (
                <Bar key={k} label={t(`pro.a_${k}`)} value={v} />
              ))}
            </Section>
          )}
          {!!d.moments?.length && (
            <Section title={t("pro.momentsTitle")}>
              {d.moments.map((m, i) => (
                <View key={i} style={styles.moment}>
                  <View style={[styles.momentDot, { backgroundColor: m.good ? "#16A34A" : "#F97316" }]} />
                  <Text style={styles.momentMin}>{m.minute}'</Text>
                  <Text style={styles.momentNote}>{m.note}</Text>
                </View>
              ))}
            </Section>
          )}
          {!!r.strengths && (
            <Section title={t("pro.strengths")}>
              <Text style={styles.body}>{r.strengths}</Text>
            </Section>
          )}
          {!!r.weaknesses && (
            <Section title={t("pro.weaknesses")}>
              <Text style={styles.body}>{r.weaknesses}</Text>
            </Section>
          )}
          {(d.foot || d.build || d.confidence) && (
            <View style={[styles.badges, { marginTop: 12 }]}>
              {d.foot && <Tag text={t(`pro.foot_${d.foot}`)} />}
              {d.build && <Tag text={t(`pro.build_${d.build}`)} />}
              {d.confidence && <Tag text={`${t("pro.confidence")}: ${t(`pro.conf_${d.confidence}`)}`} />}
            </View>
          )}
          {(onEdit || onDelete || onTogglePublic) && (
            <>
              <View style={styles.actions}>
                {onEdit && <Action icon="create-outline" label={t("pro.edit")} onPress={onEdit} />}
                {onDelete && <Action icon="trash-outline" label={t("pro.delete")} danger onPress={onDelete} />}
              </View>
              {onTogglePublic && (
                <Pressable onPress={onTogglePublic} style={styles.publicToggle}>
                  <Ionicons name={r.isPublic ? "checkbox" : "square-outline"} size={20} color={r.isPublic ? COLORS.primary : COLORS.muted} />
                  <Text style={styles.publicToggleText}>{t("pro.makePublic")}</Text>
                </Pressable>
              )}
            </>
          )}
        </Animated.View>
      )}
    </Animated.View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}
function Bar({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.barRow}>
      <Text style={styles.barLabel} numberOfLines={2}>
        {label}
      </Text>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${(value / 5) * 100}%` }]} />
      </View>
      <Text style={styles.barValue}>{value}</Text>
    </View>
  );
}
function Tag({ text }: { text: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: COLORS.surface }]}>
      <Text style={[styles.pillText, { color: COLORS.ink, fontWeight: "500" }]}>{text}</Text>
    </View>
  );
}
function Action({ icon, label, onPress, danger }: { icon: any; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.95} style={styles.action}>
      <Ionicons name={icon} size={16} color={danger ? COLORS.danger : COLORS.ink} />
      <Text style={[styles.actionText, danger && { color: COLORS.danger }]} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

// ============================================================ editor por pasos (mismos datos que la web)
type StepKey = "context" | "profile" | "areas" | "attrs" | "moments" | "words" | "level" | "verdict";
const STEPS: StepKey[] = ["context", "profile", "areas", "attrs", "moments", "words", "level", "verdict"];
const STEP_TITLE: Record<StepKey, string> = {
  context: "pro.seenAs",
  profile: "pro.positionPlayed",
  areas: "pro.areasTitle",
  attrs: "pro.attrsTitle",
  moments: "pro.momentsTitle",
  words: "pro.summary",
  level: "pro.levelTitle",
  verdict: "pro.verdict",
};
const OTHER = "__live__";

function ReportEditor({
  target,
  report,
  access,
  onOpenPlans,
  onClose,
  onSaved,
}: {
  target: ReportTarget;
  report: api.LiveReport | null;
  access: api.ScoutAccess | null;
  onOpenPlans: () => void;
  onClose: () => void;
  onSaved: (r: api.LiveReport) => void;
}) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const det = report?.details ?? {};
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [matches, setMatches] = useState<api.PlayerMatch[]>([]);
  const [mode, setMode] = useState<string>(report?.matchId ?? (report?.seenMatch || report?.seenDate ? OTHER : ""));
  const [seenMatch, setSeenMatch] = useState(report?.seenMatch ?? "");
  const [seenDate, setSeenDate] = useState(report?.seenDate ?? "");
  const [ratings, setRatings] = useState<Record<string, number>>({ ...(report?.ratings ?? {}) });
  const [group, setGroup] = useState<Group>(det.group ?? groupForPosition(target.position));
  const [attrs, setAttrs] = useState<Record<string, number>>({ ...(det.attrs ?? {}) });
  const [x, setX] = useState<api.ReportDetails>({
    seenAs: det.seenAs ?? (report?.matchId ? "VIDEO" : null),
    positionPlayed: det.positionPlayed ?? target.position ?? null,
    minutesSeen: det.minutesSeen ?? null,
    timesSeen: det.timesSeen ?? 1,
    foot: det.foot ?? null,
    build: det.build ?? null,
    levelNow: det.levelNow ?? null,
    levelPotential: det.levelPotential ?? null,
    confidence: det.confidence ?? null,
    summary: det.summary ?? "",
  });
  const [moments, setMoments] = useState(det.moments ?? []);
  const [draftMin, setDraftMin] = useState("");
  const [draftNote, setDraftNote] = useState("");
  const [draftGood, setDraftGood] = useState(true);
  const [strengths, setStrengths] = useState(report?.strengths ?? "");
  const [weaknesses, setWeaknesses] = useState(report?.weaknesses ?? "");
  const [verdict, setVerdict] = useState<string | null>(report?.verdict ?? null);
  const [isPublic, setIsPublic] = useState(!!report?.isPublic);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [limitHit, setLimitHit] = useState<{ max: number; paid: boolean } | null>(null);
  const set = <K extends keyof api.ReportDetails>(k: K, v: api.ReportDetails[K]) => setX((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    api.fetchPlayerMatches(target.id).then(setMatches);
  }, [target.id]);

  const atLimit =
    !report && access && access.limits.reports !== null && access.used.reports >= access.limits.reports
      ? { max: access.limits.reports, paid: access.paid }
      : limitHit;

  const groupAttrs = ATTRIBUTE_GROUPS[group];
  const score = overallScore(ratings, Object.fromEntries(Object.entries(attrs).filter(([k]) => groupAttrs.includes(k))));
  const k = STEPS[step];
  const last = step === STEPS.length - 1;

  const goStep = (i: number, d: 1 | -1 = 1) => {
    setDir(d);
    setStep(i);
  };
  const back = () => (step === 0 ? onClose() : goStep(step - 1, -1));

  const addMoment = () => {
    const note = draftNote.trim();
    if (!note) return;
    haptic.select();
    const minute = Math.max(0, Math.min(130, Number(draftMin) || 0));
    setMoments((p) => [...p, { minute, note, good: draftGood }].sort((a, b) => a.minute - b.minute).slice(0, 15));
    setDraftMin("");
    setDraftNote("");
  };

  const save = async () => {
    setSaving(true);
    setError("");
    const body: api.ReportBody = {
      matchId: mode && mode !== OTHER ? mode : null,
      seenMatch: mode === OTHER ? seenMatch : "",
      seenDate: mode === OTHER ? seenDate : "",
      ratings,
      strengths,
      weaknesses,
      verdict,
      isPublic,
      details: {
        ...x,
        group,
        attrs: Object.fromEntries(Object.entries(attrs).filter(([a]) => groupAttrs.includes(a))),
        moments,
      },
    };
    try {
      const saved = await api.saveReport(target.id, report?.id ?? null, body);
      feedback.success();
      onSaved(saved);
    } catch (e) {
      haptic.warning();
      const lim = api.scoutLimitFrom(e);
      if (lim?.kind === "reports") setLimitHit({ max: lim.max, paid: lim.paid });
      else setError((e as any)?.message && !/^HTTP/.test((e as any).message) ? (e as any).message : t("orgw.saveError"));
    } finally {
      setSaving(false);
    }
  };

  const chips = (options: { value: string; label: string }[], value: string | null | undefined, onChange: (v: any) => void) => (
    <View style={styles.chips}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <PressableScale key={o.value} scaleTo={0.95} onPress={() => (haptic.select(), onChange(on ? null : o.value))} style={[styles.chip, on && styles.chipOn]}>
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{o.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
  const fmt = (iso: string) => fmtDate(iso, i18n.language);

  let body: ReactNode = null;
  let heading = t(STEP_TITLE[k], { group: t(`pro.group_${group}`) });
  let desc = "";
  switch (k) {
    case "context":
      body = (
        <View>
          {chips(
            [
              { value: "VIDEO", label: t("pro.seen_VIDEO") },
              { value: "LIVE", label: t("pro.seen_LIVE") },
            ],
            x.seenAs,
            (v) => set("seenAs", v),
          )}
          <Text style={[styles.label, styles.mtLg]}>{t("pro.whichMatch")}</Text>
          <View style={styles.stack}>
            {matches.map((m) => {
              const on = mode === m.id;
              return (
                <PressableScale key={m.id} scaleTo={0.98} onPress={() => (haptic.select(), setMode(m.id))} style={[styles.option, on && styles.optionOn]}>
                  <Text style={[styles.optionText, on && styles.optionTextOn]}>vs {m.rival}</Text>
                  {!!m.result && <Text style={styles.meta}>{m.result}</Text>}
                  <Text style={styles.meta}>{fmt(m.date)}</Text>
                </PressableScale>
              );
            })}
            <View style={styles.chips}>
              {[
                { value: OTHER, label: t("pro.matchOther") },
                { value: "", label: t("pro.matchGeneral") },
              ].map((o) => {
                const on = mode === o.value;
                return (
                  <PressableScale key={o.value || "g"} scaleTo={0.95} onPress={() => (haptic.select(), setMode(o.value))} style={[styles.chip, on && styles.chipOn]}>
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{o.label}</Text>
                  </PressableScale>
                );
              })}
            </View>
            {mode === OTHER && (
              <Animated.View entering={FadeIn} style={styles.stack}>
                <TextInput
                  value={seenMatch}
                  onChangeText={(v) => setSeenMatch(v.slice(0, 200))}
                  placeholder={t("pro.matchOtherPh")}
                  placeholderTextColor={COLORS.subtle}
                  style={styles.input}
                />
                <TextInput
                  value={seenDate}
                  onChangeText={(v) => setSeenDate(v.replace(/[^0-9-]/g, "").slice(0, 10))}
                  placeholder={`${t("pro.seenDate")} (AAAA-MM-DD)`}
                  placeholderTextColor={COLORS.subtle}
                  keyboardType="numbers-and-punctuation"
                  style={styles.input}
                />
              </Animated.View>
            )}
          </View>
          <View style={[styles.row2, styles.mtLg]}>
            <View style={styles.flex}>
              <Text style={styles.label}>{t("pro.minutesSeen")}</Text>
              <TextInput
                value={x.minutesSeen != null ? String(x.minutesSeen) : ""}
                onChangeText={(v) => set("minutesSeen", v ? Math.min(130, Number(v.replace(/\D/g, ""))) : null)}
                placeholder="90"
                placeholderTextColor={COLORS.subtle}
                keyboardType="number-pad"
                style={[styles.input, styles.minw0]}
              />
            </View>
            <View style={styles.flex}>
              <Text style={styles.label}>{t("pro.timesSeen")}</Text>
              <TextInput
                value={x.timesSeen != null ? String(x.timesSeen) : ""}
                onChangeText={(v) => set("timesSeen", v ? Math.min(50, Number(v.replace(/\D/g, ""))) : null)}
                placeholder="1"
                placeholderTextColor={COLORS.subtle}
                keyboardType="number-pad"
                style={[styles.input, styles.minw0]}
              />
            </View>
          </View>
        </View>
      );
      break;

    case "profile":
      body = (
        <View>
          {chips(
            PLAYER_POSITIONS.map((p) => ({ value: p, label: tc(p) })),
            x.positionPlayed,
            (v) => {
              set("positionPlayed", v);
              if (v) setGroup(groupForPosition(v));
            },
          )}
          <Text style={[styles.sectionHead, styles.mtLg]}>{t("pro.profileTitle")}</Text>
          <Text style={styles.label}>{t("pro.foot")}</Text>
          {chips(
            (["RIGHT", "LEFT", "BOTH"] as const).map((v) => ({ value: v, label: t(`pro.foot_${v}`) })),
            x.foot,
            (v) => set("foot", v),
          )}
          <Text style={[styles.label, { marginTop: 16 }]}>{t("pro.build")}</Text>
          {chips(
            (["SLIM", "ATHLETIC", "STRONG"] as const).map((v) => ({ value: v, label: t(`pro.build_${v}`) })),
            x.build,
            (v) => set("build", v),
          )}
        </View>
      );
      break;

    case "areas":
      desc = t("pro.scaleHint");
      body = (
        <View style={styles.groupCard}>
          {RATING_KEYS.map((r, i) => (
            <Score5
              key={r}
              last={i === RATING_KEYS.length - 1}
              label={t(`pro.r_${r}`)}
              value={ratings[r]}
              onChange={(v) =>
                setRatings((p) => {
                  const n = { ...p };
                  if (v) n[r] = v;
                  else delete n[r];
                  return n;
                })
              }
            />
          ))}
        </View>
      );
      break;

    case "attrs":
      desc = t("pro.scaleHint");
      body = (
        <View>
          <View style={[styles.chips, { marginBottom: 14 }]}>
            {(["GK", "DEF", "MID", "ATT"] as Group[]).map((g) => {
              const on = group === g;
              return (
                <PressableScale key={g} scaleTo={0.95} onPress={() => (haptic.select(), setGroup(g))} style={[styles.chipSm, on && styles.chipOn]}>
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{t(`pro.group_${g}`)}</Text>
                </PressableScale>
              );
            })}
          </View>
          <View style={styles.groupCard}>
            {groupAttrs.map((a, i) => (
              <Score5
                key={a}
                last={i === groupAttrs.length - 1}
                label={t(`pro.a_${a}`)}
                value={attrs[a]}
                onChange={(v) =>
                  setAttrs((p) => {
                    const n = { ...p };
                    if (v) n[a] = v;
                    else delete n[a];
                    return n;
                  })
                }
              />
            ))}
          </View>
        </View>
      );
      break;

    case "moments":
      desc = t("pro.momentsHint");
      body = (
        <View>
          <View style={styles.momentForm}>
            <View style={styles.row2}>
              <TextInput
                value={draftMin}
                onChangeText={(v) => setDraftMin(v.replace(/\D/g, "").slice(0, 3))}
                placeholder={t("pro.minute")}
                placeholderTextColor={COLORS.subtle}
                keyboardType="number-pad"
                style={[styles.input, styles.minInput]}
              />
              <TextInput
                value={draftNote}
                onChangeText={(v) => setDraftNote(v.slice(0, 200))}
                onSubmitEditing={addMoment}
                placeholder={t("pro.momentPh")}
                placeholderTextColor={COLORS.subtle}
                style={[styles.input, styles.flex, styles.minw0]}
              />
            </View>
            <View style={[styles.row2, { marginTop: 10, alignItems: "center" }]}>
              <PressableScale onPress={() => (haptic.select(), setDraftGood(true))} style={[styles.goodBtn, draftGood && { backgroundColor: "#16A34A", borderColor: "#16A34A" }]}>
                <Ionicons name="add-circle" size={16} color={draftGood ? COLORS.white : COLORS.muted} />
                <Text style={[styles.goodText, draftGood && { color: COLORS.white }]}>{t("pro.good")}</Text>
              </PressableScale>
              <PressableScale onPress={() => (haptic.select(), setDraftGood(false))} style={[styles.goodBtn, !draftGood && { backgroundColor: "#F97316", borderColor: "#F97316" }]}>
                <Ionicons name="remove-circle" size={16} color={!draftGood ? COLORS.white : COLORS.muted} />
                <Text style={[styles.goodText, !draftGood && { color: COLORS.white }]}>{t("pro.bad")}</Text>
              </PressableScale>
            </View>
            <Button title={t("pro.addMoment")} icon="add" size="md" disabled={!draftNote.trim()} onPress={addMoment} style={{ marginTop: 10 }} />
          </View>
          {moments.length === 0 ? (
            <Text style={[styles.meta, { textAlign: "center", marginTop: 18 }]}>{t("pro.noMoments")}</Text>
          ) : (
            <View style={{ marginTop: 16 }}>
              {moments.map((m, i) => (
                <Animated.View key={`${m.minute}-${i}-${m.note}`} entering={FadeInDown} layout={LinearTransition} style={styles.moment}>
                  <View style={[styles.momentDot, { backgroundColor: m.good ? "#16A34A" : "#F97316" }]} />
                  <Text style={styles.momentMin}>{m.minute}'</Text>
                  <Text style={styles.momentNote}>{m.note}</Text>
                  <Pressable onPress={() => (haptic.tap(), setMoments((p) => p.filter((_, j) => j !== i)))} hitSlop={8}>
                    <Ionicons name="trash-outline" size={16} color={COLORS.subtle} />
                  </Pressable>
                </Animated.View>
              ))}
            </View>
          )}
        </View>
      );
      break;

    case "words":
      body = (
        <View>
          <TextInput
            value={x.summary ?? ""}
            onChangeText={(v) => set("summary", v.slice(0, 400))}
            placeholder={t("pro.summaryPh")}
            placeholderTextColor={COLORS.subtle}
            style={styles.input}
          />
          <Text style={[styles.label, styles.mtLg]}>{t("pro.strengths")}</Text>
          <TextInput
            value={strengths}
            onChangeText={(v) => setStrengths(v.slice(0, 2000))}
            placeholder={t("pro.strengthsPh")}
            placeholderTextColor={COLORS.subtle}
            multiline
            style={[styles.input, styles.textarea]}
          />
          <Text style={[styles.label, styles.mtLg]}>{t("pro.weaknesses")}</Text>
          <TextInput
            value={weaknesses}
            onChangeText={(v) => setWeaknesses(v.slice(0, 2000))}
            placeholder={t("pro.weaknessesPh")}
            placeholderTextColor={COLORS.subtle}
            multiline
            style={[styles.input, styles.textarea]}
          />
        </View>
      );
      break;

    case "level":
      body = (
        <View>
          <LevelPicker label={t("pro.levelNow")} value={x.levelNow ?? null} onChange={(v) => set("levelNow", v)} />
          <LevelPicker label={t("pro.levelPotential")} value={x.levelPotential ?? null} min={x.levelNow ?? null} onChange={(v) => set("levelPotential", v)} />
        </View>
      );
      break;

    case "verdict":
      body = (
        <View>
          <View style={styles.row2}>
            {VERDICTS.map((v) => {
              const on = verdict === v;
              const c = VERDICT_COLOR[v];
              return (
                <PressableScale
                  key={v}
                  scaleTo={0.96}
                  onPress={() => (haptic.select(), setVerdict(on ? null : v))}
                  style={[styles.verdictBtn, on && { backgroundColor: c.solid, borderColor: c.solid }]}
                >
                  <Text style={[styles.verdictText, on && { color: COLORS.white }]}>{t(`sct.v_${v}`)}</Text>
                </PressableScale>
              );
            })}
          </View>
          <Text style={[styles.label, styles.mtLg]}>{t("pro.confidence")}</Text>
          {chips(
            (["LOW", "MEDIUM", "HIGH"] as const).map((v) => ({ value: v, label: t(`pro.conf_${v}`) })),
            x.confidence,
            (v) => set("confidence", v),
          )}
          <Text style={[styles.meta, { marginTop: 6 }]}>{t("pro.confHint")}</Text>
          <Pressable onPress={() => (haptic.select(), setIsPublic(!isPublic))} style={styles.publicRow}>
            <Ionicons name={isPublic ? "checkbox" : "square-outline"} size={22} color={isPublic ? COLORS.primary : COLORS.muted} />
            <Text style={styles.publicText}>{t("pro.isPublic")}</Text>
          </Pressable>
          <View style={styles.scoreBox}>
            <ScoreRing value={score} size={60} />
            <View style={styles.flex}>
              <Text style={styles.sectionHead}>{t("pro.overall")}</Text>
              <Text style={styles.meta}>{t("pro.reportFor", { name: target.name })}</Text>
            </View>
          </View>
        </View>
      );
      break;
  }

  const percent = Math.round(((step + 1) / STEPS.length) * 100);
  return (
    <View style={styles.screen}>
      <View style={styles.wizHeader}>
        <PressableScale onPress={back} style={styles.round} scaleTo={0.9}>
          <Ionicons name="chevron-back" size={22} color={COLORS.ink} />
        </PressableScale>
        <View style={styles.track}>
          <Animated.View layout={LinearTransition} style={[styles.fill, { width: `${percent}%` }]} />
        </View>
        <PressableScale onPress={onClose} style={styles.round} scaleTo={0.9}>
          <Ionicons name="close" size={22} color={COLORS.ink} />
        </PressableScale>
      </View>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.stepContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Animated.View key={k} entering={dir === 1 ? FadeInRight.duration(260) : FadeInLeft.duration(260)}>
            <Text style={styles.stepOf}>
              {t("pro.reportFor", { name: target.name })} · {t("wiz.step", { n: step + 1, total: STEPS.length })}
            </Text>
            <Text style={styles.h1}>{heading}</Text>
            {!!desc && <Text style={styles.desc}>{desc}</Text>}
            {atLimit && (
              <Pressable onPress={onOpenPlans} style={styles.limitBox}>
                <Ionicons name="lock-closed" size={18} color="#92400E" />
                <Text style={styles.limitText}>
                  {atLimit.paid ? t("pro.maxReached", { max: atLimit.max }) : t("sct.lim_reports", { max: atLimit.max })}{" "}
                  <Text style={styles.link}>{t("sct.seePlansShort")} →</Text>
                </Text>
              </Pressable>
            )}
            {body}
            {!!error && (
              <Animated.View entering={FadeIn} style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </Animated.View>
            )}
          </Animated.View>
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {!last && (
            <Button title={t("pro.saveReport")} variant="ghost" onPress={save} disabled={!!atLimit} loading={saving} style={styles.skip} />
          )}
          <Button
            title={last ? t("pro.saveReport") : t("wiz.next")}
            icon={last ? "checkmark" : undefined}
            onPress={() => (haptic.tap(), last ? save() : goStep(step + 1))}
            disabled={last && !!atLimit}
            loading={last && saving}
            style={styles.flex}
          />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Score5({ label, value, onChange, last }: { label: string; value?: number; onChange: (v: number | null) => void; last?: boolean }) {
  return (
    <View style={[styles.scoreRow, !last && styles.itemDivider]}>
      <Text style={styles.scoreLabel} numberOfLines={2}>
        {label}
      </Text>
      <View style={styles.dots}>
        {[1, 2, 3, 4, 5].map((n) => {
          const on = (value ?? 0) >= n;
          return (
            <PressableScale
              key={n}
              scaleTo={0.85}
              onPress={() => (haptic.select(), onChange(value === n ? null : n))}
              style={[styles.dot, on && styles.dotOn]}
            >
              <Text style={[styles.dotText, on && { color: COLORS.white }]}>{n}</Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

function LevelPicker({ label, value, min, onChange }: { label: string; value: string | null; min?: string | null; onChange: (v: string | null) => void }) {
  const { t } = useTranslation();
  const minIdx = min ? LEVELS.indexOf(min as (typeof LEVELS)[number]) : 0;
  return (
    <View style={{ marginBottom: 22 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.levelGrid}>
        {LEVELS.map((l, i) => {
          const on = value === l;
          const disabled = i < minIdx;
          return (
            <PressableScale
              key={l}
              scaleTo={0.96}
              disabled={disabled}
              onPress={() => (haptic.select(), onChange(on ? null : l))}
              style={[styles.levelBtn, on && styles.levelBtnOn, disabled && { opacity: 0.3 }]}
            >
              <Text style={[styles.levelName, on && { color: COLORS.white }]} numberOfLines={2}>
                {t(`pro.${l}`)}
              </Text>
              <Text style={[styles.levelHint, on && { color: "rgba(255,255,255,0.75)" }]} numberOfLines={2}>
                {t(`pro.${l}_hint`)}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  minw0: { minWidth: 0 },
  content: { padding: 16, paddingBottom: 40 },
  sub: { fontSize: 14, color: COLORS.muted, lineHeight: 20, marginBottom: 14 },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  planBox: { padding: 12, marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  planTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  freeTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface },
  freeTagText: { fontSize: 11, fontWeight: "700", color: COLORS.muted },
  planCount: { flex: 1, fontSize: 13, fontWeight: "700", color: COLORS.ink },
  planTrack: { height: 6, borderRadius: 3, backgroundColor: COLORS.divider, marginTop: 10, overflow: "hidden" },
  planFill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  lockedBox: { flexDirection: "row", gap: 8, padding: 12, marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  lockedText: { flex: 1, fontSize: 13, color: COLORS.ink, lineHeight: 19 },
  segment: { flexDirection: "row", padding: 4, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, marginBottom: 6 },
  segBtn: { flex: 1, height: 38, borderRadius: RADIUS.sm, alignItems: "center", justifyContent: "center" },
  segBtnOn: { backgroundColor: COLORS.white, ...SHADOW.card },
  segText: { fontSize: 14, fontWeight: "600", color: COLORS.muted },
  segTextOn: { color: COLORS.ink },
  teamOf: { fontSize: 12, color: COLORS.muted, marginBottom: 6 },
  searchBox: { height: 46, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, marginTop: 8 },
  searchInput: { flex: 1, minWidth: 0, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink, padding: 0 },
  filters: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  filter: { paddingHorizontal: 14, height: 36, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, justifyContent: "center" },
  filterOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterText: { fontSize: 13, fontWeight: "600", color: COLORS.muted },
  filterTextOn: { color: COLORS.white },
  empty: { alignItems: "center", gap: 12, paddingVertical: 28 },
  emptyIcon: { width: 60, height: 60, borderRadius: 18, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 14, color: COLORS.muted, textAlign: "center", lineHeight: 20, paddingHorizontal: 16 },
  card: { padding: 14, marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  cardTop: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  ring: { borderWidth: 3, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.white },
  ringValue: { fontSize: 15, fontWeight: "700" },
  playerRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  playerImg: { width: 22, height: 22, borderRadius: 11 },
  playerName: { flexShrink: 1, fontSize: 16, fontWeight: "700", color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  context: { fontSize: 13, color: COLORS.ink, marginTop: 4 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: RADIUS.pill },
  pillText: { fontSize: 12, fontWeight: "700" },
  levelBox: { marginTop: 12 },
  levelBar: { flexDirection: "row", gap: 3 },
  levelSeg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.divider },
  levelText: { fontSize: 12, color: COLORS.muted, marginTop: 6 },
  summary: { fontSize: 14, color: COLORS.ink, fontStyle: "italic", marginTop: 10, lineHeight: 20 },
  section: { marginTop: 16 },
  sectionTitle: { fontSize: 13, fontWeight: "700", color: COLORS.ink, marginBottom: 8 },
  sectionHead: { fontSize: 15, fontWeight: "700", color: COLORS.ink, marginBottom: 10 },
  body: { fontSize: 14, color: COLORS.ink, lineHeight: 20 },
  barRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 7 },
  barLabel: { width: 120, fontSize: 13, color: COLORS.muted },
  barTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.divider, overflow: "hidden" },
  barFill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  barValue: { width: 14, fontSize: 13, fontWeight: "700", color: COLORS.ink, textAlign: "right" },
  moment: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingVertical: 6 },
  momentDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  momentMin: { width: 32, fontSize: 14, fontWeight: "700", color: COLORS.ink },
  momentNote: { flex: 1, fontSize: 14, color: COLORS.ink, lineHeight: 19 },
  actions: { flexDirection: "row", gap: 8, marginTop: 16 },
  publicToggle: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10, padding: 12, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface },
  publicToggleText: { flex: 1, fontSize: 14, color: COLORS.ink },
  action: { flex: 1, height: 40, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingHorizontal: 6 },
  actionText: { fontSize: 13, fontWeight: "600", color: COLORS.ink, flexShrink: 1 },
  // editor
  wizHeader: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, height: 56 },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.divider, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  stepContent: { padding: 24, paddingTop: 12, paddingBottom: 40 },
  stepOf: { fontSize: 13, fontWeight: "500", color: COLORS.muted, marginBottom: 6 },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.6, marginBottom: 20, marginTop: 4 },
  desc: { fontSize: 14, color: COLORS.muted, lineHeight: 20, marginTop: -12, marginBottom: 18 },
  label: { fontSize: 14, fontWeight: "500", color: COLORS.muted, marginBottom: 10 },
  mtLg: { marginTop: 24 },
  stack: { gap: 10 },
  row2: { flexDirection: "row", gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, minHeight: 42, justifyContent: "center", borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipSm: { paddingHorizontal: 12, height: 34, justifyContent: "center", borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  chipText: { fontSize: 14, color: COLORS.ink },
  chipTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  option: { minHeight: 52, paddingHorizontal: 16, gap: 10, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white, flexDirection: "row", alignItems: "center" },
  optionOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  optionText: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.ink },
  optionTextOn: { color: COLORS.primaryDark },
  input: { fontFamily: FONT.regular, minHeight: 52, paddingHorizontal: 16, fontSize: 16, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  textarea: { minHeight: 120, paddingTop: 14, textAlignVertical: "top", lineHeight: 22 },
  groupCard: { borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  itemDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  scoreRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
  scoreLabel: { flex: 1, fontSize: 15, color: COLORS.ink },
  dots: { flexDirection: "row", gap: 6 },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: COLORS.border, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.white },
  dotOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  dotText: { fontSize: 13, fontWeight: "700", color: COLORS.muted },
  momentForm: { padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  minInput: { width: 76, textAlign: "center", fontWeight: "700" },
  goodBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, height: 40, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  goodText: { fontSize: 14, fontWeight: "700", color: COLORS.muted },
  levelGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  levelBtn: { width: "47%", flexGrow: 1, minHeight: 64, padding: 8, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white, justifyContent: "center" },
  levelBtnOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  levelName: { fontSize: 13, fontWeight: "700", color: COLORS.ink, textAlign: "center" },
  levelHint: { fontSize: 10, color: COLORS.subtle, textAlign: "center", marginTop: 2 },
  verdictBtn: { flex: 1, minHeight: 56, paddingHorizontal: 6, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center" },
  verdictText: { fontSize: 14, fontWeight: "700", color: COLORS.ink, textAlign: "center" },
  publicRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginTop: 22, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  publicText: { flex: 1, fontSize: 14, color: COLORS.ink, lineHeight: 20 },
  scoreBox: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 22, padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  limitBox: { flexDirection: "row", gap: 10, padding: 14, marginBottom: 18, borderRadius: RADIUS.md, backgroundColor: "#FFFBEB", borderWidth: 1, borderColor: "#FCD34D" },
  limitText: { flex: 1, fontSize: 14, color: "#92400E", lineHeight: 20 },
  errorBox: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16, padding: 12, borderRadius: RADIUS.md, backgroundColor: "#FEF2F2" },
  errorText: { flex: 1, fontSize: 14, color: COLORS.danger, lineHeight: 19 },
  footer: { flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, backgroundColor: COLORS.white },
  skip: { paddingHorizontal: 14 },
});
