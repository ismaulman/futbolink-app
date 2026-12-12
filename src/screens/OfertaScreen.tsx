import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import { shareLinks } from "../deepLinks";
import AgencyApplySheet from "../components/AgencyApplySheet";
import { MatchCard, ReportOfferSheet, ShareFriendSheet, ShareOfferCard } from "../components/OfferExtras";
import * as api from "../api";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import Crest from "../components/Crest";
import Flag from "../components/Flag";
import { FeaturedSeal, OfferLogo, SaveButton } from "../components/OfferCard";
import { Offer, Player } from "../data";
import { tc } from "../i18n";
import { timeAgo } from "../i18n/format";
import { loadOfferTranslation, loadOrgPage } from "../liveData";
import { Club, League } from "../orgs";
import { COLORS, RADIUS, SHADOW } from "../theme";
import PressableScale from "../ui/PressableScale";
import { haptic } from "../ui/feedback";

type IconName = ComponentProps<typeof Ionicons>["name"];

type Props = {
  offer: Offer;
  applied: boolean;
  live?: boolean;
  onBack: () => void;
  onApply: () => void;
  onOpenClub?: (club: Club) => void;
  onOpenLeague?: (league: League) => void;
  onOpenCountry?: (country: string) => void;
  // Es tu oferta: en vez de postularte, ves postulantes, la editás o la borrás (como la web).
  own?: { onApplicants: () => void; onEdit: () => void; onDelete: () => Promise<void> };
  // Agencia (con cuenta real): "Postular jugadores" de su cartera.
  agency?: { myId: string; onOpenPortfolio?: () => void };
  saved?: boolean; // guardada (marcador, como Instagram/TikTok)
  onToggleSave?: () => void;
  me?: Player | null; // jugador que mira: "Tu compatibilidad" (como la web)
};

