import { LinearGradient } from "expo-linear-gradient";
import { Image, StyleSheet, View } from "react-native";
import { logoOf } from "../realData";
import { clubByName, crestInitials } from "../orgs";
import Text from "./AppText";

// Colores de respaldo cuando el club no tiene página (siempre el mismo para el mismo nombre).
const FALLBACK: [string, string][] = [
  ["#0f766e", "#ccfbf1"],
  ["#1d4ed8", "#dbeafe"],
  ["#7c3aed", "#ede9fe"],
  ["#b45309", "#fef3c7"],
  ["#be123c", "#ffe4e6"],
  ["#15803d", "#dcfce7"],
];
// Un poco más oscuro, para el degradado.
function shade(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.round(v * 0.72));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("")}`;
}
const hash = (s: string) => s.split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

type Props = { name: string; size?: number; colors?: [string, string]; rounded?: boolean };

// Escudo del club: hasta tener los logos reales, un escudo con sus colores e iniciales.
export default function Crest({ name, size = 44, colors, rounded }: Props) {
  const logo = logoOf(name);
  if (logo) {
    return (
      <View style={[styles.logoBox, { width: size, height: size, borderRadius: rounded ? size / 2 : size * 0.3 }]}>
        <Image source={{ uri: logo }} style={{ width: size * 0.82, height: size * 0.82 }} resizeMode="contain" />
      </View>
    );
  }
  const c = colors ?? clubByName(name)?.colors ?? FALLBACK[hash(name) % FALLBACK.length];
  const radius = rounded ? size / 2 : size * 0.3;
  return (
    <LinearGradient colors={[c[0], shade(c[0])]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.box, { width: size, height: size, borderRadius: radius }]}>
      <View style={[styles.stripe, { backgroundColor: c[1], width: size * 0.18 }]} />
      <Text style={[styles.text, { fontSize: size * 0.36, color: c[1] }]}>
        {crestInitials(name).toUpperCase()}
      </Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  logoBox: { alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff", borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(0,0,0,0.08)" },
  stripe: { position: "absolute", right: "18%", top: 0, bottom: 0, opacity: 0.25 },
  text: { fontWeight: "700", letterSpacing: -0.5 },
});
