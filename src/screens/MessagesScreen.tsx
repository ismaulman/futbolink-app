import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ThreadAvatar from "../components/ThreadAvatar";
import ScreenHeader from "../components/ScreenHeader";
import { Thread } from "../data";
import { timeAgo } from "../i18n/format";
import { COLORS, RADIUS } from "../theme";
import VerifiedBadge from "../components/VerifiedBadge";
import { haptic } from "../ui/feedback";

export function threadTitle(thread: Thread, t: (k: string) => string) {
  return thread.subjectKey ? t(thread.subjectKey) : (thread.subject ?? "");
}

export function lastPreview(thread: Thread, t: (k: string) => string) {
  const last = thread.messages[thread.messages.length - 1];
  if (!last) return thread.preview ?? "";
  const text = last.bodyKey ? t(last.bodyKey) : (last.body ?? "");
  return last.fromMe ? `${t("messages.you")}: ${text}` : text;
}

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

type Props = {
  threads: Thread[];
  onOpen: (thread: Thread) => void;
  onBack?: () => void; // sin "volver" cuando es una pestaña
};

type Filter = "all" | "unread" | "proposals";
const isProposal = (th: Thread) => th.kind === "PROPOSAL" || th.kind === "PLAYER_PROP";

export default function MessagesScreen({ threads, onOpen, onBack }: Props) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>("all");

  const sorted = [...threads].sort((a, b) => a.hoursAgo - b.hoursAgo);
  const visible = sorted.filter((th) => (filter === "unread" ? th.unread : filter === "proposals" ? isProposal(th) : true));
  const counts: Record<Filter, number> = { all: threads.length, unread: threads.filter((x) => x.unread).length, proposals: threads.filter(isProposal).length };

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("messages.title")} onBack={onBack} />

      <View style={styles.tabs}>
        {(
          [
            ["all", t("messages.all")],
            ["unread", t("messages.unread")],
            ["proposals", t("messages.filterProposals")],
          ] as [Filter, string][]
        ).map(([key, label]) => {
          const active = filter === key;
          return (
            <Pressable key={key} onPress={() => (haptic.select(), setFilter(key))} style={[styles.chip, active && styles.chipActive]}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
              {counts[key] > 0 && (
                <View style={[styles.chipCount, active && styles.chipCountActive]}>
                  <Text style={[styles.chipCountText, active && { color: COLORS.primaryDark }]}>{counts[key]}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={visible}
        keyExtractor={(th) => th.id}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="chatbubbles-outline" size={40} color={COLORS.subtle} />
            <Text style={styles.empty}>{filter === "unread" ? t("messages.emptyUnread") : t("messages.empty")}</Text>
          </View>
        }
        renderItem={({ item }) => {
          const prop = isProposal(item);
          const tone = item.status === "ACCEPTED" ? "ok" : item.status === "OPEN" ? ((item.negotiation ? item.negotiation.canAct : item.iAmRecipient) ? "turn" : "wait") : "off";
          return (
            <Pressable onPress={() => onOpen(item)} style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
              <View>
                <ThreadAvatar name={item.withName} uri={item.withImg} platform={item.withPlatform || item.kind === "SYSTEM"} size={52} />
                {prop && (
                  <View style={styles.kindBadge}>
                    <Ionicons name="paper-plane" size={11} color={COLORS.white} />
                  </View>
                )}
              </View>
              <View style={styles.body}>
                <View style={styles.topLine}>
                  <View style={styles.nameRow}>
                    <Text style={[styles.name, item.unread && styles.nameUnread]} numberOfLines={1}>
                      {item.withName}
                    </Text>
                    {(item.withVerified || item.withPlatform) && <VerifiedBadge size={14} />}
                  </View>
                  <Text style={[styles.time, item.unread && styles.timeUnread]}>{timeAgoShort(t, item.hoursAgo)}</Text>
                </View>
                <Text style={[styles.subject, item.unread && styles.subjectUnread]} numberOfLines={1}>
                  {threadTitle(item, t)}
                </Text>
                <View style={styles.bottomLine}>
                  {prop && (
                    <View style={[styles.pill, styles[`pill_${tone}`]]}>
                      <Text style={[styles.pillText, styles[`pillText_${tone}`]]}>{t(`msgSt.${tone}`)}</Text>
                    </View>
                  )}
                  <Text style={styles.preview} numberOfLines={1}>
                    {lastPreview(item, t)}
                  </Text>
                  {item.unread && <View style={styles.dot} />}
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

function timeAgoShort(t: (k: string, o?: any) => string, hours: number) {
  if (hours < 1) return t("notif.ago.now");
  if (hours < 24) return t("notif.ago.h", { n: Math.round(hours) });
  const d = Math.floor(hours / 24);
  if (d < 7) return t("notif.ago.d", { n: d });
  return t("notif.ago.w", { n: Math.floor(d / 7) });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.white },
  tabs: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingLeft: 14, paddingRight: 10, borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  chipTextActive: { color: COLORS.white },
  chipCount: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.divider },
  chipCountActive: { backgroundColor: COLORS.white },
  chipCountText: { fontSize: 11, fontWeight: "800", color: COLORS.muted },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  rowPressed: { backgroundColor: COLORS.surface },
  kindBadge: { position: "absolute", right: -2, bottom: -2, width: 22, height: 22, borderRadius: 11, backgroundColor: COLORS.primary, borderWidth: 2, borderColor: COLORS.white, alignItems: "center", justifyContent: "center" },
  body: { flex: 1, minWidth: 0 },
  topLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  nameRow: { flex: 1, flexDirection: "row", alignItems: "center", gap: 5, minWidth: 0 },
  name: { flexShrink: 1, fontSize: 15, fontWeight: "600", color: COLORS.ink },
  nameUnread: { fontWeight: "800" },
  time: { fontSize: 12, color: COLORS.subtle },
  timeUnread: { color: COLORS.primaryDark, fontWeight: "700" },
  subject: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  subjectUnread: { color: COLORS.ink, fontWeight: "600" },
  bottomLine: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  preview: { flex: 1, fontSize: 13, color: COLORS.muted },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.pill },
  pill_turn: { backgroundColor: COLORS.amberSoft },
  pill_wait: { backgroundColor: "#eef2ff" },
  pill_ok: { backgroundColor: COLORS.primarySoft },
  pill_off: { backgroundColor: COLORS.divider },
  pillText: { fontSize: 11, fontWeight: "800" },
  pillText_turn: { color: COLORS.amberDark },
  pillText_wait: { color: "#3730a3" },
  pillText_ok: { color: COLORS.primaryDark },
  pillText_off: { color: COLORS.muted },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.primary },
  emptyBox: { alignItems: "center", gap: 10, marginTop: 48 },
  empty: { textAlign: "center", color: COLORS.muted },
});
