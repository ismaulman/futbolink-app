import { Ionicons } from "@expo/vector-icons";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import { COLORS, RADIUS, SHADOW } from "../theme";
import Text from "./AppText";

export type CelebrationData = { title: string; subtitle?: string; icon?: keyof typeof Ionicons.glyphMap };

type Props = { data: CelebrationData | null; onDone: () => void };

const DOTS = Array.from({ length: 12 }, (_, i) => i);
const DOT_COLORS = [COLORS.primary, COLORS.primaryBorder, COLORS.brand, COLORS.primaryDark];

// Partícula que sale del centro hacia afuera (efecto confeti).
function Burst({ i }: { i: number }) {
  const angle = (i / DOTS.length) * Math.PI * 2;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(120, withTiming(1, { duration: 700 }));
  }, [p]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - p.value,
    transform: [{ translateX: Math.cos(angle) * 78 * p.value }, { translateY: Math.sin(angle) * 78 * p.value }, { scale: 1 - 0.4 * p.value }],
  }));
  return <Animated.View style={[styles.dot, { backgroundColor: DOT_COLORS[i % DOT_COLORS.length] }, style]} />;
}

// Aviso de éxito a pantalla completa (por ejemplo al postularse): tilde que aparece
// con rebote y confeti; se cierra solo a los 2 segundos o con un toque.
export default function Celebration({ data, onDone }: Props) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!data) return;
    pulse.value = withSequence(withDelay(250, withSpring(1.12, { damping: 6 })), withSpring(1));
    const id = setTimeout(onDone, 2200);
    return () => clearTimeout(id);
  }, [data, onDone, pulse]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  if (!data) return null;
  return (
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(220)} style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onDone} />
      <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.card}>
        <View style={styles.burst}>
          {DOTS.map((i) => (
            <Burst key={i} i={i} />
          ))}
          <Animated.View style={[styles.check, ring]}>
            <Ionicons name={data.icon ?? "checkmark"} size={44} color={COLORS.white} />
          </Animated.View>
        </View>
        <Text style={styles.title}>{data.title}</Text>
        {!!data.subtitle && <Text style={styles.subtitle}>{data.subtitle}</Text>}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: COLORS.overlay,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
  },
  card: {
    width: "78%",
    maxWidth: 340,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    paddingVertical: 30,
    paddingHorizontal: 24,
    alignItems: "center",
    ...SHADOW.float,
  },
  burst: { width: 96, height: 96, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", width: 10, height: 10, borderRadius: 5 },
  check: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 22, fontWeight: "700", color: COLORS.ink, textAlign: "center", marginTop: 18, letterSpacing: -0.4 },
  subtitle: { fontSize: 15, color: COLORS.muted, textAlign: "center", marginTop: 6, lineHeight: 21 },
});
