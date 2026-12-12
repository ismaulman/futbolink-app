import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import ReputationBadge from "../components/ReputationBadge";
import OffersMap from "../components/OffersMap";
import PressableScale from "../ui/PressableScale";
import { haptic } from "../ui/feedback";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ChipGroup from "../components/ChipGroup";
import OfferCard from "../components/OfferCard";
import AlertsCard from "../components/AlertsCard";
import { Offer, POSITIONS, Profile, STAFF_ROLES, User } from "../data";
import { forYou, ForYouItem, JobAlert, PUESTO_TO_ROLE, Reason, residenceCountry } from "../forYou";
import Flag from "../components/Flag";
import Crest from "../components/Crest";
import * as api from "../api";
import { tc } from "../i18n";
import { COLORS, RADIUS, SHADOW } from "../theme";

type View_ = "forYou" | "offers" | "saved";
type Sort = "newest" | "oldest";

const VIEWS: { key: View_; label: string }[] = [
  { key: "forYou", label: "forYou.tabForYou" },
  { key: "offers", label: "market.tabAll" },
  { key: "saved", label: "market.tabSaved" },
];

// Los mismos tipos de contrato que filtra la web (el valor va en español, como en el servidor).
const CONTRACT_TYPES: { value: string; key: string }[] = [
  { value: "Contrato Profesional", key: "market.contractPro" },
  { value: "Semiprofesional", key: "market.contractSemi" },
  { value: "Amateur", key: "market.contractAmateur" },
  { value: "Contrato de cesión", key: "market.contractLoan" },
  { value: "Prueba", key: "market.contractTrial" },
];

const ALL = "";
const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean)));
type LeagueOpt = { id: string; name: string; logo: string | null; n?: number };

const DEMO_REP: api.Reputation = {
  kind: "PLAYER",
  score: 64,
  level: "MEDIUM",
  factors: [
    { key: "profile", points: 18, max: 30 },
    { key: "responses", points: 20, max: 25 },
    { key: "fit", points: 14, max: 20 },
    { key: "views", points: 7, max: 15 },
    { key: "constancy", points: 5, max: 10 },
  ],
  next: "profile",
  answered: 3,
  ignored: 0,
  applied: 4,
  matching: 3,
  xp: { total: 340, level: 3, maxLevel: 10, inLevel: 90, levelSize: 200, toNext: 110, maxed: false },
  missions: { week: "", items: [{ key: "match1", kind: "weekly", progress: 1, target: 1, done: true, xp: 20 }, { key: "video", kind: "profile", progress: 0, target: 1, done: false, xp: 40 }] },
};

type Props = {
  offers: Offer[];
  appliedIds: string[];
  savedIds: string[];
  onOpenOffer: (offer: Offer) => void;
  onApply: (offerId: string) => void;
  onToggleSave: (offerId: string) => void;
  user: User;
  profile: Profile;
  customAlerts: JobAlert[];
  onAlertsChange: (alerts: JobAlert[]) => void;
  onEditProfile: () => void;
  // Con sesión real: el Mercado se pide al servidor con los filtros de la web.
  live?: boolean;
  serverAlerts?: JobAlert[] | null;
};

