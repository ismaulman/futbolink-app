import { useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { FontAwesome5 } from "@expo/vector-icons";
import { Image, StyleSheet, View } from "react-native";
import { LEAGUES, clubByName, crestInitials } from "../orgs";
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

type Props = { name: string; size?: number; colors?: [string, string]; rounded?: boolean; logo?: string | null };

// Escudo del club: hasta tener los logos reales, un escudo con sus colores e iniciales.
// Imagen de "sin club / agente libre": la misma que usa la web (sinclub.png).
export const NO_CLUB_IMG = require("../../assets/sinclub.png");
export const isNoClub = (name?: string | null) => !name?.trim() || /^(sin club|sin equipo|free agent|agente libre|libre|senza squadra|svincolato|sem clube|none|-|—)$/i.test(name.trim());

export function NoClubCrest({ size = 44 }: { size?: number }) {
  return <Image source={NO_CLUB_IMG} style={{ width: size, height: size }} resizeMode="contain" />;
}

export function GenericCrest({ size = 44 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <FontAwesome5 name="shield-alt" size={Math.round(size * 0.5)} color="#9ca3af" />
    </View>
  );
}

export default function Crest({ name, size = 44, colors, rounded, logo }: Props) {
  const [broken, setBroken] = useState(false);
  if (isNoClub(name) && !logo) return <NoClubCrest size={size} />;
  // Si el club o la liga tienen logo cargado en la web, se usa ese.
  logo = logo ?? clubByName(name)?.logo ?? LEAGUES.find((l) => l.name === name)?.logo ?? null;
  if (logo && !broken) {
    return (
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <Image source={{ uri: logo }} style={{ width: size, height: size }} resizeMode="contain" onError={() => setBroken(true)} />
      </View>
    );
  }
  // Club sin logo (no está en la base): el escudo genérico gris de la web, solo, sin recuadro.
  // Los clubes de ejemplo del modo demo traen sus colores y siguen con su escudo de colores.
  const demoColors = colors ?? clubByName(name)?.colors;
  if (!demoColors) return <GenericCrest size={size} />;
  const c = demoColors ?? FALLBACK[hash(name) % FALLBACK.length];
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
  logoBox: { alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff", borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(0,0,0,0.1)", overflow: "hidden" },
  box: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  stripe: { position: "absolute", right: "18%", top: 0, bottom: 0, opacity: 0.25 },
  text: { fontWeight: "700", letterSpacing: -0.5 },
});
