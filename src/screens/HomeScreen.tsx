import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import VerifiedBadge from "../components/VerifiedBadge";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import PressableScale from "../ui/PressableScale";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import { ApplicationStatus, AppNotification, MyOffer, Offer, Plans, Profile, Role, User } from "../data";
import { timeAgo } from "../i18n/format";
import { COLORS, RADIUS, SHADOW } from "../theme";
import { ProposalAction, StatusPill } from "./MyApplicationsScreen";
import { NotificationRow } from "./NotificationsScreen";
import { MONTH_REVIEW } from "../growth";
import { completeness } from "../profileProgress";
import ProgressRing from "../components/ProgressRing";
import Flag from "../components/Flag";
import { OfferLogo } from "../components/OfferCard";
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
  live?: boolean;
  onOpenMyOffer: (offer: MyOffer) => void;
  onPublish: () => void;
  onOpenTryouts?: () => void;
  onOpenReview?: () => void;
  // Cuenta real: números de los últimos 30 días del servidor (null = todavía no hay / no cargó).
  monthReal?: { recruiter: boolean; n: number } | null;
  onSearchPlayers?: () => void; // quien recluta: buscador avanzado
  // Los avisos del Inicio también se tocan (abren lo que corresponde) y la representación se responde ahí mismo.
  onOpenNotification?: (n: AppNotification) => void;
  onRepDone?: (n: AppNotification, status: "ACCEPTED" | "REJECTED") => void;
  // Staff que recluta: el inicio muestra primero el reclutamiento (como la web) y después sus postulaciones.
  recruiter?: boolean;
  // "Primeros pasos" para quien recluta: qué le falta hacer, con acceso directo a cada cosa.
  gettingStarted?: { items: { key: string; done: boolean; onPress: () => void }[]; onTour: () => void } | null;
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
  const isRecruiter = isAgency || !!props.recruiter;
  const isSeeker = user.role !== "agency"; // futbolista y staff se postulan
  const isOfferer = user.role !== "player"; // staff y agencia publican
  const firstName = user.name.split(" ")[0];

  const applied = props.offers.filter((o) => appliedIds.includes(o.id));
  const feed = notifications.filter((n) => n.audience === (isOfferer && isRecruiter ? "offerer" : "seeker"));
  const candidates = myOffers.flatMap((o) => o.candidates);
  const { percent, missing } = completeness(user.role, user.name, profile);
  const planName = isAgency
    ? t(`plan.recruit_${plans.recruit}`)
    : t(`plan.visibility_${plans.visibility}`);

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.hello}>
        <Text style={styles.heading}>{t("home.hello", { name: firstName })}</Text>
        {props.verified && <VerifiedBadge size={19} />}
      </View>
      <Text style={styles.subtitle}>{t(isAgency ? "home.subtitleAgency" : isRecruiter ? "home.subtitleRecruit" : "home.subtitleSeeker")}</Text>

      <Animated.View entering={FadeIn.duration(180)}>
      <LinearGradient colors={[COLORS.primary, COLORS.brand]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.stats}>
        {isRecruiter ? (
          <>
            <Stat value={myOffers.filter((o) => o.status === "ACTIVE").length} label={t("panel.activeOffers")} />
            <Stat value={candidates.length} label={t("panel.candidates")} />
            {isAgency ? (
              <Stat value={props.representedCount} label={t("home.represented")} />
            ) : (
              <Stat value={candidates.filter((c) => !c.viewed).length} label={t("panel.unopened")} />
            )}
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

      {props.onSearchPlayers && (
        <Animated.View entering={FadeIn.duration(180)}>
          <PressableScale onPress={props.onSearchPlayers} style={styles.searchCard}>
            <View style={styles.searchIcon}>
              <Ionicons name="search" size={20} color={COLORS.white} />
            </View>
            <View style={styles.teaserBody}>
              <Text style={styles.cardTitle}>{t("home.searchPlayers")}</Text>
              <Text style={styles.cardHint} numberOfLines={1}>
                {t("home.searchPlayersHint")}
              </Text>
            </View>
            <Ionicons name="options-outline" size={20} color={COLORS.primaryDark} />
          </PressableScale>
        </Animated.View>
      )}

      {!!props.gettingStarted && props.gettingStarted.items.some((it) => !it.done) && (
        <Animated.View entering={FadeIn.duration(180)} style={styles.gs}>
          <Text style={styles.gsTitle}>{t("gs.title")}</Text>
          <Text style={styles.gsSub}>
            {t("gs.sub", { done: props.gettingStarted.items.filter((it) => it.done).length, total: props.gettingStarted.items.length })}
          </Text>
          <View style={styles.gsBar}>
            <View style={[styles.gsFill, { width: `${(props.gettingStarted.items.filter((it) => it.done).length / props.gettingStarted.items.length) * 100}%` }]} />
          </View>
          {props.gettingStarted.items.map((it, n) => (
            <PressableScale key={it.key} onPress={it.onPress} disabled={it.done} scaleTo={0.98} style={[styles.gsRow, n > 0 && styles.gsSep]}>
              <View style={[styles.gsCheck, it.done && styles.gsCheckOn]}>
                {it.done ? <Ionicons name="checkmark" size={15} color={COLORS.white} /> : <Text style={styles.gsNum}>{n + 1}</Text>}
              </View>
              <View style={styles.rowBody}>
                <Text style={[styles.gsItem, it.done && styles.gsItemDone]}>{t(`gs.${it.key}`)}</Text>
                {!it.done && <Text style={styles.rowMeta}>{t(`gs.${it.key}Hint`)}</Text>}
              </View>
              {!it.done && <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />}
            </PressableScale>
          ))}
          <PressableScale onPress={props.gettingStarted.onTour} style={styles.gsTour}>
            <Ionicons name="play-circle-outline" size={18} color={COLORS.primaryDark} />
            <Text style={styles.link}>{t("gs.tour")}</Text>
          </PressableScale>
        </Animated.View>
      )}

      {percent < 100 && !props.gettingStarted && (
        <Animated.View entering={FadeIn.duration(180)}>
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

      {isRecruiter ? (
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
                <Text style={[styles.rowMeta, { marginTop: 3 }]}>
                  {t("panel.candidatesCount", { count: offer.candidates.length })} · {timeAgo(t, offer.postedHoursAgo)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
            </PressableScale>
          ))}
          {isAgency && <Text style={styles.cardHint}>{t("home.credits", { count: props.creditsLeft })}</Text>}
          {/* Staff que recluta: también se postula (primero reclutar, después postularse) */}
          {isSeeker && applied.length > 0 && (
            <>
              <View style={styles.sectionRow}>
                <Text style={styles.section}>{t("home.yourApplications")}</Text>
                <PressableScale onPress={props.onOpenApplications} hitSlop={8}>
                  <Text style={styles.link}>{t("home.seeAllApps")}</Text>
                </PressableScale>
              </View>
              {applied.slice(0, 2).map((offer) => (
                <PressableScale key={offer.id} onPress={() => props.onOpenOffer(offer)} scaleTo={0.98} style={styles.appCard}>
                  <OfferLogo offer={offer} size={44} />
                  <View style={styles.rowBody}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {offer.title}
                    </Text>
                    <View style={{ marginTop: 5, alignSelf: "flex-start" }}>
                      <StatusPill status={props.appStatuses[offer.id] ?? "PENDING"} />
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
                </PressableScale>
              ))}
            </>
          )}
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
            applied.slice(0, 3).map((offer, i) => (
              <Animated.View key={offer.id} entering={FadeIn.duration(180)}>
                <PressableScale onPress={() => props.onOpenOffer(offer)} scaleTo={0.98} style={styles.appCard}>
                  <OfferLogo offer={offer} size={56} />
                  <View style={styles.rowBody}>
                    <Text style={styles.appTitle} numberOfLines={2}>
                      {offer.title}
                    </Text>
                    <View style={styles.appMeta}>
                      {!!offer.country && <Flag country={offer.country} size={14} />}
                      <Text style={styles.rowMeta} numberOfLines={1}>
                        {[tc(offer.country), tc(offer.category)].filter(Boolean).join(" · ")}
                      </Text>
                    </View>
                    <View style={{ marginTop: 6, alignSelf: "flex-start" }}>
                      <StatusPill status={props.appStatuses[offer.id] ?? "PENDING"} />
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
                </PressableScale>
                {/* Le interesás: propuesta (staff de club) o aviso de la agencia. */}
                {props.live && props.appStatuses[offer.id] === "INTERESTED" && !!offer.ownerId && <ProposalAction offer={offer} />}
              </Animated.View>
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
        <NotificationRow key={item.id} item={item} onPress={props.onOpenNotification} onRepDone={props.onRepDone} viewerIsPlayer={props.user.role !== "agency"} />
      ))}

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
              {props.monthReal !== null && (
                <Text style={styles.cardTitle}>
                  {(props.monthReal ? props.monthReal.recruiter : props.user.role === "agency")
                    ? t("month.teaserCandidates", { n: props.monthReal ? props.monthReal.n : MONTH_REVIEW.recruiter.candidates })
                    : t("month.teaserVisits", { n: props.monthReal ? props.monthReal.n : MONTH_REVIEW.player.visits })}
                </Text>
              )}
              <Text style={styles.teaserCta}>{t("month.teaserCta")} →</Text>
            </View>
            <Ionicons name="stats-chart-outline" size={20} color={COLORS.primaryDark} />
          </View>
        </PressableScale>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  gs: { marginTop: 14, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  gsTitle: { fontSize: 18, fontWeight: "800", color: COLORS.ink, letterSpacing: -0.3 },
  gsSub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  gsBar: { height: 6, borderRadius: 3, backgroundColor: COLORS.divider, marginTop: 10, marginBottom: 4, overflow: "hidden" },
  gsFill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  gsRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  gsSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  gsCheck: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  gsCheckOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  gsNum: { fontSize: 13, fontWeight: "700", color: COLORS.muted },
  gsItem: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  gsItemDone: { color: COLORS.muted, textDecorationLine: "line-through" },
  gsTour: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6, alignSelf: "flex-start" },
  searchCard: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.primaryBorder },
  searchIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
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
  appCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, marginBottom: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  appTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink, lineHeight: 20 },
  appMeta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  rowMeta: { fontSize: 13, color: COLORS.muted, flexShrink: 1 },
});
