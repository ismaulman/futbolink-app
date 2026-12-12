import { Ionicons } from "@expo/vector-icons";
import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ScrollViewInstance,
} from "react-native";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ThreadAvatar from "../components/ThreadAvatar";
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated";
import AfterAccept from "../components/AfterAccept";
import CounterOfferSheet from "../components/CounterOfferSheet";
import ProposalCard from "../components/ProposalCard";
import { ProposalOffer } from "../proposal";
import SafetySheet from "../components/SafetySheet";
import { isBlocked, unblockUser } from "../blocked";
import { haptic } from "../ui/feedback";
import { Thread } from "../data";
import { timeAgo } from "../i18n/format";
import { COLORS, FONT, RADIUS } from "../theme";
import { threadTitle } from "./MessagesScreen";
import VerifiedBadge from "../components/VerifiedBadge";
import { remaining } from "../proposal";

type Props = {
  thread: Thread;
  onBack: () => void;
  onSend: (text: string) => void;
  onRespond: (accept: boolean) => void | Promise<void>;
  onCounter: (text: string) => void;
  onReload?: () => void; // recargar la conversación (después del fichaje, papeles…)
  // Con sesión real: contraoferta con las condiciones (como la web).
  onCounterOffer?: (offer: ProposalOffer, message: string) => Promise<void>;
  live?: boolean; // sesión real: la denuncia va por el servidor
  onBlocked?: () => void; // al bloquear, se vuelve a la lista
};

