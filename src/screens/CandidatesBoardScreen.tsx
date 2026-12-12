import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import VerifiedBadge from "../components/VerifiedBadge";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown, LinearTransition } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import Avatar from "../components/Avatar";
import Flag from "../components/Flag";
import ScreenHeader from "../components/ScreenHeader";
import { tc } from "../i18n";
import { timeAgo } from "../i18n/format";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

type Props = {
  onOpenUserId: (id: string) => void;
  onSearchPlayers: () => void;
  onBack: () => void;
};

const STAGE_KEY: Record<string, string> = {
  SAVED: "stageSaved",
  INTERESTED: "stageInterested",
  TALKING: "stageTalking",
  TRIAL: "stageTrial",
  SIGNED: "stageSigned",
  PROSPECT: "stageProspect",
  CONTACTED: "stageContacted",
  REQUEST_SENT: "stageRequestSent",
  REPRESENTED: "stageRepresented",
  DISCARDED: "stageDiscarded",
};
const SOURCE_KEY: Record<string, string> = {
  SAVED: "sourceSaved",
  PROPOSAL: "sourceProposal",
  APPLICATION: "sourceApplication",
  REPRESENTATION: "sourceRepresentation",
  MANUAL: "sourceManual",
};
const EVENT_KEY: Record<string, string> = {
  SAVED: "eventSaved",
  PROPOSAL_SENT: "eventProposalSent",
  PROPOSAL_REPLIED: "eventProposalReplied",
  PROPOSAL_COUNTER: "eventProposalCounter",
  PROPOSAL_ACCEPTED: "eventProposalAccepted",
  PROPOSAL_REJECTED: "eventProposalRejected",
  APPLIED: "eventApplied",
  REP_SENT: "eventRepSent",
  REP_FROM_PLAYER: "eventRepFromPlayer",
  REP_ACCEPTED: "eventRepAccepted",
  REP_REJECTED: "eventRepRejected",
  MOVED: "eventMoved",
  MANUAL: "eventManual",
};
const STAGE_COLOR: Record<string, string> = {
  SAVED: "#64748B",
  INTERESTED: "#2563EB",
  TALKING: "#7C3AED",
  TRIAL: "#D97706",
  SIGNED: "#16A34A",
  PROSPECT: "#2563EB",
  CONTACTED: "#7C3AED",
  REQUEST_SENT: "#D97706",
  REPRESENTED: "#16A34A",
  DISCARDED: "#9CA3AF",
};
const DAY = 24 * 3600 * 1000;

