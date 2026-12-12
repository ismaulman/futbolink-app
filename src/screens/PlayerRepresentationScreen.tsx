import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, LinearTransition, ZoomIn } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import * as WebBrowser from "expo-web-browser";
import Text from "../components/AppText";
import Avatar from "../components/Avatar";
import ScreenHeader from "../components/ScreenHeader";
import { timeAgo } from "../i18n/format";
import { COLORS, RADIUS, SHADOW } from "../theme";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

type Agent = { id: string; name: string; imgUrl: string | null } | null;
type Props = {
  userId: string;
  agent: Agent;
  onAgentChange: () => void; // se aceptó o se dejó un agente: refrescar el perfil
  onFindAgent: () => void; // buscador en la pestaña de agencias
  onOpenUserId: (id: string) => void;
  onBack: () => void;
};

const REASONS = ["ALREADY_HAS_AGENT", "DONT_KNOW_AGENT", "NOT_INTERESTED", "NOT_NOW", "OTHER"];

// Representación del jugador, como en la web: su agente actual, las invitaciones de agencias
// (aceptar o rechazar con motivo) y los pedidos que hizo él, con su estado.
export default function PlayerRepresentationScreen({ userId, agent, onAgentChange, onFindAgent, onOpenUserId, onBack }: Props) {
  const { t } = useTranslation();
  const [items, setItems] = useState<api.PlayerRepRequest[] | null>(null);
  const [quota, setQuota] = useState<Awaited<ReturnType<typeof api.fetchRepRemaining>>>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<api.PlayerRepRequest | null>(null);

  const load = useCallback(async () => {
    const [r, q] = await Promise.all([api.fetchPlayerRepRequests(userId).catch(() => []), api.fetchRepRemaining(userId)]);
    setItems(r);
    setQuota(q);
  }, [userId]);
  useEffect(() => {
    load();
  }, [load]);

  const invitations = (items ?? []).filter((r) => !r.byPlayer);
  const mine = (items ?? []).filter((r) => r.byPlayer);
  const toAnswer = invitations.filter((r) => r.status === "PENDING").length;

  const answer = async (r: api.PlayerRepRequest, status: "ACCEPTED" | "REJECTED", reason?: string | null) => {
    setBusy(r.id);
    try {
      await api.answerRepRequest(r.id, status, reason);
      if (status === "ACCEPTED") {
        feedback.success();
        onAgentChange();
      } else haptic.tap();
      await load();
    } catch {
      Alert.alert(t("pf.answerError"));
    } finally {
      setBusy(null);
    }
  };

  const release = () =>
    Alert.alert(t("prep.releaseTitle"), t("prep.releaseText", { name: agent?.name ?? "" }), [
      { text: t("apps.cancel"), style: "cancel" },
      {
        text: t("prep.release"),
        style: "destructive",
        onPress: async () => {
          try {
            await api.releaseAgent(userId);
            haptic.success();
            onAgentChange();
            load();
          } catch (e) {
            Alert.alert(t("api.errServer"), (e as Error)?.message ?? "");
          }
        },
      },
    ]);

  const pill = (s: string) => (s === "ACCEPTED" ? styles.pillOk : s === "REJECTED" ? styles.pillOff : styles.pillWait);

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("pf.representation")} onBack={onBack} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Agente actual o "Free Agent" */}
        <Animated.View entering={ZoomIn.duration(280)} style={styles.agentCard}>
          {agent ? (
            <>
              <Pressable onPress={() => onOpenUserId(agent.id)} style={styles.agentTop}>
                <Avatar name={agent.name} uri={agent.imgUrl ?? undefined} size={56} />
                <View style={styles.flex}>
                  <Text style={styles.kicker}>{t("prep.yourAgent")}</Text>
                  <Text style={styles.agentName} numberOfLines={1}>
                    {agent.name}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
              </Pressable>
              <Pressable onPress={release} style={styles.releaseBtn}>
                <Text style={styles.releaseText}>{t("prep.release")}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <View style={styles.agentTop}>
                <View style={styles.freeIcon}>
                  <Ionicons name="person-outline" size={26} color={COLORS.primaryDark} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.agentName}>Free Agent</Text>
                  <Text style={styles.muted}>{t("prep.noAgent")}</Text>
                </View>
              </View>
              <PressableScale onPress={onFindAgent} scaleTo={0.97} style={styles.findBtn}>
                <Ionicons name="search" size={17} color={COLORS.white} />
                <Text style={styles.findText}>{t("prep.ask")}</Text>
              </PressableScale>
              {quota && typeof quota.remaining === "number" && quota.limit > 0 && <Text style={styles.quota}>{t("rep2.left", { count: quota.remaining, limit: quota.limit })}</Text>}
              {quota && quota.limit === 0 && (
                <Pressable onPress={() => WebBrowser.openBrowserAsync("https://futbolink.net/Subs").catch(() => undefined)} style={styles.noPlan}>
                  <Ionicons name="lock-closed-outline" size={18} color={COLORS.primaryDark} />
                  <View style={styles.flex}>
                    <Text style={styles.noPlanTitle}>{t("rep2.noPlanTitle")}</Text>
                    <Text style={styles.muted}>{t("rep2.seePlans")}</Text>
                  </View>
                  <Ionicons name="open-outline" size={16} color={COLORS.primaryDark} />
                </Pressable>
              )}
            </>
          )}
        </Animated.View>

        {items === null ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />
        ) : items.length === 0 ? (
          <Text style={styles.empty}>{t("prep.empty")}</Text>
        ) : (
          <>
            {invitations.length > 0 && (
              <View style={styles.sectionRow}>
                <Text style={styles.section}>{t("prep.invitations")}</Text>
                {toAnswer > 0 && <Text style={styles.toAnswer}>{t("prep.toAnswer", { count: toAnswer })}</Text>}
              </View>
            )}
            {invitations.map((r, i) => (
              <Animated.View
                key={r.id}
                entering={FadeInDown.delay(i * 40).duration(240)}
                layout={LinearTransition}
                style={[styles.card, busy === r.id && { opacity: 0.5 }]}
              >
                <Pressable onPress={() => r.agency && onOpenUserId(r.agency.id)} style={styles.cardTop}>
                  <Avatar name={r.agency?.name || "?"} uri={r.agency?.photo ?? undefined} size={46} />
                  <View style={styles.flex}>
                    <Text style={styles.name} numberOfLines={1}>
                      {r.agency?.name || t("prep.agency")}
                    </Text>
                    <Text style={styles.muted}>
                      {t("prep.wantsToRepresent")} · {timeAgo(t, r.hoursAgo)}
                    </Text>
                  </View>
                  <Text style={[styles.pill, pill(r.status)]}>{t(`pf.status_${r.status}`)}</Text>
                </Pressable>
                {!!r.message && (
                  <Text style={styles.message} numberOfLines={5}>
                    “{r.message}”
                  </Text>
                )}
                {r.status === "PENDING" && (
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
            ))}

            {mine.length > 0 && <Text style={styles.section}>{t("prep.myRequests")}</Text>}
            {mine.map((r, i) => (
              <Animated.View key={r.id} entering={FadeInDown.delay(i * 40).duration(240)} style={styles.card}>
                <Pressable onPress={() => r.agency && onOpenUserId(r.agency.id)} style={styles.cardTop}>
                  <Avatar name={r.agency?.name || "?"} uri={r.agency?.photo ?? undefined} size={46} />
                  <View style={styles.flex}>
                    <Text style={styles.name} numberOfLines={1}>
                      {r.agency?.name || t("prep.agency")}
                    </Text>
                    <Text style={styles.muted}>
                      {t("prep.youAsked")} · {timeAgo(t, r.hoursAgo)}
                    </Text>
                  </View>
                  <Text style={[styles.pill, pill(r.status)]}>{t(`pf.status_${r.status}`)}</Text>
                </Pressable>
              </Animated.View>
            ))}
          </>
        )}
      </ScrollView>

      <Modal visible={!!rejecting} transparent animationType="fade" onRequestClose={() => setRejecting(null)}>
        <Pressable style={styles.backdrop} onPress={() => setRejecting(null)}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <View style={styles.grabber} />
            <Text style={styles.sheetTitle}>{t("pf.rejectReasonTitle")}</Text>
            <Text style={styles.muted}>{t("pf.rejectReasonHint")}</Text>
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
                <Text style={styles.reasonText}>{t(`prep.reason_${k}`)}</Text>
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
    </View>
  );
}

