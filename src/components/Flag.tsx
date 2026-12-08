import { Image, StyleSheet, View } from "react-native";
import { countryCode } from "../flags";

// Bandera redonda como en la web (renderCountryFlag): imagen de flagcdn, no emoji.
export default function Flag({ country, size = 16 }: { country?: string | null; size?: number }) {
  const code = countryCode(country);
  if (!code) return null;
  return (
    <View style={[styles.wrap, { width: size, height: size, borderRadius: size / 2 }]}>
      <Image source={{ uri: `https://flagcdn.com/w80/${code.toLowerCase()}.png` }} style={styles.img} resizeMode="cover" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: "hidden", borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(0,0,0,0.08)", backgroundColor: "#eee" },
  img: { width: "100%", height: "100%" },
});
