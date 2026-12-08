import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import Flag from "../components/Flag";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import Crest from "../components/Crest";
import ScreenHeader from "../components/ScreenHeader";
import { tc } from "../i18n";
import { CLUBS, Club, LEAGUES, League, leagueById } from "../orgs";
import { COLORS, RADIUS, SHADOW } from "../theme";
import Chips from "../ui/Chips";
import PressableScale from "../ui/PressableScale";

type Props = {
  mode: "leagues" | "clubs";
  onOpenLeague: (l: League) => void;
  onOpenClub: (c: Club) => void;
  onBack: () => void;
};

// Listado de ligas (ordenadas por país y división) o de clubes, con filtro por país.
export default function LeaguesScreen({ mode, onOpenLeague, onOpenClub, onBack }: Props) {
  const { t } = useTranslation();
  const [country, setCountry] = useState("");
  const countries = useMemo(() => Array.from(new Set(LEAGUES.map((l) => l.country))), []);

  const leagues = LEAGUES.filter((l) => !country || l.country === country);
  const clubs = CLUBS.filter((c) => !country || leagueById(c.leagueId)?.country === country);

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t(mode === "leagues" ? "hub.leagues" : "hub.clubs")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          <Chips
            options={[{ value: "", label: t("common.all") }, ...countries.map((c) => ({ value: c, label: tc(c) }))]}
            value={country}
            onChange={setCountry}
          />
        </ScrollView>

        {mode === "leagues"
          ? leagues.map((l, i) => (
              <Animated.View key={l.id} entering={FadeInDown.delay(30 * i).duration(300)}>
                <PressableScale onPress={() => onOpenLeague(l)} scaleTo={0.98} style={styles.card}>
                  <View style={styles.leagueIcon}>
                    <Ionicons name="trophy-outline" size={22} color={COLORS.primaryDark} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.title}>{l.name}</Text>
                    <Text style={styles.meta}>
                      <Flag country={l.country} size={12} /> {tc(l.country)} · {l.division}
                    </Text>
                  </View>
                  <View style={styles.count}>
                    <Text style={styles.countValue}>{l.clubsCount}</Text>
                    <Text style={styles.countLabel}>{t("hub.clubsShort")}</Text>
                  </View>
                </PressableScale>
              </Animated.View>
            ))
          : clubs.map((c, i) => (
              <Animated.View key={c.id} entering={FadeInDown.delay(30 * i).duration(300)}>
                <PressableScale onPress={() => onOpenClub(c)} scaleTo={0.98} style={styles.card}>
                  <Crest name={c.name} size={48} />
                  <View style={styles.flex}>
                    <Text style={styles.title}>{c.name}</Text>
                    <Text style={styles.meta}>
                      <Flag country={leagueById(c.leagueId)?.country ?? c.country} size={12} /> {c.city} · {leagueById(c.leagueId)?.name}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
                </PressableScale>
              </Animated.View>
            ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingTop: 12, paddingBottom: 40 },
  flex: { flex: 1, minWidth: 0 },
  filters: { paddingBottom: 14 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    marginBottom: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW.card,
  },
  leagueIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  meta: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  count: { alignItems: "center" },
  countValue: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  countLabel: { fontSize: 11, color: COLORS.muted },
});
