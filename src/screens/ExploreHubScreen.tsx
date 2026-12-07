import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useMemo, useState } from "react";
import { FlatList, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import Crest from "../components/Crest";
import { MOCK_SIGNINGS } from "../explore";
import { tc } from "../i18n";
import { CLUBS, Club, LEAGUES, League, leagueById } from "../orgs";
import { ACCENTS, COLORS, FONT, RADIUS, SHADOW } from "../theme";
import PressableScale from "../ui/PressableScale";

export type ExploreSection = "leagues" | "clubs" | "signings" | "countries" | "news" | "tryouts" | "success";

type Props = {
  onOpenSection: (s: ExploreSection) => void;
  onOpenLeague: (l: League) => void;
  onOpenClub: (c: Club) => void;
};

const TILES: { key: ExploreSection; icon: keyof typeof Ionicons.glyphMap; colors: [string, string] }[] = [
  { key: "leagues", icon: "trophy", colors: ACCENTS.green },
  { key: "clubs", icon: "shield-half", colors: ACCENTS.blue },
  { key: "signings", icon: "swap-horizontal", colors: ACCENTS.violet },
  { key: "countries", icon: "earth", colors: ACCENTS.cyan },
  { key: "tryouts", icon: "flag", colors: ACCENTS.orange },
  { key: "news", icon: "newspaper", colors: ACCENTS.slate },
];

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

// Explorar: todo lo que no es una oferta, ordenado en un solo lugar (ligas, clubes,
// fichajes, países, pruebas y noticias), con buscador arriba.
export default function ExploreHubScreen({ onOpenSection, onOpenLeague, onOpenClub }: Props) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");

  const results = useMemo(() => {
    if (!q.trim()) return null;
    const n = norm(q);
    return {
      leagues: LEAGUES.filter((l) => norm(l.name).includes(n) || norm(l.country).includes(n)),
      clubs: CLUBS.filter((c) => norm(c.name).includes(n) || norm(c.city).includes(n)),
    };
  }, [q]);

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <Text style={styles.h1}>{t("hub.title")}</Text>
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={COLORS.subtle} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t("hub.search")}
          placeholderTextColor={COLORS.subtle}
          style={styles.searchInput}
          autoCorrect={false}
        />
      </View>

      {results ? (
        <View>
          {results.leagues.map((l) => (
            <PressableScale key={l.id} onPress={() => onOpenLeague(l)} style={styles.result} scaleTo={0.98}>
              <View style={[styles.leagueDot, { backgroundColor: l.color }]}>
                <Ionicons name="trophy" size={16} color={COLORS.white} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.resultTitle}>{l.name}</Text>
                <Text style={styles.resultMeta}>
                  {l.flag} {tc(l.country)} · {l.division}
                </Text>
              </View>
            </PressableScale>
          ))}
          {results.clubs.map((c) => (
            <PressableScale key={c.id} onPress={() => onOpenClub(c)} style={styles.result} scaleTo={0.98}>
              <Crest name={c.name} size={36} />
              <View style={styles.flex}>
                <Text style={styles.resultTitle}>{c.name}</Text>
                <Text style={styles.resultMeta}>
                  {c.city} · {leagueById(c.leagueId)?.name}
                </Text>
              </View>
            </PressableScale>
          ))}
          {results.leagues.length + results.clubs.length === 0 && <Text style={styles.empty}>{t("hub.noResults")}</Text>}
        </View>
      ) : (
        <>
          <View style={styles.grid}>
            {TILES.map((tile, i) => (
              <Animated.View key={tile.key} entering={FadeInDown.delay(40 * i).duration(350)} style={styles.tileWrap}>
                <PressableScale onPress={() => onOpenSection(tile.key)} scaleTo={0.95}>
                  <LinearGradient colors={tile.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tile}>
                    <Ionicons name={tile.icon} size={26} color={COLORS.white} />
                    <Text style={styles.tileText}>{t("hub." + tile.key)}</Text>
                  </LinearGradient>
                </PressableScale>
              </Animated.View>
            ))}
          </View>

          <View style={styles.sectionRow}>
            <Text style={styles.section}>{t("hub.leagues")}</Text>
            <Text style={styles.link} onPress={() => onOpenSection("leagues")}>
              {t("hub.seeAll")}
            </Text>
          </View>
          <FlatList
            horizontal
            data={LEAGUES.slice(0, 6)}
            keyExtractor={(l) => l.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carousel}
            renderItem={({ item }) => (
              <PressableScale onPress={() => onOpenLeague(item)} scaleTo={0.96}>
                <LinearGradient colors={[item.color, COLORS.ink]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1.4 }} style={styles.leagueCard}>
                  <Text style={styles.leagueFlag}>{item.flag}</Text>
                  <Text style={styles.leagueName}>{item.name}</Text>
                  <Text style={styles.leagueMeta}>{item.division}</Text>
                </LinearGradient>
              </PressableScale>
            )}
          />

          <View style={styles.sectionRow}>
            <Text style={styles.section}>{t("hub.signings")}</Text>
            <Text style={styles.link} onPress={() => onOpenSection("signings")}>
              {t("hub.seeAll")}
            </Text>
          </View>
          {MOCK_SIGNINGS.slice(0, 3).map((s) => (
            <View key={s.id} style={styles.signing}>
              <Crest name={s.toClub} size={40} />
              <View style={styles.flex}>
                <Text style={styles.resultTitle}>{s.playerName}</Text>
                <Text style={styles.resultMeta} numberOfLines={1}>
                  {tc(s.position)} · {s.flag} {s.toClub}
                </Text>
              </View>
              <Ionicons name="arrow-forward-circle" size={22} color={COLORS.primary} />
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40 },
  flex: { flex: 1, minWidth: 0 },
  h1: { fontSize: 30, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.8 },
  search: {
    marginTop: 14,
    height: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
  },
  searchInput: { flex: 1, fontSize: 16, color: COLORS.ink, fontFamily: FONT.regular },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 18 },
  tileWrap: { width: "48%", flexGrow: 1 },
  tile: { height: 104, borderRadius: RADIUS.md, padding: 16, justifyContent: "space-between", ...SHADOW.card },
  tileText: { fontSize: 17, fontWeight: "700", color: COLORS.white },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 28, marginBottom: 10 },
  section: { fontSize: 20, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.4 },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  carousel: { gap: 10 },
  leagueCard: { width: 150, height: 120, borderRadius: RADIUS.md, padding: 14, justifyContent: "flex-end" },
  leagueFlag: { position: "absolute", top: 12, left: 14, fontSize: 22 },
  leagueName: { fontSize: 17, fontWeight: "700", color: COLORS.white },
  leagueMeta: { fontSize: 12, color: COLORS.primaryBorder, marginTop: 2 },
  signing: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  result: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  resultTitle: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  resultMeta: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  leagueDot: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  empty: { fontSize: 15, color: COLORS.muted, textAlign: "center", marginTop: 30 },
});
