import { Ionicons } from "@expo/vector-icons";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeOutDown, SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, RADIUS, SHADOW } from "../theme";
import Text from "./AppText";

export type CelebrationData = { title: string; subtitle?: string; icon?: keyof typeof Ionicons.glyphMap };

type Props = { data: CelebrationData | null; onDone: () => void };

// Aviso de confirmación sobrio (estilo LinkedIn): sube desde abajo, encima de la barra
// de pestañas, y se va solo a los 3 segundos. Se cierra también con un toque.
export default function Celebration({ data, onDone }: Props) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!data) return;
    const id = setTimeout(onDone, 3000);
    return () => clearTimeout(id);
  }, [data, onDone]);

  if (!data) return null;
  return (
    <Animated.View
      entering={SlideInDown.springify().damping(20).stiffness(220)}
      exiting={FadeOutDown.duration(200)}
      style={[styles.wrap, { bottom: Math.max(insets.bottom, 8) + 64 }]}
      pointerEvents="box-none"
    >
      <Pressable onPress={onDone} style={styles.toast} accessibilityRole="alert">
        <View style={styles.icon}>
          <Ionicons name={data.icon ?? "checkmark"} size={16} color={COLORS.white} />
        </View>
        <View style={styles.body}>
          <Text style={styles.title}>{data.title}</Text>
          {!!data.subtitle && (
            <Text style={styles.subtitle} numberOfLines={2}>
              {data.subtitle}
            </Text>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16, zIndex: 100 },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.ink,
    ...SHADOW.float,
  },
  icon: { width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  body: { flex: 1 },
  title: { fontSize: 15, fontWeight: "600", color: COLORS.white },
  subtitle: { fontSize: 13, color: COLORS.subtle, marginTop: 2 },
});
