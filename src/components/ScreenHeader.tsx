import { ReactNode } from "react";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";
import { COLORS } from "../theme";
import PressableScale from "../ui/PressableScale";
import Text from "./AppText";

type Props = { title: string; onBack?: () => void; right?: ReactNode };

// Cabecera de pantallas secundarias: botón atrás redondo + título centrado (estilo iOS).
export default function ScreenHeader({ title, onBack, right }: Props) {
  return (
    <View style={styles.bar}>
      {onBack ? (
        <PressableScale onPress={onBack} style={styles.back} hitSlop={8} scaleTo={0.9} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={22} color={COLORS.ink} />
        </PressableScale>
      ) : (
        <View style={styles.spacer} />
      )}
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    height: 54,
    backgroundColor: COLORS.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  back: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { flex: 1, fontSize: 17, fontWeight: "600", color: COLORS.ink, textAlign: "center" },
  right: { minWidth: 38, alignItems: "flex-end" },
  spacer: { width: 38 },
});
