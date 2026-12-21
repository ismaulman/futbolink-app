import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";
import PressableScale from "../ui/PressableScale";
import Avatar from "./Avatar";
import Text from "./AppText";
import { TourTarget } from "./GuidedTour";
import { COLORS, RADIUS } from "../theme";
import { useTranslation } from "react-i18next";

type Props = {
  initials: string;
  name?: string;
  photoUri?: string;
  onAvatar: () => void;
  onSearch: () => void;
  onMessages: () => void;
  unreadCount: number;
  onNotifications: () => void;
  notificationCount: number;
  searchLabel?: string;
  hideMessages?: boolean; // quien recluta tiene Mensajes como pestaña
};

// Barra superior estilo LinkedIn: avatar, buscador y mensajes.
export default function TopBar({ initials, name, photoUri, onAvatar, onSearch, onMessages, unreadCount, onNotifications, notificationCount, searchLabel, hideMessages }: Props) {
  const { t } = useTranslation();
  return (
    <View style={styles.bar}>
      <PressableScale onPress={onAvatar} style={styles.avatar} accessibilityLabel={t("top.myProfile")}>
        {photoUri ? <Avatar name={name ?? initials} uri={photoUri} size={34} /> : <Text style={styles.avatarText}>{initials}</Text>}
      </PressableScale>

      <TourTarget id="top-search" style={{ flex: 1 }}>
      <PressableScale onPress={onSearch} style={styles.search}>
        <Ionicons name="search-outline" size={16} color={COLORS.muted} />
        <Text style={styles.searchText} numberOfLines={1}>{searchLabel ?? t("top.search")}</Text>
      </PressableScale>
      </TourTarget>

      <TourTarget id="top-alerts" style={styles.alerts}>
      <PressableScale onPress={onNotifications} hitSlop={10} accessibilityLabel={t("notif.title")}>
        <Ionicons name="notifications-outline" size={24} color={COLORS.ink} />
        {notificationCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{notificationCount}</Text>
          </View>
        )}
      </PressableScale>

      {!hideMessages && (
      <PressableScale onPress={onMessages} hitSlop={10} accessibilityLabel={t("top.messages")}>
        <Ionicons name="chatbubble-ellipses-outline" size={24} color={COLORS.ink} />
        {unreadCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unreadCount}</Text>
          </View>
        )}
      </PressableScale>
      )}
      </TourTarget>
    </View>
  );
}

const styles = StyleSheet.create({
  alerts: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 2 },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: COLORS.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 13, color: COLORS.primaryDark, fontWeight: "500" },
  search: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    backgroundColor: COLORS.surface,
  },
  badge: {
    position: "absolute",
    top: -6,
    right: -8,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: COLORS.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontSize: 11, fontWeight: "600", color: COLORS.white },
  searchText: { fontSize: 14, color: COLORS.muted },
});