function Info({ icon, label, value, accent }: { icon: IconName; label: string; value: string; accent?: boolean }) {
  return (
    <View style={styles.info}>
      <View style={styles.infoHead}>
        <Ionicons name={icon} size={15} color={COLORS.muted} />
        <Text style={styles.infoLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={[styles.infoValue, accent && styles.accent]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

// Detalle de oferta como /jobs/[id] de la web: logo grande, destacada, país y liga
// enlazados, datos con íconos, traducción, requisitos y descripción.
export default function OfertaScreen({ offer, applied, live, onBack, onApply, onOpenClub, onOpenLeague, onOpenCountry, own, agency, saved, onToggleSave, me }: Props) {
  const [friendOpen, setFriendOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [stats, setStats] = useState<{ saves: number; views: number } | null>(null);
  // Como la web: cuenta la visita (si no es tuya) y muestra visitas y veces guardada.
  useEffect(() => {
    if (!live) return;
    if (!own) api.recordJobView(offer.id);
    api.fetchJobStats(offer.id).then(setStats);
  }, [live, offer.id]);
  const [agencyOpen, setAgencyOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const [org, setOrg] = useState<{ club?: Club; league?: League }>({});
  const [tr, setTr] = useState<{ title: string; description: string } | null>(null);
  const [trLoading, setTrLoading] = useState(false);
  const [showTr, setShowTr] = useState(false);
  const [logoBroken, setLogoBroken] = useState(false);

  useEffect(() => {
    if (!live || !offer.orgPageId) return;
    let alive = true;
    loadOrgPage(offer.orgPageId)
      .then((r) => alive && setOrg(r))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [live, offer.orgPageId]);

  const translate = async () => {
    haptic.select();
    if (tr) return setShowTr((v) => !v);
    setTrLoading(true);
    try {
      const res = await loadOfferTranslation(offer.id, i18n.language.slice(0, 2));
      setTr({ title: res.title, description: res.description });
      setShowTr(true);
    } catch {
    } finally {
      setTrLoading(false);
    }
  };

  const age =
    offer.minAge && offer.maxAge
      ? t("offer.ageRange", { min: offer.minAge, max: offer.maxAge })
      : offer.minAge
        ? t("offer.ageFrom", { min: offer.minAge })
        : offer.maxAge
          ? t("offer.ageTo", { max: offer.maxAge })
          : t("offer.noLimit");
  const title = showTr && tr ? tr.title : offer.title;
  const description = showTr && tr ? tr.description : offer.description;

  const rows: [IconName, string, string, boolean?][] = [
    ["location-outline", t("offer.location"), offer.region],
    ["football-outline", offer.type === "player" ? t("offer.positions") : t("offer.role"), offer.positions.map(tc).join(", ")],
    ["trophy-outline", t("offer.category"), tc(offer.category)],
    ["calendar-outline", t("offer.contractDuration"), offer.contractDuration],
    ["document-text-outline", t("offer.contract"), offer.contractTypes ?? ""],
    ["person-outline", t("offer.age"), age],
    ["card-outline", t("offer.euPassport"), offer.euPassport === "Si" ? t("offer.euRequired") : t("offer.euNotRequired"), offer.euPassport === "Si"],
    ["male-female-outline", t("offer.gender"), tc(offer.sportGenres)],
    ["ribbon-outline", t("offer.minExperience"), tc(offer.minExperience)],
    ["airplane-outline", t("offer.travel"), offer.availabilityToTravel === "Si" ? t("common.yes") : ""],
  ];

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={onBack} hitSlop={10} style={styles.back}>
          <Ionicons name="chevron-back" size={24} color={COLORS.ink} />
        </Pressable>
        <View style={{ flex: 1 }} />
        {onToggleSave && !own && (
          <View style={[styles.back, { marginRight: 2 }]}>
            <SaveButton saved={!!saved} onPress={onToggleSave} />
          </View>
        )}
        {live && (
          <Pressable
            onPress={() => {
              haptic.tap();
              const url = shareLinks.offer(offer.id);
              Share.share({ message: `${offer.title} · FutboLink\n${url}`, url }).catch(() => undefined);
            }}
            hitSlop={8}
            style={[styles.back, { marginRight: 4 }]}
            accessibilityLabel={t("common.share")}
          >
            <Ionicons name="share-outline" size={22} color={COLORS.ink} />
          </Pressable>
        )}
        {live && (
          <Pressable onPress={translate} hitSlop={8} style={[styles.translate, showTr && styles.translateOn]}>
            {trLoading ? <ActivityIndicator size="small" color={COLORS.primaryDark} /> : <Ionicons name="language-outline" size={16} color={COLORS.primaryDark} />}
            <Text style={styles.translateText}>{showTr ? t("offer.original") : t("offer.translate")}</Text>
          </Pressable>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {own && (
          <Animated.View entering={FadeIn} style={styles.ownBox}>
            <Ionicons name="ribbon-outline" size={20} color={COLORS.primaryDark} />
            <View style={styles.flex}>
              <Text style={styles.ownKicker}>{t("offer.ownOfferKicker")}</Text>
              <Text style={styles.ownTitle}>{t("offer.ownOfferTitle")}</Text>
              <Text style={styles.ownText}>{t("offer.ownOfferText")}</Text>
            </View>
          </Animated.View>
        )}
        <Animated.View entering={FadeIn.duration(300)} style={styles.hero}>
          <OfferLogo offer={offer} size={112} />
        </Animated.View>

        {offer.featured && (
          <View style={styles.featured}>
            <FeaturedSeal size={16} />
            <Text style={styles.featuredText}>{t("offer.featured")}</Text>
          </View>
        )}
        <Text style={styles.title}>{title}</Text>
        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={13} color={COLORS.muted} />
          <Text style={styles.metaText}>
            {t("jd.publishedPrefixLabel")} {timeAgo(t, offer.postedHoursAgo).replace(/^./, (c) => c.toLowerCase())}
          </Text>
          {!!stats && stats.views > 0 && (
            <>
              <Text style={styles.metaDot}>·</Text>
              <Ionicons name="eye-outline" size={13} color={COLORS.muted} />
              <Text style={styles.metaText}>
                {stats.views} {t("jd.offerViewsLabel")}
              </Text>
            </>
          )}
          {!!stats && stats.saves > 0 && (
            <>
              <Text style={styles.metaDot}>·</Text>
              <Ionicons name="bookmark-outline" size={12} color={COLORS.muted} />
              <Text style={styles.metaText}>
                {stats.saves} {t("jd.offerSavesLabel")}
              </Text>
            </>
          )}
        </View>

        {/* País, club y liga: enlazados como en la web */}
        <View style={styles.links}>
          {!!offer.country && (
            <PressableScale onPress={() => onOpenCountry?.(offer.country)} feel="select" style={styles.chip}>
              <Flag country={offer.country} size={18} />
              <Text style={styles.chipText}>{tc(offer.country)}</Text>
            </PressableScale>
          )}
          {/* El club que publica nunca se muestra (regla de FutboLink); solo a quien la publicó. */}
          {!!org.club && !!own && (
            <PressableScale onPress={() => onOpenClub?.(org.club!)} feel="select" style={styles.chip}>
              <Crest name={org.club.name} logo={org.club.logo} size={20} />
              <Text style={styles.chipText}>{org.club.name}</Text>
            </PressableScale>
          )}
          {!!org.league && (
            <PressableScale onPress={() => onOpenLeague?.(org.league!)} feel="select" style={styles.chip}>
              {org.league.logo ? <Crest name={org.league.name} logo={org.league.logo} size={20} /> : <Ionicons name="trophy-outline" size={15} color={COLORS.primaryDark} />}
              <Text style={styles.chipText}>{org.league.name}</Text>
            </PressableScale>
          )}
        </View>

        <View style={styles.salaryBox}>
          <Text style={styles.salaryLabel}>{t("offer.salaryLabel")}</Text>
          <Text style={styles.salary}>{offer.salary || t("api.salaryOpen")}</Text>
        </View>

        {me !== undefined && !own && !agency && <MatchCard player={me} offer={offer} />}

        <View style={styles.grid}>
          {rows
            .filter(([, , v]) => !!v && v !== "—")
            .map(([icon, label, value, accent]) => (
              <Info key={label} icon={icon} label={label} value={value} accent={accent} />
            ))}
        </View>

        {offer.requirements.length > 0 && (
          <>
            <Text style={styles.section}>{t("offer.skills")}</Text>
            <View style={styles.card}>
              {offer.requirements.map((item) => (
                <View key={item} style={styles.bullet}>
                  <Ionicons name="checkmark" size={18} color={COLORS.primaryDark} />
                  <Text style={styles.bulletText}>{item}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {offer.extras.length > 0 && (
          <>
            <Text style={styles.section}>{t("offer.benefits")}</Text>
            <View style={styles.perks}>
              {offer.extras.map((item) => (
                <View key={item} style={styles.perk}>
                  <Ionicons name="checkmark-circle" size={15} color={COLORS.primaryDark} />
                  <Text style={styles.perkText}>{tc(item)}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {!!description && (
          <>
            <Text style={styles.section}>{t("offer.description")}</Text>
            <View style={styles.card}>
              <Text style={styles.body}>{description}</Text>
            </View>
          </>
        )}

        <ShareOfferCard offer={offer} onFriend={live ? () => setFriendOpen(true) : undefined} />

        {!own && (
          <Pressable onPress={() => (haptic.tap(), setReportOpen(true))} style={styles.report} hitSlop={6}>
            <Ionicons name="flag-outline" size={14} color={COLORS.muted} />
            <Text style={styles.reportText}>{t("jd.reportSuspiciousLabel")}</Text>
          </Pressable>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        {own ? (
          <View style={styles.ownActions}>
            <Pressable
              onPress={() =>
                Alert.alert(t("panel.deleteTitle"), t("panel.deleteText", { title: offer.title }), [
                  { text: t("apps.cancel"), style: "cancel" },
                  {
                    text: t("panel.delete"),
                    style: "destructive",
                    onPress: async () => {
                      setDeleting(true);
                      try {
                        await own.onDelete();
                        haptic.success();
                      } catch (e) {
                        setDeleting(false);
                        Alert.alert(t("api.errServer"), (e as Error)?.message ?? "");
                      }
                    },
                  },
                ])
              }
              disabled={deleting}
              style={[styles.iconBtn, { borderColor: "#FECACA" }]}
              accessibilityLabel={t("panel.delete")}
            >
              {deleting ? <ActivityIndicator size="small" color={COLORS.danger} /> : <Ionicons name="trash-outline" size={20} color={COLORS.danger} />}
            </Pressable>
            <Pressable onPress={() => (haptic.tap(), own.onEdit())} style={[styles.iconBtn, { flex: 1, flexDirection: "row", gap: 6 }]}>
              <Ionicons name="create-outline" size={19} color={COLORS.ink} />
              <Text style={styles.editText}>{t("panel.edit")}</Text>
            </Pressable>
            <Pressable onPress={() => (haptic.tap(), own.onApplicants())} style={({ pressed }) => [styles.applyButton, { flex: 1.6 }, pressed && styles.pressed]}>
              <Ionicons name="people-outline" size={18} color={COLORS.white} />
              <Text style={styles.applyText}>{t("panel.applicants")}</Text>
            </Pressable>
          </View>
        ) : agency ? (
          <Pressable onPress={() => (haptic.tap(), setAgencyOpen(true))} style={({ pressed }) => [styles.applyButton, pressed && styles.pressed]}>
            <Ionicons name="people-outline" size={18} color={COLORS.white} />
            <Text style={styles.applyText}>{t("ao.title")}</Text>
          </Pressable>
        ) : (
          <>
          {!applied && (
            <View style={styles.interestRow}>
              <Text style={styles.interestKicker}>{t("jd.interestedInOfferLabel")}</Text>
              <View style={styles.oppBadge}>
                <Text style={styles.oppText}>{t("jd.opportunityBadge")}</Text>
              </View>
            </View>
          )}
          <Pressable onPress={onApply} disabled={applied} style={({ pressed }) => [styles.applyButton, applied && styles.appliedButton, pressed && styles.pressed]}>
            <Ionicons name={applied ? "checkmark-circle" : "paper-plane-outline"} size={18} color={applied ? COLORS.primaryDark : COLORS.white} />
            <Text style={[styles.applyText, applied && styles.appliedText]}>{applied ? t("offer.appliedFull") : t("offer.applyNow")}</Text>
          </Pressable>
          </>
        )}
      </View>
      {live && <ShareFriendSheet open={friendOpen} offer={offer} onClose={() => setFriendOpen(false)} />}
      <ReportOfferSheet open={reportOpen} offer={offer} onClose={() => setReportOpen(false)} />
      {agency && (
        <AgencyApplySheet
          open={agencyOpen}
          myId={agency.myId}
          jobId={offer.id}
          jobTitle={offer.title}
          onClose={() => setAgencyOpen(false)}
          onOpenPortfolio={
            agency.onOpenPortfolio
              ? () => {
                  setAgencyOpen(false);
                  agency.onOpenPortfolio?.();
                }
              : undefined
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: 4, marginTop: 6 },
  metaText: { fontSize: 12, color: COLORS.muted },
  metaDot: { fontSize: 12, color: COLORS.subtle, marginHorizontal: 2 },
  report: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 22, paddingVertical: 8 },
  reportText: { fontSize: 13, color: COLORS.muted, textDecorationLine: "underline" },
  interestRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  interestKicker: { fontSize: 13, fontWeight: "600", color: COLORS.muted },
  oppBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: COLORS.primarySoft },
  oppText: { fontSize: 11, fontWeight: "800", color: COLORS.primaryDark },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.85 },
  screen: { flex: 1, backgroundColor: COLORS.background },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, height: 50 },
  back: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  translate: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.primaryBorder, backgroundColor: COLORS.white },
  translateOn: { backgroundColor: COLORS.primarySoft },
  translateText: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  content: { padding: 16, paddingBottom: 30 },
  hero: { alignItems: "center", paddingVertical: 8 },
  logo: { width: 120, height: 120 },
  featured: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "center", marginTop: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, backgroundColor: "#FEF6E0" },
  featuredText: { fontSize: 12, fontWeight: "700", color: "#9A6B00" },
  title: { fontSize: 24, lineHeight: 30, fontWeight: "800", color: COLORS.ink, textAlign: "center", marginTop: 14, letterSpacing: -0.3 },
  links: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 14 },
  chip: { flexDirection: "row", alignItems: "center", gap: 7, height: 36, paddingHorizontal: 12, borderRadius: RADIUS.pill, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  chipText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  salaryBox: { marginTop: 18, paddingVertical: 14, paddingHorizontal: 16, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft, alignItems: "center" },
  salaryLabel: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark, textTransform: "uppercase", letterSpacing: 0.6 },
  salary: { fontSize: 22, fontWeight: "800", color: COLORS.ink, marginTop: 2, textAlign: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  infoHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  perks: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  perk: { flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 12, borderRadius: RADIUS.pill, backgroundColor: COLORS.primarySoft },
  perkText: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  posted: { fontSize: 12, color: COLORS.muted },
  card: { marginTop: 10, padding: 16, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  info: { width: "50%", paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth, borderColor: COLORS.border },
  infoLabel: { fontSize: 12, color: COLORS.muted, flexShrink: 1 },
  infoValue: { fontSize: 15, fontWeight: "700", color: COLORS.ink, marginTop: 4 },
  accent: { color: COLORS.primaryDark },
  section: { fontSize: 17, fontWeight: "800", color: COLORS.ink, marginTop: 24 },
  bullet: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 6 },
  bulletText: { flex: 1, fontSize: 15, color: COLORS.ink },
  body: { fontSize: 15, lineHeight: 23, color: COLORS.ink },
  footer: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: COLORS.white, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  applyButton: { flexDirection: "row", gap: 8, height: 52, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  appliedButton: { backgroundColor: COLORS.primarySoft },
  applyText: { fontSize: 16, fontWeight: "700", color: COLORS.white },
  appliedText: { color: COLORS.primaryDark },
  ownBox: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 14, marginBottom: 6, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.primaryBorder },
  ownKicker: { fontSize: 11, fontWeight: "800", color: COLORS.primaryDark, textTransform: "uppercase", letterSpacing: 0.6 },
  ownTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink, marginTop: 2 },
  ownText: { fontSize: 13, color: COLORS.muted, lineHeight: 18, marginTop: 2 },
  ownActions: { flexDirection: "row", gap: 8 },
  iconBtn: { width: 52, height: 52, borderRadius: RADIUS.sm, borderWidth: 1.5, borderColor: COLORS.border, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.white },
  editText: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
});
