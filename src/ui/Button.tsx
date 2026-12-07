import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, ReactNode } from "react";
import { ActivityIndicator, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Text from "../components/AppText";
import { COLORS, RADIUS } from "../theme";
import PressableScale from "./PressableScale";

type Variant = "primary" | "dark" | "outline" | "soft" | "ghost";

type Props = {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  icon?: ComponentProps<typeof Ionicons>["name"];
  // Ícono propio (por ejemplo el logo de Google a color).
  leading?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  size?: "md" | "lg";
  style?: StyleProp<ViewStyle>;
};

const BG: Record<Variant, string> = {
  primary: COLORS.primary,
  dark: COLORS.black,
  outline: COLORS.white,
  soft: COLORS.primarySoft,
  ghost: "transparent",
};
const FG: Record<Variant, string> = {
  primary: COLORS.white,
  dark: COLORS.white,
  outline: COLORS.ink,
  soft: COLORS.primaryDark,
  ghost: COLORS.primaryDark,
};

// Botón redondeado (píldora) con animación al tocar y vibración.
export default function Button({ title, onPress, variant = "primary", icon, leading, loading, disabled, size = "lg", style }: Props) {
  const fg = FG[variant];
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      feel={variant === "primary" || variant === "dark" ? "press" : "tap"}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={[
        styles.base,
        size === "md" && styles.md,
        { backgroundColor: BG[variant] },
        variant === "outline" && styles.outline,
        (disabled || loading) && styles.off,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {leading}
          {icon && <Ionicons name={icon} size={size === "md" ? 17 : 19} color={fg} />}
          <Text style={[styles.text, size === "md" && styles.textMd, { color: fg }]}>{title}</Text>
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 54,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 22,
  },
  md: { height: 44, paddingHorizontal: 18 },
  outline: { borderWidth: 1.5, borderColor: COLORS.border },
  off: { opacity: 0.45 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  text: { fontSize: 16, fontWeight: "600" },
  textMd: { fontSize: 15 },
});
