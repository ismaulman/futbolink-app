import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown, ZoomIn, useAnimatedProps, useSharedValue, withTiming, Easing } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { Offer, Player } from "../data";
import { shareLinks } from "../deepLinks";
import { tc } from "../i18n";
import { OfferMatchItem, offerMatchDetail } from "../match";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import { feedback, haptic } from "../ui/feedback";
import Avatar from "./Avatar";
import Text from "./AppText";

const REPORT_EMAIL = "futbolink.contacto@gmail.com"; // el mismo de la web
const jd = (t: (k: string, o?: any) => string) => (k: string, o?: Record<string, unknown>) => t(`jd.${k}`, o);

// ------------------------------------------------------------ Compartir oferta (como la web)
export function ShareOfferCard({ offer, onFriend }: { offer: Offer; onFriend?: () => void }) {
  const { t } = useTranslation();
  const j = jd(t);
  const url = shareLinks.offer(offer.id);
  const text = `${t("jd.shareText")} ${offer.title}`;
  const [copied, setCopied] = useState<"" | "link" | "ig">("");
  const open = (u: string) => {
    haptic.tap();
    Linking.openURL(u).catch(() => undefined);
  };
  const copy = async (kind: "link" | "ig") => {
    haptic.tap();
    await Clipboard.setStringAsync(kind === "ig" ? `${text}\n${url}` : url);
    feedback.success();
    setCopied(kind);
    setTimeout(() => setCopied(""), 2200);
  };
  const items: { key: string; label: string; icon: keyof typeof Ionicons.glyphMap; color: string; onPress: () => void }[] = [
    { key: "wa", label: "WhatsApp", icon: "logo-whatsapp", color: "#25D366", onPress: () => open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`) },
    { key: "ig", label: copied === "ig" ? j("readyLabel") : "Instagram", icon: copied === "ig" ? "checkmark" : "logo-instagram", color: "#C13584", onPress: () => copy("ig") },
    { key: "fb", label: "Facebook", icon: "logo-facebook", color: "#1877F2", onPress: () => open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`) },
    { key: "x", label: "X", icon: "logo-twitter", color: "#111827", onPress: () => open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`) },
    { key: "in", label: "LinkedIn", icon: "logo-linkedin", color: "#0A66C2", onPress: () => open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`) },
    { key: "link", label: copied === "link" ? j("linkCopiedLabel") : j("copyLinkLabel"), icon: copied === "link" ? "checkmark" : "link-outline", color: COLORS.ink, onPress: () => copy("link") },
    { key: "more", label: j("shareNativeButton").replace(/\.\.\.$|…$/, ""), icon: "share-outline", color: COLORS.ink, onPress: () => (haptic.tap(), Share.share({ message: `${text}\n${url}`, url }).catch(() => undefined)) },
  ];
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{j("shareOfferTitle")}</Text>
      {onFriend && (
        <Pressable onPress={() => (haptic.tap(), onFriend())} style={({ pressed }) => [styles.friendBtn, pressed && { opacity: 0.85 }]}>
          <View style={styles.friendIcon}>
            <Ionicons name="paper-plane" size={18} color={COLORS.white} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.friendTitle}>{j("shareFriendButton")}</Text>
            <Text style={styles.muted}>{j("shareFriendHint")}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
        </Pressable>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shareRow}>
        {items.map((it) => (
          <Pressable key={it.key} onPress={it.onPress} style={styles.shareItem} accessibilityLabel={it.label}>
            <View style={[styles.shareCircle, { borderColor: it.color + "33" }]}>
              <Ionicons name={it.icon} size={22} color={it.color} />
            </View>
            <Text style={styles.shareLabel} numberOfLines={1}>
              {it.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

// ------------------------------------------------------------ Enviar a un amigo
export function ShareFriendSheet({ open, offer, onClose }: { open: boolean; offer: Offer; onClose: () => void }) {
  const { t } = useTranslation();
  const j = jd(t);
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const [list, setList] = useState<api.ShareRecipient[] | null>(null);
  const [picked, setPicked] = useState<api.ShareRecipient | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const seq = useRef(0);
  useEffect(() => {
    if (!open) return;
    setQ("");
    setPicked(null);
    setNote("");
    setDone(false);
    setError("");
  }, [open]);
  useEffect(() => {
    if (!open || picked) return;
    const mine = ++seq.current;
    setList(null);
    const h = setTimeout(
      () => api.searchShareRecipients(q).then((r) => mine === seq.current && setList(r)),
      q.trim().length < 2 ? 0 : 250,
    );
    return () => clearTimeout(h);
  }, [q, open, picked]);
  const send = async () => {
    if (!picked || busy) return;
    setBusy(true);
    setError("");
    try {
      await api.shareOfferToUser(offer.id, picked.id, note);
      feedback.success();
      setDone(true);
    } catch (e) {
      haptic.error();
      setError((e as Error)?.message || j("shareFriendError"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.white, paddingBottom: Math.max(insets.bottom, 12) }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>{j("shareFriendTitle")}</Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={24} color={COLORS.ink} />
          </Pressable>
        </View>
        {done ? (
          <Animated.View entering={FadeIn} style={styles.doneBox}>
            <Animated.View entering={ZoomIn.duration(240)} style={styles.doneIcon}>
              <Ionicons name="paper-plane" size={30} color={COLORS.white} />
            </Animated.View>
            <Text style={[styles.cardTitle, { textAlign: "center" }]}>{j("shareFriendSent")}</Text>
            <Button title={j("readyLabel")} onPress={onClose} style={{ alignSelf: "stretch", marginTop: 18 }} />
          </Animated.View>
        ) : picked ? (
          <ScrollView contentContainerStyle={{ padding: 18 }} keyboardShouldPersistTaps="handled">
            <View style={styles.pickedRow}>
              <Avatar name={picked.name} uri={picked.imgUrl ?? undefined} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={styles.friendTitle}>{picked.name}</Text>
                {!!picked.puesto && <Text style={styles.muted}>{tc(picked.puesto)}</Text>}
              </View>
              <Pressable onPress={() => setPicked(null)} hitSlop={8}>
                <Text style={styles.link}>{j("shareFriendChange")}</Text>
              </Pressable>
            </View>
            <View style={styles.offerMini}>
              <Ionicons name="briefcase-outline" size={16} color={COLORS.primaryDark} />
              <Text style={[styles.body, { flex: 1 }]} numberOfLines={2}>
                {offer.title}
              </Text>
            </View>
            <TextInput value={note} onChangeText={setNote} placeholder={j("shareFriendNote")} placeholderTextColor={COLORS.subtle} multiline maxLength={500} style={[styles.input, { minHeight: 90, marginTop: 14 }]} />
            {!!error && <Text style={styles.error}>{error}</Text>}
            <Button title={busy ? j("shareFriendSending") : j("shareFriendSend")} icon="paper-plane-outline" onPress={send} loading={busy} style={{ marginTop: 16 }} />
          </ScrollView>
        ) : (
          <>
            <Text style={[styles.muted, { paddingHorizontal: 18, paddingTop: 12 }]}>{j("shareFriendTip")}</Text>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={16} color={COLORS.subtle} />
              <TextInput value={q} onChangeText={setQ} placeholder={j("shareFriendSearch")} placeholderTextColor={COLORS.subtle} style={styles.searchInput} autoCorrect={false} autoFocus />
            </View>
            <Text style={styles.listHead}>{q.trim().length < 2 ? j("shareFriendRecent") : ""}</Text>
            {list === null ? (
              <ActivityIndicator color={COLORS.primary} style={{ marginTop: 20 }} />
            ) : list.length === 0 ? (
              <Text style={[styles.muted, { textAlign: "center", marginTop: 20 }]}>{q.trim().length < 2 ? j("shareFriendMinChars") : j("shareFriendEmpty")}</Text>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20 }}>
                {list.map((u) => (
                  <Pressable key={u.id} onPress={() => (haptic.select(), setPicked(u))} style={styles.userRow}>
                    <Avatar name={u.name} uri={u.imgUrl ?? undefined} size={40} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.body}>{u.name}</Text>
                      {!!u.puesto && <Text style={styles.muted}>{tc(u.puesto)}</Text>}
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ------------------------------------------------------------ Reportar oferta (arma el mail, como la web)
export function ReportOfferSheet({ open, offer, onClose }: { open: boolean; offer: Offer; onClose: () => void }) {
  const { t } = useTranslation();
  const j = jd(t);
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState("");
  const [sent, setSent] = useState(false);
  useEffect(() => {
    if (open) {
      setReason("");
      setSent(false);
    }
  }, [open]);
  const send = () => {
    const url = shareLinks.offer(offer.id);
    const subject = `${j("reportEmailSubjectPrefix")} - ${offer.title}`;
    const body = [j("reportEmailGreeting"), "", j("reportEmailIntro"), "", j("reportEmailOfferLabel"), offer.title, "", j("reportEmailLinkLabel"), url, "", j("reportEmailReasonLabel"), reason.trim() || j("reportEmailNoReason"), "", j("reportEmailThanks")].join("\n");
    Linking.openURL(`mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`).catch(() => undefined);
    feedback.success();
    setSent(true);
  };
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Pressable onPress={() => undefined} style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 18) }]}>
            {sent ? (
              <Animated.View entering={FadeIn} style={{ alignItems: "center", paddingVertical: 10 }}>
                <Ionicons name="checkmark-circle" size={44} color={COLORS.primary} />
                <Text style={[styles.cardTitle, { marginTop: 8 }]}>{j("reportPreparedTitle")}</Text>
                <Text style={[styles.muted, { textAlign: "center", marginTop: 4 }]}>{j("reportEmailOpenedText")}</Text>
                <Button title={j("readyLabel")} onPress={onClose} style={{ alignSelf: "stretch", marginTop: 16 }} />
              </Animated.View>
            ) : (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Ionicons name="flag-outline" size={20} color={COLORS.danger} />
                  <Text style={styles.cardTitle}>{j("reportOfferModalTitle")}</Text>
                </View>
                <Text style={[styles.muted, { marginTop: 6 }]} numberOfLines={2}>
                  {offer.title}
                </Text>
                <Text style={styles.label}>{j("reportReasonLabel")}</Text>
                <TextInput value={reason} onChangeText={setReason} placeholder={j("reportReasonPlaceholder")} placeholderTextColor={COLORS.subtle} multiline maxLength={1000} style={[styles.input, { minHeight: 100 }]} autoFocus />
                <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
                  <Button title={j("cancelLabel")} variant="outline" onPress={onClose} style={{ flex: 1 }} />
                  <Button title={j("sendReportButton")} icon="mail-outline" onPress={send} style={{ flex: 1.3 }} />
                </View>
              </>
            )}
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

// ------------------------------------------------------------ Tu compatibilidad (jugador)
const ITEM_LABEL: Record<OfferMatchItem["key"], string> = { primary: "primaryPositionLabel", secondary: "secondaryPositionLabel", experience: "experienceLabel", euPassport: "euPassportLabel", age: "ageLabel" };
const STATUS = { match: { icon: "checkmark-circle", color: COLORS.primary }, partial: { icon: "remove-circle", color: "#F59E0B" }, miss: { icon: "close-circle", color: "#EF4444" } } as const;
const ACircle = Animated.createAnimatedComponent(Circle);

export function MatchCard({ player, offer }: { player: Player | null; offer: Offer }) {
  const { t } = useTranslation();
  const j = jd(t);
  const [open, setOpen] = useState(false);
  const [how, setHow] = useState(false);
  const r = player ? offerMatchDetail(player, offer) : null;
  const p = useSharedValue(0);
  useEffect(() => {
    if (r) p.value = withTiming(r.score / 100, { duration: 1100, easing: Easing.out(Easing.cubic) });
  }, [r?.score]);
  const R = 30;
  const C = 2 * Math.PI * R;
  const ring = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - p.value) }));
  if (!r) {
    return (
      <View style={[styles.card, styles.matchEmpty]}>
        <Ionicons name="sparkles-outline" size={20} color={COLORS.primaryDark} />
        <Text style={[styles.body, { flex: 1 }]}>{j("matchWillCalculateHere")}</Text>
      </View>
    );
  }
  const tone = r.score >= 80 ? COLORS.primary : r.score >= 60 ? "#22A06B" : r.score >= 40 ? "#F59E0B" : "#EF4444";
  const label = r.score >= 80 ? j("excellentMatchLabel") : r.score >= 60 ? j("goodMatchLabel") : r.score >= 40 ? j("partialMatchLabel") : j("lowMatchLabel");
  return (
    <Animated.View entering={FadeInDown.duration(300)} style={styles.card}>
      <View style={styles.matchTop}>
        <View style={{ width: 74, height: 74, alignItems: "center", justifyContent: "center" }}>
          <Svg width={74} height={74} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
            <Circle cx={37} cy={37} r={R} stroke={COLORS.border} strokeWidth={7} fill="none" />
            <ACircle cx={37} cy={37} r={R} stroke={tone} strokeWidth={7} fill="none" strokeLinecap="round" strokeDasharray={`${C} ${C}`} animatedProps={ring} />
          </Svg>
          <Text style={[styles.matchScore, { color: tone }]}>{r.score}%</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>{j("yourCompatibilityLabel")}</Text>
          <Text style={[styles.cardTitle, { color: tone, marginBottom: 2 }]}>{label}</Text>
          <Text style={styles.muted}>{j("compatibilityCalculatedText")}</Text>
        </View>
      </View>
      <View style={styles.matchLinks}>
        <Pressable onPress={() => (haptic.tap(), setOpen((o) => !o))} hitSlop={6}>
          <Text style={styles.link}>{open ? j("hideMatchesLabel") : j("viewMatchesLabel")}</Text>
        </Pressable>
        <Pressable onPress={() => (haptic.tap(), setHow((o) => !o))} hitSlop={6}>
          <Text style={[styles.link, { color: COLORS.muted }]}>{how ? j("closeExplanationLabel") : j("howDoesItWorkLabel")}</Text>
        </Pressable>
      </View>
      {open && (
        <Animated.View entering={FadeIn} style={{ marginTop: 8 }}>
          <Text style={styles.label}>{j("matchesWithProfileTitle")}</Text>
          {r.items.map((it) => (
            <View key={it.key} style={styles.matchRow}>
              <Ionicons name={STATUS[it.status].icon} size={18} color={STATUS[it.status].color} />
              <Text style={[styles.body, { flex: 1 }]}>{j(ITEM_LABEL[it.key])}</Text>
            </View>
          ))}
        </Animated.View>
      )}
      {how && (
        <Animated.View entering={FadeIn} style={styles.howBox}>
          <Text style={styles.label}>{j("whatWeConsiderTitle")}</Text>
          {[
            ["positionCriterionLabel", "positionCriterionText"],
            ["experienceCriterionLabel", "experienceCriterionText"],
            ["genderCriterionLabel", "genderCriterionText"],
            ["ageCriterionLabel", "ageCriterionText"],
            ["passportNationalityCriterionLabel", "passportNationalityCriterionText"],
          ].map(([a, b]) => (
            <Text key={a} style={[styles.muted, { marginTop: 6, lineHeight: 18 }]}>
              <Text style={{ fontWeight: "700", color: COLORS.ink }}>{j(a)}</Text> {j(b)}
            </Text>
          ))}
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 12, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.white, ...SHADOW.card },
  cardTitle: { fontSize: 16, fontWeight: "800", color: COLORS.ink },
  kicker: { fontSize: 11, fontWeight: "800", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.6 },
  muted: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  body: { fontSize: 14, color: COLORS.ink, lineHeight: 20 },
  link: { fontSize: 13, fontWeight: "700", color: COLORS.primaryDark },
  label: { fontSize: 13, fontWeight: "700", color: COLORS.ink, marginTop: 14, marginBottom: 8 },
  error: { fontSize: 13, color: COLORS.danger, marginTop: 10 },
  input: { fontFamily: FONT.regular, minHeight: 46, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, textAlignVertical: "top" },
  friendBtn: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  friendIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  friendTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  shareRow: { gap: 14, paddingTop: 14, paddingRight: 8 },
  shareItem: { alignItems: "center", width: 62 },
  shareCircle: { width: 50, height: 50, borderRadius: 25, borderWidth: 1.5, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center" },
  shareLabel: { fontSize: 11, color: COLORS.muted, marginTop: 5, textAlign: "center" },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  sheetTitle: { fontSize: 18, fontWeight: "800", color: COLORS.ink, flex: 1 },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, margin: 16, marginBottom: 6, paddingHorizontal: 12, height: 44, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  searchInput: { flex: 1, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink },
  listHead: { fontSize: 12, fontWeight: "800", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.5, paddingHorizontal: 18, marginTop: 8, marginBottom: 4 },
  userRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider },
  pickedRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  offerMini: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12, padding: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  doneBox: { alignItems: "center", padding: 28, paddingTop: 50 },
  doneIcon: { width: 70, height: 70, borderRadius: 35, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  bottom: { backgroundColor: COLORS.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20 },
  matchEmpty: { flexDirection: "row", alignItems: "center", gap: 10 },
  matchTop: { flexDirection: "row", alignItems: "center", gap: 14 },
  matchScore: { fontSize: 17, fontWeight: "800" },
  matchLinks: { flexDirection: "row", justifyContent: "space-between", marginTop: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  matchRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 5 },
  howBox: { marginTop: 10, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
});
