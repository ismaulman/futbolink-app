import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { COLORS, FONT, RADIUS } from "../theme";
import { feedback } from "../ui/feedback";
import Text from "./AppText";

// Cambiar el mail de la cuenta en 2 pasos: mail nuevo + contraseña → código que llega al mail nuevo.
// Con cuenta real usa /account/email-change; en demo se simula (cualquier código de 6 cifras).
type Props = { visible: boolean; live: boolean; currentEmail: string; onClose: () => void; onChanged: (email: string) => void };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function ChangeEmailSheet({ visible, live, currentEmail, onClose, onChanged }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setStep(1);
    setNewEmail("");
    setPassword("");
    setCode("");
    setError(null);
  }, [visible]);

  const sendCode = async () => {
    const email = newEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return setError(t("ce.invalid"));
    setBusy(true);
    setError(null);
    try {
      if (live) await api.requestEmailChange(email, password);
      setCode("");
      setStep(2);
    } catch (e) {
      setError(e instanceof api.ApiError && e.status === 404 ? t("ce.unavailable") : (e as Error).message);
    }
    setBusy(false);
  };

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const email = live ? (await api.confirmEmailChange(code)).email : newEmail.trim().toLowerCase();
      feedback.success();
      onChanged(email);
      setStep(3);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  const target = newEmail.trim().toLowerCase();
  const can1 = !!target && (!live || password.length > 0) && !busy;
  const can2 = code.replace(/\D/g, "").length === 6 && !busy;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.kav}>
          <Pressable style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
            <View style={styles.grab} />
            <View style={styles.head}>
              <Text style={styles.title}>{step === 3 ? t("ce.doneTitle") : t("ce.title")}</Text>
              <Pressable onPress={onClose} hitSlop={10} accessibilityLabel={t("common.close")}>
                <Ionicons name="close" size={22} color={COLORS.muted} />
              </Pressable>
            </View>

            {step === 1 && (
              <>
                <Text style={styles.text}>{t("ce.step1")}</Text>
                <Text style={styles.current} numberOfLines={1}>
                  {currentEmail}
                </Text>
                <Text style={styles.label}>{t("ce.newEmail")}</Text>
                <TextInput
                  value={newEmail}
                  onChangeText={setNewEmail}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  placeholder="nombre@mail.com"
                  placeholderTextColor={COLORS.subtle}
                  style={styles.input}
                />
                {live && (
                  <>
                    <Text style={styles.label}>{t("ce.password")}</Text>
                    <TextInput value={password} onChangeText={setPassword} secureTextEntry textContentType="password" style={styles.input} />
                  </>
                )}
                {!live && <Text style={styles.hint}>{t("ce.demo")}</Text>}
                {!!error && <Text style={styles.error}>{error}</Text>}
                <Pressable onPress={sendCode} disabled={!can1} style={[styles.btn, !can1 && styles.btnOff]}>
                  {busy ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.btnText}>{t("ce.send")}</Text>}
                </Pressable>
              </>
            )}

            {step === 2 && (
              <>
                <Text style={styles.text}>{t("ce.step2", { email: target })}</Text>
                <TextInput
                  value={code}
                  onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  placeholderTextColor={COLORS.subtle}
                  style={[styles.input, styles.codeInput]}
                  accessibilityLabel={t("ce.code")}
                  maxLength={6}
                  autoFocus
                />
                {!!error && <Text style={styles.error}>{error}</Text>}
                <Pressable onPress={confirm} disabled={!can2} style={[styles.btn, !can2 && styles.btnOff]}>
                  {busy ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.btnText}>{t("ce.confirm")}</Text>}
                </Pressable>
                <View style={styles.links}>
                  <Pressable onPress={sendCode} disabled={busy} hitSlop={8}>
                    <Text style={styles.link}>{t("ce.resend")}</Text>
                  </Pressable>
                  <Pressable onPress={() => (setStep(1), setError(null))} hitSlop={8}>
                    <Text style={styles.link}>{t("ce.wrongEmail")}</Text>
                  </Pressable>
                </View>
              </>
            )}

            {step === 3 && (
              <View style={styles.done}>
                <Ionicons name="checkmark-circle" size={46} color={COLORS.primary} />
                <Text style={[styles.text, { textAlign: "center" }]}>{t("ce.doneText", { email: target })}</Text>
                <Pressable onPress={onClose} style={[styles.btn, { alignSelf: "stretch" }]}>
                  <Text style={styles.btnText}>{t("ce.close")}</Text>
                </Pressable>
              </View>
            )}
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: "flex-end" },
  kav: { justifyContent: "flex-end" },
  sheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10 },
  grab: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: COLORS.divider, marginBottom: 12 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  title: { fontSize: 20, fontWeight: "800", color: COLORS.ink },
  text: { fontSize: 15, lineHeight: 21, color: COLORS.muted },
  current: { fontSize: 13, color: COLORS.subtle, marginTop: 8 },
  label: { fontSize: 13, fontWeight: "700", color: COLORS.ink, marginTop: 16, marginBottom: 6 },
  input: { height: 48, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 14, fontFamily: FONT.regular, fontSize: 16, color: COLORS.ink },
  codeInput: { marginTop: 16, height: 60, textAlign: "center", fontSize: 28, letterSpacing: 10, fontWeight: "700" },
  hint: { fontSize: 13, color: COLORS.muted, marginTop: 12 },
  error: { fontSize: 14, color: COLORS.danger, marginTop: 12 },
  btn: { height: 50, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginTop: 20 },
  btnOff: { backgroundColor: COLORS.subtle },
  btnText: { fontSize: 16, fontWeight: "700", color: COLORS.white },
  links: { flexDirection: "row", justifyContent: "space-between", marginTop: 16 },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  done: { alignItems: "center", gap: 10, paddingTop: 6 },
});
