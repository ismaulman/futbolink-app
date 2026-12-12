import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import { COLORS, FONT, RADIUS } from "../theme";

// Coach: el asistente de soporte con IA de FutboLink (el mismo chat de la web, /support/*).
// Si no puede resolver, pasa la consulta al equipo y las respuestas llegan acá y por mail.
const COACH_IMG = require("../../assets/coach.png");
const SUPPORT_EMAIL = "futbolink.contacto@gmail.com";
const MAX_LENGTH = 1500;
const WEB = "https://futbolink.net";

type Props = { onBack: () => void; live: boolean; firstName?: string };
type Pending = api.CoachMessage & { failed?: boolean };

export function CoachAvatar({ size = 40 }: { size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Image source={COACH_IMG} style={{ width: size * 0.4, height: size * 0.4 * (1333 / 910) }} resizeMode="contain" />
    </View>
  );
}

// Formato liviano como en la web: **negrita** y links ([texto](url), /ruta o URL suelta).
const INLINE = /(\*\*[^*\n]+?\*\*|\[[^\]\n]+\]\((?:https?:\/\/|\/)[^)\s]+\)|https?:\/\/[^\s<)]+)/g;
const openLink = (href: string) => WebBrowser.openBrowserAsync(href.startsWith("/") ? WEB + href : href).catch(() => Linking.openURL(href));
function Rich({ text, color }: { text: string; color: string }) {
  const lines = text.split("\n");
  return (
    <Text style={[styles.msgText, { color }]}>
      {lines.map((line, i) => {
        const clean = line.replace(/^#{1,4}\s+/, "").replace(/^\s*[-*]\s+/, "• ");
        return (
          <Text key={i}>
            {clean.split(INLINE).map((part, j) => {
              if (/^\*\*[^*\n]+\*\*$/.test(part)) return <Text key={j} style={styles.bold}>{part.slice(2, -2)}</Text>;
              const md = part.match(/^\[([^\]\n]+)\]\(([^)\s]+)\)$/);
              if (md) return <Text key={j} style={styles.link} onPress={() => openLink(md[2])}>{md[1]}</Text>;
              if (/^https?:\/\//i.test(part)) {
                const url = part.replace(/[.,;:!?]+$/, "");
                return (
                  <Text key={j}>
                    <Text style={styles.link} onPress={() => openLink(url)}>{url.replace(/^https?:\/\/(www\.)?/i, "")}</Text>
                    {part.slice(url.length)}
                  </Text>
                );
              }
              return part;
            })}
            {i < lines.length - 1 ? "\n" : ""}
          </Text>
        );
      })}
    </Text>
  );
}

