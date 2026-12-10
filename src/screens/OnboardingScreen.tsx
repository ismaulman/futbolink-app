import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeInLeft, FadeInRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import Crest from "../components/Crest";
import { Profile, User } from "../data";
import { CLUBS, LEAGUES, leagueById } from "../orgs";
import { REGIONS_BY_COUNTRY } from "../playerProfile";
import { COLORS, FONT, RADIUS } from "../theme";
import Button from "../ui/Button";
import Chips from "../ui/Chips";
import CountryField from "../ui/CountryField";
import Input from "../ui/Input";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

type Step = "intent" | "club" | "residence" | "league";

type Props = {
  user: User;
  profile: Profile;
  onDone: (user: User, profile: Profile) => void;
};

// Qué pasos le tocan a cada cuenta, igual que /user/onboarding-status de la web:
// cuerpo técnico → qué quiere hacer (obligatorio) y, si recluta, en qué club trabaja;
// futbolista → dónde vive y, si vive en Italia, en qué club y liga juega. Agencias: nada.
export function onboardingSteps(user: User, intent: User["intent"], country: string): Step[] {
  if (user.role === "agency") return [];
  if (user.role === "staff") {
    return ["intent", ...(intent === "RECRUIT" || intent === "BOTH" ? (["club"] as Step[]) : []), "residence"];
  }
  return ["residence", ...(country === "Italia" ? (["league"] as Step[]) : [])];
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

// Preguntas de bienvenida después de registrarse (OnboardingPrompts de la web).
export default function OnboardingScreen({ user, profile, onDone }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [intent, setIntent] = useState<User["intent"]>(user.intent);
  const [country, setCountry] = useState(profile.location || user.nationality || "");
  const [region, setRegion] = useState(profile.region);
  const [clubCountry, setClubCountry] = useState(profile.location || user.nationality || "");
  const [clubQuery, setClubQuery] = useState("");
  const [clubId, setClubId] = useState("");
  const [clubManual, setClubManual] = useState(false);
  const [clubName, setClubName] = useState("");
  const [leagueId, setLeagueId] = useState("");
  const [i, setI] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);

  const steps = onboardingSteps(user, intent, country);
  const step = steps[Math.min(i, steps.length - 1)];

  const clubsInCountry = useMemo(
    () =>
      CLUBS.filter((c) => leagueById(c.leagueId)?.country === clubCountry).filter(
        (c) => !clubQuery.trim() || norm(c.name).includes(norm(clubQuery)),
      ),
    [clubCountry, clubQuery],
  );
  const leaguesInCountry = LEAGUES.filter((l) => l.country === country);

  const finish = () => {
    feedback.success();
    let career = profile.career;
    const chosen = CLUBS.find((c) => c.id === clubId);
    const currentName = clubManual ? clubName.trim() : chosen?.name;
    if (currentName) {
      const league = chosen ? leagueById(chosen.leagueId)?.name ?? "" : leagueById(leagueId)?.name ?? "";
      const now = new Date();
      const start = `${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
      career = [
        { id: "cur" + Date.now(), club: currentName, country: clubCountry || country, league, start, end: "", category: "Primera" },
        ...career.map((c) => (c.end ? c : { ...c, end: start })),
      ];
    }
    onDone({ ...user, intent }, { ...profile, location: country || profile.location, region, career });
  };

  const next = () => {
    haptic.tap();
    if (i >= steps.length - 1) return finish();
    setDir(1);
    setI(i + 1);
  };
  const back = () => {
    if (i === 0) return;
    setDir(-1);
    setI(i - 1);
  };

  const canNext =
    step === "intent"
      ? !!intent
      : step === "club"
        ? clubManual
          ? clubName.trim().length > 1
          : !!clubId
        : step === "residence"
          ? !!country && (!REGIONS_BY_COUNTRY[country] || !!region)
          : step === "league"
            ? !!leagueId
            : true;

  let title = "";
  let text = "";
  let body = null;

  switch (step) {
    case "intent":
      title = t("onb.intentTitle");
      text = t("onb.intentText");
      body = (
        <View style={styles.stack}>
          {(["JOB", "RECRUIT", "BOTH"] as const).map((v) => {
            const on = intent === v;
            const key = v === "JOB" ? "intentJob" : v === "RECRUIT" ? "intentRecruit" : "intentBoth";
            return (
              <PressableScale key={v} feel="select" onPress={() => setIntent(v)} style={[styles.option, on && styles.optionOn]}>
                <View style={styles.flex}>
                  <Text style={[styles.optionTitle, on && styles.optionTitleOn]}>{t("onb." + key)}</Text>
                  <Text style={styles.optionText}>{t("onb." + key + "Text")}</Text>
                </View>
                <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
              </PressableScale>
            );
          })}
        </View>
      );
      break;
    case "club":
      title = t("onb.clubTitle");
      text = t("onb.clubText");
      body = (
        <>
          <CountryField
            label={t("onb.clubCountryLabel")}
            value={clubCountry}
            onChange={(v: string) => {
              setClubCountry(v);
              setClubId("");
            }}
          />
          {clubManual ? (
            <>
              <Input label={t("onb.clubManualLabel")} value={clubName} onChangeText={setClubName} />
              <Text style={styles.hint}>{t("onb.clubManualHint")}</Text>
              <Button title={t("onb.clubBackToList")} variant="ghost" size="md" onPress={() => setClubManual(false)} />
            </>
          ) : !clubCountry ? (
            <Text style={styles.hint}>{t("onb.clubChooseCountry")}</Text>
          ) : (
            <>
              <View style={styles.search}>
                <Ionicons name="search" size={17} color={COLORS.subtle} />
                <TextInput
                  value={clubQuery}
                  onChangeText={setClubQuery}
                  placeholder={t("onb.clubSearchPlaceholder")}
                  placeholderTextColor={COLORS.subtle}
                  style={styles.searchInput}
                  autoCorrect={false}
                />
              </View>
              <View style={styles.list}>
                {clubsInCountry.map((c, n) => {
                  const on = clubId === c.id;
                  return (
                    <PressableScale
                      key={c.id}
                      feel="select"
                      onPress={() => setClubId(c.id)}
                      scaleTo={0.99}
                      style={[styles.row, n < clubsInCountry.length - 1 && styles.divider]}
                    >
                      <Crest name={c.name} logo={c.logo} size={36} />
                      <View style={styles.flex}>
                        <Text style={styles.rowTitle}>{c.name}</Text>
                        <Text style={styles.rowMeta}>
                          {c.city} · {leagueById(c.leagueId)?.name}
                        </Text>
                      </View>
                      {on && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
                    </PressableScale>
                  );
                })}
                {clubsInCountry.length === 0 && <Text style={[styles.hint, styles.pad]}>{t("onb.clubNoResults")}</Text>}
              </View>
              <Button title={t("onb.clubNotFound")} variant="ghost" size="md" onPress={() => setClubManual(true)} />
            </>
          )}
        </>
      );
      break;
    case "residence":
      title = t("onb.regionTitle");
      text = t("onb.regionText");
      body = (
        <>
          <CountryField
            label={t("onb.countryLabel")}
            value={country}
            onChange={(v: string) => {
              setCountry(v);
              setRegion("");
            }}
          />
          {!!REGIONS_BY_COUNTRY[country] && (
            <>
              <Text style={styles.label}>{t("onb.regionLabel")}</Text>
              <Chips options={REGIONS_BY_COUNTRY[country].map((r) => ({ value: r, label: r }))} value={region} onChange={setRegion} />
            </>
          )}
        </>
      );
      break;
    case "league":
      title = t("onb.leagueTitle");
      text = t("onb.leagueText");
      body = (
        <>
          <Text style={styles.label}>{t("onb.leagueLabel")}</Text>
          <View style={styles.list}>
            {leaguesInCountry.map((l, n) => {
              const on = leagueId === l.id;
              return (
                <PressableScale
                  key={l.id}
                  feel="select"
                  onPress={() => setLeagueId(l.id)}
                  scaleTo={0.99}
                  style={[styles.row, n < leaguesInCountry.length - 1 && styles.divider]}
                >
                  {l.logo ? (
                    <Crest name={l.name} logo={l.logo} size={36} />
                  ) : (
                    <View style={styles.leagueIcon}>
                      <Ionicons name="trophy-outline" size={18} color={COLORS.primaryDark} />
                    </View>
                  )}
                  <View style={styles.flex}>
                    <Text style={styles.rowTitle}>{l.name}</Text>
                    <Text style={styles.rowMeta}>{l.division}</Text>
                  </View>
                  {on && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
                </PressableScale>
              );
            })}
          </View>
          <View style={styles.mt}>
            <Input
              label={t("onb.clubManualLabel")}
              value={clubName}
              onChangeText={(v) => {
                setClubName(v);
                setClubManual(true);
              }}
            />
          </View>
        </>
      );
      break;
  }

  if (!step) return null;
  const optional = step !== "intent";
  const last = i >= steps.length - 1;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        {i > 0 ? (
          <PressableScale onPress={back} style={styles.back} scaleTo={0.9}>
            <Ionicons name="chevron-back" size={22} color={COLORS.ink} />
          </PressableScale>
        ) : (
          <View style={styles.back} />
        )}
        <View style={styles.dots}>
          {steps.map((s, n) => (
            <View key={s} style={[styles.dot, n <= i && styles.dotOn]} />
          ))}
        </View>
        <View style={styles.back} />
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Animated.View key={step} entering={dir === 1 ? FadeInRight.duration(260) : FadeInLeft.duration(260)}>
            <Text style={styles.h1}>{title}</Text>
            <Text style={styles.text}>{text}</Text>
            {body}
          </Animated.View>
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {optional && <Button title={t("onb.later")} variant="ghost" onPress={next} style={styles.later} />}
          <Button title={last ? t("onb.save") : t("wiz.next")} onPress={next} disabled={!canNext} style={styles.flex} />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1, minWidth: 0 },
  mt: { marginTop: 16 },
  pad: { padding: 16 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, height: 56 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", gap: 6 },
  dot: { width: 22, height: 5, borderRadius: 3, backgroundColor: COLORS.divider },
  dotOn: { backgroundColor: COLORS.primary },
  content: { padding: 24, paddingTop: 12, paddingBottom: 40 },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.7 },
  text: { fontSize: 15, color: COLORS.muted, lineHeight: 21, marginTop: 8, marginBottom: 22 },
  label: { fontSize: 14, fontWeight: "500", color: COLORS.muted, marginTop: 6, marginBottom: 10 },
  hint: { fontSize: 14, color: COLORS.muted, lineHeight: 20, marginBottom: 8 },
  stack: { gap: 10 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  optionOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  optionTitle: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  optionTitleOn: { color: COLORS.primaryDark },
  optionText: { fontSize: 14, color: COLORS.muted, marginTop: 3, lineHeight: 19 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  radioOn: { borderColor: COLORS.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.primary },
  search: {
    height: 46,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 16, color: COLORS.ink, fontFamily: FONT.regular },
  list: { borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden", marginBottom: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: COLORS.white },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  rowTitle: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  rowMeta: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  leagueIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  later: { paddingHorizontal: 18 },
});
