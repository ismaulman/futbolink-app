import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import VerifiedBadge from "../components/VerifiedBadge";
import Flag from "../components/Flag";
import Crest from "../components/Crest";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";
import * as api from "../api";
import Avatar from "../components/Avatar";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import {
  APPLICATION_STATUSES,
  ApplicationStatus,
  Candidate,
  candidateStatus,
  MOCK_PLAYERS,
  MyOffer,
  Offer,
  Player,
} from "../data";
import { tc } from "../i18n";
import { timeAgo } from "../i18n/format";
import { offerMatch } from "../match";
import { COLORS, FONT, RADIUS } from "../theme";

type Props = {
  offer: MyOffer;
  // Detalle de la oferta (para calcular la compatibilidad y abrirla).
  offerDetail: Offer | null;
  canRequestRepresentation: boolean;
  onOpenPlayer: (player: Player) => void;
  onToggle: (playerId: string, field: "interested" | "shortlisted") => void;
  // Staff que recluta: enviar propuesta directo desde la lista de postulantes.
  onSendProposal?: (p: { id: string; name: string; imgUrl: string | null }) => void;
  proposalIds?: string[];
  onRequestRepresentation: (playerId: string) => void;
  onOpenOffer: (offer: Offer) => void;
  onEditOffer: () => void;
  onBack: () => void;
  // Con sesión real: postulantes del servidor y acciones de la web.
  live?: { jobId: string; myId: string };
  onOpenApplicant?: (user: api.SearchUser) => void;
  onStatusesChange?: () => void;
};

type Filter = "ALL" | ApplicationStatus;
// Fila genérica: sirve para los postulantes reales y para los del modo demo.
type Row = {
  id: string; // id del jugador
  appId: string | null;
  name: string;
  photo: string | null;
  verified: boolean;
  role: string; // posición o puesto
  age: number;
  country: string;
  hoursAgo: number;
  status: ApplicationStatus;
  interested: boolean;
  score: number | null;
  message: string;
  canRepresent: boolean;
  player?: Player;
  user?: api.SearchUser;
  agentName?: string;
  agentLogo?: string | null;
  paid?: boolean;
};

const RANK: Record<ApplicationStatus, number> = { PENDING: 0, IN_REVIEW: 1, PROFILE_VIEWED: 2, INTERESTED: 3 };
const rank = (s: ApplicationStatus) => RANK[s];

