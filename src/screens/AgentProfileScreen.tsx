// Perfil de un agente o agencia, pensado para el jugador que busca representante: quién es, qué
// tan activo está, a quién representa, cómo contactarlo (los datos públicos de su página de
// agencia, como la web) y el botón para pedirle representación.
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { demoAgentProfile } from "../agentsDemo";
import { activityLabel } from "../components/AgentFinder";
import Avatar from "../components/Avatar";
import Crest from "../components/Crest";
import Flag from "../components/Flag";
import Text from "../components/AppText";
import { tc } from "../i18n";
import { COLORS, RADIUS } from "../theme";
import Button from "../ui/Button";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

const WEB_PLANS_URL = "https://futbolink.net/Subs";

type Props = {
  agentId: string;
  live: boolean;
  userId?: string; // jugador con sesión (para pedir representación)
  isPlayer: boolean;
  myAgentId?: string | null;
  onOpenPlayer: (id: string) => void;
  onDemoRequest?: (agentId: string, message: string) => void;
  onBack: () => void;
};

const SOCIAL_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  instagram: "logo-instagram",
  facebook: "logo-facebook",
  x: "logo-twitter",
  twitter: "logo-twitter",
  linkedin: "logo-linkedin",
  youtube: "logo-youtube",
  tiktok: "logo-tiktok",
  transfermarkt: "football-outline",
  website: "globe-outline",
};
const socialUrl = (k: string, v: string) => {
  if (/^https?:\/\//i.test(v)) return v;
  const h = v.replace(/^@/, "");
  if (k === "instagram") return `https://instagram.com/${h}`;
  if (k === "x" || k === "twitter") return `https://x.com/${h}`;
  if (k === "tiktok") return `https://tiktok.com/@${h}`;
  return `https://${v.replace(/^\/+/, "")}`;
};

export default function AgentProfileScreen({ agentId, live, userId, isPlayer, myAgentId, onOpenPlayer, onDemoRequest, onBack }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [a, setA] = useState<api.AgentProfileLive | null>(null);
  const [error, setError] = useState(false);
  const [quota, setQuota] = useState<Awaited<ReturnType<typeof api.fetchRepRemaining>>>(null);
  const [sheet, setSheet] = useState(false);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState("");

  useEffect(() => {
    let alive = true;
    if (!live) {
      const d = demoAgentProfile(agentId);
      d ? setA(d) : setError(true);
      return;
    }
    api
      .fetchAgentProfile(agentId)
      .then((d) => alive && setA(d))
      .catch(() => alive && setError(true));
    if (userId && isPlayer) api.fetchRepRemaining(userId).then((q) => alive && setQuota(q)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [agentId, live, userId, isPlayer]);

  const open = (url: string) => {
    haptic.tap();
    if (/^(mailto|tel):/.test(url)) Linking.openURL(url).catch(() => undefined);
    else WebBrowser.openBrowserAsync(url).catch(() => Linking.openURL(url));
  };

  const send = async () => {
    if (!a) return;
    setSendError("");
    if (!live) {
      onDemoRequest?.(a.id, message.trim());
      feedback.success();
      setSent(true);
      setSheet(false);
      return;
    }
    if (!userId) return;
    setSending(true);
    try {
      await api.requestRepresentation(userId, a.id, message.trim() || undefined);
      feedback.success();
      setSent(true);
      setSheet(false);
      setQuota((q) => (q ? { ...q, used: q.used + 1, remaining: Math.max(0, q.remaining - 1) } : q));
    } catch (e) {
      haptic.warning();
      const msg = (e as Error)?.message;
      setSendError(msg && !/^HTTP/.test(msg) ? msg : t("rep.sendError"));
    } finally {
      setSending(false);
    }
  };

  const header = (
    <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
      <PressableScale onPress={onBack} style={styles.round} accessibilityLabel={t("ag.back")}>
        <Ionicons name="chevron-back" size={22} color={COLORS.ink} />
      </PressableScale>
    </View>
  );

  if (error)
    return (
      <View style={styles.screen}>
        {header}
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={30} color={COLORS.subtle} />
          <Text style={styles.muted}>{t("ag.profileError")}</Text>
        </View>
      </View>
    );
  if (!a)
    return (
      <View style={styles.screen}>
        {header}
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 80 }} />
      </View>
    );

  const isMine = !!myAgentId && myAgentId === a.id;
  const act = activityLabel(t, a.lastActiveAt);
  const since = a.createdAt ? new Date(a.createdAt).getFullYear() : null;
  const noPlan = !!quota && quota.limit === 0;
  const noneLeft = !!quota && quota.limit > 0 && quota.remaining <= 0;
  const contacts = [
    a.page?.website && { key: "web", icon: "globe-outline" as const, label: a.page.website.replace(/^https?:\/\//, ""), url: /^https?:/.test(a.page.website) ? a.page.website : `https://${a.page.website}` },
    a.page?.contactEmail && { key: "mail", icon: "mail-outline" as const, label: a.page.contactEmail, url: `mailto:${a.page.contactEmail}` },
    a.page?.phone && { key: "tel", icon: "call-outline" as const, label: a.page.phone, url: `tel:${a.page.phone.replace(/\s+/g, "")}` },
  ].filter(Boolean) as { key: string; icon: keyof typeof Ionicons.glyphMap; label: string; url: string }[];
  const socials = Object.entries(a.socials ?? {}).filter(([k]) => SOCIAL_ICON[k]);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        {a.page?.bannerUrl ? (
          <Image source={{ uri: a.page.bannerUrl }} style={styles.banner} />
        ) : (
          <LinearGradient colors={[COLORS.brand, COLORS.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner} />
        )}
        <View style={styles.body}>
          <Animated.View entering={FadeInDown.duration(380)} style={styles.logoWrap}>
            {a.pageSlug ? <Crest name={a.name} logo={a.imgUrl} size={84} /> : <Avatar name={a.name} uri={a.imgUrl ?? undefined} size={84} />}
          </Animated.View>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{a.name}</Text>
            {a.verified && <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />}
          </View>
          <View style={styles.metaRow}>
            {!!a.country && <Flag country={a.country} size={14} />}
            <Text style={styles.meta}>{[a.pageSlug ? t("gs.kind_agency") : t("gs.agent"), tc(a.country ?? "")].filter(Boolean).join(" · ")}</Text>
          </View>
          {act && (
            <View style={styles.activeRow}>
              <View style={[styles.dot, act.hot && styles.dotHot]} />
              <Text style={[styles.meta, act.hot && { color: COLORS.primaryDark, fontWeight: "600" }]}>{act.text}</Text>
            </View>
          )}

          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statNum}>{a.players}</Text>
              <Text style={styles.statLabel}>{t("ag.statPlayers")}</Text>
            </View>
            <View style={styles.statLine} />
            <View style={styles.stat}>
              <Text style={styles.statNum}>{a.responseRate !== null ? `${a.responseRate}%` : "—"}</Text>
              <Text style={styles.statLabel}>{t("ag.statResponds")}</Text>
            </View>
            <View style={styles.statLine} />
            <View style={styles.stat}>
              <Text style={styles.statNum}>{a.page?.foundationYear || since || "—"}</Text>
              <Text style={styles.statLabel}>{a.page?.foundationYear ? t("ag.statFounded") : t("ag.statSince")}</Text>
            </View>
          </View>

          {a.canApply && (
            <View style={styles.good}>
              <Ionicons name="paper-plane" size={16} color={COLORS.primaryDark} />
              <Text style={styles.goodText}>{t("ag.canApplyLong")}</Text>
            </View>
          )}

          {!!a.page?.description && (
            <View style={styles.block}>
              <Text style={styles.blockTitle}>{t("ag.about")}</Text>
              <Text style={styles.para}>{a.page.description}</Text>
            </View>
          )}

          {(a.languages?.length > 0 || !!a.worksIn) && (
            <View style={styles.block}>
              <Text style={styles.blockTitle}>{t("ag.works")}</Text>
              {!!a.worksIn && (
                <View style={styles.infoRow}>
                  <Ionicons name="earth-outline" size={18} color={COLORS.muted} />
                  <Text style={styles.infoText}>{t("ag.worksIn", { where: a.worksIn })}</Text>
                </View>
              )}
              {a.languages?.length > 0 && (
                <View style={styles.infoRow}>
                  <Ionicons name="chatbubbles-outline" size={18} color={COLORS.muted} />
                  <Text style={styles.infoText}>{a.languages.map((l) => tc(l.language)).join(" · ")}</Text>
                </View>
              )}
            </View>
          )}

          <View style={styles.block}>
            <Text style={styles.blockTitle}>{t("ag.portfolio", { count: a.players })}</Text>
            {a.portfolio.length === 0 ? (
              <Text style={styles.muted}>{t("ag.portfolioEmpty")}</Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.players} style={styles.playersWrap}>
                {a.portfolio.map((p) => (
                  <PressableScale key={p.id} onPress={() => onOpenPlayer(p.id)} style={styles.player} accessibilityLabel={p.name}>
                    <Avatar name={p.name} uri={p.imgUrl ?? undefined} size={64} />
                    <Text style={styles.playerName} numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text style={styles.playerMeta} numberOfLines={1}>
                      {tc(p.position ?? "")}
                    </Text>
                    <View style={styles.playerRow}>
                      {!!p.nationality && <Flag country={p.nationality} size={11} />}
                      {p.age ? <Text style={styles.playerMeta}>{t("rh.age", { n: p.age })}</Text> : null}
                    </View>
                    {!!p.club && (
                      <Text style={styles.playerClub} numberOfLines={1}>
                        {p.club}
                      </Text>
                    )}
                  </PressableScale>
                ))}
              </ScrollView>
            )}
          </View>

          <View style={styles.block}>
            <Text style={styles.blockTitle}>{t("ag.contact")}</Text>
            {contacts.map((c) => (
              <PressableScale key={c.key} onPress={() => open(c.url)} style={styles.contactRow} accessibilityLabel={c.label}>
                <View style={styles.contactIcon}>
                  <Ionicons name={c.icon} size={18} color={COLORS.primaryDark} />
                </View>
                <Text style={styles.contactText} numberOfLines={1}>
                  {c.label}
                </Text>
                <Ionicons name="open-outline" size={16} color={COLORS.subtle} />
              </PressableScale>
            ))}
            {socials.length > 0 && (
              <View style={styles.socials}>
                {socials.map(([k, v]) => (
                  <PressableScale key={k} onPress={() => open(socialUrl(k, v))} style={styles.socialBtn} accessibilityLabel={k}>
                    <Ionicons name={SOCIAL_ICON[k]} size={20} color={COLORS.ink} />
                  </PressableScale>
                ))}
              </View>
            )}
            <Text style={styles.contactNote}>{contacts.length ? t("ag.contactNote") : t("ag.contactOnlyRequest")}</Text>
          </View>
        </View>
      </ScrollView>
      {header}

      {isPlayer && (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {isMine ? (
            <View style={styles.mine}>
              <Ionicons name="shield-checkmark" size={18} color={COLORS.primaryDark} />
              <Text style={styles.mineText}>{t("ag.isYourAgent")}</Text>
            </View>
          ) : sent ? (
            <Animated.View entering={FadeIn} style={styles.mine}>
              <Ionicons name="checkmark-circle" size={18} color={COLORS.primaryDark} />
              <Text style={styles.mineText}>{t("ag.sent")}</Text>
            </Animated.View>
          ) : noPlan ? (
            <Button title={t("rep2.seePlans")} icon="open-outline" onPress={() => WebBrowser.openBrowserAsync(WEB_PLANS_URL).catch(() => Linking.openURL(WEB_PLANS_URL))} />
          ) : (
            <>
              {quota && quota.limit > 0 && <Text style={styles.quota}>{noneLeft ? t("rep2.noneLeft") : t("ag.quota", { count: quota.remaining, limit: quota.limit })}</Text>}
              <Button title={t("ag.request")} icon="paper-plane" disabled={noneLeft} onPress={() => (haptic.tap(), setSheet(true))} />
            </>
          )}
          {noPlan && <Text style={styles.quota}>{t("rep2.noPlanTitle")}</Text>}
        </View>
      )}

      <Modal visible={sheet} transparent animationType="slide" onRequestClose={() => setSheet(false)}>
        <Pressable style={styles.backdrop} onPress={() => setSheet(false)} />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.grabber} />
            <Text style={styles.sheetTitle}>{t("ag.sheetTitle", { name: a.name })}</Text>
            <Text style={styles.sheetSub}>{t("ag.sheetSub")}</Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder={t("ag.messagePh")}
              placeholderTextColor={COLORS.subtle}
              multiline
              maxLength={500}
              style={styles.textarea}
            />
            {!!sendError && <Text style={styles.err}>{sendError}</Text>}
            <Button title={t("ag.send")} icon="paper-plane" loading={sending} onPress={send} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  topBar: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 12 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  banner: { height: 140, width: "100%" },
  body: { paddingHorizontal: 18 },
  logoWrap: { marginTop: -44, alignSelf: "flex-start", borderRadius: 50, borderWidth: 4, borderColor: COLORS.white, backgroundColor: COLORS.white },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  name: { fontSize: 24, fontWeight: "700", color: COLORS.ink, flexShrink: 1, letterSpacing: -0.3 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  meta: { fontSize: 14, color: COLORS.muted },
  activeRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.subtle },
  dotHot: { backgroundColor: COLORS.primary },
  stats: { flexDirection: "row", marginTop: 18, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.border },
  stat: { flex: 1, alignItems: "center" },
  statLine: { width: StyleSheet.hairlineWidth, backgroundColor: COLORS.border },
  statNum: { fontSize: 20, fontWeight: "700", color: COLORS.ink },
  statLabel: { fontSize: 12, color: COLORS.muted, marginTop: 2, textAlign: "center" },
  good: { flexDirection: "row", gap: 10, alignItems: "flex-start", marginTop: 14, padding: 12, borderRadius: RADIUS.sm, backgroundColor: COLORS.primarySoft },
  goodText: { flex: 1, fontSize: 14, color: COLORS.primaryDark, lineHeight: 20, fontWeight: "600" },
  block: { marginTop: 24 },
  blockTitle: { fontSize: 18, fontWeight: "700", color: COLORS.ink, marginBottom: 10 },
  para: { fontSize: 15, color: COLORS.ink, lineHeight: 22 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
  infoText: { flex: 1, fontSize: 15, color: COLORS.ink },
  muted: { fontSize: 14, color: COLORS.muted },
  playersWrap: { marginHorizontal: -18 },
  players: { gap: 12, paddingHorizontal: 18 },
  player: { width: 100, alignItems: "center" },
  playerName: { fontSize: 13, fontWeight: "700", color: COLORS.ink, marginTop: 8, textAlign: "center" },
  playerMeta: { fontSize: 12, color: COLORS.muted, textAlign: "center" },
  playerRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  playerClub: { fontSize: 11, color: COLORS.primaryDark, fontWeight: "600", marginTop: 3, textAlign: "center" },
  contactRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  contactIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  contactText: { flex: 1, fontSize: 15, color: COLORS.ink },
  socials: { flexDirection: "row", gap: 10, marginTop: 8 },
  socialBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  contactNote: { fontSize: 13, color: COLORS.muted, marginTop: 12, lineHeight: 18 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 10, backgroundColor: COLORS.white, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, gap: 6 },
  quota: { fontSize: 12, color: COLORS.muted, textAlign: "center" },
  mine: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 50 },
  mineText: { fontSize: 15, fontWeight: "700", color: COLORS.primaryDark },
  backdrop: { flex: 1, backgroundColor: COLORS.overlay },
  sheet: { backgroundColor: COLORS.white, borderTopLeftRadius: RADIUS.lg, borderTopRightRadius: RADIUS.lg, padding: 18, gap: 10 },
  grabber: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: COLORS.border, marginBottom: 6 },
  sheetTitle: { fontSize: 19, fontWeight: "700", color: COLORS.ink },
  sheetSub: { fontSize: 14, color: COLORS.muted, lineHeight: 20 },
  textarea: { minHeight: 110, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface, padding: 12, fontSize: 15, color: COLORS.ink, textAlignVertical: "top" },
  err: { fontSize: 13, color: COLORS.danger },
});
