// Denunciar y bloquear a otra persona (perfil o conversación). Apple lo pide en apps con mensajes.
// - Denunciar una conversación que me llegó: va al equipo de FutboLink por el servidor (como la web).
// - Denunciar un perfil u otro caso: se prepara un mail al equipo (igual que "Reportar oferta").
// - Bloquear: se guarda en el teléfono; sus mensajes y conversaciones dejan de aparecer.
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { blockUser, isBlocked, unblockUser } from "../blocked";
import { shareLinks } from "../deepLinks";
import { COLORS, FONT, RADIUS } from "../theme";
import Button from "../ui/Button";
import { feedback, haptic } from "../ui/feedback";
import Text from "./AppText";

const REPORT_EMAIL = "futbolink.contacto@gmail.com"; // el mismo de la web
const REASONS = ["spam", "offensive", "sexual", "scam", "fake", "privateData", "other"] as const;

type Props = {
  open: boolean;
  onClose: () => void;
  name: string;
  userId?: string | null;
  threadId?: string | null; // conversación que me llegó: la denuncia va por el servidor
  live?: boolean;
  onBlockedChange?: (blocked: boolean) => void;
};

export default function SafetySheet({ open, onClose, name, userId, threadId, live, onBlockedChange }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [stage, setStage] = useState<"menu" | "report" | "confirm" | "done">("menu");
  const [reason, setReason] = useState<(typeof REASONS)[number] | null>(null);
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [doneText, setDoneText] = useState("");
  const blocked = isBlocked(userId);

  useEffect(() => {
    if (open) {
      setStage("menu");
      setReason(null);
      setDetail("");
      setBusy(false);
    }
  }, [open]);

  const sendReport = async () => {
    if (!reason || busy) return;
    const text = `${t(`safety.r_${reason}`)}${detail.trim() ? ` — ${detail.trim()}` : ""}`;
    setBusy(true);
    try {
      if (live && threadId) {
        await api.reportThread(threadId, text);
        setDoneText(t("safety.reportSent"));
      } else {
        const link = userId ? shareLinks.user(userId) : "";
        const body = [t("safety.mailIntro", { name }), "", link, "", `${t("safety.reason")}: ${text}`].filter((x, i) => x || i !== 2).join("\n");
        await Linking.openURL(`mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(t("safety.mailSubject", { name }))}&body=${encodeURIComponent(body)}`);
        setDoneText(t("safety.reportMail"));
      }
      feedback.success();
      setStage("done");
    } catch (e) {
      haptic.error();
      Alert.alert(t("safety.reportError"), (e as Error)?.message ?? "");
    } finally {
      setBusy(false);
    }
  };

  const toggleBlock = () => {
    if (!userId) return;
    if (blocked) {
      unblockUser(userId);
      feedback.toggled();
      onBlockedChange?.(false);
      onClose();
      return;
    }
    haptic.warning();
    setStage("confirm");
  };

  const confirmBlock = () => {
    if (!userId) return;
    blockUser(userId, name);
    feedback.success();
    setDoneText(t("safety.blockedDone", { name }));
    setStage("done");
    onBlockedChange?.(true);
  };

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Pressable onPress={() => undefined} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
            <View style={styles.grip} />
            {stage === "menu" && (
              <Animated.View entering={FadeIn}>
                <Text style={styles.title} numberOfLines={1}>
                  {name}
                </Text>
                <Pressable onPress={() => (haptic.tap(), setStage("report"))} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                  <View style={[styles.icon, { backgroundColor: "#FEF2F2" }]}>
                    <Ionicons name="flag-outline" size={20} color={COLORS.danger} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{t("safety.report")}</Text>
                    <Text style={styles.muted}>{t("safety.reportDesc")}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
                </Pressable>
                {!!userId && (
                  <Pressable onPress={toggleBlock} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                    <View style={[styles.icon, { backgroundColor: blocked ? COLORS.primarySoft : "#FEF2F2" }]}>
                      <Ionicons name={blocked ? "lock-open-outline" : "ban-outline"} size={20} color={blocked ? COLORS.primaryDark : COLORS.danger} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.rowTitle, !blocked && { color: COLORS.danger }]}>{blocked ? t("safety.unblock") : t("safety.block")}</Text>
                      <Text style={styles.muted}>{blocked ? t("safety.unblockDesc") : t("safety.blockDesc")}</Text>
                    </View>
                  </Pressable>
                )}
                <Button title={t("safety.cancel")} variant="outline" onPress={onClose} style={{ marginTop: 14 }} />
              </Animated.View>
            )}
            {stage === "report" && (
              <Animated.View entering={FadeInDown.duration(220)}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Pressable onPress={() => setStage("menu")} hitSlop={8}>
                    <Ionicons name="chevron-back" size={22} color={COLORS.ink} />
                  </Pressable>
                  <Text style={[styles.title, { marginBottom: 0, flex: 1 }]} numberOfLines={1}>
                    {t("safety.reportTitle", { name })}
                  </Text>
                </View>
                <Text style={styles.label}>{t("safety.why")}</Text>
                <View style={styles.chips}>
                  {REASONS.map((r) => {
                    const on = reason === r;
                    return (
                      <Pressable key={r} onPress={() => (haptic.select(), setReason(r))} style={[styles.chip, on && styles.chipOn]}>
                        <Text style={[styles.chipText, on && { color: COLORS.white }]}>{t(`safety.r_${r}`)}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <TextInput value={detail} onChangeText={setDetail} placeholder={t("safety.detailPh")} placeholderTextColor={COLORS.subtle} multiline maxLength={480} style={styles.input} />
                <Button title={t("safety.send")} icon="flag-outline" onPress={sendReport} loading={busy} disabled={!reason} style={{ marginTop: 14 }} />
              </Animated.View>
            )}
            {stage === "confirm" && (
              <Animated.View entering={FadeInDown.duration(220)} style={{ alignItems: "center" }}>
                <View style={[styles.icon, { width: 56, height: 56, borderRadius: 28, backgroundColor: "#FEF2F2" }]}>
                  <Ionicons name="ban-outline" size={28} color={COLORS.danger} />
                </View>
                <Text style={[styles.title, { textAlign: "center", marginTop: 10 }]}>{t("safety.blockTitle", { name })}</Text>
                <Text style={[styles.muted, { textAlign: "center" }]}>{t("safety.blockText")}</Text>
                <View style={{ flexDirection: "row", gap: 10, marginTop: 16, alignSelf: "stretch" }}>
                  <Button title={t("safety.cancel")} variant="outline" onPress={() => setStage("menu")} style={{ flex: 1 }} />
                  <Pressable onPress={confirmBlock} style={({ pressed }) => [styles.danger, pressed && styles.pressed]}>
                    <Text style={styles.dangerText}>{t("safety.block")}</Text>
                  </Pressable>
                </View>
              </Animated.View>
            )}
            {stage === "done" && (
              <Animated.View entering={FadeIn} style={{ alignItems: "center", paddingVertical: 8 }}>
                <Ionicons name="checkmark-circle" size={48} color={COLORS.primary} />
                <Text style={[styles.title, { textAlign: "center", marginTop: 8 }]}>{t("safety.thanks")}</Text>
                <Text style={[styles.muted, { textAlign: "center" }]}>{doneText}</Text>
                {stage === "done" && !blocked && !!userId && (
                  <Button title={t("safety.alsoBlock", { name })} variant="outline" icon="ban-outline" onPress={toggleBlock} style={{ alignSelf: "stretch", marginTop: 16 }} />
                )}
                <Button title={t("safety.done")} onPress={onClose} style={{ alignSelf: "stretch", marginTop: 10 }} />
              </Animated.View>
            )}
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  sheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingTop: 10 },
  grip: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: COLORS.border, marginBottom: 12 },
  title: { fontSize: 17, fontWeight: "800", color: COLORS.ink, marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  pressed: { opacity: 0.6 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  muted: { fontSize: 12, color: COLORS.muted, lineHeight: 17, marginTop: 2 },
  label: { fontSize: 13, fontWeight: "700", color: COLORS.ink, marginTop: 14, marginBottom: 8 },
  danger: { flex: 1, height: 54, borderRadius: RADIUS.md, backgroundColor: COLORS.danger, alignItems: "center", justifyContent: "center" },
  dangerText: { fontSize: 16, fontWeight: "800", color: COLORS.white },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipOn: { backgroundColor: COLORS.danger, borderColor: COLORS.danger },
  chipText: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  input: { fontFamily: FONT.regular, minHeight: 80, marginTop: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, textAlignVertical: "top" },
});
