import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";
import * as api from "../api";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import { Profile, Role, VerificationStatus } from "../data";
import { COLORS, FONT, RADIUS } from "../theme";

type Props = {
  role: Role;
  name: string;
  profile: Profile;
  status: VerificationStatus;
  onAddPhoto: () => void;
  onEditProfile: () => void;
  onRequest: (message: string) => void;
  onSimulateApproval: () => void;
  onBack: () => void;
  // Con sesión real: el pedido va al servidor, igual que en la web.
  liveUserId?: string;
  onStatusChange?: (status: VerificationStatus) => void;
};

// Verificación gratuita del perfil: requisitos como en la web + pedido de revisión.
export default function VerificationScreen({
  role,
  name,
  profile,
  status,
  onAddPhoto,
  onEditProfile,
  onRequest,
  onSimulateApproval,
  onBack,
  liveUserId,
  onStatusChange,
}: Props) {
  const { t } = useTranslation();
  const [message, setMessage] = useState("");
  if (liveUserId)
    return <LiveVerification userId={liveUserId} onEditProfile={onEditProfile} onBack={onBack} onStatusChange={onStatusChange} />;

  const requirements = [
    { key: "photo", done: profile.hasPhoto, action: onAddPhoto, actionLabel: t("verify.addPhoto") },
    { key: "name", done: name.trim().length >= 2, action: onEditProfile },
    { key: "phone", done: profile.phone.trim() !== "", action: onEditProfile },
    { key: "country", done: profile.nationality.trim() !== "", action: onEditProfile },
    { key: "social", done: profile.social.trim() !== "", action: onEditProfile },
    ...(role === "agency"
      ? [{ key: "agency", done: profile.agencyName.trim() !== "", action: onEditProfile }]
      : []),
  ].map((r) => ({ ...r, actionLabel: r.actionLabel ?? t("verify.complete") }));
  const ready = requirements.every((r) => r.done);

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("verify.title")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.intro}>{t("verify.intro")}</Text>

        {status === "verified" && (
          <View style={styles.banner}>
            <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />
            <Text style={styles.bannerText}>{t("verify.verifiedText")}</Text>
          </View>
        )}
        {status === "pending" && (
          <View style={styles.banner}>
            <Ionicons name="time-outline" size={20} color={COLORS.muted} />
            <Text style={styles.bannerText}>{t("verify.pendingText")}</Text>
          </View>
        )}

        <Text style={styles.section}>{t("verify.requirements")}</Text>
        {requirements.map((r) => (
          <View key={r.key} style={styles.row}>
            <Ionicons
              name={r.done ? "checkmark-circle" : "ellipse-outline"}
              size={20}
              color={r.done ? COLORS.primary : COLORS.subtle}
            />
            <Text style={styles.rowText}>{t(`verify.req_${r.key}`)}</Text>
            {!r.done && status === "none" && (
              <Pressable onPress={r.action} hitSlop={8}>
                <Text style={styles.link}>{r.actionLabel}</Text>
              </Pressable>
            )}
          </View>
        ))}

        {status === "none" && (
          <>
            <Text style={styles.section}>{t("verify.message")}</Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder={t("verify.messagePlaceholder")}
              placeholderTextColor={COLORS.subtle}
              multiline
              style={styles.input}
            />
            <Pressable
              disabled={!ready}
              onPress={() => onRequest(message.trim())}
              style={({ pressed }) => [styles.submit, !ready && styles.disabled, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.submitText}>{t("verify.request")}</Text>
            </Pressable>
            {!ready && <Text style={styles.hint}>{t("verify.missing")}</Text>}
            <Text style={styles.hint}>{t("verify.free")}</Text>
          </>
        )}

        {status === "pending" && (
          <Pressable onPress={onSimulateApproval} style={styles.testLink}>
            <Text style={styles.testText}>{t("verify.simulate")}</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

// Link de pago de "Priorizar mi revisión" (el mismo de la web).
const PRIORITY_PAYMENT_LINK = "https://buy.stripe.com/28E8wPesHezteEBcGqgbm05";
const MAX_FILE_BYTES = 10 * 1024 * 1024;
// El servidor manda los datos faltantes en español: se usan de clave (como la web).
const MISSING_KEYS: Record<string, string> = {
  "Foto de perfil o logo": "verw.MissPhoto",
  "Nombre de la agencia o club": "verw.MissOrg",
  "Nombre y apellido": "verw.MissName",
  "Teléfono de contacto": "verw.MissPhone",
  País: "verw.MissCountry",
  "Al menos una red social o sitio web": "verw.MissSocial",
};

type LiveView = "loading" | "verified" | "pending" | "form" | "sent";

function LiveVerification({
  userId,
  onEditProfile,
  onBack,
  onStatusChange,
}: {
  userId: string;
  onEditProfile: () => void;
  onBack: () => void;
  onStatusChange?: (status: VerificationStatus) => void;
}) {
  const { t } = useTranslation();
  const [view, setView] = useState<LiveView>("loading");
  const [state, setState] = useState<api.VerificationState | null>(null);
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<{ uri: string; name: string; mimeType?: string | null } | null>(null);
  const [prioritize, setPrioritize] = useState(false);
  const [stage, setStage] = useState<"idle" | "uploading" | "sending">("idle");
  const [error, setError] = useState("");
  const payHref = `${PRIORITY_PAYMENT_LINK}?client_reference_id=${userId}`;

  const load = useCallback(async () => {
    try {
      const st = await api.fetchVerification(userId);
      setState(st);
      setView(st.status === "verified" ? "verified" : st.status === "pending" ? "pending" : "form");
      onStatusChange?.(st.status);
    } catch {
      setView("form");
    }
  }, [userId, onStatusChange]);
  useEffect(() => {
    load();
  }, [load]);

  const incomplete = !!state?.applies && state.missing.length > 0;

  const pick = async () => {
    setError("");
    const res = await DocumentPicker.getDocumentAsync({
      type: ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "image/jpeg", "image/png"],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    if (a.size && a.size > MAX_FILE_BYTES) {
      setError(t("verw.FileTooBig"));
      return;
    }
    setFile({ uri: a.uri, name: a.name, mimeType: a.mimeType });
  };

  const submit = async () => {
    if (stage !== "idle") return;
    setError("");
    try {
      let attachmentUrl: string | undefined;
      if (file) {
        setStage("uploading");
        try {
          attachmentUrl = await api.uploadVerificationFile(file);
        } catch {
          throw new Error(t("verw.FileError"));
        }
      }
      setStage("sending");
      const r = await api.requestVerification(userId, message.trim(), attachmentUrl);
      if (r.result === "incomplete") {
        setState((s) => (s ? { ...s, applies: true, missing: r.missing } : s));
        throw new Error(t("verw.ErrorIncomplete"));
      }
      if (r.result === "already") {
        await load();
        return;
      }
      setView("sent");
      onStatusChange?.("pending");
      if (prioritize) Linking.openURL(payHref);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t("verw.ErrorGeneric"));
    } finally {
      setStage("idle");
    }
  };

  const payCard = (
    <View style={live.payCard}>
      <Text style={live.payTitle}>
        <Ionicons name="flash" size={14} color="#D97706" /> {t("verw.PriorityTitle")}
        <Text style={live.payPrice}> · {t("verw.PriorityPrice")}</Text>
      </Text>
      <Text style={live.small}>{t("verw.PriorityBody")}</Text>
      <Pressable onPress={() => Linking.openURL(payHref)} style={live.payBtn}>
        <Text style={live.payBtnText}>{t("verw.PayNow")}</Text>
      </Pressable>
      <Text style={live.tiny}>{t("verw.PayHint")}</Text>
    </View>
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("verw.Title")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={live.hero}>
          <Ionicons name="shield-checkmark" size={30} color={COLORS.white} />
          <Text style={live.heroTitle}>{t("verw.Title")}</Text>
          <Text style={live.heroSub}>{t("verw.Subtitle")}</Text>
          <View style={live.badge}>
            <Ionicons name="checkmark-circle" size={14} color={COLORS.white} />
            <Text style={live.badgeText}>{t("verw.Badge")}</Text>
          </View>
        </View>

        {view === "loading" && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 32 }} />}

        {view === "verified" && (
          <Animated.View entering={ZoomIn.duration(300)} style={live.center}>
            <Ionicons name="checkmark-circle" size={56} color={COLORS.primary} />
            <Text style={live.centerTitle}>{t("verw.Already")}</Text>
          </Animated.View>
        )}

        {view === "pending" && (
          <Animated.View entering={FadeIn}>
            <View style={live.info}>
              <Ionicons name="time-outline" size={20} color="#1D4ED8" />
              <View style={{ flex: 1 }}>
                <Text style={live.infoTitle}>{t("verw.PendingTitle")}</Text>
                <Text style={live.infoBody}>{t("verw.PendingBody")}</Text>
              </View>
            </View>
            {state?.priority ? (
              <View style={live.paid}>
                <Ionicons name="checkmark-circle" size={16} color={COLORS.primary} />
                <Text style={live.paidText}>{t("verw.PriorityPaid")}</Text>
              </View>
            ) : (
              payCard
            )}
          </Animated.View>
        )}

        {view === "sent" && (
          <Animated.View entering={ZoomIn.duration(300)}>
            <View style={live.center}>
              <Ionicons name="checkmark-circle" size={56} color={COLORS.primary} />
              <Text style={live.centerTitle}>{t("verw.SentTitle")}</Text>
              <Text style={live.centerBody}>{t("verw.SentBody")}</Text>
            </View>
            {(["verw.Next1", "verw.Next2", "verw.Next3"] as const).map((k, i) => (
              <View key={k} style={live.step}>
                <View style={live.stepNum}>
                  <Text style={live.stepNumText}>{i + 1}</Text>
                </View>
                <Text style={styles.rowText}>{t(k)}</Text>
              </View>
            ))}
            {prioritize && payCard}
          </Animated.View>
        )}

        {view === "form" && (
          <>
            {state?.applies && (
              <>
                <Text style={styles.section}>{t("verw.StepProfile")}</Text>
                <View style={[live.box, incomplete ? live.boxWarn : live.boxOk]}>
                  <Text style={live.boxTitle}>{incomplete ? t("verw.IncompleteTitle") : t("verw.ProfileOk")}</Text>
                  {incomplete && <Text style={live.small}>{t("verw.IncompleteBody")}</Text>}
                  {incomplete &&
                    state.missing.map((m) => (
                      <View key={m} style={live.missRow}>
                        <Ionicons name="ellipse-outline" size={16} color="#B45309" />
                        <Text style={styles.rowText}>{MISSING_KEYS[m] ? t(MISSING_KEYS[m]) : m}</Text>
                      </View>
                    ))}
                  {incomplete && (
                    <Pressable onPress={onEditProfile} style={live.completeBtn}>
                      <Text style={live.completeText}>{t("verw.CompleteProfile")}</Text>
                    </Pressable>
                  )}
                </View>
                <Text style={styles.section}>{t("verw.StepRequest")}</Text>
              </>
            )}
            <Text style={live.label}>{t("verw.MessageLabel")}</Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder={t("verw.MessagePh")}
              placeholderTextColor={COLORS.subtle}
              multiline
              style={styles.input}
            />
            <Text style={[live.label, { marginTop: 16 }]}>{t("verw.FileLabel")}</Text>
            {file ? (
              <View style={live.fileRow}>
                <Ionicons name="document-attach-outline" size={20} color={COLORS.primary} />
                <Text style={styles.rowText} numberOfLines={1}>
                  {file.name}
                </Text>
                <Pressable onPress={() => setFile(null)} hitSlop={8} accessibilityLabel={t("verw.FileRemove")}>
                  <Ionicons name="close-circle" size={20} color={COLORS.muted} />
                </Pressable>
              </View>
            ) : (
              <Pressable onPress={pick} style={live.fileDrop}>
                <Ionicons name="cloud-upload-outline" size={22} color="#2563EB" />
                <Text style={live.fileChoose}>{t("verw.FileChoose")}</Text>
                <Text style={live.tinyCenter}>{t("verw.FileHelp")}</Text>
              </Pressable>
            )}
            <Pressable onPress={() => setPrioritize((v) => !v)} style={[live.prio, prioritize && live.prioOn]}>
              <View style={{ flex: 1 }}>
                <Text style={live.payTitle}>
                  <Ionicons name="flash" size={14} color="#D97706" /> {t("verw.PriorityTitle")}
                  <Text style={live.payPrice}> · {t("verw.PriorityPrice")}</Text>
                </Text>
                <Text style={live.small}>{t("verw.PriorityBody")}</Text>
              </View>
              <Switch value={prioritize} onValueChange={setPrioritize} trackColor={{ true: "#F59E0B", false: COLORS.border }} />
            </Pressable>
            {!!error && <Text style={live.error}>{error}</Text>}
            <Pressable
              disabled={stage !== "idle" || incomplete}
              onPress={submit}
              style={({ pressed }) => [styles.submit, (stage !== "idle" || incomplete) && styles.disabled, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.submitText}>
                {stage === "uploading"
                  ? t("verw.Uploading")
                  : stage === "sending"
                    ? t("verw.Sending")
                    : prioritize
                      ? t("verw.SendPay")
                      : t("verw.Send")}
              </Text>
            </Pressable>
            <Text style={styles.hint}>{t("verw.Free")}</Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const live = StyleSheet.create({
  hero: { borderRadius: RADIUS.md, backgroundColor: COLORS.primary, padding: 20, gap: 6 },
  heroTitle: { fontSize: 20, fontWeight: "700", color: COLORS.white, marginTop: 4 },
  heroSub: { fontSize: 14, color: "rgba(255,255,255,0.88)", lineHeight: 20 },
  badge: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, backgroundColor: "rgba(255,255,255,0.18)" },
  badgeText: { fontSize: 12, fontWeight: "600", color: COLORS.white },
  center: { alignItems: "center", paddingVertical: 24, gap: 8 },
  centerTitle: { fontSize: 18, fontWeight: "700", color: COLORS.ink, textAlign: "center" },
  centerBody: { fontSize: 14, color: COLORS.muted, textAlign: "center", lineHeight: 20, paddingHorizontal: 12 },
  info: { flexDirection: "row", gap: 10, marginTop: 18, padding: 14, borderRadius: RADIUS.md, backgroundColor: "#EFF6FF", borderWidth: 1, borderColor: "#BFDBFE" },
  infoTitle: { fontSize: 14, fontWeight: "700", color: "#1E3A8A" },
  infoBody: { fontSize: 12, color: "#1E40AF", marginTop: 2, lineHeight: 17 },
  paid: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 },
  paidText: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  payCard: { marginTop: 16, padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: "#FCD34D", backgroundColor: "#FFFBEB", gap: 6 },
  payTitle: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  payPrice: { fontSize: 13, fontWeight: "600", color: "#B45309" },
  payBtn: { marginTop: 4, height: 40, borderRadius: RADIUS.sm, backgroundColor: "#F59E0B", alignItems: "center", justifyContent: "center" },
  payBtnText: { fontSize: 14, fontWeight: "700", color: COLORS.white },
  small: { fontSize: 12, color: COLORS.muted, lineHeight: 17, marginTop: 2 },
  tiny: { fontSize: 11, color: COLORS.subtle, lineHeight: 15 },
  tinyCenter: { fontSize: 11, color: COLORS.muted, lineHeight: 15, textAlign: "center" },
  step: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  stepNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  stepNumText: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark },
  box: { padding: 14, borderRadius: RADIUS.md, borderWidth: 1, gap: 4 },
  boxWarn: { backgroundColor: "#FFFBEB", borderColor: "#FCD34D" },
  boxOk: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  boxTitle: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  missRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  completeBtn: { marginTop: 8, alignSelf: "flex-start", paddingHorizontal: 14, height: 36, borderRadius: RADIUS.sm, backgroundColor: COLORS.ink, justifyContent: "center" },
  completeText: { fontSize: 13, fontWeight: "600", color: COLORS.white },
  label: { fontSize: 14, fontWeight: "600", color: COLORS.ink, marginTop: 20, marginBottom: 8 },
  fileRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border },
  fileDrop: { alignItems: "center", gap: 4, padding: 16, borderRadius: RADIUS.sm, borderWidth: 1, borderStyle: "dashed", borderColor: "#93C5FD", backgroundColor: "#F8FAFF" },
  fileChoose: { fontSize: 14, fontWeight: "600", color: "#2563EB" },
  prio: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 16, padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  prioOn: { borderColor: "#FCD34D", backgroundColor: "#FFFBEB" },
  error: { fontSize: 13, color: COLORS.danger ?? "#DC2626", marginTop: 12 },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 32 },
  intro: { fontSize: 14, color: COLORS.muted, lineHeight: 20 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 16,
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
  },
  bannerText: { flex: 1, fontSize: 14, color: COLORS.ink, lineHeight: 20 },
  section: { fontSize: 16, fontWeight: "500", color: COLORS.ink, marginTop: 22, marginBottom: 6 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  rowText: { flex: 1, fontSize: 15, color: COLORS.ink },
  link: { fontSize: 13, fontWeight: "500", color: COLORS.primaryDark },
  input: {
    fontFamily: FONT.regular,
    minHeight: 80,
    padding: 12,
    fontSize: 14,
    color: COLORS.ink,
    textAlignVertical: "top",
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  submit: {
    marginTop: 16,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: { opacity: 0.4 },
  submitText: { fontSize: 15, fontWeight: "500", color: COLORS.white },
  hint: { fontSize: 12, color: COLORS.muted, marginTop: 10, textAlign: "center", lineHeight: 17 },
  testLink: { marginTop: 24, alignItems: "center" },
  testText: { fontSize: 12, color: COLORS.subtle },
});
