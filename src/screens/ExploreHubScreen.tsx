import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import Flag from "../components/Flag";
import { FlatList, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import Crest from "../components/Crest";
import Avatar from "../components/Avatar";
import * as api from "../api";
import { MiniMove } from "../components/SigningBits";
import { tc } from "../i18n";
import { CLUBS, Club, LEAGUES, League, leagueById } from "../orgs";
import { MOCK_PLAYERS, Offer, Player } from "../data";
import ForYouLeague from "../components/ForYouLeague";
import { leagueFrom } from "../liveData";
import { COLORS, FONT, RADIUS } from "../theme";
import PressableScale from "../ui/PressableScale";

export type ExploreSection = "leagues" | "clubs" | "signings" | "countries" | "news" | "tryouts" | "success" | "guides";

type Props = {
  live?: boolean;
  onOpenUser?: (id: string) => void;
  onOpenPlayer?: (p: Player) => void;
  onOpenSection: (s: ExploreSection) => void;
  onOpenLeague: (l: League) => void;
  onOpenClub: (c: Club) => void;
  onOpenOffer?: (o: Offer) => void;
  myLeague?: { id?: string; name: string; logo?: string | null } | null;
  onAddClub?: () => void;
};

const TILES: { key: ExploreSection; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "leagues", icon: "trophy-outline" },
  { key: "clubs", icon: "shield-outline" },
  { key: "signings", icon: "repeat-outline" },
  { key: "countries", icon: "earth-outline" },
  { key: "success", icon: "ribbon-outline" },
  { key: "news", icon: "newspaper-outline" },
  { key: "guides", icon: "book-outline" },
];

// Oro, plata y bronce para los 3 primeros; el resto en gris.
const RANK_COLORS: Record<number, string> = { 1: "#D4A017", 2: "#94A3B8", 3: "#C2703D" };

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

