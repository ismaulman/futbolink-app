import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useEffect, useState } from "react";
import { OfferLogo } from "../components/OfferCard";
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import * as api from "../api";
import { tc } from "../i18n";
import { feedback, haptic } from "../ui/feedback";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import Avatar from "../components/Avatar";
import { AppNotification, NotificationType } from "../data";
import { timeAgo } from "../i18n/format";
import { COLORS } from "../theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

export const NOTIF_ICON: Record<NotificationType, IconName> = {
  PROFILE_VIEW: "eye-outline",
  APPLICATION_IN_REVIEW: "time-outline",
  APPLICATION_PROFILE_VIEWED: "eye-outline",
  APPLICATION_INTEREST: "thumbs-up-outline",
  JOB_MATCH: "briefcase-outline",
  PROPOSAL_RECEIVED: "paper-plane-outline",
  APPLICATION_RECEIVED: "person-add-outline",
  TALENT_MATCH: "sparkles-outline",
};

const NOTIF_TINT: Partial<Record<string, string>> = {
  PROFILE_VIEW: "#E8F3FF",
  APPLICATION_PROFILE_VIEWED: "#E8F3FF",
  APPLICATION_INTEREST: "#FDECEF",
  PROPOSAL_RECEIVED: "#FEF6E0",
};

// Avisos que hablan de una persona (quien se postuló, un jugador disponible, quien te pidió
// representación…): va la foto de esa persona, no el logo de la oferta.
const VIS = 48; // tamaño de la foto / logo del aviso

// Avisos sobre una búsqueda: nunca se muestra quién la publicó, solo su logo y su título.
const OFFER_TYPES = new Set(["APPLICATION_IN_REVIEW", "APPLICATION_PROFILE_VIEWED", "APPLICATION_INTEREST", "JOB_MATCH", "APPLICATION_SENT", "APPLICATION_SHORTLISTED", "JOB_UPDATED", "OFFER_APPROVED"]);

const PERSON_TYPES = new Set(["APPLICATION_RECEIVED", "TALENT_MATCH", "PLAYER_AVAILABLE", "PROFILE_VIEW", "REPRESENTATION_REQUEST", "PROPOSAL_RECEIVED", "PROPOSAL_REMINDER"]);

function JobLogo({ jobId, src, title }: { jobId?: string; src?: string; title: string }) {
  const [uri, setUri] = useState<string>(src || "");
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    if (src || !jobId) return;
    let alive = true;
    api.fetchJobLogo(jobId).then((u) => alive && setUri(u));
    return () => {
      alive = false;
    };
  }, [jobId, src]);
  if (uri && !broken) return <Image source={{ uri }} style={styles.jobImg} resizeMode="cover" onError={() => setBroken(true)} />;
  if (!title)
    return (
      <View style={[styles.iconBubble, styles.brandBubble]}>
        <Image source={require("../../assets/futbolink-logo.png")} style={styles.brandLogo} resizeMode="contain" />
      </View>
    );
  return <OfferLogo offer={{ title, logo: null }} size={VIS} />;
}

// Imagen del aviso: foto de la persona en los avisos sobre alguien (al reclutador le llega la foto
// del que se postuló), logo de la oferta en los avisos de postulaciones y ofertas (al jugador), foto
// de quien lo generó en el resto, y el logo de FutboLink solo en los avisos del equipo o de la plataforma.
function NotificationVisual({ item }: { item: AppNotification }) {
  const m = item.meta ?? {};
  const type = item.type as string;
  const fromFutbolink = !!item.source?.isFutbolink;
  if (OFFER_TYPES.has(type)) return <JobLogo jobId={m.jobId} src={m.jobImgUrl} title={m.jobTitle || item.offer || ""} />;
  const personPhoto: string | undefined = m.playerImgUrl || m.agentImgUrl || (!fromFutbolink ? item.source?.imgUrl ?? undefined : undefined);
  const personName: string = m.playerName || m.agentName || (!fromFutbolink ? item.source?.name : "") || "";
  if (PERSON_TYPES.has(type) && (personPhoto || personName)) return <Avatar name={personName || "?"} uri={personPhoto} size={VIS} />;
  if (m.jobId || m.jobImgUrl) return <JobLogo jobId={m.jobId} src={m.jobImgUrl} title={m.jobTitle || item.offer || ""} />;
  if (personPhoto || personName) return <Avatar name={personName || "?"} uri={personPhoto} size={VIS} />;
  if (fromFutbolink || !NOTIF_ICON[item.type])
    return (
      <View style={[styles.iconBubble, styles.brandBubble]}>
        <Image source={require("../../assets/futbolink-logo.png")} style={styles.brandLogo} resizeMode="contain" />
      </View>
    );
  return (
    <View style={[styles.iconBubble, { backgroundColor: COLORS.primarySoft }]}>
      <Ionicons name={NOTIF_ICON[item.type]} size={18} color={COLORS.primaryDark} />
    </View>
  );
}