export default function CoachScreen({ onBack, live, firstName }: Props) {
  const { t, i18n } = useTranslation();
  const c = (k: string, o?: Record<string, unknown>) => t(`coach.${k}`, o);
  const insets = useSafeAreaInsets();
  const [enabled, setEnabled] = useState<boolean | null>(live ? null : true);
  const [supportCase, setSupportCase] = useState<api.CoachCase | null>(null);
  const [demo, setDemo] = useState<api.CoachMessage[]>([]);
  const [loaded, setLoaded] = useState(!live);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [ended, setEnded] = useState(false);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [shot, setShot] = useState<{ uri: string; url: string | null } | null>(null);
  const scroller = useRef<any>(null);

  const load = useCallback(async () => {
    try {
      setSupportCase(await api.fetchCoachCase());
    } catch {
      setNotice(c("loadError"));
    } finally {
      setLoaded(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!live) return;
    api
      .fetchCoachMe()
      .then((r) => {
        setEnabled(r.enabled);
        if (r.enabled) load();
        else setLoaded(true);
      })
      .catch(() => {
        setEnabled(false);
        setLoaded(true);
      });
  }, [live, load]);

  // Con la consulta en manos del equipo, se revisa cada tanto si contestaron.
  useEffect(() => {
    if (!live || supportCase?.status !== "ESCALATED") return;
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, [live, supportCase?.status, load]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(id);
  }, [notice]);

  const messages = live ? supportCase?.messages ?? [] : demo;
  const all: Pending[] = pending ? [...messages, pending] : messages;

  useEffect(() => {
    const id = setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(id);
  }, [all.length, sending, ended, loaded]);

  const send = async (raw: string, imageUrl?: string | null) => {
    const body = raw.trim().slice(0, MAX_LENGTH);
    if ((!body && !imageUrl) || sending) return;
    setSending(true);
    setEnded(false);
    setText("");
    setShot(null);
    setDismissed(null);
    const now = new Date().toISOString();
    if (!live) {
      setDemo((d) => [...d, { id: `u${d.length}`, role: "USER", body, createdAt: now }]);
      setTimeout(() => {
        setDemo((d) => [...d, { id: `a${d.length}`, role: "AI", body: c("demoReply"), createdAt: new Date().toISOString() }]);
        setSending(false);
      }, 700);
      return;
    }
    setPending({ id: "pending", role: "USER", body, imageUrl, createdAt: now });
    try {
      setSupportCase(await api.sendCoachMessage(body, imageUrl ?? undefined));
      setPending(null);
    } catch (e) {
      if (e instanceof api.ApiError && e.status === 429) {
        setPending(null);
        setText(body);
        setNotice(c("tooMany"));
      } else setPending({ id: "pending", role: "USER", body, imageUrl, createdAt: now, failed: true });
    } finally {
      setSending(false);
    }
  };

  const pickShot = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    if (a.fileSize && a.fileSize > 5 * 1024 * 1024) return setNotice(c("imageInvalid"));
    setShot({ uri: a.uri, url: null });
    try {
      const url = await api.uploadImage(a.uri);
      setShot({ uri: a.uri, url });
    } catch {
      setShot(null);
      setNotice(c("imageError"));
    }
  };

  const act = async (fn: () => Promise<api.CoachCase | null | { ok: true }>, errKey: string, after?: (r: any) => void) => {
    setSending(true);
    try {
      const r = await fn();
      after ? after(r) : setSupportCase(r as api.CoachCase);
    } catch {
      setNotice(c(errKey));
    } finally {
      setSending(false);
    }
  };

  const escalated = supportCase?.status === "ESCALATED";
  const last = messages[messages.length - 1];
  const cancelOffer = live && !!last && last.role === "AI" && last.action === "OFFER_CANCEL" && !sending && !pending;
  const resolvePrompt =
    live &&
    !cancelOffer &&
    !!last &&
    last.role !== "USER" &&
    !escalated &&
    !sending &&
    !pending &&
    messages.length >= 2 &&
    !/[?？]\s*$/.test((last.body ?? "").trim()) &&
    dismissed !== last.id;

  const topics = [
    { icon: "card-outline", label: c("topicPlans"), msg: c("topicPlansMsg") },
    { icon: "briefcase-outline", label: c("topicApply"), msg: c("topicApplyMsg") },
    { icon: "person-circle-outline", label: c("topicAccount"), msg: c("topicAccountMsg") },
    { icon: "construct-outline", label: c("topicBug"), msg: c("topicBugMsg") },
  ] as const;

  const time = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString(i18n.language, { hour: "2-digit", minute: "2-digit" });
  };

  const canSend = (!!text.trim() || !!shot?.url) && !sending && !(shot && !shot.url);

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.top}>
        <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn} accessibilityLabel={t("common.back", { defaultValue: "Back" })}>
          <Ionicons name="chevron-back" size={24} color={COLORS.ink} />
        </Pressable>
        <CoachAvatar size={38} />
        <View style={styles.flex}>
          <View style={styles.row}>
            <Text style={styles.topName}>Coach</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{c("badgeAssistant")}</Text>
            </View>
          </View>
          <Text style={styles.topSub} numberOfLines={1}>
            {escalated ? c("subtitleTeam") : c("subtitleLive")}
          </Text>
        </View>
      </View>
      {escalated && (
        <View style={styles.teamBar}>
          <Ionicons name="people-outline" size={15} color={COLORS.ink} />
          <Text style={styles.teamText}>{c("withTeam")}</Text>
        </View>
      )}

      <ScrollView ref={scroller} style={styles.flex} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        {!loaded ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
        ) : enabled === false ? (
          <View style={styles.offBox}>
            <CoachAvatar size={56} />
            <Text style={styles.offText}>{c("off")}</Text>
            <Pressable onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} style={styles.outlineBtn}>
              <Text style={styles.outlineText}>{t("help.contact")}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.bubbleRow}>
              <CoachAvatar size={28} />
              <View style={[styles.bubble, styles.bubbleThem]}>
                <Rich text={firstName ? c("greetingName", { name: firstName }) : c("greeting")} color={COLORS.ink} />
              </View>
            </View>

            {all.length === 0 && (
              <View style={styles.topics}>
                <Text style={styles.topicsTitle}>{c("topicsTitle")}</Text>
                {topics.map((tp) => (
                  <Pressable key={tp.label} onPress={() => send(tp.msg)} style={({ pressed }) => [styles.topic, pressed && { backgroundColor: COLORS.surface }]}>
                    <Ionicons name={tp.icon} size={20} color={COLORS.ink} />
                    <Text style={[styles.flex, styles.topicText]}>{tp.label}</Text>
                    <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />
                  </Pressable>
                ))}
              </View>
            )}

            {all.map((m, i) => {
              const mine = m.role === "USER";
              const first = i === 0 || all[i - 1].role !== m.role;
              const isPending = m.id === "pending";
              return (
                <Animated.View key={m.id + i} entering={FadeIn.duration(180)} style={[styles.bubbleRow, mine && styles.mineRow, first && { marginTop: 10 }]}>
                  {!mine && (first ? <CoachAvatar size={28} /> : <View style={{ width: 28 }} />)}
                  <View style={{ maxWidth: "80%", alignItems: mine ? "flex-end" : "flex-start" }}>
                    {m.role === "ADMIN" && first && <Text style={styles.teamLabel}>{c("teamLabel")}</Text>}
                    <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleThem, (m as Pending).failed && { opacity: 0.6 }]}>
                      {!!m.imageUrl && <Image source={{ uri: m.imageUrl }} style={styles.shot} resizeMode="cover" />}
                      {!!m.body && <Rich text={m.body} color={mine ? COLORS.white : COLORS.ink} />}
                    </View>
                    {(m as Pending).failed ? (
                      <Pressable
                        onPress={() => {
                          setPending(null);
                          send(m.body, m.imageUrl);
                        }}
                      >
                        <Text style={styles.retry}>{c("retry")}</Text>
                      </Pressable>
                    ) : (
                      <Text style={styles.time}>{isPending ? "…" : time(m.createdAt)}</Text>
                    )}
                  </View>
                </Animated.View>
              );
            })}

            {sending && !cancelOffer && (
              <View style={[styles.bubbleRow, { marginTop: 10 }]}>
                <CoachAvatar size={28} />
                <View style={[styles.bubble, styles.bubbleThem]}>
                  <Text style={styles.typing}>{c("typing")}</Text>
                </View>
              </View>
            )}

            {cancelOffer && supportCase && (
              <View style={styles.actions}>
                <Pressable onPress={() => act(() => api.respondCoachCancelOffer(supportCase.id, true), "cancelError")} style={styles.fillBtn}>
                  <Text style={styles.fillText}>{c("cancelConfirm")}</Text>
                </Pressable>
                <Pressable onPress={() => act(() => api.respondCoachCancelOffer(supportCase.id, false), "cancelError")} style={styles.outlineBtn}>
                  <Text style={styles.outlineText}>{c("cancelKeep")}</Text>
                </Pressable>
              </View>
            )}

            {resolvePrompt && supportCase && last && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{c("resolvedQuestion")}</Text>
                <View style={styles.actions}>
                  <Pressable
                    onPress={() =>
                      act(() => api.closeCoachCase(supportCase.id), "closeError", () => {
                        setSupportCase(null);
                        setEnded(true);
                      })
                    }
                    style={styles.fillBtn}
                  >
                    <Text style={styles.fillText}>{c("resolvedYes")}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setDismissed(last.id);
                      act(() => api.escalateCoachCase(supportCase.id), "escalateError");
                    }}
                    style={styles.outlineBtn}
                  >
                    <Text style={styles.outlineText}>{c("resolvedNo")}</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {ended && !supportCase && (
              <View style={[styles.card, { alignItems: "center" }]}>
                <Ionicons name="checkmark-circle" size={26} color={COLORS.primary} />
                <Text style={styles.cardTitle}>{c("endedTitle")}</Text>
                <Text style={styles.cardText}>{c("endedBody")}</Text>
                <Pressable onPress={() => setEnded(false)} hitSlop={8}>
                  <Text style={styles.linkBtn}>{c("newQuestion")}</Text>
                </Pressable>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {!!notice && (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      )}

      {enabled !== false && loaded && (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          {!!shot && (
            <View style={styles.shotRow}>
              <Image source={{ uri: shot.uri }} style={styles.shotThumb} />
              <Text style={[styles.flex, styles.cardText]}>{shot.url ? c("imageReady") : c("uploading")}</Text>
              <Pressable onPress={() => setShot(null)} hitSlop={8} accessibilityLabel={c("removeImage")}>
                <Ionicons name="close-circle" size={20} color={COLORS.subtle} />
              </Pressable>
            </View>
          )}
          <View style={styles.inputRow}>
            {live && (
              <Pressable onPress={pickShot} hitSlop={8} style={styles.iconBtn} accessibilityLabel={c("attach")}>
                <Ionicons name="image-outline" size={22} color={COLORS.muted} />
              </Pressable>
            )}
            <TextInput
              value={text}
              onChangeText={(v) => setText(v.slice(0, MAX_LENGTH))}
              placeholder={c("placeholder")}
              placeholderTextColor={COLORS.subtle}
              style={styles.input}
              multiline
            />
            <Pressable
              onPress={() => send(text, shot?.url)}
              disabled={!canSend}
              style={[styles.sendBtn, !canSend && { backgroundColor: COLORS.divider }]}
              accessibilityLabel={c("send")}
            >
              <Ionicons name="arrow-up" size={20} color={canSend ? COLORS.white : COLORS.subtle} />
            </Pressable>
          </View>
          <Text style={styles.disclaimer}>{text.length > MAX_LENGTH - 300 ? `${text.length}/${MAX_LENGTH}` : c("disclaimer")}</Text>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  top: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  backBtn: { width: 32, alignItems: "center" },
  avatar: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  topName: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  topSub: { fontSize: 12, color: COLORS.muted, marginTop: 1 },
  badge: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface },
  badgeText: { fontSize: 11, fontWeight: "700", color: COLORS.muted },
  teamBar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 9, backgroundColor: COLORS.surface },
  teamText: { flex: 1, fontSize: 12, color: COLORS.ink },
  list: { padding: 14, paddingBottom: 20 },
  bubbleRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 4 },
  mineRow: { justifyContent: "flex-end" },
  bubble: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 18 },
  bubbleThem: { backgroundColor: COLORS.surface, borderBottomLeftRadius: 6, flexShrink: 1 },
  bubbleMine: { backgroundColor: COLORS.brand, borderBottomRightRadius: 6 },
  msgText: { fontSize: 15, lineHeight: 21 },
  bold: { fontWeight: "700" },
  link: { fontWeight: "600", textDecorationLine: "underline" },
  shot: { width: 200, height: 140, borderRadius: 12, marginBottom: 6 },
  time: { fontSize: 11, color: COLORS.subtle, marginTop: 3, marginHorizontal: 4 },
  retry: { fontSize: 12, fontWeight: "600", color: COLORS.danger, marginTop: 3 },
  teamLabel: { fontSize: 11, fontWeight: "700", color: COLORS.muted, marginBottom: 3, marginLeft: 4 },
  typing: { fontSize: 14, color: COLORS.muted, fontStyle: "italic" },
  topics: { marginTop: 16, gap: 8 },
  topicsTitle: { fontSize: 12, fontWeight: "700", color: COLORS.subtle, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 2 },
  topic: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  topicText: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  fillBtn: { paddingHorizontal: 16, height: 40, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary, justifyContent: "center" },
  fillText: { fontSize: 14, fontWeight: "700", color: COLORS.white },
  outlineBtn: { paddingHorizontal: 16, height: 40, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, justifyContent: "center" },
  outlineText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  card: { marginTop: 14, padding: 14, gap: 4, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  cardTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  cardText: { fontSize: 13, color: COLORS.muted },
  linkBtn: { fontSize: 14, fontWeight: "700", color: COLORS.primaryDark, marginTop: 6 },
  offBox: { alignItems: "center", gap: 14, paddingTop: 50, paddingHorizontal: 20 },
  offText: { fontSize: 15, color: COLORS.muted, textAlign: "center", lineHeight: 21 },
  notice: { marginHorizontal: 14, marginBottom: 6, padding: 10, borderRadius: RADIUS.sm, backgroundColor: COLORS.ink },
  noticeText: { fontSize: 13, color: COLORS.white, textAlign: "center" },
  footer: { paddingHorizontal: 12, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, backgroundColor: COLORS.white },
  shotRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  shotThumb: { width: 40, height: 40, borderRadius: 8 },
  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  iconBtn: { height: 42, justifyContent: "center", paddingHorizontal: 2 },
  input: { flex: 1, minHeight: 42, maxHeight: 120, paddingHorizontal: 14, paddingTop: 11, paddingBottom: 11, borderRadius: 21, backgroundColor: COLORS.surface, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink },
  sendBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  disclaimer: { fontSize: 11, color: COLORS.subtle, textAlign: "center", marginTop: 6 },
});