export default function ThreadScreen({ thread, onBack, onSend, onRespond, onCounter, onCounterOffer, onReload, live, onBlocked }: Props) {
  const [safety, setSafety] = useState(false);
  const [blocked, setBlocked] = useState(() => isBlocked(thread.withId));
  const canModerate = thread.kind !== "SYSTEM" && !thread.withPlatform;
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const [countering, setCountering] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);

  const neg = thread.negotiation ?? null;
  const [counterOpen, setCounterOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  // Responde quien tiene el turno (la web manda canAct); sin negociación, quien la recibió.
  const canRespond =
    thread.status === "OPEN" &&
    (thread.kind === "PROPOSAL" || thread.kind === "PLAYER_PROP" || !!thread.requestId) &&
    (neg ? neg.canAct : thread.iAmRecipient);
  const canCounter = !!thread.offer && !!onCounterOffer ? !!neg?.canCounter : thread.kind === "PROPOSAL";
  const respond = async (accept: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      await onRespond(accept);
    } finally {
      setBusy(false);
    }
  };
  const closed =
    thread.kind === "SYSTEM" || thread.status === "REJECTED" || thread.status === "EXPIRED";
  const waiting = thread.status === "OPEN" && (neg ? !neg.canAct : thread.kind === "PLAYER_PROP" && !thread.iAmRecipient);

  const submit = () => {
    const value = text.trim();
    if (value === "") return;
    if (countering) onCounter(value);
    else onSend(value);
    setText("");
    setCountering(false);
  };

  const showComposer = !closed && (!canRespond || countering);

  // Barra de estado de la propuesta: en qué punto está y de quién es el turno.
  const isProposal = thread.kind === "PROPOSAL" || thread.kind === "PLAYER_PROP";
  const left = thread.status === "OPEN" ? remaining(thread.expiresAt, t) : "";
  const stateLabel =
    thread.status === "ACCEPTED"
      ? t("neg.stAccepted")
      : thread.status === "REJECTED"
        ? t("neg.stRejected")
        : thread.status === "EXPIRED"
          ? t("neg.stExpired")
          : canRespond
            ? (neg?.counters ?? 0) > 0
              ? t("neg.stYourTurnCounter")
              : t("neg.stYourTurn")
            : t("neg.stWaiting");
  const stateTone: { bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap } =
    thread.status === "ACCEPTED"
      ? { bg: COLORS.primarySoft, fg: COLORS.primaryDark, icon: "checkmark-circle" }
      : thread.status === "REJECTED" || thread.status === "EXPIRED"
        ? { bg: COLORS.divider, fg: COLORS.muted, icon: "close-circle" }
        : canRespond
          ? { bg: COLORS.amberSoft, fg: COLORS.amberDark, icon: "hand-left" }
          : { bg: "#eef2ff", fg: "#3730a3", icon: "time" };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.top}>
        <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn} accessibilityLabel={t("common.back", { defaultValue: "Back" })}>
          <Ionicons name="chevron-back" size={24} color={COLORS.ink} />
        </Pressable>
        <ThreadAvatar name={thread.withName} uri={thread.withImg} platform={thread.withPlatform || thread.kind === "SYSTEM"} size={38} />
        <View style={styles.topBody}>
          <View style={styles.topNameRow}>
            <Text style={styles.topName} numberOfLines={1}>
              {thread.withName}
            </Text>
            {(thread.withVerified || thread.withPlatform) && <VerifiedBadge size={16} />}
          </View>
          <Text style={styles.topSub} numberOfLines={1}>
            {threadTitle(thread, t)}
          </Text>
        </View>
        {canModerate && (
          <Pressable onPress={() => (haptic.tap(), setSafety(true))} hitSlop={10} style={styles.backBtn} accessibilityLabel={t("safety.more")}>
            <Ionicons name="ellipsis-horizontal" size={22} color={COLORS.ink} />
          </Pressable>
        )}
      </View>

      {/* Estado de la propuesta, siempre a la vista */}
      {isProposal && (
        <View style={[styles.stateBar, { backgroundColor: stateTone.bg }]}>
          <Ionicons name={stateTone.icon} size={16} color={stateTone.fg} />
          <Text style={[styles.stateText, { color: stateTone.fg }]} numberOfLines={1}>
            {stateLabel}
          </Text>
          {thread.status === "OPEN" && !!left && <Text style={[styles.stateLeft, { color: stateTone.fg }]}>{t("mp.expiresIn", { time: left })}</Text>}
        </View>
      )}

      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.messages}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        showsVerticalScrollIndicator={false}
      >
        {!!thread.offer && (
          <Animated.View entering={FadeInDown.duration(260)}>
            {(neg?.counters ?? 0) > 0 && (
              <Text style={styles.counterBadge}>
                <Ionicons name="swap-horizontal" size={12} /> {t("mp.counterBadge")}
              </Text>
            )}
            <ProposalCard
              offer={thread.offer}
              senderName={thread.iAmRecipient ? thread.withName : t("mp.youLabel")}
              senderVerified={thread.withVerified}
              status={thread.status === "OPEN" || thread.status === "ACCEPTED" || thread.status === "REJECTED" || thread.status === "EXPIRED" ? thread.status : "OPEN"}
              expiresAt={thread.expiresAt}
              negotiation={neg}
            />
          </Animated.View>
        )}
        {/* Cómo se negocia: que se entienda que no es "sí o no" */}
        {canRespond && (
          <Animated.View entering={FadeInDown.duration(240)} style={styles.guide}>
            <Text style={styles.guideTitle}>{t("neg.title")}</Text>
            {(
              [
                ["checkmark-circle", t("neg.accept")],
                ...(canCounter ? [["swap-horizontal", t("neg.counter")]] : []),
                ["close-circle", t("neg.reject")],
              ] as [keyof typeof Ionicons.glyphMap, string][]
            ).map(([icon, txt]) => (
              <View key={icon} style={styles.guideRow}>
                <Ionicons name={icon} size={17} color={COLORS.primaryDark} />
                <Text style={styles.guideText}>{txt}</Text>
              </View>
            ))}
          </Animated.View>
        )}
        {thread.messages.map((m, i) => {
          const prev = thread.messages[i - 1];
          const grouped = !!prev && prev.fromMe === m.fromMe;
          return (
            <Animated.View key={m.id} entering={FadeInDown.duration(220)} layout={LinearTransition} style={[styles.bubbleRow, m.fromMe && styles.bubbleRowMe, grouped && { marginTop: -6 }]}>
              {!m.fromMe && (grouped ? <View style={{ width: 28 }} /> : <ThreadAvatar name={m.fromName ?? thread.withName} uri={m.fromImg ?? thread.withImg} platform={m.platform || thread.withPlatform} size={28} />)}
              <View style={[styles.bubble, m.fromMe ? styles.bubbleMe : styles.bubbleOther]}>
                <Text style={[styles.bubbleText, m.fromMe && styles.bubbleTextMe]}>{m.bodyKey ? t(m.bodyKey) : m.body}</Text>
                <Text style={[styles.bubbleTime, m.fromMe && styles.bubbleTimeMe]}>{timeAgo(t, m.hoursAgo)}</Text>
              </View>
            </Animated.View>
          );
        })}
        {thread.status === "ACCEPTED" && onReload && (thread.signing || thread.offer?.type === "TRIAL") && (
          <AfterAccept threadId={thread.id} offer={thread.offer} signing={thread.signing} iAmRecipient={thread.iAmRecipient} onChanged={onReload} />
        )}
        {waiting && <Text style={styles.note}>{neg ? t("mp.waitingTurnHint") : t("messages.waiting")}</Text>}
        {canRespond && !!thread.offer && neg && !neg.canCounter && <Text style={styles.note}>{t("mp.finalOfferHint")}</Text>}
      </ScrollView>

      {canRespond && !countering && (
        <View style={styles.actions}>
          <View style={styles.secondaryRow}>
            {canCounter && (
              <Pressable
                onPress={() => (haptic.tap(), thread.offer && onCounterOffer ? setCounterOpen(true) : setCountering(true))}
                style={({ pressed }) => [styles.counterBtn, pressed && { opacity: 0.8 }]}
              >
                <Ionicons name="swap-horizontal" size={18} color={COLORS.primaryDark} />
                <Text style={styles.counterText}>{t("messages.counter")}</Text>
              </Pressable>
            )}
            <Pressable onPress={() => respond(true)} disabled={busy} style={({ pressed }) => [styles.accept, (pressed || busy) && { opacity: 0.85 }]}>
              <Ionicons name="checkmark" size={18} color={COLORS.white} />
              <Text style={styles.acceptText}>{t("messages.accept")}</Text>
            </Pressable>
          </View>
          <Pressable onPress={() => respond(false)} disabled={busy} hitSlop={6} style={styles.rejectLink}>
            <Text style={styles.rejectText}>{t("messages.reject")}</Text>
          </Pressable>
        </View>
      )}

      {closed && thread.kind !== "SYSTEM" && (
        <Text style={[styles.note, styles.closed]}>{t("messages.closed")}</Text>
      )}

      {blocked ? (
        <View style={styles.blockedBar}>
          <Ionicons name="ban-outline" size={18} color={COLORS.muted} />
          <Text style={styles.blockedText}>{t("safety.blockedThread", { name: thread.withName })}</Text>
          <Pressable
            onPress={() => {
              if (thread.withId) unblockUser(thread.withId);
              setBlocked(false);
            }}
            hitSlop={8}
          >
            <Text style={styles.unblock}>{t("safety.unblock")}</Text>
          </Pressable>
        </View>
      ) : showComposer && (
        <View style={styles.composer}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={countering ? t("messages.counterPlaceholder") : t("messages.placeholder")}
            placeholderTextColor={COLORS.subtle}
            style={styles.input}
            multiline
          />
          <Pressable
            onPress={submit}
            hitSlop={8}
            disabled={!text.trim()}
            accessibilityLabel={countering ? t("messages.counterSend") : t("messages.send")}
            style={[styles.sendBtn, !text.trim() && styles.sendBtnOff]}
          >
            <Ionicons name="arrow-up" size={20} color={COLORS.white} />
          </Pressable>
        </View>
      )}
      {!!thread.offer && onCounterOffer && (
        <CounterOfferSheet
          visible={counterOpen}
          offer={thread.offer}
          negotiation={neg}
          onClose={() => setCounterOpen(false)}
          onSend={async (offer, message) => {
            await onCounterOffer(offer, message);
            setCounterOpen(false);
          }}
        />
      )}
      {canModerate && (
        <SafetySheet
          open={safety}
          onClose={() => {
            setSafety(false);
            if (isBlocked(thread.withId)) onBlocked?.();
          }}
          name={thread.withName}
          userId={thread.withId}
          threadId={thread.iAmRecipient ? thread.id : null}
          live={live}
          onBlockedChange={setBlocked}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  blockedBar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, backgroundColor: COLORS.surface },
  blockedText: { flex: 1, fontSize: 13, color: COLORS.muted },
  unblock: { fontSize: 13, fontWeight: "800", color: COLORS.primaryDark },
  screen: { flex: 1, backgroundColor: COLORS.white },
  top: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  backBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  topBody: { flex: 1, minWidth: 0 },
  topNameRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  topName: { flexShrink: 1, fontSize: 16, fontWeight: "800", color: COLORS.ink },
  topSub: { fontSize: 12, color: COLORS.muted, marginTop: 1 },
  stateBar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  stateText: { flex: 1, fontSize: 13, fontWeight: "700" },
  stateLeft: { fontSize: 12, fontWeight: "600" },
  guide: { padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft, gap: 8 },
  guideTitle: { fontSize: 14, fontWeight: "800", color: COLORS.ink },
  guideRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  guideText: { flex: 1, fontSize: 13, color: COLORS.ink, lineHeight: 18 },
  subjectBox: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  subject: { fontSize: 14, color: COLORS.ink },
  subjectMeta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  messages: { padding: 16, gap: 10 },
  bubbleRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  bubbleRowMe: { justifyContent: "flex-end" },
  bubble: { maxWidth: "80%", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  bubbleOther: { backgroundColor: COLORS.divider, borderBottomLeftRadius: 6 },
  bubbleMe: { backgroundColor: COLORS.brand, borderBottomRightRadius: 6 },
  bubbleText: { fontSize: 15, lineHeight: 21, color: COLORS.ink },
  bubbleTextMe: { color: COLORS.white },
  bubbleTime: { fontSize: 11, color: COLORS.muted, marginTop: 4 },
  bubbleTimeMe: { color: "rgba(255,255,255,0.75)" },
  counterBadge: { alignSelf: "flex-start", fontSize: 11, fontWeight: "700", color: "#B45309", backgroundColor: "#FEF3C7", paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.pill, overflow: "hidden", marginBottom: 8 },
  note: { fontSize: 13, color: COLORS.muted, textAlign: "center", marginTop: 8 },
  closed: { padding: 16 },
  actions: {
    padding: 16,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  accept: { flex: 1, flexDirection: "row", gap: 6, height: 50, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  acceptText: { fontSize: 16, fontWeight: "800", color: COLORS.white },
  secondaryRow: { flexDirection: "row", gap: 10 },
  counterBtn: { flex: 1, flexDirection: "row", gap: 6, height: 50, borderRadius: RADIUS.pill, borderWidth: 2, borderColor: COLORS.primary, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.white },
  counterText: { fontSize: 16, fontWeight: "800", color: COLORS.primaryDark },
  rejectLink: { alignSelf: "center", paddingVertical: 4 },
  rejectText: { fontSize: 14, fontWeight: "600", color: COLORS.muted, textDecorationLine: "underline" },
  sendBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  sendBtnOff: { backgroundColor: COLORS.border },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  input: {
    flex: 1,
    fontFamily: FONT.regular,
    minHeight: 40,
    maxHeight: 120,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.ink,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
  },
});
