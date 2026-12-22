import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown, LinearTransition } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import Avatar from "../components/Avatar";
import Crest from "../components/Crest";
import Flag from "../components/Flag";
import { abbrOf } from "../components/PositionField";
import ScreenHeader from "../components/ScreenHeader";
import PortfolioPlayerWizard from "./PortfolioPlayerWizard";
import Button from "../ui/Button";
import { Offer } from "../data";
import { tc } from "../i18n";
import { timeAgo } from "../i18n/format";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

type Props = {
  myId: string;
  offers: Offer[]; // ofertas abiertas del Mercado (para postular jugadores de la cartera)
  initialTab?: "players" | "rep";
  onOpenUser: (user: api.SearchUser) => void;
  onOpenUserId: (id: string) => void;
  onBack: () => void;
  agencyEmail?: string;
  onWizardChange?: (open: boolean) => void; // para esconder la barra de abajo mientras se carga un jugador
  quickAdd?: boolean; // abrir directo "Sumar jugador" con la carga rápida (captura)
};

type Situation = "all" | "club" | "free";
type Management = "all" | "player" | "agency";
const REASONS = ["DOES_NOT_FIT", "NOT_NOW", "NOT_INTERESTED", "OTHER"];

// Cartera de la agencia con datos reales: sus jugadores (como "Gestión de portafolio" de la web)
// y la bandeja de representación (pedidos recibidos y enviados).
export default function AgencyPortfolioScreen({ myId, offers, initialTab = "players", onOpenUser, onOpenUserId, onBack, agencyEmail, onWizardChange, quickAdd }: Props) {
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState<"players" | "rep">(initialTab);
  const [players, setPlayers] = useState<api.PortfolioPlayerLive[] | null>(null);
  const [requests, setRequests] = useState<api.RepRequestLive[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState("");
  const [situation, setSituation] = useState<Situation>("all");
  const [management, setManagement] = useState<Management>("all");
  const [repTab, setRepTab] = useState<"received" | "sent">("received");
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<api.RepRequestLive | null>(null);
  const [applyFor, setApplyFor] = useState<api.PortfolioPlayerLive | null>(null);
  // Alta o edición de un jugador de la cartera (null = cerrado; "new" = alta).
  const [wizard, setWizard] = useState<api.PortfolioPlayerLive | "new" | null>(quickAdd ? "new" : null);
  const wizardOpen = !!wizard;
  useEffect(() => {
    onWizardChange?.(wizardOpen);
  }, [wizardOpen]);
  useEffect(() => () => onWizardChange?.(false), []);

  const load = useCallback(async () => {
    const [p, r] = await Promise.all([
      api.fetchPortfolio(myId).catch(() => [] as api.PortfolioPlayerLive[]),
      api.fetchRepRequests(myId).catch(() => [] as api.RepRequestLive[]),
    ]);
    setPlayers(p);
    setRequests(r);
  }, [myId]);
  useEffect(() => {
    load();
  }, [load]);
  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (players ?? []).filter((p) => {
      if (term && ![p.name, p.position, tc(p.position), p.nationality, p.club].join(" ").toLowerCase().includes(term)) return false;
      if (situation === "club" && !p.club) return false;
      if (situation === "free" && p.club) return false;
      if (management === "player" && !p.claimed) return false;
      if (management === "agency" && p.claimed) return false;
      return true;
    });
  }, [players, q, situation, management]);

  const received = (requests ?? []).filter((r) => r.byPlayer);
  const sent = (requests ?? []).filter((r) => !r.byPlayer);
  const pendingReceived = received.filter((r) => r.status === "PENDING").length;
  const withClub = (players ?? []).filter((p) => p.club).length;

  const remove = (p: api.PortfolioPlayerLive) =>
    Alert.alert(t("pf.removeTitle"), t("pf.confirmRemove", { name: p.name || t("pf.thisPlayer") }), [
      { text: t("apps.cancel"), style: "cancel" },
      {
        text: t("pf.remove"),
        style: "destructive",
        onPress: async () => {
          setBusy(p.id);
          try {
            await api.removeFromPortfolio(myId, p.id);
            haptic.success();
            setPlayers((cur) => cur?.filter((x) => x.id !== p.id) ?? cur);
          } catch (e) {
            Alert.alert(t("pf.removeError"), (e as Error)?.message ?? "");
          } finally {
            setBusy(null);
          }
        },
      },
    ]);

  const answer = async (r: api.RepRequestLive, status: "ACCEPTED" | "REJECTED", reason?: string | null) => {
    setBusy(r.id);
    try {
      await api.answerRepRequest(r.id, status, reason);
      status === "ACCEPTED" ? feedback.success() : haptic.tap();
      await load();
    } catch {
      Alert.alert(t("pf.answerError"));
    } finally {
      setBusy(null);
    }
  };

  const contractLabel = (p: api.PortfolioPlayerLive) => {
    if (!p.club) return t("pf.contractFree");
    if (!p.contractUntil) return t("pf.contractActive");
    const d = new Date(p.contractUntil);
    return isNaN(d.getTime())
      ? t("pf.contractActive")
      : t("pf.contractUntil", { date: d.toLocaleDateString(i18n.language, { month: "short", year: "numeric" }) });
  };

  if (wizard) {
    return (
      <PortfolioPlayerWizard
        agencyId={myId}
        agencyEmail={agencyEmail}
        player={wizard === "new" ? null : wizard}
        startQuick={quickAdd && wizard === "new"}
        onClose={() => setWizard(null)}
        onSaved={() => {
          setWizard(null);
          load();
        }}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("pf.title")} onBack={onBack} />

      <View style={styles.tabs}>
        {(["players", "rep"] as const).map((k) => {
          const on = tab === k;
          const badge = k === "rep" ? pendingReceived : 0;
          return (
            <Pressable key={k} onPress={() => (haptic.select(), setTab(k))} style={[styles.tab, on && styles.tabOn]}>
              <Text style={[styles.tabText, on && styles.tabTextOn]}>{t(k === "players" ? "pf.myPlayers" : "pf.representation")}</Text>
              {badge > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{badge}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.primary} />}
      >
        {players === null ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
        ) : tab === "players" ? (
          <Animated.View entering={FadeIn}>
            <Button title={t("ap.addPlayer")} icon="person-add-outline" size="md" onPress={() => (haptic.tap(), setWizard("new"))} style={{ marginBottom: 14 }} />
            <View style={styles.kpis}>
              <Kpi value={players.length} label={t("pf.metricPlayers")} />
              <Kpi value={withClub} label={t("pf.withClub")} />
              <Kpi value={players.length - withClub} label={t("pf.withoutClub")} />
            </View>

            <View style={styles.searchBox}>
              <Ionicons name="search" size={17} color={COLORS.muted} />
              <TextInput
                value={q}
                onChangeText={setQ}
                placeholder={t("pf.searchPlaceholder")}
                placeholderTextColor={COLORS.muted}
                style={styles.searchInput}
                autoCorrect={false}
              />
              {!!q && (
                <Pressable onPress={() => setQ("")} hitSlop={8}>
                  <Ionicons name="close-circle" size={17} color={COLORS.muted} />
                </Pressable>
              )}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {(
                [
                  ["all", t("pf.all")],
                  ["club", t("pf.withClub")],
                  ["free", t("pf.withoutClub")],
                ] as [Situation, string][]
              ).map(([k, label]) => (
                <Chip key={k} on={situation === k} label={label} onPress={() => setSituation(k)} />
              ))}
              <View style={styles.chipSep} />
              {(
                [
                  ["player", t("pf.managedByPlayer")],
                  ["agency", t("pf.managedByAgency")],
                ] as [Management, string][]
              ).map(([k, label]) => (
                <Chip key={k} on={management === k} label={label} onPress={() => setManagement(management === k ? "all" : k)} />
              ))}
            </ScrollView>

            {players.length === 0 ? (
              <Empty icon="people-outline" title={t("pf.emptyTitle")} body={t("pf.emptyBody")} />
            ) : shown.length === 0 ? (
              <Empty icon="search-outline" title={t("pf.noResultsTitle")} body={t("pf.noResultsBody")} />
            ) : (
              shown.map((p, i) => (
                <Animated.View
                  key={p.id}
                  entering={FadeInDown.delay(Math.min(i, 8) * 40).duration(260)}
                  layout={LinearTransition}
                  style={[styles.card, busy === p.id && { opacity: 0.4 }]}
                >
                  <Pressable onPress={() => onOpenUser(p.user)} style={styles.cardTop}>
                    <Avatar name={p.name} uri={p.photo ?? undefined} size={54} />
                    <View style={styles.flex}>
                      <Text style={styles.name} numberOfLines={1}>
                        {p.name}
                      </Text>
                      <View style={styles.metaRow}>
                        {!!p.position && <Text style={styles.abbr}>{abbrOf(p.position) || "—"}</Text>}
                        <Text style={styles.meta} numberOfLines={1}>
                          {[p.position ? tc(p.position) : "", p.age ? t("player.age", { count: p.age }) : ""].filter(Boolean).join(" · ")}
                        </Text>
                      </View>
                      {!!p.nationality && (
                        <View style={styles.metaRow}>
                          <Flag country={p.nationality} size={13} />
                          <Text style={styles.meta}>{tc(p.nationality)}</Text>
                        </View>
                      )}
                    </View>
                  </Pressable>

                  <View style={styles.clubRow}>
                    {p.club ? <Crest name={p.club} logo={p.clubLogo} size={26} /> : <Ionicons name="walk-outline" size={20} color={COLORS.muted} />}
                    <View style={styles.flex}>
                      <Text style={styles.club} numberOfLines={1}>
                        {p.club || t("pf.freePlayer")}
                      </Text>
                      <Text style={styles.small}>{contractLabel(p)}</Text>
                    </View>
                    <Text style={[styles.pill, p.claimed ? styles.pillOk : styles.pillWait]}>
                      {p.claimed ? t("pf.managedByPlayer") : t("pf.managedByAgency")}
                    </Text>
                  </View>

                  <View style={styles.actions}>
                    <Action icon="person-outline" label={t("pf.viewProfile")} onPress={() => onOpenUser(p.user)} />
                    {!p.claimed && <Action icon="create-outline" label={t("ap.edit")} onPress={() => setWizard(p)} />}
                    <Action icon="paper-plane-outline" label={t("pf.apply")} onPress={() => setApplyFor(p)} />
                    <Action icon="trash-outline" label={t("pf.remove")} danger onPress={() => remove(p)} />
                  </View>
                </Animated.View>
              ))
            )}
            <Text style={styles.foot}>{t("pf.managementHint")}</Text>
          </Animated.View>
        ) : (
          <Animated.View entering={FadeIn}>
            <Text style={styles.hint}>{t("pf.repHint")}</Text>
            <View style={styles.segment}>
              {(["received", "sent"] as const).map((k) => {
                const on = repTab === k;
                const n = (k === "received" ? received : sent).length;
                return (
                  <Pressable key={k} onPress={() => (haptic.select(), setRepTab(k))} style={[styles.seg, on && styles.segOn]}>
                    <Text style={[styles.segText, on && styles.segTextOn]}>
                      {t(k === "received" ? "pf.received" : "pf.sent")} {n > 0 ? n : ""}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {(repTab === "received" ? received : sent).length === 0 ? (
              <Empty
                icon="briefcase-outline"
                title={t(repTab === "received" ? "pf.emptyReceived" : "pf.emptySent")}
                body=""
              />
            ) : (
              (repTab === "received" ? received : sent).map((r, i) => (
                <Animated.View
                  key={r.id}
                  entering={FadeInDown.delay(Math.min(i, 8) * 40).duration(260)}
                  layout={LinearTransition}
                  style={[styles.card, busy === r.id && { opacity: 0.5 }]}
                >
                  <Pressable onPress={() => r.player && onOpenUserId(r.player.id)} style={styles.cardTop}>
                    <Avatar name={r.player?.name ?? "?"} uri={r.player?.photo ?? undefined} size={48} />
                    <View style={styles.flex}>
                      <Text style={styles.name} numberOfLines={1}>
                        {r.player?.name || t("pf.defaultPlayerName")}
                      </Text>
                      <View style={styles.metaRow}>
                        {!!r.player?.nationality && <Flag country={r.player.nationality} size={13} />}
                        <Text style={styles.meta} numberOfLines={1}>
                          {[r.player?.position ? tc(r.player.position) : "", timeAgo(t, r.hoursAgo)].filter(Boolean).join(" · ")}
                        </Text>
                      </View>
                    </View>
                    <Text
                      style={[
                        styles.pill,
                        r.status === "ACCEPTED" ? styles.pillOk : r.status === "REJECTED" ? styles.pillOff : styles.pillWait,
                      ]}
                    >
                      {t(`pf.status_${r.status}`)}
                    </Text>
                  </Pressable>
                  {!!r.message && (
                    <Text style={styles.message} numberOfLines={4}>
                      “{r.message}”
                    </Text>
                  )}
                  {r.byPlayer && r.status === "PENDING" && (
                    <View style={styles.answerRow}>
                      <PressableScale onPress={() => setRejecting(r)} scaleTo={0.96} style={[styles.answerBtn, styles.answerNo]}>
                        <Text style={styles.answerNoText}>{t("pf.reject")}</Text>
                      </PressableScale>
                      <PressableScale onPress={() => answer(r, "ACCEPTED")} scaleTo={0.96} style={[styles.answerBtn, styles.answerYes]}>
                        <Ionicons name="checkmark" size={18} color={COLORS.white} />
                        <Text style={styles.answerYesText}>{t("pf.accept")}</Text>
                      </PressableScale>
                    </View>
                  )}
                </Animated.View>
              ))
            )}
          </Animated.View>
        )}
      </ScrollView>

      {/* Motivo del rechazo (opcional), como en la web */}
      <Modal visible={!!rejecting} transparent animationType="fade" onRequestClose={() => setRejecting(null)}>
        <Pressable style={styles.backdrop} onPress={() => setRejecting(null)}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <View style={styles.grabber} />
            <Text style={styles.sheetTitle}>{t("pf.rejectReasonTitle")}</Text>
            <Text style={styles.small}>{t("pf.rejectReasonHint")}</Text>
            {REASONS.map((k) => (
              <Pressable
                key={k}
                onPress={() => {
                  const r = rejecting;
                  setRejecting(null);
                  if (r) answer(r, "REJECTED", k);
                }}
                style={({ pressed }) => [styles.reason, pressed && { backgroundColor: COLORS.surface }]}
              >
                <Text style={styles.reasonText}>{t(`pf.rejectReason_${k}`)}</Text>
              </Pressable>
            ))}
            <Pressable
              onPress={() => {
                const r = rejecting;
                setRejecting(null);
                if (r) answer(r, "REJECTED", null);
              }}
              style={styles.skip}
            >
              <Text style={styles.skipText}>{t("pf.rejectReasonSkip")}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <ApplySheet player={applyFor} offers={offers} onClose={() => setApplyFor(null)} />
    </View>
  );
}

// Postular a un jugador de la cartera a una oferta (gasta créditos del plan Recruit, como la web).
function ApplySheet({ player, offers, onClose }: { player: api.PortfolioPlayerLive | null; offers: Offer[]; onClose: () => void }) {
  const { t } = useTranslation();
  const [credits, setCredits] = useState<Awaited<ReturnType<typeof api.fetchRecruitCredits>>>(null);
  const [done, setDone] = useState<string[]>([]);
  const [sending, setSending] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!player) return;
    setError("");
    api.fetchRecruitCredits().then(setCredits);
  }, [player]);
  const list = offers.filter((o) => (player?.user.isPlayer ? o.type === "player" : o.type === "staff"));
  const noCredits = !!credits && (credits.free || (credits.remaining !== null && credits.remaining <= 0));
  const apply = async (o: Offer) => {
    if (!player || sending) return;
    setSending(o.id);
    setError("");
    try {
      await api.recruiterApply(player.id, o.id, t("pf.playerMessage", { job: o.title }), t("pf.recruiterMessage"));
      feedback.success();
      setDone((c) => [...c, `${player.id}:${o.id}`]);
      setCredits((c) => (c && c.remaining !== null ? { ...c, remaining: Math.max(0, c.remaining - 1) } : c));
    } catch (e) {
      haptic.error();
      setError((e as Error)?.message || t("api.errServer"));
    } finally {
      setSending(null);
    }
  };
  return (
    <Modal visible={!!player} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.sheetPage}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetPageTitle} numberOfLines={1}>
            {t("pf.applyFor", { name: player?.name ?? "" })}
          </Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={styles.done}>{t("pf.close")}</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4 }}>
          {credits && (
            <View style={[styles.creditBox, noCredits && styles.creditWarn]}>
              <Ionicons name={noCredits ? "alert-circle-outline" : "flash-outline"} size={18} color={noCredits ? "#B45309" : COLORS.primaryDark} />
              <Text style={styles.creditText}>
                {credits.free
                  ? t("pf.quotaFree")
                  : credits.remaining !== null
                    ? t("pf.creditsLeft", { left: credits.remaining, total: credits.monthly ?? credits.remaining })
                    : t("pf.creditsUnknown")}
              </Text>
            </View>
          )}
          {!!error && <Text style={styles.error}>{error}</Text>}
          {list.length === 0 ? (
            <Text style={styles.small}>{t("pf.noOffers")}</Text>
          ) : (
            list.map((o) => {
              const ok = player ? done.includes(`${player.id}:${o.id}`) : false;
              return (
                <View key={o.id} style={styles.offerRow}>
                  <Crest name={o.club} logo={o.logo ?? null} size={36} />
                  <View style={styles.flex}>
                    <Text style={styles.offerTitle} numberOfLines={2}>
                      {o.title}
                    </Text>
                    <View style={styles.metaRow}>
                      {!!o.country && <Flag country={o.country} size={12} />}
                      <Text style={styles.small} numberOfLines={1}>
                        {[o.region, tc(o.country)].filter(Boolean).join(" · ")}
                      </Text>
                    </View>
                  </View>
                  <PressableScale
                    onPress={() => apply(o)}
                    disabled={ok || noCredits || !!sending}
                    scaleTo={0.94}
                    style={[styles.applyBtn, ok && styles.applyDone, (noCredits || !!sending) && !ok && { opacity: 0.45 }]}
                  >
                    {sending === o.id ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <>
                        {ok && <Ionicons name="checkmark" size={15} color={COLORS.primaryDark} />}
                        <Text style={[styles.applyText, ok && { color: COLORS.primaryDark }]}>{ok ? t("pf.applied") : t("pf.applyShort")}</Text>
                      </>
                    )}
                  </PressableScale>
                </View>
              );
            })
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

function Kpi({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.kpi}>
      <Text style={styles.kpiValue}>{value}</Text>
      <Text style={styles.kpiLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function Chip({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={() => (haptic.select(), onPress())} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

function Action({ icon, label, danger, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.action, pressed && { backgroundColor: COLORS.surface }]}>
      <Ionicons name={icon} size={17} color={danger ? COLORS.danger : COLORS.ink} />
      <Text style={[styles.actionText, danger && { color: COLORS.danger }]}>{label}</Text>
    </Pressable>
  );
}

function Empty({ icon, title, body }: { icon: keyof typeof Ionicons.glyphMap; title: string; body: string }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={26} color={COLORS.primaryDark} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {!!body && <Text style={styles.emptyBody}>{body}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  tabs: { flexDirection: "row", paddingHorizontal: 16, gap: 22, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  tab: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: "transparent", marginBottom: -1 },
  tabOn: { borderBottomColor: COLORS.primary },
  tabText: { fontSize: 15, fontWeight: "500", color: COLORS.muted },
  tabTextOn: { color: COLORS.ink, fontWeight: "700" },
  badge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 },
  badgeText: { fontSize: 11, fontWeight: "700", color: COLORS.white },
  kpis: { flexDirection: "row", gap: 8 },
  kpi: { flex: 1, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  kpiValue: { fontSize: 22, fontWeight: "700", color: COLORS.ink },
  kpiLabel: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  searchBox: { marginTop: 14, height: 46, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 },
  searchInput: { flex: 1, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink, padding: 0 },
  chips: { gap: 8, paddingVertical: 12 },
  chipSep: { width: 1, backgroundColor: COLORS.divider, marginHorizontal: 2 },
  chip: { height: 34, paddingHorizontal: 14, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, justifyContent: "center" },
  chipOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  chipText: { fontSize: 13, color: COLORS.ink },
  chipTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  card: { padding: 14, marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  abbr: { fontSize: 11, fontWeight: "700", color: COLORS.primaryDark, backgroundColor: COLORS.primarySoft, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, overflow: "hidden" },
  meta: { fontSize: 13, color: COLORS.muted, flexShrink: 1 },
  clubRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12, padding: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  club: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  small: { fontSize: 12, color: COLORS.muted, lineHeight: 17, marginTop: 1 },
  pill: { fontSize: 11, fontWeight: "600", paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.pill, overflow: "hidden" },
  pillOk: { color: COLORS.primaryDark, backgroundColor: COLORS.primarySoft },
  pillWait: { color: "#92400E", backgroundColor: "#FEF3C7" },
  pillOff: { color: COLORS.muted, backgroundColor: COLORS.divider },
  actions: { flexDirection: "row", marginTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.divider, paddingTop: 6 },
  action: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 38, borderRadius: RADIUS.sm },
  actionText: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  foot: { fontSize: 12, color: COLORS.subtle, lineHeight: 17, marginTop: 8, textAlign: "center" },
  hint: { fontSize: 14, color: COLORS.muted, lineHeight: 20, marginBottom: 12 },
  segment: { flexDirection: "row", backgroundColor: COLORS.surface, borderRadius: RADIUS.pill, padding: 4, marginBottom: 14 },
  seg: { flex: 1, height: 36, alignItems: "center", justifyContent: "center", borderRadius: RADIUS.pill },
  segOn: { backgroundColor: COLORS.white, ...SHADOW.card },
  segText: { fontSize: 14, fontWeight: "500", color: COLORS.muted },
  segTextOn: { color: COLORS.ink, fontWeight: "600" },
  message: { fontSize: 13, color: COLORS.ink, lineHeight: 19, marginTop: 10, padding: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, fontStyle: "italic" },
  answerRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  answerBtn: { flex: 1, height: 42, borderRadius: RADIUS.pill, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  answerNo: { borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  answerNoText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  answerYes: { backgroundColor: COLORS.primary },
  answerYesText: { fontSize: 14, fontWeight: "700", color: COLORS.white },
  empty: { alignItems: "center", paddingVertical: 36, paddingHorizontal: 20, gap: 8 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: COLORS.ink, textAlign: "center" },
  emptyBody: { fontSize: 14, color: COLORS.muted, textAlign: "center", lineHeight: 20 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "flex-end" },
  sheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingBottom: 34, paddingTop: 10 },
  grabber: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: COLORS.divider, marginBottom: 12 },
  sheetTitle: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  reason: { paddingVertical: 14, paddingHorizontal: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.divider },
  reasonText: { fontSize: 15, color: COLORS.ink },
  skip: { alignItems: "center", paddingTop: 14 },
  skipText: { fontSize: 14, fontWeight: "600", color: COLORS.muted, textDecorationLine: "underline" },
  sheetPage: { flex: 1, backgroundColor: COLORS.white },
  sheetHead: { flexDirection: "row", alignItems: "center", gap: 12, padding: 20, paddingBottom: 12 },
  sheetPageTitle: { flex: 1, fontSize: 20, fontWeight: "700", color: COLORS.ink },
  done: { fontSize: 16, fontWeight: "600", color: COLORS.primaryDark },
  creditBox: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft, marginBottom: 14 },
  creditWarn: { backgroundColor: "#FFFBEB" },
  creditText: { flex: 1, fontSize: 13, color: COLORS.ink, lineHeight: 18 },
  error: { fontSize: 13, color: COLORS.danger, marginBottom: 10 },
  offerRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider },
  offerTitle: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  applyBtn: { flexDirection: "row", alignItems: "center", gap: 4, height: 34, paddingHorizontal: 14, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary, minWidth: 84, justifyContent: "center" },
  applyDone: { backgroundColor: COLORS.primarySoft },
  applyText: { fontSize: 13, fontWeight: "700", color: COLORS.white },
});
