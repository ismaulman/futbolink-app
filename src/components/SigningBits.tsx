import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useTranslation } from "react-i18next";
import type { LiveSigning, SigningType } from "../api";
import { COLORS } from "../theme";
import Text from "./AppText";
import Crest, { NoClubCrest } from "./Crest";
import Flag from "./Flag";

// Piezas compartidas de fichajes (pantalla Fichajes y Explorar), con el mismo dibujo que la web:
// tres flechas que se van poniendo más intensas hacia el club de destino.
const PALETTES: Record<SigningType, [string, string, string]> = {
  TRASPASO: ["#bbf7d0", "#4ade80", "#16a34a"],
  CESION: ["#cbd5e6", "#8aa0c4", "#3b4a63"],
  LIBRE: ["#dde1e6", "#86d9a4", "#16a34a"],
  BAJA: ["#e5e7eb", "#b3bac4", "#6b7280"],
};
const PATHS = ["m5 3 8 8-8 8", "m18 3 8 8-8 8", "m31 3 8 8-8 8"];

export function TransferArrows({ type, width = 40 }: { type: SigningType; width?: number }) {
  const colors = PALETTES[type] ?? PALETTES.TRASPASO;
  return (
    <Svg width={width} height={(width * 22) / 46} viewBox="0 0 46 22" fill="none">
      {PATHS.map((d, i) => (
        <Path key={d} d={d} stroke={colors[i]} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

export const TYPE_KEY: Record<SigningType, string> = {
  TRASPASO: "fich.typeTransfer",
  CESION: "fich.typeLoan",
  LIBRE: "fich.typeFree",
  BAJA: "fich.typeReleased",
};

// Etiqueta del tipo, neutra (sin colores fuertes).
export function TypeTag({ type }: { type: SigningType }) {
  const { t } = useTranslation();
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText}>{t(TYPE_KEY[type] ?? TYPE_KEY.TRASPASO)}</Text>
    </View>
  );
}

// Club de origen y de destino. Agente libre: sale de "sin club". Queda libre: va a "sin club".
export function sidesOf(s: LiveSigning) {
  const fromNone = s.type === "LIBRE" || !s.fromClubName;
  const toNone = s.type === "BAJA" || !s.toClubName;
  return {
    from: fromNone ? null : { name: s.fromClubName!, logo: s.fromLogo, league: s.fromLeague, country: s.fromCountry, leagueLogo: s.fromLeagueLogo },
    to: toNone ? null : { name: s.toClubName, logo: s.toLogo, league: s.toLeague, country: s.toCountry, leagueLogo: s.toLeagueLogo },
  };
}

type Side = ReturnType<typeof sidesOf>["from"];

function ClubSide({ side, size, strong }: { side: Side; size: number; strong?: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={styles.side}>
      {side ? <Crest name={side.name} logo={side.logo} size={size} /> : <NoClubCrest size={size} />}
      <Text style={[styles.sideName, strong && styles.sideStrong, size > 48 && { fontSize: 15 }]} numberOfLines={2}>
        {side ? side.name : t("fich.noClub")}
      </Text>
      {!!side && (!!side.league || !!side.country) && (
        <View style={styles.leagueRow}>
          {side.leagueLogo ? <Crest name={side.league ?? ""} logo={side.leagueLogo} size={14} /> : side.country ? <Flag country={side.country} size={12} /> : null}
          <Text style={styles.leagueText} numberOfLines={1}>
            {side.league || side.country}
          </Text>
        </View>
      )}
    </View>
  );
}

// Movimiento completo: club de origen → flechas → club de destino.
export function SigningMove({ s, big }: { s: LiveSigning; big?: boolean }) {
  const { from, to } = sidesOf(s);
  const size = big ? 60 : 44;
  return (
    <View style={styles.move}>
      <ClubSide side={from} size={size} />
      <View style={[styles.arrows, { height: size }]}>
        <TransferArrows type={s.type} width={big ? 56 : 40} />
      </View>
      <ClubSide side={to} size={size} strong />
    </View>
  );
}

// Versión chiquita en una línea: escudo → escudo (para listas compactas).
export function MiniMove({ s, size = 26 }: { s: LiveSigning; size?: number }) {
  const { from, to } = sidesOf(s);
  return (
    <View style={styles.mini}>
      {from ? <Crest name={from.name} logo={from.logo} size={size} /> : <NoClubCrest size={size} />}
      <TransferArrows type={s.type} width={24} />
      {to ? <Crest name={to.name} logo={to.logo} size={size} /> : <NoClubCrest size={size} />}
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  tagText: { fontSize: 11, fontWeight: "700", color: COLORS.muted },
  move: { flexDirection: "row", alignItems: "flex-start" },
  side: { flex: 1, alignItems: "center", gap: 6, minWidth: 0 },
  sideName: { fontSize: 13, fontWeight: "600", color: COLORS.muted, textAlign: "center" },
  sideStrong: { fontWeight: "700", color: COLORS.ink },
  leagueRow: { flexDirection: "row", alignItems: "center", gap: 4, maxWidth: "100%", marginTop: -2 },
  leagueText: { fontSize: 11, color: COLORS.subtle, flexShrink: 1 },
  arrows: { justifyContent: "center", paddingHorizontal: 4 },
  mini: { flexDirection: "row", alignItems: "center", gap: 6 },
});