// Explorar: todo lo que no es una oferta, ordenado en un solo lugar (ligas, clubes,
// fichajes, países, pruebas y noticias), con buscador arriba.
export default function ExploreHubScreen({ live, onOpenUser, onOpenPlayer, onOpenSection, onOpenLeague, onOpenClub, onOpenOffer, myLeague, onAddClub }: Props) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  // Top 10 de jugadores más vistos de los últimos 7 días (en demo, jugadores de ejemplo).
  const [top, setTop] = useState<api.MostViewed[]>([]);
  useEffect(() => {
    if (!live) {
      setTop(
        [...MOCK_PLAYERS]
          .sort((a, b) => b.views - a.views)
          .slice(0, 10)
          .map((p, i) => ({ id: p.id, rank: i + 1, name: p.name, position: p.position, nationality: p.country, imgUrl: p.photo ?? null, age: p.age, views: Math.max(12, Math.round(p.views / 6)) })),
      );
      return;
    }
    let alive = true;
    api.fetchMostViewedWeek().then((r) => alive && setTop(r));
    return () => {
      alive = false;
    };
  }, [live]);
  const openTop = (m: api.MostViewed) => {
    const demo = !live ? MOCK_PLAYERS.find((p) => p.id === m.id) : undefined;
    if (demo) onOpenPlayer?.(demo);
    else onOpenUser?.(m.id);
  };

  // Últimos fichajes reales (los mismos de futbolink.net/fichajes).
  const [signings, setSignings] = useState<api.LiveSigning[] | null>(null);
  useEffect(() => {
    let alive = true;
    api
      .fetchSignings({ tab: "latest", page: 1 })
      .then((r) => alive && setSignings(r.items.slice(0, 4)))
      .catch(() => alive && setSignings([]));
    return () => {
      alive = false;
    };
  }, []);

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
                <View style={[styles.leagueIcon, { width: 36, height: 36 }]}>
                  <Ionicons name="trophy-outline" size={18} color={COLORS.ink} />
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
          {/* Lo suyo primero: su liga, la de arriba y la de abajo, búsquedas y fichajes de su liga */}
          {!!onOpenOffer && (
            <ForYouLeague
              live={!!live}
              league={myLeague ?? null}
              onOpenLeague={(l) => onOpenLeague(leagueFrom({ id: l.id, name: l.name }))}
              onOpenOffer={onOpenOffer}
              onOpenSignings={() => onOpenSection("signings")}
              onAddClub={onAddClub}
            />
          )}
          <View style={[styles.grid, { marginTop: 22 }]}>
            {TILES.map((tile) => (
              <PressableScale key={tile.key} onPress={() => onOpenSection(tile.key)} scaleTo={0.95} style={styles.tile}>
                <View style={styles.tileIcon}>
                  <Ionicons name={tile.icon} size={22} color={COLORS.ink} />
                </View>
                <Text style={styles.tileText} numberOfLines={2}>
                  {t("hub." + tile.key)}
                </Text>
              </PressableScale>
            ))}
          </View>

          {top.length > 0 && (
            <>
              <View style={styles.sectionHead}>
                <Text style={styles.section}>{t("hub.top10")}</Text>
                <Text style={styles.sectionSub}>{t("hub.top10Sub")}</Text>
              </View>
              <FlatList
                horizontal
                data={top}
                keyExtractor={(m) => m.id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.carousel}
                style={styles.carouselWrap}
                renderItem={({ item }) => (
                  <PressableScale onPress={() => openTop(item)} scaleTo={0.97} style={styles.topCard} accessibilityLabel={`${item.rank}. ${item.name}`}>
                    <View>
                      <Avatar name={item.name} uri={item.imgUrl ?? undefined} size={68} />
                      <View style={[styles.rank, RANK_COLORS[item.rank] && { backgroundColor: RANK_COLORS[item.rank] }]}>
                        <Text style={[styles.rankText, item.rank <= 3 && { color: COLORS.white }]}>{item.rank}</Text>
                      </View>
                    </View>
                    <Text style={styles.topName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <View style={styles.topMeta}>
                      {!!item.nationality && <Flag country={item.nationality} size={12} />}
                      <Text style={styles.topPos} numberOfLines={1}>
                        {tc(item.position)}
                      </Text>
                    </View>
                    <View style={styles.topViews}>
                      <Ionicons name="eye-outline" size={13} color={COLORS.muted} />
                      <Text style={styles.topViewsText}>{t("hub.top10Views", { count: item.views })}</Text>
                    </View>
                  </PressableScale>
                )}
              />
            </>
          )}

          {!!signings?.length && (
            <>
              <View style={styles.sectionRow}>
                <Text style={styles.section}>{t("hub.latestSignings")}</Text>
                <Text style={styles.link} onPress={() => onOpenSection("signings")}>
                  {t("hub.seeAll")}
                </Text>
              </View>
              <View style={styles.group}>
                {signings.map((s, i) => (
                  <PressableScale key={s.id} onPress={() => onOpenSection("signings")} scaleTo={0.99} style={[styles.signing, i > 0 && styles.divider]}>
                    <Avatar name={s.playerName} uri={s.playerImgUrl ?? undefined} size={42} />
                    <View style={styles.flex}>
                      <Text style={styles.resultTitle} numberOfLines={1}>
                        {s.playerName}
                      </Text>
                      <Text style={styles.resultMeta} numberOfLines={1}>
                        {[s.playerPosition ? tc(s.playerPosition) : "", s.type === "BAJA" ? t("fich.noClub") : s.toClubName].filter(Boolean).join(" · ")}
                      </Text>
                    </View>
                    <MiniMove s={s} size={26} />
                  </PressableScale>
                ))}
              </View>
            </>
          )}

          <View style={styles.sectionRow}>
            <Text style={styles.section}>{t("hub.leagues")}</Text>
            <Text style={styles.link} onPress={() => onOpenSection("leagues")}>
              {t("hub.seeAll")}
            </Text>
          </View>
          <FlatList
            horizontal
            data={LEAGUES.slice(0, 8)}
            keyExtractor={(l) => l.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carousel}
            style={styles.carouselWrap}
            renderItem={({ item }) => (
              <PressableScale onPress={() => onOpenLeague(item)} scaleTo={0.97} style={styles.leagueCard}>
                {item.logo ? (
                  <Crest name={item.name} logo={item.logo} size={44} />
                ) : (
                  <View style={styles.leagueIcon}>
                    <Ionicons name="trophy-outline" size={20} color={COLORS.ink} />
                  </View>
                )}
                <Text style={styles.leagueName} numberOfLines={1}>
                  {item.name}
                </Text>
                <View style={styles.leagueMetaRow}>
                  <Flag country={item.country} size={12} />
                  <Text style={styles.leagueMeta} numberOfLines={1}>
                    {item.division}
                  </Text>
                </View>
              </PressableScale>
            )}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40 },
  flex: { flex: 1, minWidth: 0 },
  h1: { fontSize: 28, fontWeight: "800", color: COLORS.ink, letterSpacing: -0.6 },
  search: {
    marginTop: 14,
    height: 46,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
  },
  searchInput: { flex: 1, fontSize: 16, color: COLORS.ink, fontFamily: FONT.regular },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 18, marginTop: 22 },
  tile: { width: "25%", alignItems: "center", gap: 8 },
  tileIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  tileText: { fontSize: 12, fontWeight: "600", color: COLORS.ink, textAlign: "center", paddingHorizontal: 2 },
  sectionHead: { marginTop: 30, marginBottom: 12, gap: 2 },
  sectionSub: { fontSize: 13, color: COLORS.muted },
  topCard: { width: 136, paddingVertical: 16, paddingHorizontal: 10, alignItems: "center", gap: 6, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  rank: { position: "absolute", right: -4, bottom: -2, minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 6, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.surface, borderWidth: 2, borderColor: COLORS.white },
  rankText: { fontSize: 12, fontWeight: "800", color: COLORS.ink },
  topName: { fontSize: 14, fontWeight: "700", color: COLORS.ink, marginTop: 4, maxWidth: 116 },
  topMeta: { flexDirection: "row", alignItems: "center", gap: 4, maxWidth: 116, marginTop: -2 },
  topPos: { fontSize: 12, color: COLORS.muted, flexShrink: 1 },
  topViews: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  topViewsText: { fontSize: 12, fontWeight: "600", color: COLORS.muted },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 30, marginBottom: 12 },
  section: { fontSize: 19, fontWeight: "800", color: COLORS.ink, letterSpacing: -0.4 },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  group: { borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, overflow: "hidden" },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  signing: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  carousel: { gap: 10, paddingVertical: 2, paddingRight: 20 },
  carouselWrap: { marginHorizontal: -20, paddingHorizontal: 20 },
  leagueCard: { width: 140, padding: 14, gap: 8, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  leagueIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  leagueName: { fontSize: 15, fontWeight: "700", color: COLORS.ink, marginTop: 2 },
  leagueMetaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: -4 },
  leagueMeta: { fontSize: 12, color: COLORS.muted, flexShrink: 1 },
  result: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  resultTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  resultMeta: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  empty: { fontSize: 15, color: COLORS.muted, textAlign: "center", marginTop: 30 },
});
