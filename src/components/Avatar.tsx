import { Image, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { COLORS } from "../theme";
import Text from "./AppText";

type Props = { name: string; uri?: string; size?: number; ring?: boolean; style?: StyleProp<ViewStyle> };

export const initialsOf = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

// Foto de perfil redonda; si no hay foto, las iniciales sobre verde suave.
export default function Avatar({ name, uri, size = 40, ring, style }: Props) {
  const box = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.base, box, ring && styles.ring, style]}>
      {uri ? (
        <Image source={{ uri }} style={box} />
      ) : (
        <Text style={[styles.text, { fontSize: size * 0.38 }]}>{initialsOf(name)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  ring: { borderWidth: 3, borderColor: COLORS.white },
  text: { fontWeight: "600", color: COLORS.primaryDark },
});
