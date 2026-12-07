import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import PressableScale from "../ui/PressableScale";
import { haptic } from "../ui/feedback";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ChipGroup from "../components/ChipGroup";
import OfferCard from "../components/OfferCard";
import AlertsCard from "../components/AlertsCard";
import { Offer, POSITIONS, Profile, STAFF_ROLES, User } from "../data";
import { forYou, JobAlert, PUESTO_TO_ROLE, Reason, residenceCountry } from "../forYou";
import { tc } from "../i18n";
import { COLORS, RADIUS, SHADOW } from "../theme";

type Filter = "all" | "player" | "staff";
type View_ = "forYou" | "offers" | "saved" | "applied";

const TYPE_FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "common.all" },
  { key: "player", label: "market.filterPlayers" },
  { key: "staff", label: "market.filterStaff" },
];

const VIEWS: { key: View_; label: string }[] = [
  { key: "forYou", label: "forYou.tabForYou" },
  { key: "offers", label: "market.tabAll" },
  { key: "saved", label: "market.tabSaved" },
];

const ALL = "";
const unique = (values: string[]) => Array.from(new Set(values));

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
}: Props) {
  const { t } = useTranslation();
  const isSeeker = user.role !== "agency";
  const [view, setView] = useState<View_>(isSeeker ? "forYou" : "offers");
  const [type, setType] = useState<Filter>("all");
  const [showFilters, setShowFilters] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);
  const [country, setCountry] = useState(ALL);
  const [category, setCategory] = useState(ALL);
  const [position, setPosition] = useState(ALL);

  const countries = useMemo(() => unique(allOffers.map((o) => o.country)), [allOffers]);
  const categories = useMemo(() => unique(allOffers.map((o) => o.category)), [allOffers]);
  const positions = useMemo(() => unique(allOffers.flatMap((o) => o.positions)), [allOffers]);

  // "Para vos": afinidad con el perfil (jugador: posición; staff: su puesto).
  const isStaff = user.role === "staff";
  const ownPosition = isStaff ? (user.puesto ? (PUESTO_TO_ROLE[user.puesto] ?? "") : "") : profile.position;
  const secondary = isStaff ? "" : profile.secondaryPosition;
  const residence = residenceCountry(profile);
  const feed = useMemo(
    () => forYou(allOffers, ownPosition, secondary, residence),
    [allOffers, ownPosition, secondary, residence],
  );
  const alerts: JobAlert[] = [
    ...(ownPosition ? [{ id: "auto", kind: "AUTO" as const, position: ownPosition, country: residence || null }] : []),
    ...customAlerts,
  ];
  const reasonText = (reasons: Reason[]) =>
    reasons
      .filter((r) => r !== "recent")
      .map((r) => t(`forYou.reason${r === "position" ? "Position" : r === "secondaryPosition" ? "SecondaryPosition" : "Country"}`).toLowerCase())
      .join(t("forYou.and"));

  const activeFilters = [country, category, position].filter((v) => v !== ALL).length;

  const base = view === "forYou" ? feed.items.map((i) => i.offer) : allOffers;
  const offers = base.filter((offer) => {
    if (view === "saved" && !savedIds.includes(offer.id)) return false;
    if (view === "offers" && type !== "all" && offer.type !== type) return false;
    if (country !== ALL && offer.country !== country) return false;
    if (category !== ALL && offer.category !== category) return false;
    if (position !== ALL && !offer.positions.includes(position)) return false;
    return true;
  });

  const clearFilters = () => {
    setCountry(ALL);
    setCategory(ALL);
    setPosition(ALL);
  };

  const withAll = (values: string[]) => [
    { value: ALL, label: t("common.all") },
    ...values.map((v) => ({ value: v, label: tc(v) })),
  ];

  const emptyText =
    view === "forYou"
      ? t("forYou.emptyTitle")
      : view === "saved"
      ? t("market.emptySaved")
      : view === "applied"
        ? t("market.emptyApplied")
        : t("market.emptyFilters");

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.heading}>{t("market.title")}</Text>
          <PressableScale onPress={() => setShowAlerts(true)} style={styles.iconBtn} scaleTo={0.9}>
            <Ionicons name="notifications-outline" size={21} color={COLORS.ink} />
            {alerts.length > 0 && <View style={styles.dot} />}
          </PressableScale>
          <PressableScale onPress={() => setShowFilters((v) => !v)} style={[styles.iconBtn, activeFilters > 0 && styles.iconBtnOn]} scaleTo={0.9}>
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
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  if (!active) haptic.select();
                  setView(item.key);
                }}
                style={[styles.seg, active && styles.segOn]}
              >
                <Text style={[styles.segText, active && styles.segTextOn]}>{t(item.label)}</Text>
              </Pressable>
            );
          })}
        </View>

        {showFilters && (
          <Animated.View entering={FadeInDown.duration(220)} style={styles.panel}>
            <ChipGroup label={t("market.country")} options={withAll(countries)} value={country} onChange={setCountry} />
            <ChipGroup label={t("market.category")} options={withAll(categories)} value={category} onChange={setCategory} />
            <ChipGroup label={t("market.position")} options={withAll(positions)} value={position} onChange={setPosition} />
            {activeFilters > 0 && (
              <Pressable onPress={clearFilters}>
                <Text style={styles.clear}>{t("market.clear")}</Text>
              </Pressable>
            )}
          </Animated.View>
        )}
      </View>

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
        ListHeaderComponent={
          view === "forYou" ? (
            <View>
              {!ownPosition && (
                <View style={styles.banner}>
                  <Text style={styles.bannerText}>{t("forYou.completeProfile")}</Text>
                  <Pressable onPress={onEditProfile} hitSlop={8}>
                    <Text style={styles.bannerLink}>{t("forYou.completeProfileCta")}</Text>
                  </Pressable>
                </View>
              )}
              {!!ownPosition && feed.fallback && feed.items.length > 0 && (
                <View style={styles.banner}>
                  <Text style={styles.bannerText}>{t("forYou.fallbackNote")}</Text>
                </View>
              )}
            </View>
          ) : undefined
        }
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<Text style={styles.empty}>{emptyText}</Text>}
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
  heading: { flex: 1, fontSize: 30, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.8 },
  iconBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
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
  panel: {
    marginTop: 12,
    padding: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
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
