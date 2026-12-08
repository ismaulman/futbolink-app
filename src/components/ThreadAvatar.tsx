import { Image, StyleSheet, View } from "react-native";
import { COLORS } from "../theme";
import Avatar from "./Avatar";

// Foto de la otra parte; si es FutboLink, el logo oficial.
export default function ThreadAvatar({ name, uri, platform, size = 46 }: { name: string; uri?: string | null; platform?: boolean; size?: number }) {
  if (platform) {
    return (
      <View style={[styles.brand, { width: size, height: size, borderRadius: size / 2 }]}>
        <Image source={require("../../assets/futbolink-logo.png")} style={{ width: size * 0.5, height: size * 0.55 }} resizeMode="contain" />
      </View>
    );
  }
  return <Avatar name={name} uri={uri ?? undefined} size={size} />;
}

const styles = StyleSheet.create({
  brand: { backgroundColor: COLORS.white, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
});
