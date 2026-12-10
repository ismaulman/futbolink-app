import { Ionicons } from "@expo/vector-icons";
import * as Updates from "expo-updates";
import { useEffect, useState } from "react";
import { AppState, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { COLORS } from "../theme";
import { haptic } from "../ui/feedback";
import Text from "./AppText";

// Actualizaciones sin pasar por la tienda (EAS Update). La app se baja sola la versión nueva y
// ofrece "Actualizar" (reinicia en un segundo). En Expo Go y en desarrollo no hace nada.
export default function UpdateBanner() {
  if (!Updates.isEnabled) return null;
  return <Inner />;
}

function Inner() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { isUpdatePending } = Updates.useUpdates();
  const [hidden, setHidden] = useState(false);

  // Además de al abrir, revisa al volver a la app (si estuvo en segundo plano).
  useEffect(() => {
    const check = () =>
      Updates.checkForUpdateAsync()
        .then((r) => (r.isAvailable ? Updates.fetchUpdateAsync() : null))
        .catch(() => undefined);
    const sub = AppState.addEventListener("change", (s) => s === "active" && check());
    return () => sub.remove();
  }, []);

  if (!isUpdatePending || hidden) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + 76 }]}>
      <Animated.View entering={FadeInDown.duration(260)} exiting={FadeOutDown} style={styles.pill}>
        <Ionicons name="sparkles" size={18} color={COLORS.white} />
        <Text style={styles.title}>{t("upd.ready")}</Text>
        <Pressable onPress={() => setHidden(true)} hitSlop={8}>
          <Text style={styles.later}>{t("upd.later")}</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            haptic.tap();
            Updates.reloadAsync().catch(() => undefined);
          }}
          style={styles.btn}
        >
          <Text style={styles.btnText}>{t("upd.now")}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 12, right: 12, zIndex: 999, elevation: 19 },
  pill: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: COLORS.ink, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  title: { flex: 1, fontSize: 14, fontWeight: "700", color: COLORS.white },
  later: { fontSize: 13, color: "rgba(255,255,255,0.7)" },
  btn: { paddingHorizontal: 12, height: 30, borderRadius: 15, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  btnText: { fontSize: 13, fontWeight: "700", color: COLORS.white },
});