// ¿Tocar el aviso lleva a algún lado?
export const notificationTarget = (item: AppNotification) => {
  const m = item.meta ?? {};
  return !!(m.threadId || m.jobId || m.path || m.playerId || m.signingId || m.isSigningOffer || (item.type as string) === "REPRESENTATION_REQUEST" || item.type === "APPLICATION_RECEIVED");
};

// Una fila de aviso (se usa acá y en el Inicio).
// Solicitud de representación: Aceptar / Rechazar (con motivo) dentro del aviso, como la web.
function RepActions({ item, viewerIsPlayer, onDone }: { item: AppNotification; viewerIsPlayer: boolean; onDone: (n: AppNotification, status: "ACCEPTED" | "REJECTED") => void }) {
  const { t } = useTranslation();
  const m = item.meta ?? {};
  const [busy, setBusy] = useState<"" | "ACCEPTED" | "REJECTED">("");
  const [asking, setAsking] = useState(false);
  const reasons = viewerIsPlayer ? ["ALREADY_HAS_AGENT", "DONT_KNOW_AGENT", "NOT_INTERESTED", "NOT_NOW", "OTHER"] : ["DOES_NOT_FIT", "NOT_NOW", "NOT_INTERESTED", "OTHER"];
  const send = async (status: "ACCEPTED" | "REJECTED", reason?: string | null) => {
    setAsking(false);
    setBusy(status);
    try {
      await api.respondRepFromNotification(item.id, status, reason);
      feedback.success();
      onDone(item, status);
      Alert.alert(status === "ACCEPTED" ? t("notif.repAccepted") : t("notif.repRejected"));
    } catch (e) {
      haptic.error();
      Alert.alert(t("api.errServer"), (e as Error)?.message ?? "");
    } finally {
      setBusy("");
    }
  };
  return (
    <View style={styles.repBox}>
      {m.initiatedByPlayer === true && !!m.playerName && (
        <View style={styles.repPlayer}>
          <Avatar name={m.playerName} uri={m.playerImgUrl ?? undefined} size={34} />
          <View style={{ flex: 1 }}>
            <Text style={styles.repName}>{m.playerName}</Text>
            <Text style={styles.time}>{[m.playerPosition ? tc(m.playerPosition) : "", m.playerNationality ? tc(m.playerNationality) : ""].filter(Boolean).join(" · ")}</Text>
          </View>
        </View>
      )}
      {!!m.recruiterAgency && <Text style={styles.extra}>{t("notif.repAgency", { name: m.recruiterAgency })}</Text>}
      <View style={styles.repBtns}>
        <Pressable onPress={() => (haptic.tap(), send("ACCEPTED"))} disabled={!!busy} style={[styles.repBtn, styles.repAccept]}>
          {busy === "ACCEPTED" ? <ActivityIndicator size="small" color={COLORS.white} /> : <Text style={styles.repAcceptText}>{t("notif.accept")}</Text>}
        </Pressable>
        <Pressable onPress={() => (haptic.tap(), setAsking(true))} disabled={!!busy} style={styles.repBtn}>
          {busy === "REJECTED" ? <ActivityIndicator size="small" color={COLORS.ink} /> : <Text style={styles.repRejectText}>{t("notif.reject")}</Text>}
        </Pressable>
      </View>
      <Modal visible={asking} transparent animationType="fade" onRequestClose={() => setAsking(false)}>
        <Pressable style={styles.backdrop} onPress={() => setAsking(false)}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <Text style={styles.sheetTitle}>{t("rr.rejectReasonTitle")}</Text>
            <Text style={[styles.time, { marginBottom: 10 }]}>{t("rr.rejectReasonHint")}</Text>
            {reasons.map((r) => (
              <Pressable key={r} onPress={() => send("REJECTED", r)} style={styles.reason}>
                <Text style={styles.text}>{t(`rr.rejectReason_${r}`)}</Text>
              </Pressable>
            ))}
            <Pressable onPress={() => send("REJECTED", null)} style={{ paddingVertical: 12 }}>
              <Text style={styles.cta}>{t("rr.rejectReasonSkip")}</Text>
            </Pressable>
            <Pressable onPress={() => setAsking(false)} style={{ paddingVertical: 8 }}>
              <Text style={styles.time}>{t("rr.rejectReasonCancel")}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export function NotificationRow({
  item,
  onPress,
  onRepDone,
  viewerIsPlayer = true,
}: {
  item: AppNotification;
  onPress?: (n: AppNotification) => void;
  onRepDone?: (n: AppNotification, status: "ACCEPTED" | "REJECTED") => void;
  viewerIsPlayer?: boolean;
}) {
  const { t } = useTranslation();
  const m = item.meta ?? {};
  const go = !!onPress && notificationTarget(item);
  const repPending = (item.type as string) === "REPRESENTATION_REQUEST" && !!m.requestId && !item.read && !!onRepDone;
  const { head, detail } = noticeText(t, item);
  const body = (
    <>
      <NotificationVisual item={item} />
      <View style={styles.body}>
        <View style={styles.headRow}>
          <Text style={[styles.head, !item.read && styles.headUnread]} numberOfLines={1}>
            {head}
          </Text>
          <Text style={styles.time}>{timeAgoShort(t, item.hoursAgo)}</Text>
        </View>
        {!!detail && (
          <Text style={styles.text} numberOfLines={2}>
            {detail}
          </Text>
        )}
        {repPending && <RepActions item={item} viewerIsPlayer={viewerIsPlayer} onDone={onRepDone!} />}
      </View>
      {!item.read ? <View style={styles.dot} /> : go ? <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} style={{ marginTop: 14 }} /> : <View style={{ width: 8 }} />}
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return (
    <Pressable onPress={() => onPress(item)} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      {body}
    </Pressable>
  );
}

// Texto del aviso en dos partes: lo importante corto y en negrita, el resto en normal.
// En los avisos de búsquedas no se nombra a quien publicó.
function noticeText(t: (k: string, o?: any) => string, item: AppNotification): { head: string; detail: string } {
  const m = item.meta ?? {};
  const type = item.type as string;
  const offer = String(m.jobTitle || item.offer || "").trim();
  const who = String(item.who || m.playerName || m.agentName || item.source?.name || "").trim();
  if (m.title) return { head: String(m.title), detail: clean(item.message || offer) };
  const hk = `notif.h.${type}`;
  const head = t(hk, { who });
  if (head !== hk && head.trim()) {
    if (OFFER_TYPES.has(type)) return { head, detail: offer || clean(item.message) };
    const dk = `notif.d.${type}`;
    const d = t(dk, { who, offer });
    return { head, detail: d !== dk ? d : clean(item.message) };
  }
  // Aviso de la web de un tipo sin texto propio: se muestra el mensaje del servidor.
  const msg = clean(item.message) || t(`notif.${type}`, { who, offer });
  return { head: msg, detail: "" };
}

const clean = (s?: string | null) => String(s ?? "").replace(/\s+/g, " ").trim();

// "2 h", "3 d", "1 sem": corto, para que no ocupe lugar.
function timeAgoShort(t: (k: string, o?: any) => string, hours: number) {
  if (hours < 1) return t("notif.ago.now");
  if (hours < 24) return t("notif.ago.h", { n: Math.round(hours) });
  const d = Math.floor(hours / 24);
  if (d < 7) return t("notif.ago.d", { n: d });
  return t("notif.ago.w", { n: Math.floor(d / 7) });
}

type Props = {
  items: AppNotification[];
  onMarkAllRead: () => void;
  onBack: () => void;
  onOpen?: (n: AppNotification) => void;
  onRepDone?: (n: AppNotification, status: "ACCEPTED" | "REJECTED") => void;
  viewerIsPlayer?: boolean;
};

export default function NotificationsScreen({ items, onMarkAllRead, onBack, onOpen, onRepDone, viewerIsPlayer }: Props) {
  const { t } = useTranslation();
  const hasUnread = items.some((n) => !n.read);
  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={t("notif.title")}
        onBack={onBack}
        right={
          hasUnread ? (
            <Pressable onPress={onMarkAllRead} hitSlop={8}>
              <Text style={styles.markAll}>{t("notif.markAll")}</Text>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        {items.length === 0 && <Text style={styles.time}>{t("notif.empty")}</Text>}
        {items.map((item) => (
          <NotificationRow key={item.id} item={item} onPress={onOpen} onRepDone={onRepDone} viewerIsPlayer={viewerIsPlayer} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  repBox: { marginTop: 10, gap: 8 },
  repPlayer: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 12, backgroundColor: COLORS.surface },
  repName: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  repBtns: { flexDirection: "row", gap: 8 },
  repBtn: { flex: 1, height: 38, borderRadius: 19, borderWidth: 1.5, borderColor: COLORS.border, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.white },
  repAccept: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  repAcceptText: { fontSize: 14, fontWeight: "700", color: COLORS.white },
  repRejectText: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "flex-end" },
  sheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 34 },
  sheetTitle: { fontSize: 18, fontWeight: "800", color: COLORS.ink, marginBottom: 4 },
  reason: { paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  iconBubble: { width: VIS, height: VIS, borderRadius: VIS / 2, alignItems: "center", justifyContent: "center" },
  brandBubble: { backgroundColor: COLORS.white, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.border },
  brandLogo: { width: 26, height: 28 },
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: 16, paddingBottom: 32 },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 12,
  },
  body: { flex: 1, minHeight: VIS, justifyContent: "center" },
  headRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  head: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.ink },
  headUnread: { fontWeight: "800" },
  text: { fontSize: 14, color: COLORS.muted, lineHeight: 19, marginTop: 2 },
  time: { fontSize: 12, color: COLORS.subtle },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: COLORS.primary, marginTop: 18 },
  markAll: { fontSize: 13, color: COLORS.primaryDark, fontWeight: "500" },
  jobImg: { width: VIS, height: VIS, borderRadius: 12, backgroundColor: COLORS.white, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.border },
  unread: { backgroundColor: "#F3FAF4", marginHorizontal: -16, paddingHorizontal: 16 },
  title: { fontSize: 14, fontWeight: "700", color: COLORS.ink, marginBottom: 2 },
  extra: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  footRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  cta: { fontSize: 13, fontWeight: "700", color: COLORS.primaryDark, marginTop: 2 },
});
