import { loadClubsOfLeague, loadLeagueStats, signingFrom } from "../liveData";
import { Ionicons } from "@expo/vector-icons";
import Flag from "../components/Flag";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import Crest from "../components/Crest";
import OfferCard from "../components/OfferCard";
import { Offer } from "../data";
import { tc } from "../i18n";
import {
  Club,
  League,
  clubsOf,
  leagueById,
  offersOfClub,
  offersOfLeague,
  signingsOfClub,
  signingsOfLeague,
} from "../orgs";
import { COLORS, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

type Props = {
  league?: League;
  club?: Club;
  offers: Offer[];
  appliedIds: string[];
  savedIds: string[];
  onOpenOffer: (o: Offer) => void;
  onApply: (id: string) => void;
  onToggleSave: (id: string) => void;
  onOpenLeague: (l: League) => void;
  onOpenClub: (c: Club) => void;
  onBack: () => void;
  live?: boolean; // con sesión real: trae los clubes de la liga del servidor
};

type Tab = "clubs" | "offers" | "signings" | "info";

// Página de una liga o de un club (como /pages/[slug] de la web): portada con sus
// colores, números y pestañas con clubes, ofertas, fichajes e información.
export default function OrgDetailScreen(props: Props) {
  const { league, club, offers, onBack } = props;
  const { t } = useTranslation();
  const isLeague = !!league;
  const [tab, setTab] = useState<Tab>(isLeague ? "clubs" : "offers");
  const [following, setFollowing] = useState(false);

  const clubLeague = club ? leagueById(club.leagueId) : undefined;
  const orgOffers = league ? offersOfLeague(league, offers) : club ? offersOfClub(club, offers) : [];
  const localSignings = league ? signingsOfLeague(league) : club ? signingsOfClub(club) : [];
  // Con sesión: los fichajes reales de esta liga o este club (no solo los últimos cargados).
  const [liveSignings, setLiveSignings] = useState<typeof localSignings | null>(null);
  useEffect(() => {
    if (!props.live || (!league && !club)) return;
    let alive = true;
    api
      .fetchSignings(league ? { window: "all", league: league.name } : { window: "all", q: club!.name })
      .then((r) => {
        if (!alive) return;
        const rows = league ? r.items : r.items.filter((x) => x.toClubName === club!.name || x.fromClubName === club!.name);
        setLiveSignings(rows.map(signingFrom));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [props.live, league, club]);
  const signings = liveSignings ?? localSignings;
  const [liveClubs, setLiveClubs] = useState<Club[] | null>(null);
  useEffect(() => {
    if (!props.live || !league) return;
    let alive = true;
    loadClubsOfLeague(league.id)
      .then((list) => alive && setLiveClubs(list))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [props.live, league]);
  const clubs = league ? (liveClubs ?? clubsOf(league.id)) : [];
  const name = league?.name ?? club?.name ?? "";
  const banner = league?.banner ?? club?.banner ?? null;
  // Datos de FutboLink de la liga (como la web): jugadores, edad promedio, ofertas abiertas.
  const [leagueStats, setLeagueStats] = useState<{ players: number; averageAge: number | null; openOffers: number } | null>(null);
  useEffect(() => {
    if (!props.live || !league) return;
    let alive = true;
    loadLeagueStats(league.id)
      .then((r) => alive && setLeagueStats(r))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [props.live, league]);

  const tabs: Tab[] = isLeague ? ["clubs", "offers", "signings"] : ["offers", "info", "signings"];
  const stats: [string, number | string][] = isLeague
    ? leagueStats
      ? [
          [t("hub.playersOnFl"), leagueStats.players],
          [t("hub.avgAge"), leagueStats.averageAge ? Math.round(leagueStats.averageAge) : "—"],
          [t("hub.openOffers"), leagueStats.openOffers],
        ]
      : [
          [t("hub.clubsShort"), clubs.length || league!.clubsCount],
          [t("hub.openOffers"), orgOffers.length],
          [t("hub.signings").toLowerCase(), signings.length],
        ]
    : [
        [t("hub.openOffers"), orgOffers.length],
        [t("hub.signings").toLowerCase(), signings.length],
        [t("hub.founded"), club!.founded],
      ];

  return (
    <View style={styles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Portada solo si la página tiene una cargada en la web */}
        {banner ? (
          <View style={styles.cover}>
            <Image source={{ uri: banner }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            <PressableScale onPress={onBack} style={styles.back} scaleTo={0.9}>
              <Ionicons name="chevron-back" size={22} color={COLORS.white} />
            </PressableScale>
          </View>
        ) : (
          <View style={styles.plainTop}>
            <PressableScale onPress={onBack} style={styles.backPlain} scaleTo={0.9}>
              <Ionicons name="chevron-back" size={24} color={COLORS.ink} />
            </PressableScale>
          </View>
        )}

        <View style={[styles.head, banner ? styles.headOverCover : null]}>
          <Animated.View entering={FadeInDown.springify().damping(15)} style={styles.logoWrap}>
            {isLeague && league?.logo ? (
              <Crest name={league.name} logo={league.logo} size={104} />
            ) : isLeague ? (
              <View style={styles.leagueLogo}>
                <Ionicons name="trophy-outline" size={38} color={COLORS.primaryDark} />
              </View>
            ) : (
              <Crest name={club!.name} logo={club!.logo} size={104} />
            )}
          </Animated.View>
          <Text style={styles.name}>{name}</Text>
          {isLeague ? (
            <Text style={styles.meta}>
              <Flag country={league!.country} size={14} /> {tc(league!.country)} · {league!.division} · {tc(league!.level)}
            </Text>
          ) : (
            <View style={styles.metaRow}>
              <Text style={styles.meta}>{club!.city}</Text>
              {clubLeague && (
                <PressableScale onPress={() => props.onOpenLeague(clubLeague)} style={styles.leagueChip} feel="select">
                  <Ionicons name="trophy" size={12} color={COLORS.primaryDark} />
                  <Text style={styles.leagueChipText}>
                    <Flag country={clubLeague.country} size={13} /> {clubLeague.name}
                  </Text>
                </PressableScale>
              )}
            </View>
          )}

          <View style={styles.stats}>
            {stats.map(([label, value]) => (
              <View key={label} style={styles.stat}>
                <Text style={styles.statValue}>{value}</Text>
                <Text style={styles.statLabel}>{label}</Text>
              </View>
            ))}
          </View>

          <Button
            title={following ? t("hub.following") : t("hub.follow")}
            icon={following ? "checkmark" : "add"}
            variant={following ? "outline" : "primary"}
            size="md"
            onPress={() => {
              if (!following) feedback.toggled();
              setFollowing((v) => !v);
            }}
            style={styles.follow}
          />
        </View>

        <View style={styles.tabs}>
          {tabs.map((k) => {
            const on = tab === k;
            return (
              <PressableScale
                key={k}
                feel="none"
                onPress={() => {
                  if (!on) haptic.select();
                  setTab(k);
                }}
                style={[styles.tab, on && styles.tabOn]}
              >
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{t("hub.tab_" + k)}</Text>
              </PressableScale>
            );
          })}
        </View>

        <Animated.View key={tab} entering={FadeIn.duration(220)} style={styles.body}>
          {tab === "clubs" &&
            (clubs.length ? (
              clubs.map((c) => (
                <PressableScale key={c.id} onPress={() => props.onOpenClub(c)} scaleTo={0.98} style={styles.row}>
                  <Crest name={c.name} logo={c.logo} size={42} />
                  <View style={styles.flex}>
                    <Text style={styles.rowTitle}>{c.name}</Text>
                    <Text style={styles.rowMeta}>{c.city}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
                </PressableScale>
              ))
            ) : (
              <Text style={styles.empty}>{t("hub.noClubs")}</Text>
            ))}

          {tab === "offers" &&
            (orgOffers.length ? (
              <View style={styles.gap}>
                {orgOffers.map((o) => (
                  <OfferCard
                    key={o.id}
                    offer={o}
                    applied={props.appliedIds.includes(o.id)}
                    saved={props.savedIds.includes(o.id)}
                    onOpen={() => props.onOpenOffer(o)}
                    onApply={() => props.onApply(o.id)}
                    onToggleSave={() => props.onToggleSave(o.id)}
                  />
                ))}
              </View>
            ) : (
              <Text style={styles.empty}>{t("hub.noOffers")}</Text>
            ))}

          {tab === "signings" &&
            (signings.length ? (
              signings.map((s) => (
                <View key={s.id} style={styles.row}>
                  <View style={styles.swap}>
                    <Ionicons name="swap-horizontal-outline" size={18} color={COLORS.primaryDark} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.rowTitle}>{s.playerName}</Text>
                    <Text style={styles.rowMeta} numberOfLines={1}>
                      {tc(s.position)} · {s.fromClub ?? t("hub.freeAgent")} → {s.toClub}
                    </Text>
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.empty}>{t("hub.noSignings")}</Text>
            ))}

          {tab === "info" && club && <Text style={styles.about}>{club.about}</Text>}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  plainTop: { height: 52, justifyContent: "center", paddingHorizontal: 8 },
  backPlain: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { paddingBottom: 40 },
  flex: { flex: 1, minWidth: 0 },
  cover: { height: 150, paddingTop: 10, paddingHorizontal: 14 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.onBrandLine, alignItems: "center", justifyContent: "center" },
  coverFlagWrap: { position: "absolute", right: 20, top: 46 },
  coverFlag: { fontSize: 48, opacity: 0.9 },
  head: { alignItems: "center", paddingHorizontal: 20 },
  headOverCover: { marginTop: -52 },
  logoWrap: {},
  leagueLogo: { width: 88, height: 88, borderRadius: 26, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 26, fontWeight: "700", color: COLORS.ink, marginTop: 12, textAlign: "center", letterSpacing: -0.6 },
  meta: { fontSize: 14, color: COLORS.muted, marginTop: 4, textAlign: "center" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  leagueChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primarySoft,
  },
  leagueChipText: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  stats: { flexDirection: "row", alignSelf: "stretch", marginTop: 18 },
  stat: { flex: 1, alignItems: "center" },
  statValue: { fontSize: 22, fontWeight: "700", color: COLORS.ink },
  statLabel: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  follow: { alignSelf: "stretch", marginTop: 16 },
  tabs: { flexDirection: "row", marginTop: 20, marginHorizontal: 20, backgroundColor: COLORS.surface, borderRadius: RADIUS.pill, padding: 4 },
  tab: { flex: 1, height: 38, borderRadius: RADIUS.pill, alignItems: "center", justifyContent: "center" },
  tabOn: { backgroundColor: COLORS.white, ...SHADOW.card },
  tabText: { fontSize: 14, fontWeight: "500", color: COLORS.muted },
  tabTextOn: { color: COLORS.ink, fontWeight: "600" },
  body: { padding: 20 },
  gap: { gap: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  rowTitle: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  rowMeta: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  swap: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  empty: { fontSize: 15, color: COLORS.muted, textAlign: "center", marginTop: 20 },
  about: { fontSize: 16, color: COLORS.ink, lineHeight: 24 },
});
