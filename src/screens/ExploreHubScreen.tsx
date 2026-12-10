import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import Flag from "../components/Flag";
import { FlatList, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import Crest from "../components/Crest";
import Avatar from "../components/Avatar";
import { MOCK_SIGNINGS } from "../explore";
import { tc } from "../i18n";
import { CLUBS, Club, LEAGUES, League, leagueById } from "../orgs";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import PressableScale from "../ui/PressableScale";

export type ExploreSection = "leagues" | "clubs" | "signings" | "countries" | "news" | "tryouts" | "success" | "guides";

type Props = {
  onOpenSection: (s: ExploreSection) => void;
  onOpenLeague: (l: League) => void;
  onOpenClub: (c: Club) => void;
};

const TILES: { key: ExploreSection; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "leagues", icon: "trophy-outline" },
  { key: "clubs", icon: "shield-outline" },
  { key: "signings", icon: "swap-horizontal-outline" },
  { key: "countries", icon: "earth-outline" },
  { key: "success", icon: "star-outline" },
  { key: "news", icon: "newspaper-outline" },
  { key: "guides", icon: "book-outline" },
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
              {l.logo ? (
                <Crest name={l.name} logo={l.logo} size={36} />
              ) : (
                <View style={styles.tileIcon}>
                  <Ionicons name="trophy-outline" size={18} color={COLORS.primaryDark} />
                </View>
              )}
              <View style={styles.flex}>
                <Text style={styles.resultTitle}>{l.name}</Text>
                <Text style={styles.resultMeta}>
                  <Flag country={l.country} size={12} /> {tc(l.country)} · {l.division}
                </Text>
              </View>
            </PressableScale>
          ))}
          {results.clubs.map((c) => (
            <PressableScale key={c.id} onPress={() => onOpenClub(c)} style={styles.result} scaleTo={0.98}>
              <Crest name={c.name} logo={c.logo} size={36} />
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
                <PressableScale onPress={() => onOpenSection(tile.key)} scaleTo={0.96} style={styles.tile}>
                  <View style={styles.tileIcon}>
                    <Ionicons name={tile.icon} size={20} color={COLORS.primaryDark} />
                  </View>
                  <Text style={styles.tileText}>{t("hub." + tile.key)}</Text>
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
            style={styles.carouselWrap}
            renderItem={({ item }) => (
              <PressableScale onPress={() => onOpenLeague(item)} scaleTo={0.96} style={styles.leagueCard}>
                <View style={styles.leagueTop}>
                  {item.logo ? (
                    <Crest name={item.name} logo={item.logo} size={36} />
                  ) : (
                    <View style={styles.tileIcon}>
                      <Ionicons name="trophy-outline" size={18} color={COLORS.primaryDark} />
                    </View>
                  )}
                  <Flag country={item.country} size={26} />
                </View>
                <Text style={styles.leagueName}>{item.name}</Text>
                <Text style={styles.leagueMeta}>{item.division}</Text>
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
              <Avatar name={s.playerName} uri={s.playerImg ?? undefined} size={40} />
              <View style={styles.flex}>
                <Text style={styles.resultTitle}>{s.playerName}</Text>
                <Text style={styles.resultMeta} numberOfLines={1}>
                  {tc(s.position)} · <Flag country={s.toCountry} size={12} /> {s.toClub}
                </Text>
              </View>
              <Crest name={s.toClub} logo={s.toLogo} size={34} />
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
  tile: {
    height: 96,
    borderRadius: RADIUS.md,
    padding: 14,
    justifyContent: "space-between",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW.card,
  },
  tileIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  tileText: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 28, marginBottom: 10 },
  section: { fontSize: 20, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.4 },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  carousel: { gap: 10, paddingVertical: 2 },
  carouselWrap: { marginHorizontal: -20, paddingHorizontal: 20 },
  leagueCard: {
    width: 150,
    height: 124,
    borderRadius: RADIUS.md,
    padding: 14,
    justifyContent: "space-between",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  leagueTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  leagueFlag: { fontSize: 20 },
  leagueName: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  leagueMeta: { fontSize: 12, color: COLORS.muted, marginTop: -6 },
  signing: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  result: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  resultTitle: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  resultMeta: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  empty: { fontSize: 15, color: COLORS.muted, textAlign: "center", marginTop: 30 },
});
