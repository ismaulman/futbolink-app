import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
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
  APPLICATION_INTEREST: "heart-outline",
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

// Imagen del aviso, como la web: logo de la oferta → foto de quien lo generó (o logo de FutboLink si
// lo hizo el equipo) → inicial → ícono del tipo → logo de FutboLink en los avisos de la plataforma.
function NotificationVisual({ item }: { item: AppNotification }) {
  const m = item.meta ?? {};
  const photo: string | undefined = m.jobImgUrl || m.playerImgUrl || m.agentImgUrl || item.source?.imgUrl;
  if (m.jobImgUrl) return <Image source={{ uri: m.jobImgUrl }} style={styles.jobImg} resizeMode="cover" />;
  if (item.source?.isFutbolink || (!photo && !item.source?.name && !NOTIF_ICON[item.type]))
    return (
      <View style={[styles.iconBubble, styles.brandBubble]}>
        <Image source={require("../../assets/futbolink-logo.png")} style={styles.brandLogo} resizeMode="contain" />
      </View>
    );
  if (photo) return <Avatar name={item.source?.name || m.playerName || "?"} uri={photo} size={40} />;
  if (item.source?.name) return <Avatar name={item.source.name} size={40} />;
  return (
    <View style={[styles.iconBubble, { backgroundColor: NOTIF_TINT[item.type] ?? COLORS.primarySoft }]}>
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
export function NotificationRow({ item, onPress }: { item: AppNotification; onPress?: (n: AppNotification) => void }) {
  const { t } = useTranslation();
  const m = item.meta ?? {};
  const go = !!onPress && notificationTarget(item);
  const body = (
    <>
      <NotificationVisual item={item} />
      <View style={styles.body}>
        {!!m.title && <Text style={styles.title}>{m.title}</Text>}
        <Text style={styles.text}>{item.message ?? t(`notif.${item.type}`, { who: item.who ?? "", offer: item.offer ?? "" })}</Text>
        {!!m.jobTitle && !String(item.message ?? "").includes(m.jobTitle) && (
          <Text style={styles.extra} numberOfLines={1}>
            {m.jobTitle}
          </Text>
        )}
        <View style={styles.footRow}>
          <Text style={styles.time}>{timeAgo(t, item.hoursAgo)}</Text>
          {go && <Text style={styles.cta}>{m.ctaLabel || t("notif.open")} ›</Text>}
        </View>
      </View>
      {!item.read && <View style={styles.dot} />}
    </>
  );
  if (!onPress) return <View style={[styles.row, !item.read && styles.unread]}>{body}</View>;
  return (
    <Pressable onPress={() => onPress(item)} style={({ pressed }) => [styles.row, !item.read && styles.unread, pressed && { opacity: 0.85 }]}>
      {body}
    </Pressable>
  );
}

type Props = {
  items: AppNotification[];
  onMarkAllRead: () => void;
  onBack: () => void;
  onOpen?: (n: AppNotification) => void;
};

export default function NotificationsScreen({ items, onMarkAllRead, onBack, onOpen }: Props) {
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
          <NotificationRow key={item.id} item={item} onPress={onOpen} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  iconBubble: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  brandBubble: { backgroundColor: COLORS.white, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.border },
  brandLogo: { width: 22, height: 24 },
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: 16, paddingBottom: 32 },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  body: { flex: 1 },
  text: { fontSize: 14, color: COLORS.ink, lineHeight: 20 },
  time: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  markAll: { fontSize: 13, color: COLORS.primaryDark, fontWeight: "500" },
  jobImg: { width: 40, height: 40, borderRadius: 10, backgroundColor: COLORS.surface },
  unread: { backgroundColor: "#F3FAF4", marginHorizontal: -16, paddingHorizontal: 16 },
  title: { fontSize: 14, fontWeight: "700", color: COLORS.ink, marginBottom: 2 },
  extra: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  footRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  cta: { fontSize: 13, fontWeight: "700", color: COLORS.primaryDark, marginTop: 2 },
});
