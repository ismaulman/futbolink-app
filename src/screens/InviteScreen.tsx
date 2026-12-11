import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import * as api from "../api";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import { Role } from "../data";
import { MY_REFERRALS, ReferralStatus, Referrals, referralLink } from "../growth";
import { COLORS, RADIUS } from "../theme";

type Props = { role: Role; onBack: () => void; live?: boolean };

const COPY_KEY: Record<Role, "Player" | "Agency" | "Staff"> = { player: "Player", agency: "Agency", staff: "Staff" };

// Invitar amigos: link propio, compartir (WhatsApp o el menú del teléfono),
// números y lista de invitados, como /invitar de la web.
export default function InviteScreen({ role, onBack, live }: Props) {
  const { t } = useTranslation();
  // Con cuenta real: tu código y tus invitados del servidor. En modo demo: el ejemplo.
  const [real, setReal] = useState<Referrals | null | undefined>(live ? undefined : null);
  useEffect(() => {
    if (live) api.fetchReferrals().then((r) => setReal(r));
  }, [live]);
  if (live && real === undefined) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title={t("invite.open")} onBack={onBack} />
        <ActivityIndicator style={{ marginTop: 40 }} color={COLORS.primary} />
      </View>
    );
  }
  if (live && !real) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title={t("invite.open")} onBack={onBack} />
        <Text style={[styles.sub, { textAlign: "center", padding: 32 }]}>{t("api.errServer")}</Text>
      </View>
    );
  }
  const data = live && real ? real : MY_REFERRALS;
  const link = referralLink(data.code);
  const message = t("invite.shareText", { link });
  const who = COPY_KEY[role];

  const share = () => {
    Share.share({ message }).catch(() => {});
  };
  const whatsapp = () => {
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`).catch(() => {});
  };

  const stats: [string, number][] = [
    [t("invite.statInvited"), data.totals.invited],
    [t("invite.statSubscribed"), data.totals.subscribed],
    [t("invite.statFree"), data.totals.freeMonths],
  ];

  const badge = (s: ReferralStatus) => (s === "REGISTERED" ? styles.badgeGray : styles.badgeGreen);

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("invite.open")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.head}>
            <View style={styles.icon}>
              <Ionicons name="gift-outline" size={20} color={COLORS.primaryDark} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.title}>{t("invite.title" + who)}</Text>
              <Text style={styles.sub}>{t("invite.sub" + who)}</Text>
            </View>
          </View>

          <Text style={styles.label}>{t("invite.yourLink")}</Text>
          <View style={styles.linkBox}>
            <Text style={styles.link} selectable numberOfLines={1}>
              {link}
            </Text>
          </View>
          <Pressable onPress={share} style={({ pressed }) => [styles.primary, pressed && styles.dim]}>
            <Ionicons name="share-social-outline" size={16} color={COLORS.white} />
            <Text style={styles.primaryText}>{t("invite.share")}</Text>
          </Pressable>
          <Pressable onPress={whatsapp} style={({ pressed }) => [styles.secondary, pressed && styles.dim]}>
            <Ionicons name="logo-whatsapp" size={16} color={COLORS.ink} />
            <Text style={styles.secondaryText}>{t("invite.whatsapp")}</Text>
          </Pressable>
        </View>

        <View style={styles.stats}>
          {stats.map(([label, n]) => (
            <View key={label} style={styles.stat}>
              <Text style={styles.statValue}>{n}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t("invite.howTitle")}</Text>
          {[1, 2, 3].map((n) => (
            <Text key={n} style={styles.step}>
              {n}. {t("invite.step" + n)}
            </Text>
          ))}
          <Text style={styles.fine}>{t("invite.finePrint")}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t("invite.yourInvites")}</Text>
          {data.items.length === 0 ? (
            <Text style={styles.sub}>{t("invite.empty")}</Text>
          ) : (
            data.items.map((item) => (
              <View key={`${item.name}-${item.daysAgo}`} style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.rowName}>{item.name}</Text>
                  <Text style={styles.rowDate}>{t("time.daysAgo", { count: item.daysAgo })}</Text>
                </View>
                <Text style={[styles.badge, badge(item.status)]}>{t("invite." + item.status)}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  flex: { flex: 1, minWidth: 0 },
  card: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 16 },
  head: { flexDirection: "row", gap: 12 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  sub: { fontSize: 13, color: COLORS.muted, marginTop: 4, lineHeight: 19 },
  label: { fontSize: 11, fontWeight: "600", color: COLORS.muted, textTransform: "uppercase", marginTop: 16 },
  linkBox: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  link: { fontSize: 13, color: COLORS.ink },
  primary: {
    marginTop: 10,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryText: { fontSize: 15, fontWeight: "500", color: COLORS.white },
  secondary: {
    marginTop: 8,
    height: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  secondaryText: { fontSize: 15, fontWeight: "500", color: COLORS.ink },
  dim: { opacity: 0.85 },
  stats: { flexDirection: "row", gap: 10 },
  stat: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: "center",
  },
  statValue: { fontSize: 22, fontWeight: "600", color: COLORS.ink },
  statLabel: { fontSize: 11, color: COLORS.muted, marginTop: 2, textAlign: "center" },
  cardTitle: { fontSize: 14, fontWeight: "600", color: COLORS.ink, marginBottom: 6 },
  step: { fontSize: 13, color: COLORS.muted, marginTop: 4, lineHeight: 19 },
  fine: { fontSize: 12, color: COLORS.subtle, marginTop: 10, lineHeight: 17 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  rowName: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
  rowDate: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  badge: {
    fontSize: 11,
    fontWeight: "600",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    overflow: "hidden",
  },
  badgeGray: { backgroundColor: COLORS.divider, color: COLORS.muted },
  badgeGreen: { backgroundColor: COLORS.primarySoft, color: COLORS.primaryDark },
});
