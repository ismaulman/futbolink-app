// "Continuar con Google", igual que en la web:
// 1) Google da un token → POST /login/google. Si el mail ya tiene cuenta, entra.
// 2) Si es nuevo, se elige el tipo de perfil y se aceptan los términos → POST /login/google/complete.
// Funciona en la app publicada (o en una versión de desarrollo) cuando están cargados los
// client ids de Google en app.json (extra.googleIosClientId / googleAndroidClientId / googleWebClientId).
import { Ionicons } from "@expo/vector-icons";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { ReactNode, useEffect, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { AGENCY_PUESTOS, STAFF_PUESTOS } from "../data";
import { COLORS, RADIUS } from "../theme";
import Button from "../ui/Button";
import { feedback, haptic } from "../ui/feedback";
import Text from "./AppText";

WebBrowser.maybeCompleteAuthSession();

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string | undefined>;
const ids = {
  web: extra.googleWebClientId || undefined,
  ios: extra.googleIosClientId || undefined,
  android: extra.googleAndroidClientId || undefined,
};
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const platformId = Platform.OS === "ios" ? ids.ios : Platform.OS === "android" ? ids.android : ids.web;
// En Expo Go Google no deja volver a la app: hace falta la app instalada (o un build de desarrollo).
export const googleReady = !!platformId && (Platform.OS === "web" || !isExpoGo);

// Valor que se guarda en el servidor (en español, como el registro de la web).
const PUESTO_VALUE: Record<string, string> = {
  coach: "Entrenador",
  sportingDirector: "Director Deportivo",
  scout: "Scout",
  goalkeeperCoach: "Entrenador de porteros",
  fitnessCoach: "Preparador físico",
  analyst: "Analista",
  physiotherapist: "Fisioterapeuta",
  nutritionist: "Nutricionista",
  fifaAgent: "Agente FIFA",
  representative: "Representante",
};

export type GoogleSignup = { signupToken: string; email: string; name: string };

type BtnProps = {
  render: (onPress: () => void, busy: boolean) => ReactNode;
  onSession: (s: api.Session) => void;
  onSignup: (p: GoogleSignup) => void;
  onError: (msg: string) => void;
};

// Solo se monta cuando googleReady (el hook de Google exige el client id de la plataforma).
export function GoogleAuthButton({ render, onSession, onSignup, onError }: BtnProps) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    webClientId: ids.web,
    iosClientId: ids.ios,
    androidClientId: ids.android,
    selectAccount: true,
  });

  useEffect(() => {
    if (!response) return;
    if (response.type !== "success") {
      setBusy(false);
      if (response.type === "error") onError(t("gsi.error"));
      return;
    }
    const idToken = (response.params as Record<string, string>)?.id_token || response.authentication?.idToken;
    if (!idToken) {
      setBusy(false);
      return onError(t("gsi.error"));
    }
    api
      .googleLogin(idToken)
      .then((r) => (r.kind === "session" ? onSession(r.session) : onSignup(r)))
      .catch((e: api.ApiError) => {
        const msg = String(e?.message ?? "");
        onError(msg.includes("PROFILE_NOT_CLAIMED") ? t("gsi.notClaimed") : e?.status === 403 ? t("gsi.suspended") : t("gsi.error"));
      })
      .finally(() => setBusy(false));
  }, [response]);

  return (
    <>
      {render(() => {
        if (!request || busy) return;
        haptic.press();
        setBusy(true);
        promptAsync().catch(() => setBusy(false));
      }, busy)}
    </>
  );
}

