import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { ComponentProps, useEffect, useState } from "react";
import * as api from "../api";
import { tc } from "../i18n";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";
import Crest from "../components/Crest";
import PressableScale from "../ui/PressableScale";
import { haptic } from "../ui/feedback";
import Button from "../ui/Button";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import { ToolList, Tool } from "../components/ToolRow";
import { TourTarget } from "../components/GuidedTour";
import { Folder, MyOffer } from "../data";
import { timeAgo } from "../i18n/format";
import { COLORS, RADIUS, SHADOW } from "../theme";

type Props = {
  offers: MyOffer[];
  folders: Folder[];
  onPublish: () => void;
  onOpenOffer: (offer: MyOffer) => void;
  onEditOffer?: (offer: MyOffer) => void;
  onDeleteOffer?: (offer: MyOffer) => Promise<void> | void;
  onOpenFolders: () => void;
  // Con sesión real, las carpetas viven dentro de "Mis candidatos" (como la web).
  liveBoard?: boolean;
  // Solo agencias: acceso al portafolio de jugadores representados.
  portfolioCount?: number;
  onOpenPortfolio?: () => void;
  onOpenMatch: () => void;
  // Herramientas que se suman al final (propuestas, scouting…).
  extraTools?: Tool[];
  // Solo admin: acceso al panel de admin con lo pendiente.
  admin?: { count: number; onPress: () => void };
  // Con cuenta real: alerta de talento por oferta ("Avisarme de perfiles nuevos", como la web).
  live?: boolean;
  // Volver a ver el recorrido guiado de la app.
  onStartTour?: () => void;
  // Quien recluta ya tiene las herramientas en su inicio: acá solo sus búsquedas.
  offersOnly?: boolean;
};