const FACTORS = ["Position", "Experience", "Secondary", "Age", "Passport"] as const;
const WEEK_HOURS = 7 * 24;

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function Tile({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <View style={styles.tile}>
      <Text style={[styles.tileValue, accent && styles.tileAccent]}>{value}</Text>
      <Text style={styles.tileLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const STATUS_FILTER_KEY: Record<ApplicationStatus, string> = {
  PENDING: "apps.filterPending",
  IN_REVIEW: "apps.filterInReview",
  PROFILE_VIEWED: "apps.filterProfileViewed",
  INTERESTED: "apps.filterInterested",
};

// Postulantes de una oferta: métricas, filtros por estado, compatibilidad y embudo,
// como la pantalla de postulantes de la web.
export default function CandidatesScreen({
  onSendProposal,
  proposalIds,
  offer,
  offerDetail,
  canRequestRepresentation,
  onOpenPlayer,
  onToggle,
  onRequestRepresentation,
  onOpenOffer,
  onEditOffer,
  onBack,
  live,
  onOpenApplicant,
  onStatusesChange,
}: Props) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [showMatchInfo, setShowMatchInfo] = useState(false);
  const [repFor, setRepFor] = useState<string | null>(null);
  const [repMessage, setRepMessage] = useState("");
  const [repSent, setRepSent] = useState<string[]>([]);

  // Postulantes reales (en vivo): al abrir la lista pasan a "En revisión", como en la web.
  const [applicants, setApplicants] = useState<api.Applicant[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  useEffect(() => {
    if (!live) return;
    let alive = true;
    api
      .fetchJobApplicants(live.jobId)
      .then((list) => {
        if (!alive) return;
        setApplicants(list);
        onStatusesChange?.();
      })
      .catch(() => alive && setLoadError(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live?.jobId]);

  // Ordenados por compatibilidad con la oferta (los que no se pueden evaluar, al final).
  const rows = useMemo<Row[]>(() => {
    const list: Row[] = live
      ? (applicants ?? []).map((a) => {
          const su = a.user;
          const asPlayer: Player = {
            id: su.id,
            name: su.name,
            age: su.age ?? 0,
            position: su.isPlayer ? su.position : su.puesto,
            secondaryPosition: su.isPlayer ? su.secondaryPosition : undefined,
            foot: "Derecho",
            height: su.height,
            category: "" as Player["category"],
            flag: "",
            country: su.nationality,
            club: su.club,
            verified: su.verified,
            weightKg: 0,
            views: 0,
            videos: 0,
            career: [],
            euPassport: a.euPassport,
          };
          return {
            id: su.id,
            appId: a.appId,
            name: su.name,
            photo: su.imgUrl,
            verified: su.verified,
            role: asPlayer.position,
            age: su.age ?? 0,
            country: su.nationality,
            hoursAgo: a.hoursAgo,
            status: a.status,
            interested: a.status === "INTERESTED",
            score: offerMatch(asPlayer, offerDetail),
            message: a.message,
            canRepresent: su.isPlayer,
            user: su,
            agentName: a.agentName,
            agentLogo: a.agentLogo,
            paid: a.paid,
          };
        })
      : offer.candidates.flatMap((candidate) => {
          const player = MOCK_PLAYERS.find((p) => p.id === candidate.playerId);
          return player
            ? [
                {
                  id: player.id,
                  appId: null,
                  name: player.name,
                  photo: null,
                  verified: player.verified,
                  role: player.position,
                  age: player.age,
                  country: player.country,
                  hoursAgo: candidate.hoursAgo,
                  status: candidateStatus(candidate),
                  interested: candidate.interested,
                  score: offerMatch(player, offerDetail),
                  message: "",
                  canRepresent: true,
                  player,
                },
              ]
            : [];
        });
    // Como la web: primero los jugadores con plan; dentro de cada grupo, por compatibilidad.
    return list.sort((a, b) => Number(!!b.paid) - Number(!!a.paid) || (b.score ?? -1) - (a.score ?? -1));
  }, [live, applicants, offer.candidates, offerDetail]);

  const setStatus = (appId: string, status: ApplicationStatus) =>
    setApplicants((cur) => cur?.map((a) => (a.appId === appId && rank(status) > rank(a.status) ? { ...a, status } : a)) ?? cur);

  const openRow = (r: Row) => {
    if (live && r.user && r.appId) {
      setStatus(r.appId, "PROFILE_VIEWED");
      api.markApplicantViewed(r.appId, r.id).then(() => onStatusesChange?.());
      onOpenApplicant?.(r.user);
      return;
    }
    if (r.player) onOpenPlayer(r.player);
  };

  const interest = (r: Row) => {
    haptic.select();
    if (live && r.appId) {
      if (r.interested) return;
      setStatus(r.appId, "INTERESTED");
      api
        .markApplicantInterest(r.appId, r.id)
        .then(() => onStatusesChange?.())
        .catch(() => setApplicants((cur) => cur?.map((a) => (a.appId === r.appId ? { ...a, status: "PROFILE_VIEWED" } : a)) ?? cur));
      return;
    }
    onToggle(r.id, "interested");
  };

  const count = (status: ApplicationStatus) => rows.filter((r) => r.status === status).length;
  const total = rows.length;
  const fresh = rows.filter((r) => r.hoursAgo <= WEEK_HOURS).length;
  const visible = filter === "ALL" ? rows : rows.filter((r) => r.status === filter);

  const [repBusy, setRepBusy] = useState(false);
  const [repError, setRepError] = useState("");
  const sendRepresentation = (playerId: string) => {
    if (live) {
      setRepBusy(true);
      setRepError("");
      api
        .requestRepresentationOfPlayer(live.myId, playerId, repMessage.trim() || t("apps.defaultRepMessage"))
        .then(() => {
          feedback.success();
          setRepSent((c) => [...c, playerId]);
          setRepFor(null);
          setRepMessage("");
        })
        .catch((e: Error) => setRepError(e.message || t("apps.repRequestFailed")))
        .finally(() => setRepBusy(false));
      return;
    }
    onRequestRepresentation(playerId);
    setRepSent((c) => [...c, playerId]);
    setRepFor(null);
    setRepMessage("");
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("apps.applicantsKicker")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={styles.offerTitle}>{offer.title}</Text>
        <View style={styles.offerActions}>
          {offerDetail && (
            <Pressable onPress={() => onOpenOffer(offerDetail)} hitSlop={8}>
              <Text style={styles.link}>{t("apps.viewOffer")}</Text>
            </Pressable>
          )}
          <Pressable onPress={onEditOffer} hitSlop={8}>
            <Text style={styles.link}>{t("apps.editOffer")}</Text>
          </Pressable>
        </View>

        <View style={styles.tiles}>
          <Tile label={t("apps.applicantsKicker")} value={total} accent />
          <Tile label={t("apps.statNewWeek")} value={fresh} accent={fresh > 0} />
          <Tile label={t("apps.statToReview")} value={count("PENDING")} />
          <Tile label={t("apps.statInterested")} value={count("INTERESTED")} />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {(["ALL", ...APPLICATION_STATUSES] as Filter[]).map((key) => {
            const active = filter === key;
            const label = key === "ALL" ? t("apps.filterAll") : t(STATUS_FILTER_KEY[key]);
            const n = key === "ALL" ? total : count(key);
            return (
              <Pressable key={key} onPress={() => setFilter(key)} style={styles.filter}>
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {label} <Text style={styles.filterCount}>{n}</Text>
                </Text>
                <View style={[styles.underline, active && styles.underlineActive]} />
              </Pressable>
            );
          })}
        </ScrollView>

        {live && applicants === null && !loadError ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 32 }} />
        ) : loadError ? (
          <Text style={styles.emptyText}>{t("api.errServer")}</Text>
        ) : visible.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {total === 0 ? t("apps.applicantsEmptyTitle") : t("apps.noCandidatesFilter")}
            </Text>
            {total === 0 && <Text style={styles.emptyText}>{t("apps.applicantsEmptyText")}</Text>}
          </View>
        ) : (
          <>
            <Text style={styles.sorted}>{t("apps.sortedByMatch")}</Text>
            {visible.map((r, i) => (
              <Animated.View key={r.id} entering={FadeIn.duration(180)} layout={LinearTransition} style={styles.card}>
                <Pressable onPress={() => openRow(r)} style={styles.cardTop}>
                  <Avatar name={r.name} uri={r.photo ?? undefined} size={52} />
                  <View style={styles.body}>
                    <View style={styles.nameRow}>
                      <Text style={styles.name} numberOfLines={1}>
                        {r.name}
                      </Text>
                      {r.verified && <VerifiedBadge size={16} />}
                    </View>
                    <Text style={styles.meta} numberOfLines={1}>
                      {[r.role ? tc(r.role) : "", r.age > 0 ? t("player.age", { count: r.age }) : ""].filter(Boolean).join(" · ")}
                    </Text>
                    {live && r.canRepresent && (
                      <View style={styles.metaRow}>
                        {r.agentName ? <Crest name={r.agentName} logo={r.agentLogo ?? null} size={14} /> : <Ionicons name="person-outline" size={12} color={COLORS.muted} />}
                        <Text style={styles.meta} numberOfLines={1}>
                          {r.agentName || t("apps.freeAgent")}
                        </Text>
                      </View>
                    )}
                    <View style={styles.metaRow}>
                      {!!r.country && <Flag country={r.country} size={13} />}
                      <Text style={styles.meta}>
                        {[r.country ? tc(r.country) : "", timeAgo(t, r.hoursAgo)].filter(Boolean).join(" · ")}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.scoreBox}>
                    <Text style={[styles.score, (r.score ?? 0) < 50 && styles.scoreLow]}>{r.score === null ? "—" : `${r.score}%`}</Text>
                    <Text style={styles.scoreLabel}>{t("apps.colMatch")}</Text>
                  </View>
                </Pressable>
                {!!r.message && (
                  <Text style={styles.message} numberOfLines={3}>
                    “{r.message}”
                  </Text>
                )}

                <View style={styles.cardBottom}>
                  <Text style={[styles.pill, r.status === "INTERESTED" && styles.pillInterested, r.status === "IN_REVIEW" && styles.pillReview]}>
                    {t(STATUS_FILTER_KEY[r.status])}
                  </Text>
                  <View style={styles.actions}>
                    {canRequestRepresentation && r.canRepresent && (
                      <Pressable onPress={() => setRepFor(repFor === r.id ? null : r.id)} hitSlop={8} accessibilityLabel={t("apps.requestRepresentation")}>
                        <Ionicons
                          name={repSent.includes(r.id) ? "briefcase" : "briefcase-outline"}
                          size={22}
                          color={repSent.includes(r.id) ? COLORS.primary : COLORS.muted}
                        />
                      </Pressable>
                    )}
                    {onSendProposal && (
                      <PressableScale
                        onPress={() => !proposalIds?.includes(r.id) && onSendProposal({ id: r.id, name: r.name, imgUrl: r.photo ?? null })}
                        style={[styles.proposeBtn, proposalIds?.includes(r.id) && styles.proposeBtnDone]}
                        accessibilityLabel={t("player.sendProposal")}
                      >
                        <Ionicons name={proposalIds?.includes(r.id) ? "checkmark" : "paper-plane-outline"} size={15} color={proposalIds?.includes(r.id) ? COLORS.primaryDark : COLORS.white} />
                        <Text style={[styles.proposeText, proposalIds?.includes(r.id) && { color: COLORS.primaryDark }]}>
                          {proposalIds?.includes(r.id) ? t("apps.proposalSentShort") : t("apps.proposeShort")}
                        </Text>
                      </PressableScale>
                    )}
                    <PressableScale
                      onPress={() => interest(r)}
                      scaleTo={0.85}
                      style={[styles.likeBtn, r.interested && styles.likeBtnOn]}
                      accessibilityLabel={t("apps.interested")}
                    >
                      <Ionicons name={r.interested ? "thumbs-up" : "thumbs-up-outline"} size={17} color={r.interested ? COLORS.white : COLORS.muted} />
                      <Text style={[styles.likeText, r.interested && { color: COLORS.white }]}>{t("apps.interested")}</Text>
                    </PressableScale>
                  </View>
                </View>

                {repFor === r.id && (
                  <View style={styles.repBox}>
                    <Text style={styles.repTitle}>{t("apps.requestRepresentationToPerson", { name: r.name })}</Text>
                    <TextInput
                      value={repMessage}
                      onChangeText={setRepMessage}
                      placeholder={t("apps.requestMessagePlaceholderPlayer")}
                      placeholderTextColor={COLORS.subtle}
                      multiline
                      maxLength={500}
                      style={styles.repInput}
                    />
                    {!!repError && <Text style={styles.repError}>{repError}</Text>}
                    <View style={styles.repActions}>
                      <Pressable onPress={() => setRepFor(null)} style={styles.repCancel}>
                        <Text style={styles.repCancelText}>{t("apps.cancel")}</Text>
                      </Pressable>
                      <Pressable onPress={() => sendRepresentation(r.id)} disabled={repBusy} style={[styles.repSend, repBusy && { opacity: 0.6 }]}>
                        <Text style={styles.repSendText}>{repBusy ? t("apps.sending") : t("apps.requestRepresentation")}</Text>
                      </Pressable>
                    </View>
                  </View>
                )}
                {repSent.includes(r.id) && repFor !== r.id && <Text style={styles.repSent}>{t("apps.repRequestSent")}</Text>}
              </Animated.View>
            ))}
          </>
        )}

        <Text style={styles.section}>{t("apps.funnelTitle")}</Text>
        {APPLICATION_STATUSES.map((status) => (
          <View key={status} style={styles.funnelRow}>
            <View style={styles.funnelTop}>
              <Text style={styles.funnelLabel}>{t(STATUS_FILTER_KEY[status])}</Text>
              <Text style={styles.funnelCount}>{count(status)}</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${total ? (count(status) / total) * 100 : 0}%` }]} />
            </View>
          </View>
        ))}

        <Pressable onPress={() => setShowMatchInfo((v) => !v)} style={styles.infoRow}>
          <Ionicons name="sparkles-outline" size={20} color={COLORS.primaryDark} />
          <View style={styles.body}>
            <Text style={styles.name}>{t("apps.howMatchWorksShort")}</Text>
            <Text style={styles.meta}>{t("apps.howMatchWorksHint")}</Text>
          </View>
          <Ionicons name={showMatchInfo ? "chevron-up" : "chevron-down"} size={18} color={COLORS.subtle} />
        </Pressable>
        {showMatchInfo &&
          FACTORS.map((f) => (
            <View key={f} style={styles.factor}>
              <Text style={styles.factorTitle}>{t(`apps.factor${f}Title`)}</Text>
              <Text style={styles.meta}>{t(`apps.factor${f}Desc`)}</Text>
            </View>
          ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  offerActions: { flexDirection: "row", gap: 18 },
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  offerTitle: { fontSize: 20, fontWeight: "500", color: COLORS.ink, lineHeight: 26 },
  link: { fontSize: 13, fontWeight: "500", color: COLORS.primaryDark, marginTop: 6 },
  tiles: { flexDirection: "row", gap: 8, marginTop: 16 },
  tile: { flex: 1, padding: 10, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  tileValue: { fontSize: 22, fontWeight: "500", color: COLORS.ink },
  tileAccent: { color: COLORS.primaryDark },
  tileLabel: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  filters: { gap: 18, marginTop: 18, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  filter: { paddingTop: 8 },
  filterText: { fontSize: 14, color: COLORS.muted, paddingBottom: 8 },
  filterTextActive: { color: COLORS.ink, fontWeight: "500" },
  filterCount: { fontSize: 12, color: COLORS.subtle },
  underline: { height: 2, backgroundColor: "transparent" },
  underlineActive: { backgroundColor: COLORS.primary },
  sorted: { fontSize: 12, color: COLORS.muted, marginTop: 14, marginBottom: 4 },
  empty: { alignItems: "center", paddingVertical: 36, gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: "500", color: COLORS.ink },
  emptyText: { fontSize: 13, color: COLORS.muted, textAlign: "center", lineHeight: 18 },
  card: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 15, color: COLORS.primaryDark, fontWeight: "500" },
  body: { flex: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontSize: 15, color: COLORS.ink, fontWeight: "500", flexShrink: 1 },
  meta: { fontSize: 13, color: COLORS.muted, marginTop: 2, lineHeight: 18 },
  scoreBox: { alignItems: "center" },
  score: { fontSize: 18, fontWeight: "500", color: COLORS.primaryDark },
  scoreLow: { color: COLORS.muted },
  scoreLabel: { fontSize: 10, color: COLORS.subtle },
  cardBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
  pill: {
    fontSize: 12,
    color: COLORS.muted,
    backgroundColor: COLORS.divider,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    overflow: "hidden",
  },
  pillInterested: { color: COLORS.primaryDark, backgroundColor: COLORS.primarySoft },
  pillReview: { color: COLORS.ink, backgroundColor: COLORS.surface },
  actions: { flexDirection: "row", alignItems: "center", gap: 14 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  message: { fontSize: 13, color: COLORS.ink, lineHeight: 19, marginTop: 10, padding: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, fontStyle: "italic" },
  proposeBtn: { flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: COLORS.primary },
  proposeBtnDone: { backgroundColor: COLORS.primarySoft },
  proposeText: { fontSize: 13, fontWeight: "700", color: COLORS.white },
  likeBtn: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  likeBtnOn: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  likeText: { fontSize: 13, fontWeight: "600", color: COLORS.muted },
  repError: { fontSize: 12, color: COLORS.danger },
  repBox: { marginTop: 10, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, gap: 8 },
  repTitle: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
  repInput: {
    fontFamily: FONT.regular,
    minHeight: 64,
    padding: 10,
    fontSize: 14,
    color: COLORS.ink,
    textAlignVertical: "top",
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  repActions: { flexDirection: "row", gap: 8 },
  repCancel: {
    flex: 1,
    height: 38,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  repCancelText: { fontSize: 14, color: COLORS.ink },
  repSend: { flex: 1, height: 38, borderRadius: RADIUS.sm, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  repSendText: { fontSize: 14, fontWeight: "500", color: COLORS.white },
  repSent: { fontSize: 12, color: COLORS.primaryDark, marginTop: 8 },
  section: { fontSize: 16, fontWeight: "500", color: COLORS.ink, marginTop: 26, marginBottom: 8 },
  funnelRow: { marginBottom: 12 },
  funnelTop: { flexDirection: "row", justifyContent: "space-between" },
  funnelLabel: { fontSize: 13, color: COLORS.ink },
  funnelCount: { fontSize: 13, fontWeight: "500", color: COLORS.ink },
  track: { height: 6, borderRadius: 3, backgroundColor: COLORS.divider, marginTop: 4, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primaryBorder },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 18,
    padding: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  factor: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  factorTitle: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
});