// Paso 2 para cuentas nuevas: tipo de perfil + puesto + términos.
export function GoogleSignupSheet({ data, onClose, onDone }: { data: GoogleSignup | null; onClose: () => void; onDone: (s: api.Session) => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [cat, setCat] = useState<"PLAYER" | "STAFF" | "AGENCY" | null>(null);
  const [puesto, setPuesto] = useState("");
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (data) {
      setCat(null);
      setPuesto("");
      setTerms(false);
      setErr("");
    }
  }, [data]);

  const pick = (c: "PLAYER" | "STAFF" | "AGENCY") => {
    haptic.select();
    setCat(c);
    setPuesto(c === "PLAYER" ? "Jugador" : "");
    setErr("");
  };

  const submit = async () => {
    if (!data) return;
    if (!cat || !puesto) return setErr(t("gsi.needRole"));
    if (!terms) return setErr(t("gsi.needTerms"));
    setBusy(true);
    setErr("");
    try {
      const s = await api.googleComplete(data.signupToken, cat, puesto);
      feedback.success();
      onDone(s);
    } catch (e) {
      const ex = e as api.ApiError;
      haptic.error();
      setErr(String(ex?.message).includes("GOOGLE_SIGNUP_EXPIRED") ? t("gsi.expired") : ex?.status === 409 ? t("gsi.exists") : t("gsi.error"));
    } finally {
      setBusy(false);
    }
  };

  const cats: { id: "PLAYER" | "STAFF" | "AGENCY"; icon: keyof typeof Ionicons.glyphMap; title: string; desc: string }[] = [
    { id: "PLAYER", icon: "football-outline", title: t("gsi.player"), desc: t("gsi.playerDesc") },
    { id: "STAFF", icon: "people-outline", title: t("gsi.staff"), desc: t("gsi.staffDesc") },
    { id: "AGENCY", icon: "briefcase-outline", title: t("gsi.agency"), desc: t("gsi.agencyDesc") },
  ];
  const puestos = cat === "STAFF" ? STAFF_PUESTOS : cat === "AGENCY" ? AGENCY_PUESTOS : [];

  return (
    <Modal visible={!!data} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={styles.head}>
            <Text style={styles.title}>{t("gsi.title")}</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={COLORS.ink} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
            <Text style={styles.muted}>
              {t("gsi.subtitle")} <Text style={{ fontWeight: "700", color: COLORS.ink }}>{data?.email}</Text>
            </Text>
            {cats.map((c, i) => {
              const on = cat === c.id;
              return (
                <Animated.View key={c.id} entering={FadeInDown.delay(i * 60)}>
                  <Pressable onPress={() => pick(c.id)} style={[styles.cat, on && styles.catOn]}>
                    <View style={[styles.catIcon, on && { backgroundColor: COLORS.primary }]}>
                      <Ionicons name={c.icon} size={20} color={on ? COLORS.white : COLORS.primaryDark} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.catTitle}>{c.title}</Text>
                      <Text style={styles.muted}>{c.desc}</Text>
                    </View>
                    {on && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
                  </Pressable>
                </Animated.View>
              );
            })}
            {puestos.length > 0 && (
              <Animated.View entering={FadeIn}>
                <Text style={styles.label}>{t("gsi.chooseRole")}</Text>
                <View style={styles.chips}>
                  {puestos.map((k) => {
                    const v = PUESTO_VALUE[k] ?? k;
                    const on = puesto === v;
                    return (
                      <Pressable key={k} onPress={() => (haptic.select(), setPuesto(v))} style={[styles.chip, on && styles.chipOn]}>
                        <Text style={[styles.chipText, on && { color: COLORS.white }]}>{t(`puesto.${k}`)}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </Animated.View>
            )}
            <Pressable onPress={() => (haptic.select(), setTerms((v) => !v))} style={styles.terms}>
              <View style={[styles.box, terms && styles.boxOn]}>{terms && <Ionicons name="checkmark" size={14} color={COLORS.white} />}</View>
              <Text style={[styles.muted, { flex: 1 }]}>
                {t("gsi.termsPre")}{" "}
                <Text
                  style={{ color: COLORS.primaryDark, fontWeight: "700" }}
                  onPress={() => WebBrowser.openBrowserAsync("https://futbolink.net/terminos-y-condiciones").catch(() => undefined)}
                >
                  {t("gsi.termsLink")}
                </Text>
              </Text>
            </Pressable>
            {!!err && <Text style={styles.error}>{err}</Text>}
          </ScrollView>
          <Button title={t("gsi.create")} onPress={submit} loading={busy} style={{ marginTop: 10 }} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  sheet: { maxHeight: "90%", backgroundColor: COLORS.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  title: { fontSize: 20, fontWeight: "800", color: COLORS.ink },
  muted: { fontSize: 13, color: COLORS.muted, lineHeight: 18 },
  label: { fontSize: 13, fontWeight: "700", color: COLORS.ink, marginTop: 16, marginBottom: 8 },
  cat: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 10, padding: 12, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border },
  catOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  catIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  catTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: COLORS.border },
  chipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  terms: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 18 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  error: { fontSize: 13, color: COLORS.danger, marginTop: 12 },
});