function SheetItem({ icon, label, danger, onPress }: { icon: ComponentProps<typeof Ionicons>["name"]; label: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.sheetItem, pressed && styles.rowPressed]}>
      <Ionicons name={icon} size={21} color={danger ? COLORS.danger : COLORS.ink} />
      <Text style={[styles.sheetLabel, danger && { color: COLORS.danger }]}>{label}</Text>
    </Pressable>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function PanelScreen({
  offers,
  folders,
  onPublish,
  onOpenOffer,
  onEditOffer,
  onDeleteOffer,
  onOpenFolders,
  liveBoard,
  portfolioCount,
  onOpenPortfolio,
  onOpenMatch,
  extraTools = [],
  admin,
  live,
  onStartTour,
  offersOnly,
}: Props) {
  const { t } = useTranslation();
  const [alerts, setAlerts] = useState<Record<string, string>>({}); // jobId → id de la alerta
  const [canAlerts, setCanAlerts] = useState(true);
  useEffect(() => {
    if (!live) return;
    api.fetchTalentAlerts().then((rows) => setAlerts(Object.fromEntries(rows.filter((r) => r.source === "JOB" && r.jobId).map((r) => [r.jobId as string, r.id]))));
    api.fetchRecruitEntitlements().then((e) => e && setCanAlerts(e.caps.canReceiveAlerts));
  }, [live]);
  const toggleAlert = async (offer: MyOffer) => {
    setMenuFor(null);
    if (!canAlerts) {
      haptic.warning();
      Alert.alert(t("panel.alertOn"), t("panel.alertNeedPlan"));
      return;
    }
    const existing = alerts[offer.id];
    try {
      if (existing) {
        await api.deleteTalentAlert(existing);
        setAlerts((c) => {
          const n = { ...c };
          delete n[offer.id];
          return n;
        });
        haptic.success();
        Alert.alert(t("panel.alertPaused"));
      } else {
        const a = await api.createAlertFromJob(offer.id);
        setAlerts((c) => ({ ...c, [offer.id]: a.id }));
        haptic.success();
        Alert.alert(t("panel.alertOn"), t("panel.alertCreated"));
      }
    } catch (e) {
      Alert.alert(t("api.errServer"), (e as Error)?.message ?? "");
    }
  };
  const allCandidates = offers.flatMap((o) => o.candidates);
  // "Perfiles sin abrir": postulantes cuyo perfil todavía no abriste (como la web).
  const unopened = allCandidates.filter((c) => !c.viewed).length;
  const firstPending = offers.find((o) => o.candidates.some((c) => !c.viewed));
  const [menuFor, setMenuFor] = useState<MyOffer | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const askDelete = (offer: MyOffer) => {
    setMenuFor(null);
    Alert.alert(t("panel.deleteTitle"), t("panel.deleteText", { title: offer.title }), [
      { text: t("apps.cancel"), style: "cancel" },
      {
        text: t("panel.delete"),
        style: "destructive",
        onPress: async () => {
          setDeleting(offer.id);
          try {
            await onDeleteOffer?.(offer);
            haptic.success();
          } catch (e) {
            Alert.alert(t("api.errServer"), (e as Error)?.message ?? "");
          } finally {
            setDeleting(null);
          }
        },
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.titleRow}>
        <Text style={styles.heading}>{offersOnly ? t("rh.toolManage") : t("panel.title")}</Text>
        {!!onStartTour && (
          <Pressable onPress={onStartTour} hitSlop={8} style={styles.tourLink}>
            <Ionicons name="help-circle-outline" size={18} color={COLORS.primaryDark} />
            <Text style={styles.tourLinkText}>{t("tour.restart")}</Text>
          </Pressable>
        )}
      </View>

      {admin && (
        <Pressable onPress={admin.onPress} style={({ pressed }) => [styles.adminCard, pressed && { opacity: 0.9 }]}>
          <View style={styles.adminIcon}>
            <Ionicons name="shield-checkmark" size={22} color={COLORS.white} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.adminTitle}>{t("adm.cardTitle")}</Text>
            <Text style={styles.adminSub} numberOfLines={2}>
              {t("adm.cardSub")}
            </Text>
          </View>
          {admin.count > 0 && (
            <View style={styles.adminBadge}>
              <Text style={styles.adminBadgeText}>{admin.count}</Text>
            </View>
          )}
          <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
        </Pressable>
      )}

      <TourTarget id="panel-head">
        <LinearGradient colors={[COLORS.primary, COLORS.brand]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.stats}>
          <Stat value={unopened} label={t("panel.unopened")} />
          <Stat value={offers.length} label={t("panel.published")} />
          <Stat value={allCandidates.filter((c) => c.interested).length} label={t("panel.interested")} />
        </LinearGradient>
      </TourTarget>

      {/* Accesos rápidos: lo que más se usa para reclutar, sin bajar hasta Herramientas */}
      {!offersOnly && (
      <TourTarget id="panel-quick" style={styles.quickRow}>
        {(
          [
            { key: "match", icon: "sparkles-outline", label: "Recruit Match", onPress: onOpenMatch },
            ...(onOpenPortfolio ? [{ key: "portfolio", icon: "people-outline", label: t("portfolio.title"), onPress: onOpenPortfolio }] : []),
            { key: "folders", icon: "folder-outline", label: t("folders.title"), onPress: onOpenFolders },
          ] as { key: string; icon: ComponentProps<typeof Ionicons>["name"]; label: string; onPress: () => void }[]
        ).map((q) => (
          <PressableScale key={q.key} onPress={q.onPress} scaleTo={0.96} style={styles.quick}>
            <Ionicons name={q.icon} size={22} color={COLORS.ink} />
            <Text style={styles.quickText} numberOfLines={2}>
              {q.label}
            </Text>
          </PressableScale>
        ))}
      </TourTarget>
      )}

      {unopened > 0 && firstPending && (
        <Animated.View entering={FadeIn.duration(180)}>
          <PressableScale onPress={() => onOpenOffer(firstPending)} scaleTo={0.98} style={styles.attention}>
            <View style={styles.attentionDot} />
            <Text style={styles.attentionText}>{t("panel.attnUnopened", { count: unopened })}</Text>
            <Text style={styles.attentionAction}>{t("panel.review")}</Text>
          </PressableScale>
        </Animated.View>
      )}

      <Button title={t("panel.publish")} icon="add" variant="outline" onPress={onPublish} style={styles.publish} />

      <Text style={styles.section}>{t("panel.myOffers")}</Text>
      {offers.length === 0 ? (
        <Text style={styles.empty}>{t("panel.noOffers")}</Text>
      ) : (
        <View style={styles.list}>
          {offers.map((offer) => {
            const unreviewed = offer.candidates.filter((c) => !c.viewed).length;
            const tone = offer.status === "ACTIVE" ? styles.pillOk : offer.status === "PENDING" ? styles.pillWait : styles.pillOff;
            return (
              <Animated.View key={offer.id} layout={LinearTransition} style={deleting === offer.id && { opacity: 0.4 }}>
                <Pressable onPress={() => onOpenOffer(offer)} style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
                  <Crest name={offer.title} logo={offer.logo ?? null} size={44} />
                  <View style={styles.rowBody}>
                    <Text style={styles.rowTitle} numberOfLines={2}>
                      {offer.title}
                    </Text>
                    <View style={styles.rowLine}>
                      <Text style={[styles.pill, tone]}>{t("myStatus." + offer.status)}</Text>
                      {!!alerts[offer.id] && <Ionicons name="notifications" size={13} color={COLORS.primaryDark} />}
                      <Text style={styles.rowMeta} numberOfLines={1}>
                        {offer.country ? `${tc(offer.country)} · ` : ""}
                        {timeAgo(t, offer.postedHoursAgo)}
                        {offer.alerted ? ` · ${t("panel.alerted", { count: offer.alerted })}` : ""}
                      </Text>
                    </View>
                    <Text style={styles.rowMeta}>
                      {t("panel.candidatesCount", { count: offer.candidates.length })}
                      {unreviewed > 0 ? " · " : ""}
                      {unreviewed > 0 && <Text style={styles.unreviewed}>{t("panel.unreviewed", { count: unreviewed })}</Text>}
                    </Text>
                  </View>
                  {(onEditOffer || onDeleteOffer) && (
                    <Pressable onPress={() => setMenuFor(offer)} hitSlop={10} style={styles.more} accessibilityLabel={t("panel.moreActions")}>
                      <Ionicons name="ellipsis-horizontal" size={20} color={COLORS.muted} />
                    </Pressable>
                  )}
                </Pressable>
              </Animated.View>
            );
          })}
        </View>
      )}

      <Modal visible={!!menuFor} transparent animationType="fade" onRequestClose={() => setMenuFor(null)}>
        <Pressable style={styles.backdrop} onPress={() => setMenuFor(null)}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <View style={styles.grabber} />
            <Text style={styles.sheetTitle} numberOfLines={2}>
              {menuFor?.title}
            </Text>
            <SheetItem
              icon="people-outline"
              label={t("panel.applicants")}
              onPress={() => {
                const o = menuFor;
                setMenuFor(null);
                if (o) onOpenOffer(o);
              }}
            />
            {onEditOffer && (
              <SheetItem
                icon="create-outline"
                label={t("panel.edit")}
                onPress={() => {
                  const o = menuFor;
                  setMenuFor(null);
                  if (o) onEditOffer(o);
                }}
              />
            )}
            {live && menuFor && (
              <SheetItem icon={alerts[menuFor.id] ? "notifications" : "notifications-outline"} label={alerts[menuFor.id] ? t("panel.alertActive") : t("panel.alertOn")} onPress={() => menuFor && toggleAlert(menuFor)} />
            )}
            {onDeleteOffer && <SheetItem icon="trash-outline" label={t("panel.delete")} danger onPress={() => menuFor && askDelete(menuFor)} />}
          </Pressable>
        </Pressable>
      </Modal>

      {!offersOnly && <Text style={styles.section}>{t("panel.tools")}</Text>}
      {!offersOnly && (
      <ToolList
        tools={[
          { key: "match", icon: "sparkles-outline", title: t("match.open"), meta: t("match.openHint"), onPress: onOpenMatch },
          ...(onOpenPortfolio
            ? [{ key: "portfolio", icon: "people-outline" as const, title: t("portfolio.title"), meta: t("portfolio.count", { count: portfolioCount ?? 0 }), onPress: onOpenPortfolio }]
            : []),
          liveBoard
            ? { key: "board", icon: "people-circle-outline" as const, title: t("cb.title"), meta: t("cbx.toolMeta"), onPress: onOpenFolders }
            : { key: "folders", icon: "folder-outline" as const, title: t("folders.title"), meta: t("panel.foldersCount", { count: folders.length }), onPress: onOpenFolders },
          ...extraTools,
        ]}
      />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tourLink: { flexDirection: "row", alignItems: "center", gap: 4, marginLeft: "auto" },
  tourLinkText: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  quickRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  quick: { flex: 1, alignItems: "center", gap: 6, paddingVertical: 14, paddingHorizontal: 6, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  quickText: { fontSize: 12, fontWeight: "600", color: COLORS.ink, textAlign: "center" },
  adminCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    marginBottom: 16,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  adminIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: COLORS.ink, alignItems: "center", justifyContent: "center" },
  adminTitle: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  adminSub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  adminBadge: { minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 7, backgroundColor: COLORS.danger, alignItems: "center", justifyContent: "center" },
  adminBadgeText: { fontSize: 13, fontWeight: "800", color: COLORS.white },
  content: { padding: 20, paddingBottom: 40 },
  titleRow: { marginBottom: 4, flexDirection: "row", alignItems: "center" },
  heading: { fontSize: 30, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.8 },
  stats: {
    flexDirection: "row",
    marginTop: 16,
    paddingVertical: 20,
    borderRadius: RADIUS.lg,
    ...SHADOW.float,
  },
  stat: { flex: 1, alignItems: "center" },
  statValue: { fontSize: 30, fontWeight: "700", color: COLORS.white, letterSpacing: -0.5 },
  statLabel: { fontSize: 12, fontWeight: "500", color: COLORS.primaryBorder, marginTop: 2 },
  publish: { marginTop: 16 },
  section: { fontSize: 20, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.4, marginTop: 30, marginBottom: 6 },
  empty: { fontSize: 14, color: COLORS.muted, marginTop: 8 },
  list: { borderTopWidth: 1, borderTopColor: COLORS.divider },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  rowPressed: { backgroundColor: COLORS.surface },
  rowBody: { flex: 1 },
  rowLine: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  pill: { fontSize: 11, fontWeight: "600", paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.pill, overflow: "hidden" },
  pillOk: { color: COLORS.primaryDark, backgroundColor: COLORS.primarySoft },
  pillWait: { color: "#92400E", backgroundColor: "#FEF3C7" },
  pillOff: { color: COLORS.muted, backgroundColor: COLORS.divider },
  unreviewed: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  more: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.surface },
  attention: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.primaryBorder },
  attentionDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  attentionText: { flex: 1, fontSize: 14, color: COLORS.ink, lineHeight: 19 },
  attentionAction: { fontSize: 14, fontWeight: "700", color: COLORS.primaryDark },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "flex-end" },
  sheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingBottom: 34, paddingTop: 10 },
  grabber: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: COLORS.divider, marginBottom: 12 },
  sheetTitle: { fontSize: 16, fontWeight: "700", color: COLORS.ink, marginBottom: 6 },
  sheetItem: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 15, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.divider },
  sheetLabel: { fontSize: 16, fontWeight: "500", color: COLORS.ink },
  rowTitle: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  rowMeta: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
});