const styles = StyleSheet.create({
  noPlan: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  noPlanTitle: { fontSize: 14, fontWeight: "800", color: COLORS.ink },
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  agentCard: { padding: 16, borderRadius: RADIUS.lg, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  agentTop: { flexDirection: "row", alignItems: "center", gap: 14 },
  kicker: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark, textTransform: "uppercase", letterSpacing: 0.6 },
  agentName: { fontSize: 18, fontWeight: "700", color: COLORS.ink, marginTop: 2 },
  freeIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  releaseBtn: { marginTop: 14, height: 40, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  releaseText: { fontSize: 14, fontWeight: "600", color: COLORS.danger },
  findBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 14, height: 46, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary },
  findText: { fontSize: 15, fontWeight: "700", color: COLORS.white },
  quota: { fontSize: 12, color: COLORS.muted, textAlign: "center", marginTop: 8 },
  muted: { fontSize: 13, color: COLORS.muted, lineHeight: 18, marginTop: 2 },
  empty: { fontSize: 14, color: COLORS.muted, textAlign: "center", lineHeight: 20, marginTop: 28, paddingHorizontal: 12 },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 24, marginBottom: 10 },
  section: { fontSize: 17, fontWeight: "700", color: COLORS.ink, marginTop: 24, marginBottom: 10 },
  toAnswer: { fontSize: 12, fontWeight: "700", color: COLORS.white, backgroundColor: COLORS.primary, paddingHorizontal: 10, paddingVertical: 3, borderRadius: RADIUS.pill, overflow: "hidden", marginTop: 14 },
  card: { padding: 14, marginBottom: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  pill: { fontSize: 11, fontWeight: "600", paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.pill, overflow: "hidden" },
  pillOk: { color: COLORS.primaryDark, backgroundColor: COLORS.primarySoft },
  pillWait: { color: "#92400E", backgroundColor: "#FEF3C7" },
  pillOff: { color: COLORS.muted, backgroundColor: COLORS.divider },
  message: { fontSize: 13, color: COLORS.ink, lineHeight: 19, marginTop: 10, padding: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, fontStyle: "italic" },
  answerRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  answerBtn: { flex: 1, height: 42, borderRadius: RADIUS.pill, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  answerNo: { borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  answerNoText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  answerYes: { backgroundColor: COLORS.primary },
  answerYesText: { fontSize: 14, fontWeight: "700", color: COLORS.white },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "flex-end" },
  sheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingBottom: 34, paddingTop: 10 },
  grabber: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: COLORS.divider, marginBottom: 12 },
  sheetTitle: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  reason: { paddingVertical: 14, paddingHorizontal: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.divider },
  reasonText: { fontSize: 15, color: COLORS.ink },
  skip: { alignItems: "center", paddingTop: 14 },
  skipText: { fontSize: 14, fontWeight: "600", color: COLORS.muted, textDecorationLine: "underline" },
});
