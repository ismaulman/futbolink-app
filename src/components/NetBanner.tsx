import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { pingServer } from "../api";
import { retryNow, useNetState } from "../net";
import { COLORS } from "../theme";
import { haptic } from "../ui/feedback";
import Text from "./AppText";

// Aviso arriba de todo cuando no hay internet o FutboLink no responde; al volver,
// un "Conexión recuperada" corto y la app recarga sola lo que se ve.
export default function NetBanner() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const net = useNetState();
  const bad = !net.online || net.serverDown;
  const [back, setBack] = useState(false);
  const [busy, setBusy] = useState(false);
  const wasBad = useRef(false);

  // Si el servidor no responde (pero hay internet), se vuelve a probar solo cada 15 s.
  useEffect(() => {
    if (!net.serverDown || !net.online) return;
    const id = setInterval(() => pingServer(), 15000);
    return () => clearInterval(id);
  }, [net.serverDown, net.online]);

  useEffect(() => {
    if (bad) {
      wasBad.current = true;
      setBack(false);
      return;
    }
    if (!wasBad.current) return;
    wasBad.current = false;
    setBack(true);
    const id = setTimeout(() => setBack(false), 2200);
    return () => clearTimeout(id);
  }, [bad]);

  if (!bad && !back) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + 6 }]}>
      <Animated.View entering={FadeInUp.duration(250)} exiting={FadeOutUp.duration(250)} style={[styles.pill, back && !bad && styles.ok]}>
        <Ionicons name={back && !bad ? "checkmark-circle" : !net.online ? "cloud-offline-outline" : "alert-circle-outline"} size={18} color={COLORS.white} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{back && !bad ? t("net.back") : !net.online ? t("net.offlineBanner") : t("net.serverBanner")}</Text>
          {bad && <Text style={styles.sub}>{!net.online ? t("net.offlineSub") : t("net.serverSub")}</Text>}
        </View>
        {bad && (
          <Pressable
            onPress={async () => {
              haptic.tap();
              setBusy(true);
              await retryNow().catch(() => undefined);
              await pingServer();
              setBusy(false);
            }}
            hitSlop={8}
            style={styles.btn}
          >
            {busy ? <ActivityIndicator size="small" color={COLORS.white} /> : <Text style={styles.btnText}>{t("net.retry")}</Text>}
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 12, right: 12, zIndex: 1000, elevation: 20 },
  pill: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: "#1F2937", shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  ok: { backgroundColor: COLORS.primary },
  title: { fontSize: 14, fontWeight: "700", color: COLORS.white },
  sub: { fontSize: 12, color: "rgba(255,255,255,0.8)", marginTop: 1 },
  btn: { paddingHorizontal: 12, height: 30, borderRadius: 15, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  btnText: { fontSize: 13, fontWeight: "700", color: COLORS.white },
});
