// "Jugadores de tu liga y alrededores": dentro de cada puesto del staff que tiene club, los
// jugadores de esa posición en su liga, en la de arriba y en la de abajo. Disponibles primero.
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { NearbyLeague as Nearby } from "../api";
import { fromNearby, ShowPlayer } from "../recruit";
import { COLORS, RADIUS } from "../theme";
import PressableScale from "../ui/PressableScale";
import Text from "./AppText";
import { PlayerStrip } from "./RecruitBits";

type Props = {
  data: Nearby;
  onOpenPlayer: (p: ShowPlayer) => void;
  onUpgrade?: () => void;
};

export default function NearbyLeague({ data, onOpenPlayer, onUpgrade }: Props) {
  const { t } = useTranslation();
  const firstWith = data.groups.find((g) => g.relation === "same" && g.players.length > 0) ?? data.groups.find((g) => g.players.length > 0);
  const [sel, setSel] = useState<number>(firstWith?.level ?? data.league?.level ?? 0);
  useEffect(() => setSel(firstWith?.level ?? data.league?.level ?? 0), [data]);
  const group = data.groups.find((g) => g.level === sel) ?? data.groups[0];
  if (!group) return null;
  const name = (g: (typeof data.groups)[number]) =>
    g.leagues[0]?.name ?? (g.relation === "up" ? t("rh.levelUp") : g.relation === "down" ? t("rh.levelDown") : data.league?.name ?? "");
  const more = group.total - group.players.length;

  return (
    <View>
      <View style={styles.seg}>
        {data.groups.map((g) => {
          const on = g.level === group.level;
          const icon = g.relation === "up" ? "arrow-up" : g.relation === "down" ? "arrow-down" : "shield-outline";
          const label = g.relation === "up" ? t("rh.levelUp") : g.relation === "down" ? t("rh.levelDown") : t("rh.yourLeagueShort");
          return (
            <PressableScale key={g.level} onPress={() => setSel(g.level)} style={[styles.segItem, on && styles.segOn]} accessibilityLabel={`${label}: ${name(g)}`}>
              <Ionicons name={icon} size={13} color={on ? COLORS.white : COLORS.primaryDark} />
              <Text style={[styles.segText, on && styles.segTextOn]} numberOfLines={1}>
                {label}
              </Text>
              <Text style={[styles.count, on && styles.segTextOn]}>{g.total}</Text>
            </PressableScale>
          );
        })}
      </View>
      <Text style={styles.leagueName} numberOfLines={2}>
        {[name(group), ...group.leagues.slice(1, 3).map((l) => l.name)].join(" · ")}
        {group.leagues.length > 3 ? ` ${t("rh.andMore", { count: group.leagues.length - 3 })}` : ""}
      </Text>
      <PlayerStrip players={group.players.map(fromNearby)} onOpen={onOpenPlayer} empty={t("rh.nearbyNone", { league: name(group) })} />
      {data.limited && more > 0 && (
        <PressableScale onPress={onUpgrade} disabled={!onUpgrade} style={styles.limited}>
          <Ionicons name="lock-closed-outline" size={14} color={COLORS.primaryDark} />
          <Text style={styles.limitedText}>{t("rh.nearbyLimited", { count: more })}</Text>
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  seg: { flexDirection: "row", gap: 6, marginTop: 8 },
  segItem: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, height: 34, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, paddingHorizontal: 6 },
  segOn: { backgroundColor: COLORS.primary },
  segText: { fontSize: 13, fontWeight: "600", color: COLORS.ink, flexShrink: 1 },
  segTextOn: { color: COLORS.white },
  count: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark },
  leagueName: { fontSize: 13, color: COLORS.muted, marginTop: 8 },
  limited: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6, paddingVertical: 4 },
  limitedText: { flex: 1, fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
});
