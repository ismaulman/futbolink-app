import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import * as api from "../api";
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import { Role } from "../data";
import { MONTH_REVIEW, PLATFORM_YEAR, PlayerNumbers, RecruiterNumbers, YEAR_REVIEW } from "../growth";
import { COLORS, RADIUS } from "../theme";

type Props = { role: Role; name: string; onBack: () => void; live?: boolean };
type Stat = { value: number; label: string };
type Slide = { key: string; kicker: string; title: string; big?: string; text?: string; stats?: Stat[] };

const fmt = (n: number) => n.toLocaleString();

// "Tu mes" y "Tu año" en FutboLink (/tu-mes y /tu-anio de la web): los números del
// perfil (jugador o staff) o de las búsquedas (agencia), y un resumen para compartir.
const ZERO_PLAYER: PlayerNumbers = { visits: 0, impressions: 0, recruiterViewers: 0, topCountries: [], interest: 0, proposals: 0, applications: 0, topPercent: null };
const ZERO_RECRUITER: RecruiterNumbers = { offers: 0, candidates: 0, proposalsSent: 0, profilesViewed: 0, signings: 0 };

export default function ReviewScreen({ role, name, onBack, live }: Props) {
  const { t, i18n } = useTranslation();
  const [mode, setMode] = useState<"month" | "year">("month");
  const [slide, setSlide] = useState(0);
  // Con cuenta real: los números del servidor (como /tu-mes y /tu-ano de la web). En demo: el ejemplo.
  const [realMonth, setRealMonth] = useState<api.ReviewData | null | undefined>(live ? undefined : null);
  const [realYear, setRealYear] = useState<api.ReviewData | null>(null);
  useEffect(() => {
    if (!live) return;
    api.fetchMonthReview().then(setRealMonth);
    api.fetchYearReview().then(setRealYear);
  }, [live]);
  const isRecruiter = live ? realMonth?.kind === "RECRUITER" : role === "agency";
  const MONTH = live ? { player: realMonth?.player ?? ZERO_PLAYER, recruiter: realMonth?.recruiter ?? ZERO_RECRUITER } : MONTH_REVIEW;
  const YEAR = live ? { player: realYear?.player ?? ZERO_PLAYER, recruiter: realYear?.recruiter ?? ZERO_RECRUITER } : YEAR_REVIEW;
  const PLATFORM = live ? (realYear?.platform ?? { offers: 0, proposals: 0, signings: 0 }) : PLATFORM_YEAR;
  const yearOpen = !live || !!realYear?.available;
  const year = (live && realYear?.year) || new Date().getFullYear();
  const firstName = name.split(" ")[0] || name;

  // ---------------------------------------------------------------- mes
  const monthStats = (): Stat[] => {
    if (isRecruiter) {
      const r = MONTH.recruiter;
      return [
        { value: r.offers, label: t("month.statOffers") },
        { value: r.candidates, label: t("month.statCandidates") },
        { value: r.proposalsSent, label: t("month.statProposalsSent") },
        { value: r.profilesViewed, label: t("month.statProfilesViewed") },
      ];
    }
    const p = MONTH.player;
    const out: Stat[] = [{ value: p.visits, label: t("month.statVisits") }];
    if (p.impressions > 0) out.push({ value: p.impressions, label: t("month.statImpressions") });
    if (p.recruiterViewers > 0) out.push({ value: p.recruiterViewers, label: t("month.statViewers") });
    out.push({ value: p.interest, label: t("month.statInterest") });
    out.push({ value: p.proposals, label: t("month.statProposals") });
    if (p.applications > 0) out.push({ value: p.applications, label: t("month.statApplications") });
    return out;
  };

  // ---------------------------------------------------------------- año
  const monthName = (m: number) => {
    try {
      return new Date(year, m - 1, 1).toLocaleString(i18n.language, { month: "long" });
    } catch {
      return String(m);
    }
  };

  const yearSlides = (): Slide[] => {
    const slides: Slide[] = [
      {
        key: "intro",
        kicker: t("year.kicker", { year }),
        title: t("year.introTitleName", { name: firstName, year }),
        text: t("year.introText"),
      },
    ];
    if (isRecruiter) {
      const r: RecruiterNumbers = YEAR.recruiter;
      slides.push({
        key: "offers",
        kicker: t("year.offersKicker"),
        title: t("year.offersTitle"),
        stats: [
          { value: r.offers, label: t("year.statOffers") },
          { value: r.candidates, label: t("year.statCandidates") },
        ],
      });
      slides.push({
        key: "scouting",
        kicker: t("year.scoutingKicker"),
        title: t("year.scoutingTitle"),
        stats: [
          { value: r.profilesViewed, label: t("year.statProfilesViewed") },
          { value: r.proposalsSent, label: t("year.statProposalsSent") },
          { value: r.signings, label: t("year.statSignings") },
        ],
      });
    } else {
      const p: PlayerNumbers = YEAR.player;
      slides.push({
        key: "visits",
        kicker: t("year.visitsKicker"),
        big: fmt(p.visits),
        title: t("year.visitsTitle"),
        text: p.bestMonth ? t("year.bestMonth", { month: monthName(p.bestMonth.month), n: fmt(p.bestMonth.visits) }) : undefined,
      });
      if (p.impressions > 0)
        slides.push({ key: "impr", kicker: t("year.impressionsKicker"), big: fmt(p.impressions), title: t("year.impressionsTitle") });
      slides.push({
        key: "viewers",
        kicker: t("year.viewersKicker"),
        big: p.recruiterViewers > 0 ? fmt(p.recruiterViewers) : undefined,
        title: p.recruiterViewers > 0 ? t("year.viewersTitle") : t("year.countriesTitle"),
        text: p.topCountries.length ? `${t("year.countriesText")} ${p.topCountries.join(", ")}` : undefined,
      });
      slides.push({
        key: "interest",
        kicker: t("year.interestKicker"),
        title: t("year.interestTitle"),
        stats: [
          { value: p.interest, label: t("year.statInterest") },
          { value: p.proposals, label: t("year.statProposals") },
          { value: p.applications, label: t("year.statApplications") },
        ],
      });
      if (p.topPercent !== null)
        slides.push({ key: "top", kicker: t("year.topKicker"), big: `Top ${p.topPercent}%`, title: t("year.topTitle") });
    }
    slides.push({
      key: "platform",
      kicker: t("year.platformKicker", { year }),
      title: t("year.platformTitle"),
      stats: [
        { value: PLATFORM.offers, label: t("year.statPlatformOffers") },
        { value: PLATFORM.proposals, label: t("year.statPlatformProposals") },
        { value: PLATFORM.signings, label: t("year.statPlatformSignings") },
      ],
    });
    slides.push({ key: "share", kicker: t("year.shareKicker"), title: t("year.shareTitle"), text: t("year.shareText") });
    return slides;
  };

  const shareNumbers = (header: string, stats: Stat[], footer: string) => {
    const lines = stats.map((s) => `• ${fmt(s.value)} ${s.label}`).join("\n");
    Share.share({ message: `${header}\n\n${lines}\n\n${footer}` }).catch(() => {});
  };

  const Tabs = (
    <View style={styles.tabs}>
      {(yearOpen ? (["month", "year"] as const) : (["month"] as const)).map((m) => (
        <Pressable key={m} onPress={() => setMode(m)} style={[styles.tab, mode === m && styles.tabOn]}>
          <Text style={[styles.tabText, mode === m && styles.tabTextOn]}>{t(m === "month" ? "review.tabMonth" : "review.tabYear")}</Text>
        </Pressable>
      ))}
    </View>
  );

  if (live && realMonth === undefined) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title={t("review.open")} onBack={onBack} />
        <ActivityIndicator style={{ marginTop: 40 }} color={COLORS.primary} />
      </View>
    );
  }

  if (mode === "month" || !yearOpen) {
    const stats = monthStats();
    const p = MONTH.player;
    return (
      <View style={styles.screen}>
        <ScreenHeader title={t("review.open")} onBack={onBack} />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {Tabs}
          <Text style={styles.kicker}>{t("month.kicker")}</Text>
          <Text style={styles.h1}>{t("month.titleName", { name: firstName })}</Text>
          <Text style={styles.sub}>{t("month.subtitle")}</Text>
          <View style={styles.grid}>
            {stats.map((s) => (
              <View key={s.label} style={styles.cell}>
                <Text style={styles.cellValue}>{fmt(s.value)}</Text>
                <Text style={styles.cellLabel}>{s.label}</Text>
              </View>
            ))}
          </View>
          {!isRecruiter && p.topPercent !== null && <Text style={styles.highlight}>{t("month.topPercent", { n: p.topPercent })}</Text>}
          {!isRecruiter && p.topCountries.length > 0 && (
            <Text style={styles.sub}>{t("month.countries", { list: p.topCountries.join(", ") })}</Text>
          )}
          <Pressable
            onPress={() => shareNumbers(t("month.title"), stats, t("month.shareMessage"))}
            style={({ pressed }) => [styles.primary, pressed && styles.dim]}
          >
            <Ionicons name="share-social-outline" size={16} color={COLORS.white} />
            <Text style={styles.primaryText}>{t("month.share")}</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  const slides = yearSlides();
  const i = Math.min(slide, slides.length - 1);
  const s = slides[i];
  const last = i === slides.length - 1;

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("review.open")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {Tabs}
        <View style={styles.progress}>
          {slides.map((x, n) => (
            <View key={x.key} style={[styles.bar, n <= i && styles.barOn]} />
          ))}
        </View>
        <View style={styles.story}>
          <Text style={styles.storyKicker}>{s.kicker}</Text>
          {s.big && <Text style={styles.big}>{s.big}</Text>}
          <Text style={styles.storyTitle}>{s.title}</Text>
          {s.text && <Text style={styles.storyText}>{s.text}</Text>}
          {s.stats && (
            <View style={styles.storyStats}>
              {s.stats.map((x) => (
                <View key={x.label} style={styles.storyStat}>
                  <Text style={styles.storyStatValue}>{fmt(x.value)}</Text>
                  <Text style={styles.storyStatLabel}>{x.label}</Text>
                </View>
              ))}
            </View>
          )}
          {last && (
            <Pressable
              onPress={() => {
                const own: Stat[] = isRecruiter
                  ? [
                      { value: YEAR.recruiter.offers, label: t("year.statOffers") },
                      { value: YEAR.recruiter.candidates, label: t("year.statCandidates") },
                      { value: YEAR.recruiter.proposalsSent, label: t("year.statProposalsSent") },
                    ]
                  : [
                      { value: YEAR.player.visits, label: t("month.statVisits") },
                      { value: YEAR.player.proposals, label: t("year.statProposals") },
                      { value: YEAR.player.interest, label: t("year.statInterest") },
                    ];
                shareNumbers(t("year.kicker", { year }), own, t("year.shareMessage", { year }));
              }}
              style={({ pressed }) => [styles.storyShare, pressed && styles.dim]}
            >
              <Ionicons name="share-social-outline" size={16} color={COLORS.primaryDark} />
              <Text style={styles.storyShareText}>{t("year.share")}</Text>
            </Pressable>
          )}
        </View>
        <View style={styles.nav}>
          <Pressable disabled={i === 0} onPress={() => setSlide(i - 1)} style={[styles.navBtn, i === 0 && styles.off]}>
            <Ionicons name="chevron-back" size={16} color={COLORS.ink} />
            <Text style={styles.navText}>{t("year.prev")}</Text>
          </Pressable>
          <Pressable disabled={last} onPress={() => setSlide(i + 1)} style={[styles.navBtn, last && styles.off]}>
            <Text style={styles.navText}>{t("year.next")}</Text>
            <Ionicons name="chevron-forward" size={16} color={COLORS.ink} />
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 32 },
  tabs: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    padding: 3,
    marginBottom: 18,
  },
  tab: { flex: 1, paddingVertical: 8, alignItems: "center", borderRadius: RADIUS.sm - 2 },
  tabOn: { backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border },
  tabText: { fontSize: 13, fontWeight: "500", color: COLORS.muted },
  tabTextOn: { color: COLORS.ink },
  kicker: { fontSize: 11, fontWeight: "600", color: COLORS.primaryDark, textTransform: "uppercase", letterSpacing: 0.5 },
  h1: { fontSize: 22, fontWeight: "600", color: COLORS.ink, marginTop: 4 },
  sub: { fontSize: 14, color: COLORS.muted, marginTop: 6, lineHeight: 20 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 },
  cell: {
    width: "48%",
    flexGrow: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  cellValue: { fontSize: 22, fontWeight: "600", color: COLORS.ink },
  cellLabel: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  highlight: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark, marginTop: 16 },
  primary: {
    marginTop: 20,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryText: { fontSize: 15, fontWeight: "500", color: COLORS.white },
  dim: { opacity: 0.85 },
  progress: { flexDirection: "row", gap: 4, marginBottom: 12 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: COLORS.divider },
  barOn: { backgroundColor: COLORS.primary },
  story: {
    minHeight: 380,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.brand,
    padding: 24,
    justifyContent: "center",
  },
  storyKicker: { fontSize: 12, fontWeight: "600", color: COLORS.primaryBorder, textTransform: "uppercase", letterSpacing: 0.5 },
  big: { fontSize: 52, fontWeight: "600", color: COLORS.white, marginTop: 10 },
  storyTitle: { fontSize: 22, fontWeight: "600", color: COLORS.white, marginTop: 8, lineHeight: 28 },
  storyText: { fontSize: 15, color: COLORS.primarySoft, marginTop: 12, lineHeight: 21 },
  storyStats: { marginTop: 18, gap: 12 },
  storyStat: { borderTopWidth: 1, borderTopColor: COLORS.onBrandLine, paddingTop: 10 },
  storyStatValue: { fontSize: 28, fontWeight: "600", color: COLORS.white },
  storyStatLabel: { fontSize: 13, color: COLORS.primarySoft },
  storyShare: {
    marginTop: 22,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.white,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  storyShareText: { fontSize: 15, fontWeight: "500", color: COLORS.primaryDark },
  nav: { flexDirection: "row", justifyContent: "space-between", marginTop: 14 },
  navBtn: { flexDirection: "row", alignItems: "center", gap: 4, padding: 8 },
  navText: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
  off: { opacity: 0.3 },
});