export default function MercadoScreen({
  offers: allOffers,
  appliedIds,
  savedIds,
  onOpenOffer,
  onApply,
  onToggleSave,
  user,
  profile,
  customAlerts,
  onAlertsChange,
  onEditProfile,
  live,
  serverAlerts,
}: Props) {
  const { t } = useTranslation();
  const isSeeker = user.role !== "agency";
  const isStaff = user.role === "staff";
  const [view, setView] = useState<View_>(isSeeker ? "forYou" : "offers");
  const [showMap, setShowMap] = useState(false);
  // Reputación (solo la ve quien la tiene). En modo demo, un ejemplo.
  const [rep, setRep] = useState<api.Reputation | null>(null);
  useEffect(() => {
    if (!live) return setRep(DEMO_REP);
    let alive = true;
    api.fetchReputation(isSeeker).then((r) => alive && setRep(r));
    return () => {
      alive = false;
    };
  }, [live, isSeeker]);
  const [showFilters, setShowFilters] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);

  // Filtros de "Todo el mercado" (como la web: texto, contrato, posición, país, liga y orden).
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [contract, setContract] = useState(ALL);
  const [position, setPosition] = useState(ALL);
  const [country, setCountry] = useState(ALL);
  const [league, setLeague] = useState<LeagueOpt | null>(null);
  const [sort, setSort] = useState<Sort>("newest");
  useEffect(() => {
    const id = setTimeout(() => setSearch(query.trim()), 400);
    return () => clearTimeout(id);
  }, [query]);

  const countries = useMemo(() => unique(allOffers.map((o) => o.country)).sort(), [allOffers]);
  const positionOptions = isStaff
    ? STAFF_ROLES
    : user.role === "agency"
      ? [...POSITIONS.filter((p) => p !== "Todas"), ...STAFF_ROLES]
      : POSITIONS.filter((p) => p !== "Todas");

  // Ligas con ofertas (en vivo: las de la web; demo: las de las ofertas cargadas).
  const [topLeagues, setTopLeagues] = useState<LeagueOpt[]>([]);
  useEffect(() => {
    if (!live) return;
    api.fetchTopLeagues(/^(fem|muj|wom|donna)/i.test(profile.gender ?? "")).then(setTopLeagues).catch(() => undefined);
  }, [live, profile.gender]);
  const leagueOptions: LeagueOpt[] = live
    ? topLeagues
    : unique(allOffers.map((o) => o.league)).map((name) => ({ id: name, name, logo: null }));

  // "Para vos": afinidad con el perfil (jugador: posición; staff: su puesto).
  const ownPosition = isStaff ? (user.puesto ? (PUESTO_TO_ROLE[user.puesto] ?? "") : "") : profile.position;
  const secondary = isStaff ? "" : profile.secondaryPosition;
  const residence = residenceCountry(profile);
  const localFeed = useMemo(
    () => forYou(allOffers, ownPosition, secondary, residence),
    [allOffers, ownPosition, secondary, residence],
  );
  const [serverFeed, setServerFeed] = useState<{ items: ForYouItem[]; fallback: boolean; profileComplete: boolean } | null>(null);
  useEffect(() => {
    if (!live || !isSeeker) return;
    let alive = true;
    api.fetchForYouFeed({ salaryOpen: t("api.salaryOpen") }).then((r) => alive && setServerFeed(r)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [live, isSeeker, t]);
  const feed = serverFeed ?? localFeed;
  const profileComplete = serverFeed ? serverFeed.profileComplete : !!ownPosition;

  const alerts: JobAlert[] = serverAlerts ?? [
    ...(ownPosition ? [{ id: "auto", kind: "AUTO" as const, position: ownPosition, country: residence || null }] : []),
    ...customAlerts,
  ];
  const reasonText = (reasons: Reason[]) =>
    reasons
      .filter((r) => r !== "recent")
      .map((r) => t(`forYou.reason${r === "position" ? "Position" : r === "secondaryPosition" ? "SecondaryPosition" : "Country"}`).toLowerCase())
      .join(t("forYou.and"));

  // "Todo el mercado" en vivo: páginas del servidor.
  const [market, setMarket] = useState<{ offers: Offer[]; page: number; totalPages: number; total: number } | null>(null);
  const [marketLoading, setMarketLoading] = useState(false);
  const reqId = useRef(0);
  const loadMarket = useCallback(
    (page: number) => {
      const id = ++reqId.current;
      setMarketLoading(true);
      api
        .fetchMarketPage(
          { page, search, contractType: contract, position, country, leagueId: league?.id, sort },
          { salaryOpen: t("api.salaryOpen") },
        )
        .then((r) => {
          if (id !== reqId.current) return;
          setMarket((cur) => {
            if (page === 1 || !cur) return { offers: r.offers, page, totalPages: r.totalPages, total: r.total };
            const seen = new Set(cur.offers.map((o) => o.id));
            return { offers: [...cur.offers, ...r.offers.filter((o) => !seen.has(o.id))], page, totalPages: r.totalPages, total: r.total };
          });
        })
        .catch(() => undefined)
        .finally(() => id === reqId.current && setMarketLoading(false));
    },
    [search, contract, position, country, league?.id, sort, t],
  );
  useEffect(() => {
    if (live && view === "offers") loadMarket(1);
  }, [live, view, loadMarket]);

  // Guardadas en vivo: la lista del servidor.
  const [savedList, setSavedList] = useState<Offer[] | null>(null);
  useEffect(() => {
    if (!live || view !== "saved") return;
    api.fetchSavedJobs({ salaryOpen: t("api.salaryOpen") }).then(setSavedList).catch(() => undefined);
  }, [live, view, t]);

  const activeFilters = [contract, position, country, league?.id ?? ALL].filter((v) => v !== ALL).length + (sort !== "newest" ? 1 : 0);

  const localMarket = useMemo(() => {
    const q = search.toLowerCase();
    const list = allOffers.filter((o) => {
      if (q && ![o.title, o.club, o.country, o.league, o.description].join(" ").toLowerCase().includes(q)) return false;
      if (contract && !(o.contractTypes ?? "").toLowerCase().includes(contract.toLowerCase())) return false;
      if (position && !o.positions.includes(position)) return false;
      if (country && o.country !== country) return false;
      if (league && o.league !== league.name) return false;
      return true;
    });
    return [...list].sort((a, b) => (sort === "newest" ? a.postedHoursAgo - b.postedHoursAgo : b.postedHoursAgo - a.postedHoursAgo));
  }, [allOffers, search, contract, position, country, league, sort]);

  const offers: Offer[] =
    view === "forYou"
      ? feed.items.map((i) => i.offer)
      : view === "saved"
        ? live && savedList
          ? savedList.filter((o) => savedIds.includes(o.id))
          : allOffers.filter((o) => savedIds.includes(o.id))
        : live
          ? (market?.offers ?? [])
          : localMarket;

  const clearFilters = () => {
    setContract(ALL);
    setPosition(ALL);
    setCountry(ALL);
    setLeague(null);
    setSort("newest");
  };

  const withAll = (values: { value: string; label: string }[]) => [{ value: ALL, label: t("common.all") }, ...values];

  const emptyText =
    view === "forYou" ? t("forYou.emptyTitle") : view === "saved" ? t("market.emptySaved") : t("market.emptyFilters");

  const filterChips = [
    contract && { key: "c", label: t(CONTRACT_TYPES.find((c) => c.value === contract)?.key ?? contract), clear: () => setContract(ALL) },
    position && { key: "p", label: tc(position), clear: () => setPosition(ALL) },
    country && { key: "n", label: tc(country), clear: () => setCountry(ALL), flag: country },
    league && { key: "l", label: league.name, clear: () => setLeague(null) },
    sort !== "newest" && { key: "s", label: t("market.sortOldest"), clear: () => setSort("newest") },
  ].filter(Boolean) as { key: string; label: string; clear: () => void; flag?: string }[];

  return (
    <View style={styles.screen}>
      <OffersMap open={showMap} offers={allOffers} onClose={() => setShowMap(false)} onOpenOffer={onOpenOffer} />
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.heading}>{t("market.title")}</Text>
          {!!rep && <ReputationBadge rep={rep} />}
          <View style={{ flex: 1 }} />
          <PressableScale onPress={() => (haptic.tap(), setShowMap(true))} style={styles.iconBtn} scaleTo={0.9} accessibilityLabel={t("map.title")}>
            <Ionicons name="map-outline" size={21} color={COLORS.ink} />
          </PressableScale>
          <PressableScale onPress={() => setShowAlerts(true)} style={styles.iconBtn} scaleTo={0.9}>
            <Ionicons name="notifications-outline" size={21} color={COLORS.ink} />
            {alerts.length > 0 && <View style={styles.dot} />}
          </PressableScale>
          <PressableScale
            onPress={() => {
              setView("offers");
              setShowFilters(true);
            }}
            style={[styles.iconBtn, activeFilters > 0 && styles.iconBtnOn]}
            scaleTo={0.9}
          >
            <Ionicons name="options-outline" size={21} color={activeFilters > 0 ? COLORS.primaryDark : COLORS.ink} />
            {activeFilters > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{activeFilters}</Text>
              </View>
            )}
          </PressableScale>
        </View>

        <View style={styles.segment}>
          {VIEWS.filter((v) => isSeeker || v.key !== "forYou").map((item) => {
            const active = view === item.key;
            const count = item.key === "saved" && savedIds.length > 0 ? ` ${savedIds.length}` : "";
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  if (!active) haptic.select();
                  setView(item.key);
                }}
                style={[styles.seg, active && styles.segOn]}
              >
                <Text style={[styles.segText, active && styles.segTextOn]}>
                  {t(item.label)}
                  {count}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {view === "offers" && (
          <Animated.View entering={FadeInDown.duration(200)}>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={17} color={COLORS.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t("market.searchPlaceholder")}
                placeholderTextColor={COLORS.muted}
                style={styles.searchInput}
                returnKeyType="search"
                autoCorrect={false}
              />
              {!!query && (
                <Pressable onPress={() => setQuery("")} hitSlop={8}>
                  <Ionicons name="close-circle" size={17} color={COLORS.muted} />
                </Pressable>
              )}
            </View>
            {filterChips.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {filterChips.map((c) => (
                  <Pressable key={c.key} onPress={c.clear} style={styles.activeChip}>
                    {c.flag ? <Flag country={c.flag} size={14} /> : null}
                    <Text style={styles.activeChipText}>{c.label}</Text>
                    <Ionicons name="close" size={14} color={COLORS.primaryDark} />
                  </Pressable>
                ))}
              </ScrollView>
            )}
            {live && market && (
              <Text style={styles.total}>{t("market.count", { count: market.total })}</Text>
            )}
          </Animated.View>
        )}
      </View>

      <Modal visible={showFilters} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowFilters(false)}>
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{t("market.filters")}</Text>
            <Pressable onPress={() => setShowFilters(false)} hitSlop={10}>
              <Text style={styles.done}>{t("wiz.done")}</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.sheetBody}>
            <ChipGroup
              label={t("market.sort")}
              options={[
                { value: "newest", label: t("market.sortNewest") },
                { value: "oldest", label: t("market.sortOldest") },
              ]}
              value={sort}
              onChange={(v) => setSort(v as Sort)}
            />
            <ChipGroup
              label={t("market.contractType")}
              options={withAll(CONTRACT_TYPES.map((c) => ({ value: c.value, label: t(c.key) })))}
              value={contract}
              onChange={setContract}
            />
            <ChipGroup
              label={t("market.position")}
              options={withAll(positionOptions.map((p) => ({ value: p, label: tc(p) })))}
              value={position}
              onChange={setPosition}
            />
            <Text style={styles.groupLabel}>{t("market.league")}</Text>
            <View style={styles.optWrap}>
              <Pressable onPress={() => setLeague(null)} style={[styles.opt, !league && styles.optOn]}>
                <Text style={[styles.optText, !league && styles.optTextOn]}>{t("common.all")}</Text>
              </Pressable>
              {leagueOptions.map((l) => {
                const on = league?.id === l.id;
                return (
                  <Pressable key={l.id} onPress={() => setLeague(on ? null : l)} style={[styles.opt, on && styles.optOn]}>
                    <Crest name={l.name} logo={l.logo} size={18} />
                    <Text style={[styles.optText, on && styles.optTextOn]} numberOfLines={1}>
                      {l.name}
                      {l.n ? ` · ${l.n}` : ""}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.groupLabel}>{t("market.country")}</Text>
            <View style={styles.optWrap}>
              <Pressable onPress={() => setCountry(ALL)} style={[styles.opt, !country && styles.optOn]}>
                <Text style={[styles.optText, !country && styles.optTextOn]}>{t("common.all")}</Text>
              </Pressable>
              {countries.map((c) => {
                const on = country === c;
                return (
                  <Pressable key={c} onPress={() => setCountry(on ? ALL : c)} style={[styles.opt, on && styles.optOn]}>
                    <Flag country={c} size={16} />
                    <Text style={[styles.optText, on && styles.optTextOn]}>{tc(c)}</Text>
                  </Pressable>
                );
              })}
            </View>
            {activeFilters > 0 && (
              <Pressable onPress={clearFilters} style={{ marginTop: 8 }}>
                <Text style={styles.clear}>{t("market.clear")}</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={showAlerts} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowAlerts(false)}>
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{t("alerts.title")}</Text>
            <Pressable onPress={() => setShowAlerts(false)} hitSlop={10}>
              <Text style={styles.done}>{t("wiz.done")}</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.sheetBody}>
            <AlertsCard
              alerts={alerts}
              offers={allOffers}
              positionOptions={isStaff ? STAFF_ROLES : POSITIONS.filter((p) => p !== "Todas")}
              countryOptions={countries}
              defaultCountry={residence}
              onChange={(next) => onAlertsChange(next.filter((a) => a.kind === "CUSTOM"))}
            />
          </ScrollView>
        </View>
      </Modal>

      <FlatList
        data={offers}
        keyExtractor={(offer) => offer.id}
        renderItem={({ item }) => (
          <OfferCard
            offer={item}
            applied={appliedIds.includes(item.id)}
            saved={savedIds.includes(item.id)}
            onOpen={() => onOpenOffer(item)}
            onApply={() => onApply(item.id)}
            onToggleSave={() => onToggleSave(item.id)}
            why={
              view === "forYou" && !feed.fallback
                ? `${t("forYou.whyShown")} ${reasonText(feed.items.find((i) => i.offer.id === item.id)?.reasons ?? [])}`
                : undefined
            }
          />
        )}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (live && view === "offers" && market && !marketLoading && market.page < market.totalPages) loadMarket(market.page + 1);
        }}
        ListFooterComponent={
          live && view === "offers" && marketLoading ? <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 16 }} /> : undefined
        }
        ListHeaderComponent={
          view === "forYou" ? (
            <View>
              {!profileComplete && (
                <View style={styles.banner}>
                  <Text style={styles.bannerText}>{isStaff ? t("forYou.completeProfileStaff") : t("forYou.completeProfile")}</Text>
                  <Pressable onPress={onEditProfile} hitSlop={8}>
                    <Text style={styles.bannerLink}>{t("forYou.completeProfileCta")}</Text>
                  </Pressable>
                </View>
              )}
              {profileComplete && feed.fallback && feed.items.length > 0 && (
                <View style={styles.banner}>
                  <Text style={styles.bannerText}>{t("forYou.fallbackNote")}</Text>
                </View>
              )}
            </View>
          ) : undefined
        }
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          live && view === "offers" && (marketLoading || !market) ? undefined : <Text style={styles.empty}>{emptyText}</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  banner: { padding: 14, marginBottom: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.primaryBorder, backgroundColor: COLORS.primarySoft },
  bannerText: { fontSize: 13, color: COLORS.ink, lineHeight: 19 },
  bannerLink: { fontSize: 13, fontWeight: "500", color: COLORS.primaryDark, marginTop: 8 },
  header: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 4 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  heading: { fontSize: 26, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.8 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  iconBtnOn: { backgroundColor: COLORS.primarySoft },
  dot: { position: "absolute", top: 10, right: 11, width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  badge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: { fontSize: 11, fontWeight: "700", color: COLORS.white },
  segment: { flexDirection: "row", backgroundColor: COLORS.surface, borderRadius: RADIUS.pill, padding: 4, marginTop: 14 },
  seg: { flex: 1, height: 38, alignItems: "center", justifyContent: "center", borderRadius: RADIUS.pill },
  segOn: { backgroundColor: COLORS.white, ...SHADOW.card },
  segText: { fontSize: 14, fontWeight: "500", color: COLORS.muted },
  segTextOn: { color: COLORS.ink, fontWeight: "600" },
  searchBox: {
    marginTop: 12,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontSize: 15, color: COLORS.ink, paddingVertical: 0 },
  chipsRow: { gap: 8, paddingTop: 10 },
  activeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  activeChipText: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  total: { fontSize: 12, color: COLORS.muted, marginTop: 10 },
  groupLabel: { fontSize: 13, fontWeight: "600", color: COLORS.ink, marginTop: 8, marginBottom: 10 },
  optWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  opt: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: "100%",
    height: 36,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  optOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  optText: { fontSize: 13, color: COLORS.ink, flexShrink: 1 },
  optTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  sheet: { flex: 1, backgroundColor: COLORS.white },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 20, paddingBottom: 8 },
  sheetTitle: { fontSize: 22, fontWeight: "700", color: COLORS.ink },
  done: { fontSize: 16, fontWeight: "600", color: COLORS.primaryDark },
  sheetBody: { padding: 20 },
  clear: { fontSize: 13, fontWeight: "500", color: COLORS.primaryDark },
  subheading: { fontSize: 13, color: COLORS.muted, marginTop: 12 },
  list: { padding: 20, paddingTop: 12, gap: 14 },
  empty: {
    textAlign: "center",
    color: COLORS.muted,
    marginTop: 32,
    paddingHorizontal: 24,
    lineHeight: 20,
  },
});
