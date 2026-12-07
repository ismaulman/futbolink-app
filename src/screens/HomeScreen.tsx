import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import PressableScale from "../ui/PressableScale";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import { ApplicationStatus, AppNotification, MyOffer, Offer, Plans, Profile, Role, User } from "../data";
import { timeAgo } from "../i18n/format";
import { COLORS, RADIUS, SHADOW } from "../theme";
import { StatusPill } from "./MyApplicationsScreen";
import { NotificationRow } from "./NotificationsScreen";
import { MONTH_REVIEW } from "../growth";
import { completeness } from "../profileProgress";
import ProgressRing from "../components/ProgressRing";
import Crest from "../components/Crest";
import { SUCCESS_CASES } from "../successCases";
import { MOCK_SIGNINGS } from "../explore";
import { CLUB_LOGOS } from "../realData";
import { tc } from "../i18n";

type Props = {
  offers: Offer[];
  user: User;
  profile: Profile;
  plans: Plans;
  appliedIds: string[];
  myOffers: MyOffer[];
  notifications: AppNotification[];
  verified: boolean;
  representedCount: number;
  creditsLeft: number;
  onOpenOffer: (offer: Offer) => void;
  onSearchOffers: () => void;
  onEditProfile: () => void;
  onOpenPlan: () => void;
  onOpenSuccess: () => void;
  onOpenNotifications: () => void;
  onOpenApplications: () => void;
  appStatuses: Record<string, ApplicationStatus>;
  onOpenMyOffer: (offer: MyOffer) => void;
  onPublish: () => void;
  onOpenTryouts?: () => void;
  onOpenSignings?: () => void;
  onOpenReview?: () => void;
};

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// Inicio: el resumen que muestra la web al entrar, según el tipo de cuenta.
export default function HomeScreen(props: Props) {
  const { t } = useTranslation();
  const { user, profile, plans, appliedIds, myOffers, notifications } = props;
  const isAgency = user.role === "agency";
  const isSeeker = user.role !== "agency"; // futbolista y staff se postulan
  const isOfferer = user.role !== "player"; // staff y agencia publican
  const firstName = user.name.split(" ")[0];

  const applied = props.offers.filter((o) => appliedIds.includes(o.id));
  const feed = notifications.filter((n) => n.audience === (isOfferer && isAgency ? "offerer" : "seeker"));
  const candidates = myOffers.flatMap((o) => o.candidates);
  const { percent, missing } = completeness(user.role, user.name, profile);
  const planName = isAgency
    ? t(`plan.recruit_${plans.recruit}`)
    : t(`plan.visibility_${plans.visibility}`);

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.hello}>
        <Text style={styles.heading}>{t("home.hello", { name: firstName })}</Text>
        {props.verified && <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />}
      </View>
      <Text style={styles.subtitle}>{t(isAgency ? "home.subtitleAgency" : "home.subtitleSeeker")}</Text>

      <Animated.View entering={FadeInDown.delay(80).duration(450)}>
      <LinearGradient colors={[COLORS.primary, COLORS.brand]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.stats}>
        {isAgency ? (
          <>
            <Stat value={myOffers.filter((o) => o.status === "ACTIVE").length} label={t("panel.activeOffers")} />
            <Stat value={candidates.length} label={t("panel.candidates")} />
            <Stat value={props.representedCount} label={t("home.represented")} />
          </>
        ) : (
          <>
            <Stat value={appliedIds.length} label={t("home.sent")} />
            <Stat value={notifications.filter((n) => n.type === "PROFILE_VIEW").length} label={t("home.visits")} />
            <Stat value={notifications.filter((n) => n.type === "APPLICATION_INTEREST").length} label={t("panel.interested")} />
          </>
        )}
      </LinearGradient>
      </Animated.View>

      {percent < 100 && (
        <Animated.View entering={FadeInDown.delay(160).duration(450)}>
          <PressableScale onPress={props.onEditProfile} style={[styles.card, styles.progressCard]}>
            <ProgressRing percent={percent} size={64} stroke={7} />
            <View style={styles.teaserBody}>
              <Text style={styles.cardTitle}>{t("wiz.continue")}</Text>
              <Text style={styles.cardHint} numberOfLines={1}>
                {missing.slice(0, 3).map((m) => t(`home.item_${m.key}`)).join(" · ")}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
          </PressableScale>
        </Animated.View>
      )}

      {isAgency ? (
        <>
          <View style={styles.sectionRow}>
            <Text style={styles.section}>{t("panel.myOffers")}</Text>
            <PressableScale onPress={props.onPublish} hitSlop={8}>
              <Text style={styles.link}>{t("panel.publish")}</Text>
            </PressableScale>
          </View>
          {myOffers.length === 0 && <Text style={styles.empty}>{t("panel.noOffers")}</Text>}
          {myOffers.slice(0, 3).map((offer) => (
            <PressableScale key={offer.id} onPress={() => props.onOpenMyOffer(offer)} style={styles.row}>
              <View style={styles.rowBody}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {offer.title}
                </Text>
                <Text style={styles.rowMeta}>
                  {t("panel.candidatesCount", { count: offer.candidates.length })} · {timeAgo(t, offer.postedHoursAgo)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
            </PressableScale>
          ))}
          <Text style={styles.cardHint}>{t("home.credits", { count: props.creditsLeft })}</Text>
        </>
      ) : (
        <>
          <View style={styles.sectionRow}>
            <Text style={styles.section}>{t("home.sent")}</Text>
            <PressableScale onPress={applied.length ? props.onOpenApplications : props.onSearchOffers} hitSlop={8}>
              <Text style={styles.link}>{applied.length ? t("home.seeAllApps") : t("home.searchOffers")}</Text>
            </PressableScale>
          </View>
          {applied.length === 0 ? (
            <Text style={styles.empty}>{t("home.noApplications")}</Text>
          ) : (
            applied.slice(0, 5).map((offer) => (
              <PressableScale key={offer.id} onPress={() => props.onOpenOffer(offer)} style={styles.row}>
                <View style={styles.rowBody}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {offer.title}
                  </Text>
                  <Text style={styles.rowMeta} numberOfLines={1}>
                    {offer.club}
                  </Text>
                </View>
                <StatusPill status={props.appStatuses[offer.id] ?? "PENDING"} />
                <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
              </PressableScale>
            ))
          )}
        </>
      )}

      <View style={styles.sectionRow}>
        <Text style={styles.section}>{t("home.recentNotices")}</Text>
        <PressableScale onPress={props.onOpenNotifications} hitSlop={8}>
          <Text style={styles.link}>{t("home.seeAll")}</Text>
        </PressableScale>
      </View>
      {feed.length === 0 && <Text style={styles.empty}>{t("notif.empty")}</Text>}
      {feed.slice(0, 4).map((item) => (
        <NotificationRow key={item.id} item={item} />
      ))}

      {/* Casos de éxito reales, como en la home de la web */}
      <View style={styles.sectionHead}>
        <Text style={styles.section}>{t("success.kicker")}</Text>
        <PressableScale onPress={props.onOpenSuccess} hitSlop={8}>
          <Text style={styles.link}>{t("home.seeAll")}</Text>
        </PressableScale>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.caseRow} style={styles.bleed} decelerationRate="fast" snapToInterval={262}>
        {SUCCESS_CASES.filter((c) => c.club).map((c) => (
          <PressableScale key={c.id} onPress={props.onOpenSuccess} scaleTo={0.98} style={styles.caseCard}>
            <Image source={c.image} style={styles.casePhoto} resizeMode="cover" />
            <View style={styles.caseBody}>
              <Text style={styles.caseName} numberOfLines={1}>
                {c.name} {c.flag}
              </Text>
              <Text style={styles.caseRole} numberOfLines={1}>{c.role}</Text>
              <View style={styles.caseClub}>
                <Crest name={c.club!} size={30} />
                <View style={styles.flex}>
                  <Text style={styles.caseClubName} numberOfLines={1}>{c.club}</Text>
                  <Text style={styles.caseRole} numberOfLines={1}>
                    {c.clubFlag} {c.league}
                  </Text>
                </View>
              </View>
            </View>
          </PressableScale>
        ))}
      </ScrollView>

      {/* Últimos fichajes publicados en la plataforma */}
      <View style={styles.sectionHead}>
        <Text style={styles.section}>{t("home.latestSignings")}</Text>
        {props.onOpenSignings && (
          <PressableScale onPress={props.onOpenSignings} hitSlop={8}>
            <Text style={styles.link}>{t("home.seeAll")}</Text>
          </PressableScale>
        )}
      </View>
      <View style={styles.listCard}>
        {MOCK_SIGNINGS.slice(0, 4).map((sg, i) => (
          <View key={sg.id} style={[styles.signRow, i > 0 && styles.signDivider]}>
            <View style={styles.signCrests}>
              {sg.fromClub ? <Crest name={sg.fromClub} size={32} /> : <View style={styles.freeCrest}><Text style={styles.freeText}>{t("home.free")}</Text></View>}
              <Ionicons name="arrow-forward" size={14} color={COLORS.subtle} />
              <Crest name={sg.toClub} size={32} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.signName} numberOfLines={1}>{sg.playerName}</Text>
              <Text style={styles.caseRole} numberOfLines={1}>
                {sg.toClub} · {sg.flag} {sg.toLeague ?? tc(sg.toCountry)}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* Clubes que ya están en FutboLink */}
      <Text style={[styles.section, styles.trustTitle]}>{t("home.trust")}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.logoRow}>
        {Object.keys(CLUB_LOGOS).map((name) => (
          <View key={name} style={styles.logoItem}>
            <Crest name={name} size={52} rounded />
            <Text style={styles.logoName} numberOfLines={1}>{name}</Text>
          </View>
        ))}
      </ScrollView>

      <PressableScale onPress={props.onOpenPlan} style={[styles.card, styles.planCard]}>
        <View style={styles.cardTop}>
          <View>
            <Text style={styles.cardHint}>{t("plan.title")}</Text>
            <Text style={styles.cardTitle}>{planName}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
        </View>
      </PressableScale>

      {props.onOpenReview && (
        <PressableScale onPress={props.onOpenReview} style={[styles.card, styles.planCard]}>
          <View style={styles.cardTop}>
            <View style={styles.teaserBody}>
              <Text style={styles.cardHint}>{t("month.teaserTitle")}</Text>
              <Text style={styles.cardTitle}>
                {props.user.role === "agency"
                  ? t("month.teaserCandidates", { n: MONTH_REVIEW.recruiter.candidates })
                  : t("month.teaserVisits", { n: MONTH_REVIEW.player.visits })}
              </Text>
              <Text style={styles.teaserCta}>{t("month.teaserCta")} →</Text>
            </View>
            <Ionicons name="stats-chart-outline" size={20} color={COLORS.primaryDark} />
          </View>
        </PressableScale>
      )}

      {props.onOpenTryouts && (
        <PressableScale onPress={props.onOpenTryouts} style={[styles.card, styles.planCard]}>
          <View style={styles.cardTop}>
            <View style={styles.teaserBody}>
              <Text style={styles.cardHint}>{t("tryouts.kicker")}</Text>
              <Text style={styles.cardTitle}>{t("tryouts.open")}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
          </View>
        </PressableScale>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 28 },
  bleed: { marginHorizontal: -20 },
  caseRow: { paddingHorizontal: 20, gap: 12, paddingTop: 12, paddingBottom: 6 },
  caseCard: { width: 250, borderRadius: RADIUS.md, backgroundColor: COLORS.white, overflow: "hidden", borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  casePhoto: { width: "100%", height: 170, backgroundColor: COLORS.surface },
  caseBody: { padding: 14 },
  caseName: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  caseRole: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  caseClub: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  caseClubName: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  listCard: { marginTop: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 14, ...SHADOW.card },
  signRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  signDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  signCrests: { flexDirection: "row", alignItems: "center", gap: 6 },
  signName: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  freeCrest: { width: 32, height: 32, borderRadius: 10, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  freeText: { fontSize: 8, fontWeight: "700", color: COLORS.muted },
  trustTitle: { marginTop: 28 },
  logoRow: { paddingHorizontal: 20, gap: 14, paddingTop: 12 },
  logoItem: { width: 72, alignItems: "center", gap: 6 },
  logoName: { fontSize: 11, color: COLORS.muted, textAlign: "center" },
  teaserBody: { flex: 1, paddingRight: 10 },
  teaserCta: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark, marginTop: 8 },
  content: { padding: 20, paddingBottom: 40 },
  hello: { flexDirection: "row", alignItems: "center", gap: 6 },
  heading: { fontSize: 30, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.8 },
  subtitle: { fontSize: 15, color: COLORS.muted, marginTop: 4 },
  stats: {
    flexDirection: "row",
    marginTop: 20,
    paddingVertical: 20,
    borderRadius: RADIUS.lg,
    ...SHADOW.float,
  },
  stat: { flex: 1, alignItems: "center", paddingHorizontal: 4 },
  statValue: { fontSize: 30, fontWeight: "700", color: COLORS.white, letterSpacing: -0.5 },
  statLabel: { fontSize: 12, color: COLORS.primaryBorder, marginTop: 2, textAlign: "center", fontWeight: "500" },
  card: {
    marginTop: 16,
    padding: 18,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW.card,
  },
  planCard: { marginTop: 14 },
  progressCard: { flexDirection: "row", alignItems: "center", gap: 14 },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { fontSize: 17, fontWeight: "600", color: COLORS.ink, marginTop: 2 },
  cardHint: { fontSize: 13, color: COLORS.muted, marginTop: 4, lineHeight: 18 },
  track: { height: 8, borderRadius: 4, backgroundColor: COLORS.divider, marginTop: 12, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 30, marginBottom: 6 },
  section: { fontSize: 20, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.4 },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  empty: { fontSize: 15, color: COLORS.muted, marginTop: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: 16, fontWeight: "500", color: COLORS.ink },
  rowMeta: { fontSize: 13, color: COLORS.muted, marginTop: 3 },
});