// "Mis candidatos" de la web: el tablero con los jugadores que guardaste o que se movieron
// con vos (postulaciones, propuestas, representación), por etapa y carpeta.
export default function CandidatesBoardScreen({ onOpenUserId, onSearchPlayers, onBack }: Props) {
  const { t, i18n } = useTranslation();
  const cb = (k: string, o?: Record<string, unknown>) => t(`cb.${k}`, o);
  const [pipeline, setPipeline] = useState<api.Pipeline | undefined>(undefined);
  const [stage, setStage] = useState<string>("");
  const [folder, setFolder] = useState<string>("");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [board, setBoard] = useState<api.Board | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState<api.CandidateLive | null>(null);
  const [folders, setFolders] = useState<string[]>([]);

  useEffect(() => {
    const id = setTimeout(() => setSearch(q.trim()), 350);
    return () => clearTimeout(id);
  }, [q]);

  const load = useCallback(async () => {
    try {
      const b = await api.fetchBoard({ pipeline, stage, folder, q: search });
      setBoard(b);
      setError(false);
      if (!pipeline) setPipeline(b.pipeline);
    } catch {
      setError(true);
    }
  }, [pipeline, stage, folder, search]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    api.fetchFolderNames().then(setFolders);
  }, []);
  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const allFolders = Array.from(new Set([...(board?.folders ?? []), ...folders])).sort();
  const totalActive = board ? Object.entries(board.counts).filter(([k]) => k !== "DISCARDED").reduce((a, [, n]) => a + n, 0) : 0;
  const overdue = (board?.items ?? []).filter((c) => c.nextContactAt && new Date(c.nextContactAt).getTime() <= Date.now()).length;

  const patch = async (c: api.CandidateLive, body: Parameters<typeof api.patchCandidate>[1], local: Partial<api.CandidateLive>) => {
    setBoard((b) => (b ? { ...b, items: b.items.map((x) => (x.id === c.id ? { ...x, ...local } : x)) } : b));
    setOpen((o) => (o && o.id === c.id ? { ...o, ...local } : o));
    try {
      await api.patchCandidate(c.id, body);
      load();
    } catch {
      Alert.alert(cb("saveFailed"));
      load();
    }
  };

  const moveTo = (c: api.CandidateLive, next: string) => {
    if (c.stage === next) return;
    haptic.select();
    if (next === "SIGNED" || next === "REPRESENTED") {
      // Como la web: al cerrar un fichaje se pregunta si salió por FutboLink.
      Alert.alert(cb("signedQuestion"), cb("signedQuestionText", { name: c.name }), [
        { text: cb("notNow"), style: "cancel", onPress: () => patch(c, { stage: next }, { stage: next }) },
        { text: cb("no"), onPress: () => patch(c, { stage: next, closedViaFutbolink: false }, { stage: next }) },
        {
          text: cb("signedYes"),
          onPress: () => {
            feedback.success();
            patch(c, { stage: next, closedViaFutbolink: true }, { stage: next });
          },
        },
      ]);
      return;
    }
    patch(c, { stage: next }, { stage: next });
  };

  const remove = (c: api.CandidateLive) =>
    Alert.alert(cb("removeCandidate"), cb("confirmRemove"), [
      { text: cb("cancel"), style: "cancel" },
      {
        text: cb("remove"),
        style: "destructive",
        onPress: async () => {
          setOpen(null);
          setBoard((b) => (b ? { ...b, items: b.items.filter((x) => x.id !== c.id) } : b));
          await api.removeCandidate(c.id).catch(() => Alert.alert(cb("saveFailed")));
          load();
        },
      },
    ]);

  const stageLabel = (s: string) => cb(STAGE_KEY[s] ?? s);

  return (
    <View style={styles.screen}>
      <ScreenHeader title={cb("title")} onBack={onBack} />

      {board && board.pipelines.length > 1 && (
        <View style={styles.tabs}>
          {board.pipelines.map((p) => {
            const on = pipeline === p;
            return (
              <Pressable
                key={p}
                onPress={() => {
                  haptic.select();
                  setStage("");
                  setPipeline(p);
                }}
                style={[styles.tab, on && styles.tabOn]}
              >
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{cb(p === "RECRUIT" ? "tabProposals" : "tabRepresentation")}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.primary} />}
      >
        {board?.limit && (
          <Text style={styles.limit}>
            {board.limit.max ? cb("limitUsage", { active: board.limit.active, max: board.limit.max }) : ""}
            {board.limit.max && !board.limit.paid ? ` · ${cb("limitUpgrade")}` : ""}
          </Text>
        )}
        {overdue > 0 && (
          <View style={styles.overdue}>
            <Ionicons name="alarm-outline" size={18} color="#B45309" />
            <Text style={styles.overdueText}>{overdue === 1 ? cb("overdueOne") : cb("overdueMany", { n: overdue })}</Text>
          </View>
        )}

        <View style={styles.searchBox}>
          <Ionicons name="search" size={17} color={COLORS.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={cb("searchPlaceholder")}
            placeholderTextColor={COLORS.muted}
            style={styles.searchInput}
            autoCorrect={false}
          />
        </View>

        {/* Etapas */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <StageChip label={cb("allFoldersChip")} n={totalActive} on={!stage} onPress={() => setStage("")} />
          {(board?.stages ?? []).map((s) => (
            <StageChip key={s} label={stageLabel(s)} n={board?.counts[s] ?? 0} color={STAGE_COLOR[s]} on={stage === s} onPress={() => setStage(stage === s ? "" : s)} />
          ))}
        </ScrollView>

        {/* Carpetas */}
        {allFolders.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chips, { paddingTop: 0 }]}>
            <Pressable onPress={() => setFolder("")} style={[styles.folderChip, !folder && styles.folderOn]}>
              <Ionicons name="folder-open-outline" size={14} color={!folder ? COLORS.primaryDark : COLORS.muted} />
              <Text style={[styles.folderText, !folder && styles.folderTextOn]}>{cb("foldersTitle")}</Text>
            </Pressable>
            {allFolders.map((f) => (
              <Pressable key={f} onPress={() => setFolder(folder === f ? "" : f)} style={[styles.folderChip, folder === f && styles.folderOn]}>
                <Ionicons name="folder-outline" size={14} color={folder === f ? COLORS.primaryDark : COLORS.muted} />
                <Text style={[styles.folderText, folder === f && styles.folderTextOn]}>
                  {f} {board?.folderCounts[f] ? `· ${board.folderCounts[f]}` : ""}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {error ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{cb("loadFailed")}</Text>
            <Pressable onPress={load}>
              <Text style={styles.link}>{cb("retry")}</Text>
            </Pressable>
          </View>
        ) : board === null ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
        ) : board.total === 0 && !search && !folder ? (
          <Animated.View entering={FadeIn} style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="people-outline" size={28} color={COLORS.primaryDark} />
            </View>
            <Text style={styles.emptyTitle}>{cb("emptyTitle")}</Text>
            <Text style={styles.emptyBody}>{cb("emptyText")}</Text>
            {(pipeline === "REPRESENTATION" ? ["emptyRepStep1", "emptyRepStep2", "emptyRepStep3"] : ["emptyStep1", "emptyStep2", "emptyStep3"]).map((k, i) => (
              <View key={k} style={styles.step}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>{i + 1}</Text>
                </View>
                <Text style={styles.stepText}>{cb(k)}</Text>
              </View>
            ))}
            <PressableScale onPress={onSearchPlayers} scaleTo={0.97} style={styles.cta}>
              <Ionicons name="search" size={17} color={COLORS.white} />
              <Text style={styles.ctaText}>{cb("emptyCta")}</Text>
            </PressableScale>
          </Animated.View>
        ) : board.items.length === 0 ? (
          <Text style={styles.noMatch}>{stage ? cb("emptyStage") : cb("noMatches")}</Text>
        ) : (
          board.items.map((c, i) => {
            const due = c.nextContactAt ? new Date(c.nextContactAt) : null;
            const overdueC = due && due.getTime() <= Date.now();
            return (
              <Animated.View key={c.id} entering={FadeInDown.delay(Math.min(i, 8) * 35).duration(240)} layout={LinearTransition}>
                <PressableScale onPress={() => setOpen(c)} scaleTo={0.985} style={styles.card}>
                  <Avatar name={c.name} uri={c.photo ?? undefined} size={50} />
                  <View style={styles.flex}>
                    <View style={styles.nameRow}>
                      <Text style={styles.name} numberOfLines={1}>
                        {c.name}
                      </Text>
                      {c.verified && <VerifiedBadge size={15} />}
                      {c.euPassport && (
                        <Text style={styles.eu} accessibilityLabel={cb("euPassportTitle")}>
                          {cb("euBadge")}
                        </Text>
                      )}
                    </View>
                    <View style={styles.metaRow}>
                      {!!c.nationality && <Flag country={c.nationality} size={12} />}
                      <Text style={styles.meta} numberOfLines={1}>
                        {[c.position ? tc(c.position) : "", c.age ? cb("ageYears", { n: c.age }) : ""].filter(Boolean).join(" · ")}
                      </Text>
                    </View>
                    <View style={styles.metaRow}>
                      <View style={[styles.dot, { backgroundColor: STAGE_COLOR[c.stage] ?? COLORS.muted }]} />
                      <Text style={[styles.stageText, { color: STAGE_COLOR[c.stage] ?? COLORS.muted }]}>{stageLabel(c.stage)}</Text>
                      <Text style={styles.meta} numberOfLines={1}>
                        · {c.lastEvent && EVENT_KEY[c.lastEvent] ? cb(EVENT_KEY[c.lastEvent]) : cb(SOURCE_KEY[c.source] ?? "sourceSaved")} · {timeAgo(t, c.lastActivityHours)}
                      </Text>
                    </View>
                    {(due || c.note || c.folder) && (
                      <View style={styles.tags}>
                        {due && (
                          <Text style={[styles.tag, overdueC && styles.tagWarn]}>
                            <Ionicons name="alarm-outline" size={11} /> {due.toLocaleDateString(i18n.language, { day: "numeric", month: "short" })}
                          </Text>
                        )}
                        {!!c.note && (
                          <Text style={styles.tag}>
                            <Ionicons name="create-outline" size={11} /> {cb("hasNote")}
                          </Text>
                        )}
                        {!!c.folder && (
                          <Text style={styles.tag}>
                            <Ionicons name="folder-outline" size={11} /> {c.folder}
                          </Text>
                        )}
                      </View>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
                </PressableScale>
              </Animated.View>
            );
          })
        )}
      </ScrollView>

      <Drawer
        c={open}
        stages={board?.stages ?? []}
        folders={allFolders}
        stageLabel={stageLabel}
        onClose={() => setOpen(null)}
        onOpenProfile={(id) => {
          setOpen(null);
          onOpenUserId(id);
        }}
        onMove={moveTo}
        onPatch={patch}
        onRemove={remove}
        onNewFolder={(name) => {
          setFolders((f) => Array.from(new Set([...f, name])));
          api.createFolderName(name);
        }}
      />
    </View>
  );
}

function StageChip({ label, n, on, color, onPress }: { label: string; n: number; on: boolean; color?: string; onPress: () => void }) {
  return (
    <Pressable onPress={() => (haptic.select(), onPress())} style={[styles.chip, on && styles.chipOn]}>
      {!!color && <View style={[styles.dot, { backgroundColor: color }]} />}
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
      <Text style={[styles.chipCount, on && styles.chipTextOn]}>{n}</Text>
    </Pressable>
  );
}

// Detalle del candidato (el "drawer" de la web): etapa, carpeta, nota privada y seguimiento.
function Drawer({
  c,
  stages,
  folders,
  stageLabel,
  onClose,
  onOpenProfile,
  onMove,
  onPatch,
  onRemove,
  onNewFolder,
}: {
  c: api.CandidateLive | null;
  stages: string[];
  folders: string[];
  stageLabel: (s: string) => string;
  onClose: () => void;
  onOpenProfile: (id: string) => void;
  onMove: (c: api.CandidateLive, stage: string) => void;
  onPatch: (c: api.CandidateLive, body: Parameters<typeof api.patchCandidate>[1], local: Partial<api.CandidateLive>) => void;
  onRemove: (c: api.CandidateLive) => void;
  onNewFolder: (name: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const cb = (k: string, o?: Record<string, unknown>) => t(`cb.${k}`, o);
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [newFolder, setNewFolder] = useState("");
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (c && c.id !== last.current) {
      last.current = c.id;
      setNote(c.note ?? "");
      setReason(c.discardedReason ?? "");
      setNewFolder("");
    }
    if (!c) last.current = null;
  }, [c]);
  if (!c) return <Modal visible={false} />;

  const setFollow = (days: number | null) => {
    haptic.select();
    const iso = days === null ? null : new Date(Date.now() + days * DAY).toISOString();
    onPatch(c, { nextContactAt: iso }, { nextContactAt: iso });
  };
  const due = c.nextContactAt ? new Date(c.nextContactAt) : null;

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.sheetPage} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.sheetHead}>
          <Avatar name={c.name} uri={c.photo ?? undefined} size={48} />
          <View style={styles.flex}>
            <Text style={styles.sheetName} numberOfLines={1}>
              {c.name}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {[c.position ? tc(c.position) : "", c.age ? cb("ageYears", { n: c.age }) : "", c.nationality ? tc(c.nationality) : ""].filter(Boolean).join(" · ")}
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
            <Ionicons name="close" size={20} color={COLORS.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
          <PressableScale onPress={() => onOpenProfile(c.playerId)} scaleTo={0.98} style={styles.profileBtn}>
            <Ionicons name="person-circle-outline" size={20} color={COLORS.primaryDark} />
            <Text style={styles.profileText}>{cb("viewProfile")}</Text>
          </PressableScale>

          <Text style={styles.label}>{cb("stageLabel")}</Text>
          <View style={styles.stageGrid}>
            {stages.map((s) => {
              const on = c.stage === s;
              return (
                <Pressable key={s} onPress={() => onMove(c, s)} style={[styles.stageOpt, on && { borderColor: STAGE_COLOR[s], backgroundColor: `${STAGE_COLOR[s]}14` }]}>
                  <View style={[styles.dot, { backgroundColor: STAGE_COLOR[s] }]} />
                  <Text style={[styles.stageOptText, on && { color: STAGE_COLOR[s], fontWeight: "700" }]}>{stageLabel(s)}</Text>
                </Pressable>
              );
            })}
          </View>
          {c.stage === "DISCARDED" && (
            <View style={{ marginTop: 10 }}>
              <Text style={styles.small}>{cb("discardReason")}</Text>
              <TextInput
                value={reason}
                onChangeText={setReason}
                onEndEditing={() => reason !== (c.discardedReason ?? "") && onPatch(c, { discardedReason: reason || null }, { discardedReason: reason || null })}
                placeholder={cb("optional")}
                placeholderTextColor={COLORS.subtle}
                style={styles.input}
              />
            </View>
          )}

          <Text style={styles.label}>{cb("nextContact")}</Text>
          <View style={styles.row}>
            {[
              [1, t("cbx.tomorrow")],
              [3, t("cbx.in3days")],
              [7, t("cbx.in1week")],
              [30, t("cbx.in1month")],
            ].map(([d, label]) => (
              <Pressable key={String(d)} onPress={() => setFollow(d as number)} style={styles.quick}>
                <Text style={styles.quickText}>{label as string}</Text>
              </Pressable>
            ))}
          </View>
          {due && (
            <View style={styles.dueRow}>
              <Ionicons name="alarm-outline" size={16} color={due.getTime() <= Date.now() ? "#B45309" : COLORS.primaryDark} />
              <Text style={styles.dueText}>
                {due.getTime() <= Date.now()
                  ? cb("followUpOverdue", { date: due.toLocaleDateString(i18n.language, { day: "numeric", month: "short" }) })
                  : cb("followUpOn", { date: due.toLocaleDateString(i18n.language, { day: "numeric", month: "short" }) })}
              </Text>
              <Pressable onPress={() => setFollow(null)} hitSlop={8}>
                <Text style={styles.link}>{cb("clear")}</Text>
              </Pressable>
            </View>
          )}
          <Text style={styles.small}>{cb("nextContactHint")}</Text>

          <Text style={styles.label}>{cb("privateNote")}</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            onEndEditing={() => note !== (c.note ?? "") && onPatch(c, { note: note || null }, { note })}
            placeholder={cb("notePlaceholder")}
            placeholderTextColor={COLORS.subtle}
            multiline
            style={[styles.input, styles.textarea]}
          />
          <Text style={styles.small}>{cb("noteHint")}</Text>

          <Text style={styles.label}>{cb("folderLabel")}</Text>
          <View style={styles.row}>
            <Pressable onPress={() => onPatch(c, { folderName: null }, { folder: null })} style={[styles.folderChip, !c.folder && styles.folderOn]}>
              <Text style={[styles.folderText, !c.folder && styles.folderTextOn]}>{cb("noFolder")}</Text>
            </Pressable>
            {folders.map((f) => (
              <Pressable key={f} onPress={() => onPatch(c, { folderName: f }, { folder: f })} style={[styles.folderChip, c.folder === f && styles.folderOn]}>
                <Ionicons name="folder-outline" size={14} color={c.folder === f ? COLORS.primaryDark : COLORS.muted} />
                <Text style={[styles.folderText, c.folder === f && styles.folderTextOn]}>{f}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.newFolder}>
            <TextInput
              value={newFolder}
              onChangeText={setNewFolder}
              placeholder={cb("newFolderPlaceholder")}
              placeholderTextColor={COLORS.subtle}
              style={[styles.input, { flex: 1, marginTop: 0 }]}
            />
            <Pressable
              disabled={!newFolder.trim()}
              onPress={() => {
                const name = newFolder.trim();
                onNewFolder(name);
                onPatch(c, { folderName: name }, { folder: name });
                setNewFolder("");
              }}
              style={[styles.createBtn, !newFolder.trim() && { opacity: 0.4 }]}
            >
              <Text style={styles.createText}>{cb("createShort")}</Text>
            </Pressable>
          </View>

          <View style={styles.facts}>
            <Fact label={cb("origin")} value={c.jobTitle ? `${cb(SOURCE_KEY[c.source] ?? "sourceSaved")} · ${c.jobTitle}` : cb(SOURCE_KEY[c.source] ?? "sourceSaved")} />
            <Fact label={cb("since")} value={new Date(c.createdAt).toLocaleDateString(i18n.language, { day: "numeric", month: "short", year: "numeric" })} />
            {!!c.lastEvent && <Fact label={cb("lastMove")} value={`${EVENT_KEY[c.lastEvent] ? cb(EVENT_KEY[c.lastEvent]) : c.lastEvent} · ${timeAgo(t, c.lastActivityHours)}`} />}
          </View>

          <Pressable onPress={() => onRemove(c)} style={styles.removeBtn}>
            <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
            <Text style={styles.removeText}>{cb("removeFromBoard")}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.small}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  tabs: { flexDirection: "row", paddingHorizontal: 16, gap: 22, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  tab: { paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: "transparent", marginBottom: -1 },
  tabOn: { borderBottomColor: COLORS.primary },
  tabText: { fontSize: 15, fontWeight: "500", color: COLORS.muted },
  tabTextOn: { color: COLORS.ink, fontWeight: "700" },
  limit: { fontSize: 12, color: COLORS.muted, marginBottom: 8 },
  overdue: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: RADIUS.md, backgroundColor: "#FFFBEB", marginBottom: 10 },
  overdueText: { fontSize: 13, fontWeight: "600", color: "#92400E" },
  searchBox: { height: 46, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 },
  searchInput: { flex: 1, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink, padding: 0 },
  chips: { gap: 8, paddingVertical: 12 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipOn: { borderColor: COLORS.ink, backgroundColor: COLORS.ink },
  chipText: { fontSize: 13, fontWeight: "500", color: COLORS.ink },
  chipTextOn: { color: COLORS.white },
  chipCount: { fontSize: 12, fontWeight: "700", color: COLORS.muted },
  dot: { width: 8, height: 8, borderRadius: 4 },
  folderChip: { flexDirection: "row", alignItems: "center", gap: 5, height: 32, paddingHorizontal: 12, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface },
  folderOn: { backgroundColor: COLORS.primarySoft },
  folderText: { fontSize: 13, color: COLORS.muted },
  folderTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, marginBottom: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontSize: 15, fontWeight: "700", color: COLORS.ink, flexShrink: 1 },
  eu: { fontSize: 10, fontWeight: "800", color: "#1D4ED8", backgroundColor: "#DBEAFE", paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4, overflow: "hidden" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 3 },
  meta: { fontSize: 12, color: COLORS.muted, flexShrink: 1 },
  stageText: { fontSize: 12, fontWeight: "700" },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  tag: { fontSize: 11, color: COLORS.muted, backgroundColor: COLORS.surface, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, overflow: "hidden" },
  tagWarn: { color: "#92400E", backgroundColor: "#FEF3C7" },
  noMatch: { fontSize: 14, color: COLORS.muted, textAlign: "center", marginTop: 30 },
  empty: { alignItems: "center", paddingVertical: 24, gap: 8 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: COLORS.ink, textAlign: "center" },
  emptyBody: { fontSize: 14, color: COLORS.muted, textAlign: "center", lineHeight: 20, marginBottom: 6 },
  step: { flexDirection: "row", alignItems: "center", gap: 12, alignSelf: "stretch", paddingVertical: 6 },
  stepNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  stepNumText: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark },
  stepText: { flex: 1, fontSize: 14, color: COLORS.ink, lineHeight: 20 },
  cta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14, height: 46, paddingHorizontal: 22, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary },
  ctaText: { fontSize: 15, fontWeight: "700", color: COLORS.white },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  sheetPage: { flex: 1, backgroundColor: COLORS.white },
  sheetHead: { flexDirection: "row", alignItems: "center", gap: 12, padding: 20, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider },
  sheetName: { fontSize: 18, fontWeight: "700", color: COLORS.ink },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  sheetBody: { padding: 20, paddingBottom: 48 },
  profileBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 44, borderRadius: RADIUS.pill, backgroundColor: COLORS.primarySoft },
  profileText: { fontSize: 15, fontWeight: "700", color: COLORS.primaryDark },
  label: { fontSize: 14, fontWeight: "700", color: COLORS.ink, marginTop: 22, marginBottom: 10 },
  stageGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stageOpt: { flexDirection: "row", alignItems: "center", gap: 7, height: 38, paddingHorizontal: 12, borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border },
  stageOptText: { fontSize: 13, color: COLORS.ink },
  small: { fontSize: 12, color: COLORS.muted, lineHeight: 17, marginTop: 6 },
  input: { fontFamily: FONT.regular, minHeight: 44, paddingHorizontal: 14, fontSize: 15, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, marginTop: 6 },
  textarea: { minHeight: 90, paddingTop: 12, textAlignVertical: "top" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  quick: { height: 34, paddingHorizontal: 12, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, justifyContent: "center" },
  quickText: { fontSize: 13, color: COLORS.ink },
  dueRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10, padding: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  dueText: { flex: 1, fontSize: 13, fontWeight: "600", color: COLORS.ink },
  newFolder: { flexDirection: "row", gap: 8, marginTop: 10 },
  createBtn: { height: 44, paddingHorizontal: 16, borderRadius: RADIUS.md, backgroundColor: COLORS.ink, justifyContent: "center" },
  createText: { fontSize: 14, fontWeight: "700", color: COLORS.white },
  facts: { marginTop: 24, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.divider },
  fact: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider },
  factValue: { fontSize: 14, color: COLORS.ink, marginTop: 2 },
  removeBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 24, height: 44 },
  removeText: { fontSize: 15, fontWeight: "600", color: COLORS.danger },
});
