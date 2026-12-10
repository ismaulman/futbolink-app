import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { ComponentProps, ReactNode, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInLeft, FadeInRight, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import Crest from "../components/Crest";
import Flag from "../components/Flag";
import { abbrOf, MiniPitch } from "../components/PositionField";
import ScreenHeader from "../components/ScreenHeader";
import ScheduleSheet from "../components/ScheduleSheet";
import { EXTRAS, OfferType, POSITIONS, SPORT_GENRES, STAFF_ROLES } from "../data";
import { countryCode } from "../flags";
import { tc } from "../i18n";
import { ALL_POSITIONS, EMPTY_DRAFT, OFFER_EXPERIENCE, OfferDraft } from "../offerDraft";
import { REGIONS_BY_ISO } from "../regionsByIso";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import CountryField from "../ui/CountryField";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

type Props = {
  onPublish: (draft: OfferDraft) => void;
  onBack: () => void;
  initial?: OfferDraft; // editar una oferta existente
  reusable?: { id: string; title: string; draft: OfferDraft }[]; // ofertas propias para duplicar
  defaultLogo?: string; // logo/foto del perfil
  busy?: boolean; // publicando en el servidor
  error?: string | null;
  requireLogo?: boolean; // con sesión real, como en la web
  live?: boolean; // memoria del ofertante, IA y páginas de organizaciones
  admin?: boolean; // admin: anónima, nivel y programar la publicación (como en el panel de la web)
  seed?: Partial<OfferDraft>; // oferta nueva ya cargada (p. ej. "Publicar esta búsqueda" del Recruit Match)
};

// Mismos pasos que el asistente de la web (Perfil, Posición, Ubicación, Condiciones, Presentación),
// pero de a una pregunta por pantalla, como "Editar perfil".
type StepKey = "role" | "position" | "location" | "org" | "pay" | "reqs" | "benefits" | "description" | "logo" | "review";
const STEPS: StepKey[] = ["role", "position", "location", "org", "pay", "reqs", "benefits", "description", "logo", "review"];
const OPTIONAL: StepKey[] = ["org", "benefits"];
type Icon = ComponentProps<typeof Ionicons>["name"];
const STEP_ICON: Record<StepKey, Icon> = {
  role: "people-outline",
  position: "football-outline",
  location: "location-outline",
  org: "shield-outline",
  pay: "cash-outline",
  reqs: "checkmark-done-outline",
  benefits: "gift-outline",
  description: "document-text-outline",
  logo: "image-outline",
  review: "eye-outline",
};
const GENRE_ICON: Record<string, string> = { Masculino: "♂", Femenino: "♀", Ambos: "⚥", Indistinto: "◉" };
const PLAYER_POSITIONS = POSITIONS.filter((p) => p !== "Todas");
const DESC_MAX = 1500;

type Mode = "chooser" | "write" | "duplicate" | "wizard";

export default function PublishOfferScreen({
  onPublish,
  onBack,
  initial,
  reusable = [],
  defaultLogo,
  busy,
  error,
  requireLogo,
  live,
  admin,
  seed,
}: Props) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const editing = !!initial;
  const [draft, setDraft] = useState<OfferDraft>(initial ?? { ...EMPTY_DRAFT, logo: defaultLogo ?? "", ...(admin ? { anonymous: true, tier: "BASIC" as const } : {}), ...seed });
  const [schedOpen, setSchedOpen] = useState(false);
  const [mode, setMode] = useState<Mode>(editing || seed ? "wizard" : "chooser");
  const [step, setStep] = useState(editing ? STEPS.indexOf("review") : 0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [titleEdited, setTitleEdited] = useState(!!initial?.title);
  const [aiNote, setAiNote] = useState<{ missing: string[]; question: string } | null>(null);
  const [memory, setMemory] = useState<Awaited<ReturnType<typeof api.fetchOfferMemory>> | null>(null);

  const update = (patch: Partial<OfferDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const isPlayer = draft.type === "player";

  // Como la web: se arranca con el país, los beneficios y la organización de la última oferta.
  useEffect(() => {
    if (!live || editing) return;
    api
      .fetchOfferMemory()
      .then((m) => {
        setMemory(m);
        setDraft((d) => ({
          ...d,
          country: d.country || m.country,
          extras: d.extras.length ? d.extras : m.extras,
          ...(m.orgPageId && !d.orgPageId ? { orgPageId: m.orgPageId, orgName: m.orgName, logo: m.orgLogo || d.logo } : {}),
        }));
      })
      .catch(() => undefined);
  }, [live, editing]);

  // Título automático: rol/posición – organización o país (se puede editar en la revisión).
  const roleLabel = isPlayer
    ? draft.positions.includes(ALL_POSITIONS)
      ? t("publish.allPositions")
      : draft.positions.map((p) => tc(p)).join(" / ") || t("pw.player")
    : draft.position
      ? tc(draft.position)
      : t("pw.staff");
  const suggestedTitle = [roleLabel, draft.orgName || tc(draft.country)].filter(Boolean).join(" – ");
  const title = titleEdited ? draft.title : suggestedTitle;

  const minAge = parseInt(draft.minAge || "0", 10);
  const maxAge = parseInt(draft.maxAge || "0", 10);
  const done: Record<StepKey, boolean> = {
    role: true,
    position: isPlayer ? draft.positions.length > 0 : !!draft.position,
    location: !!draft.country.trim() && !!draft.city.trim(),
    org: !!draft.orgPageId,
    pay: !!draft.salary.trim() && minAge > 0 && maxAge > 0 && minAge <= maxAge,
    reqs: true,
    benefits: draft.extras.length > 0,
    description: !!draft.description.trim(), // la web no deja publicar sin descripción
    logo: !requireLogo || !!draft.logo || !!draft.orgPageId, // logo o una organización elegida (pone su logo)
    review: true,
  };
  const required = STEPS.filter((k) => !OPTIONAL.includes(k) && k !== "review");
  const missing = required.filter((k) => !done[k]);
  const percent = Math.round(((step + 1) / STEPS.length) * 100);

  const goStep = (i: number, d: 1 | -1 = 1) => {
    setDir(d);
    setStep(i);
  };
  const k = STEPS[step];
  const next = () => {
    haptic.tap();
    if (k === "review") {
      if (missing.length) {
        haptic.warning();
        goStep(STEPS.indexOf(missing[0]), -1);
        return;
      }
      feedback.success();
      onPublish({
        ...draft,
        title,
        position: isPlayer ? (draft.positions.find((p) => p !== ALL_POSITIONS) ?? "") : draft.position,
      });
      return;
    }
    goStep(step + 1);
  };
  const back = () => {
    if (step === 0 || (editing && k === "review")) {
      if (editing) onBack();
      else setMode("chooser");
      return;
    }
    goStep(step - 1, -1);
  };

  // ------------------------------------------------------------ elegir cómo cargarla
  if (mode === "chooser") {
    return (
      <View style={styles.screen}>
        <ScreenHeader title={t("pw.title")} onBack={onBack} />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.kicker}>{t("pw.kicker")}</Text>
          <Text style={styles.h1}>{t("pw.chooserTitle")}</Text>
          <Text style={styles.lead}>{t("pw.chooserLead")}</Text>
          <ChoiceCard
            icon="list-outline"
            title={t("pw.wizardTitle")}
            desc={t("pw.wizardDesc")}
            badge={t("pw.recommended")}
            onPress={() => {
              setMode("wizard");
              goStep(0);
            }}
          />
          {live && (
            <ChoiceCard icon="sparkles-outline" title={t("pw.writeTitle")} desc={t("pw.writeDesc")} onPress={() => setMode("write")} />
          )}
          {reusable.length > 0 && (
            <ChoiceCard icon="copy-outline" title={t("pw.duplicateTitle")} desc={t("pw.duplicateDesc")} onPress={() => setMode("duplicate")} />
          )}
          <View style={styles.tip}>
            <Ionicons name="bulb-outline" size={18} color={COLORS.primaryDark} />
            <Text style={styles.tipText}>{t("pw.tip")}</Text>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ------------------------------------------------------------ duplicar una oferta propia
  if (mode === "duplicate") {
    return (
      <View style={styles.screen}>
        <ScreenHeader title={t("pw.duplicateTitle")} onBack={() => setMode("chooser")} />
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.lead}>{t("pw.duplicateLead")}</Text>
          <View style={styles.groupCard}>
            {reusable.map((r, i) => (
              <PressableScale
                key={r.id}
                scaleTo={0.99}
                onPress={() => {
                  haptic.select();
                  setDraft({ ...r.draft, logo: r.draft.logo || defaultLogo || "" });
                  setTitleEdited(false);
                  setMode("wizard");
                  goStep(STEPS.indexOf("review"));
                }}
                style={[styles.item, i < reusable.length - 1 && styles.itemDivider]}
              >
                <Crest name={r.draft.orgName || r.title} logo={r.draft.logo || null} size={36} />
                <Text style={styles.itemText} numberOfLines={2}>
                  {r.title}
                </Text>
                <Text style={styles.use}>{t("publish.duplicateUse")}</Text>
              </PressableScale>
            ))}
          </View>
        </ScrollView>
      </View>
    );
  }

  // ------------------------------------------------------------ escribir y que la IA complete
  if (mode === "write") {
    return (
      <WriteStep
        onBack={() => setMode("chooser")}
        onDone={(r) => {
          setDraft((d) => ({ ...d, ...r.draft, logo: r.draft.logo || d.logo }));
          setTitleEdited(!!r.draft.title);
          setAiNote({ missing: r.missing, question: r.question });
          setMode("wizard");
          goStep(STEPS.indexOf("review"));
        }}
      />
    );
  }

  // ------------------------------------------------------------ pasos
  let body: ReactNode = null;
  let heading = t(`pw.q_${k}`);
  let desc = t(`pw.d_${k}`);
  let canNext = k === "review" || done[k] || OPTIONAL.includes(k);
  let showNext = true;

  switch (k) {
    case "role":
      showNext = false;
      body = (
        <View style={styles.stack}>
          {(["player", "staff"] as OfferType[]).map((type) => {
            const on = draft.type === type;
            return (
              <PressableScale
                key={type}
                scaleTo={0.98}
                onPress={() => {
                  haptic.select();
                  if (draft.type !== type) update({ type, position: "", positions: [] });
                  goStep(step + 1);
                }}
                style={[styles.bigChoice, on && styles.bigChoiceOn]}
              >
                <View style={[styles.bigIcon, on && styles.bigIconOn]}>
                  <Ionicons name={type === "player" ? "football" : "clipboard"} size={24} color={on ? COLORS.white : COLORS.primaryDark} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.bigTitle}>{t(type === "player" ? "pw.player" : "pw.staff")}</Text>
                  <Text style={styles.bigDesc}>{t(type === "player" ? "pw.playerDesc" : "pw.staffDesc")}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={COLORS.subtle} />
              </PressableScale>
            );
          })}
        </View>
      );
      break;

    case "position":
      if (!isPlayer) {
        heading = t("pw.q_staff");
        desc = t("pw.d_staff");
        showNext = false;
        body = (
          <View style={styles.chips}>
            {STAFF_ROLES.map((role) => {
              const on = draft.position === role;
              return (
                <PressableScale
                  key={role}
                  scaleTo={0.96}
                  onPress={() => {
                    haptic.select();
                    update({ position: role });
                    goStep(step + 1);
                  }}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{tc(role)}</Text>
                </PressableScale>
              );
            })}
          </View>
        );
      } else {
        const all = draft.positions.includes(ALL_POSITIONS);
        const toggle = (p: string) => {
          haptic.select();
          if (p === ALL_POSITIONS) return update({ positions: all ? [] : [ALL_POSITIONS] });
          const cur = draft.positions.filter((x) => x !== ALL_POSITIONS);
          if (cur.includes(p)) return update({ positions: cur.filter((x) => x !== p) });
          update({ positions: cur.length >= 2 ? [cur[1], p] : [...cur, p] });
        };
        body = (
          <View>
            <PressableScale onPress={() => toggle(ALL_POSITIONS)} scaleTo={0.98} style={[styles.option, all && styles.optionOn]}>
              <Ionicons name="apps-outline" size={20} color={all ? COLORS.primaryDark : COLORS.muted} />
              <Text style={[styles.optionText, all && styles.optionTextOn]}>{t("publish.allPositions")}</Text>
              {all && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
            </PressableScale>
            {!all && (
              <Animated.View entering={FadeIn} style={{ marginTop: 16 }}>
                <MiniPitch primary={draft.positions[0] ?? ""} secondary={draft.positions[1]} onPick={toggle} />
                <View style={[styles.chips, { marginTop: 16 }]}>
                  {PLAYER_POSITIONS.map((p) => {
                    const on = draft.positions.includes(p);
                    return (
                      <PressableScale key={p} scaleTo={0.96} onPress={() => toggle(p)} style={[styles.chip, on && styles.chipOn]}>
                        <Text style={[styles.abbr, on && styles.chipTextOn]}>{abbrOf(p)}</Text>
                        <Text style={[styles.chipText, on && styles.chipTextOn]}>{tc(p)}</Text>
                      </PressableScale>
                    );
                  })}
                </View>
              </Animated.View>
            )}
          </View>
        );
      }
      break;

    case "location":
      body = (
        <LocationStep
          country={draft.country}
          city={draft.city}
          onCountry={(c) => update({ country: c, city: "", orgPageId: "", orgName: "" })}
          onCity={(c) => update({ city: c })}
        />
      );
      break;

    case "org":
      body = live ? (
        <OrgStep
          country={draft.country}
          value={draft.orgPageId}
          onChange={(o) =>
            update(
              o
                ? { orgPageId: o.id, orgName: o.name, logo: o.logo || draft.logo }
                : { orgPageId: "", orgName: "", logo: draft.orgPageId && draft.logo === memory?.orgLogo ? defaultLogo ?? "" : draft.logo },
            )
          }
        />
      ) : (
        <Text style={styles.muted}>{t("pw.orgDemo")}</Text>
      );
      break;

    case "pay":
      body = (
        <View>
          <Text style={styles.label}>{t("pw.salary")}</Text>
          <TextInput
            value={draft.salary}
            onChangeText={(v) => update({ salary: v })}
            placeholder={t("pw.salaryPh")}
            placeholderTextColor={COLORS.subtle}
            style={styles.input}
          />
          <View style={[styles.row2, { marginTop: 20 }]}>
            <AgeBox label={t("publish.minAge")} value={draft.minAge} onChange={(v) => update({ minAge: v })} />
            <AgeBox label={t("publish.maxAge")} value={draft.maxAge} onChange={(v) => update({ maxAge: v })} />
          </View>
          {minAge > 0 && maxAge > 0 && minAge > maxAge && <Text style={styles.error}>{t("publish.errAgesOrder")}</Text>}
          {minAge > 0 && maxAge >= minAge && (
            <Animated.View entering={FadeIn}>
              <Text style={styles.ageText}>{t("pw.ageRange", { min: minAge, max: maxAge })}</Text>
            </Animated.View>
          )}
        </View>
      );
      break;

    case "reqs":
      body = (
        <View>
          <Text style={styles.label}>{t("publish.minExperience")}</Text>
          <View style={styles.stack}>
            {OFFER_EXPERIENCE.map((x) => {
              const on = draft.minExperience === x;
              return (
                <PressableScale key={x} scaleTo={0.98} onPress={() => (haptic.select(), update({ minExperience: x }))} style={[styles.option, on && styles.optionOn]}>
                  <Text style={[styles.optionText, on && styles.optionTextOn]}>{tc(x)}</Text>
                  {on && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
                </PressableScale>
              );
            })}
          </View>
          <Text style={[styles.label, styles.mtLg]}>{t("publish.gender")}</Text>
          <View style={styles.grid2}>
            {SPORT_GENRES.map((g) => {
              const on = draft.genre === g;
              return (
                <PressableScale key={g} scaleTo={0.97} onPress={() => (haptic.select(), update({ genre: g }))} style={[styles.genre, on && styles.optionOn]}>
                  <View style={[styles.genreIcon, on && styles.bigIconOn]}>
                    <Text style={[styles.genreGlyph, on && { color: COLORS.white }]}>{GENRE_ICON[g]}</Text>
                  </View>
                  <Text style={[styles.genreText, on && styles.optionTextOn]}>{tc(g)}</Text>
                </PressableScale>
              );
            })}
          </View>
          <Text style={[styles.label, styles.mtLg]}>{t("publish.euPassport")}</Text>
          <View style={styles.stack}>
            {(["Si", "No"] as const).map((v) => {
              const on = draft.euPassport === v;
              return (
                <PressableScale key={v} scaleTo={0.98} onPress={() => (haptic.select(), update({ euPassport: v }))} style={[styles.option, on && styles.optionOn]}>
                  <View style={styles.flex}>
                    <Text style={[styles.optionText, on && styles.optionTextOn]}>{v === "Si" ? t("common.yes") : t("common.no")}</Text>
                    <Text style={styles.optionSub}>{t(v === "Si" ? "pw.euYes" : "pw.euNo")}</Text>
                  </View>
                  {on && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
                </PressableScale>
              );
            })}
          </View>
        </View>
      );
      break;

    case "benefits":
      body = (
        <View style={styles.chips}>
          {EXTRAS.map((x) => {
            const on = draft.extras.includes(x);
            return (
              <PressableScale
                key={x}
                scaleTo={0.96}
                onPress={() => {
                  haptic.select();
                  update({ extras: on ? draft.extras.filter((e) => e !== x) : [...draft.extras, x] });
                }}
                style={[styles.chip, on && styles.chipOn]}
              >
                {on && <Ionicons name="checkmark" size={15} color={COLORS.primaryDark} />}
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{tc(x)}</Text>
              </PressableScale>
            );
          })}
        </View>
      );
      break;

    case "description":
      body = (
        <View>
          <TextInput
            value={draft.description}
            onChangeText={(v) => update({ description: v.slice(0, DESC_MAX) })}
            placeholder={t("pw.descPh")}
            placeholderTextColor={COLORS.subtle}
            multiline
            style={[styles.input, styles.textarea]}
          />
          <Text style={styles.counter}>
            {draft.description.length}/{DESC_MAX}
          </Text>
          <View style={styles.safe}>
            <Ionicons name="shield-checkmark-outline" size={20} color="#B45309" />
            <View style={styles.flex}>
              <Text style={styles.safeTitle}>{t("pw.safeTitle")}</Text>
              <Text style={styles.safeText}>{t("pw.safeText")}</Text>
            </View>
          </View>
        </View>
      );
      break;

    case "logo": {
      const pick = async () => {
        const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8, allowsEditing: true, aspect: [1, 1] });
        if (!res.canceled && res.assets?.[0]?.uri) {
          feedback.success();
          update({ logo: res.assets[0].uri });
        }
      };
      body = (
        <View style={styles.center}>
          <PressableScale onPress={pick} scaleTo={0.97} style={styles.logoCircle}>
            {draft.logo ? (
              <Image source={{ uri: draft.logo }} style={styles.logoImg} resizeMode="contain" />
            ) : (
              <Ionicons name="image-outline" size={46} color={COLORS.subtle} />
            )}
          </PressableScale>
          {!!draft.orgName && draft.logo && (
            <Text style={styles.orgUsed}>{t("pw.logoFromOrg", { name: draft.orgName })}</Text>
          )}
          <Button title={draft.logo ? t("publish.logoChange") : t("publish.logoAdd")} icon="cloud-upload-outline" variant="outline" onPress={pick} style={styles.logoBtn} />
        </View>
      );
      break;
    }

    case "review":
      body = (
        <ReviewStep
          draft={draft}
          title={title}
          onTitle={(v) => {
            setTitleEdited(true);
            update({ title: v });
          }}
          done={done}
          aiNote={aiNote}
          error={error ?? null}
          onEdit={(key) => goStep(STEPS.indexOf(key), -1)}
          roleLabel={roleLabel}
        />
      );
      if (admin)
        body = (
          <View>
            {body}
            <View style={styles.adminBox}>
              <Text style={styles.adminTitle}>{t("adm.publishAs")}</Text>
              <Pressable onPress={() => (haptic.select(), update({ anonymous: !draft.anonymous }))} style={styles.adminRow}>
                <Ionicons name={draft.anonymous ? "checkbox" : "square-outline"} size={22} color={draft.anonymous ? COLORS.primary : COLORS.muted} />
                <View style={styles.flex}>
                  <Text style={styles.adminText}>{t("adm.anonymous")}</Text>
                  <Text style={styles.adminSub}>{t("adm.anonymousHint")}</Text>
                </View>
              </Pressable>
              <View style={[styles.chips, { marginTop: 12 }]}>
                {(["BASIC", "PREMIUM"] as const).map((x) => {
                  const on = (draft.tier ?? "BASIC") === x;
                  return (
                    <PressableScale key={x} scaleTo={0.96} onPress={() => (haptic.select(), update({ tier: x }))} style={[styles.chip, on && styles.chipOn]}>
                      {x === "PREMIUM" && <Ionicons name="star" size={13} color={on ? "#F59E0B" : COLORS.subtle} />}
                      <Text style={[styles.chipText, on && styles.chipTextOn]}>{t(x === "BASIC" ? "adm.basic" : "adm.premium")}</Text>
                    </PressableScale>
                  );
                })}
              </View>
              <Text style={[styles.adminTitle, { marginTop: 16 }]}>{t("adm.whenPublish")}</Text>
              <View style={styles.chips}>
                <PressableScale scaleTo={0.96} onPress={() => (haptic.select(), update({ scheduledAt: undefined }))} style={[styles.chip, !draft.scheduledAt && styles.chipOn]}>
                  <Text style={[styles.chipText, !draft.scheduledAt && styles.chipTextOn]}>{t("adm.now")}</Text>
                </PressableScale>
                <PressableScale scaleTo={0.96} onPress={() => (haptic.tap(), setSchedOpen(true))} style={[styles.chip, !!draft.scheduledAt && styles.chipOn]}>
                  <Ionicons name="time-outline" size={15} color={draft.scheduledAt ? COLORS.primaryDark : COLORS.muted} />
                  <Text style={[styles.chipText, !!draft.scheduledAt && styles.chipTextOn]}>
                    {draft.scheduledAt
                      ? new Date(draft.scheduledAt).toLocaleString(i18n.language, { weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
                      : t("adm.schedule")}
                  </Text>
                </PressableScale>
              </View>
            </View>
            <ScheduleSheet
              visible={schedOpen}
              title={title}
              onClose={() => setSchedOpen(false)}
              onConfirm={(iso) => {
                update({ scheduledAt: iso });
                setSchedOpen(false);
                feedback.success();
              }}
            />
          </View>
        );
      break;
  }

  const last = k === "review";
  return (
    <View style={styles.screen}>
      <View style={styles.wizHeader}>
        <PressableScale onPress={back} style={styles.round} scaleTo={0.9}>
          <Ionicons name="chevron-back" size={22} color={COLORS.ink} />
        </PressableScale>
        <View style={styles.track}>
          <Animated.View layout={LinearTransition} style={[styles.fill, { width: `${percent}%` }]} />
        </View>
        <PressableScale onPress={onBack} style={styles.round} scaleTo={0.9}>
          <Ionicons name="close" size={22} color={COLORS.ink} />
        </PressableScale>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.stepContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Animated.View key={k} entering={dir === 1 ? FadeInRight.duration(260) : FadeInLeft.duration(260)}>
            <Text style={styles.stepOf}>
              {t("wiz.step", { n: step + 1, total: STEPS.length })}
              {OPTIONAL.includes(k) ? ` · ${t("wiz.optional")}` : ""}
            </Text>
            <Text style={styles.h1}>{heading}</Text>
            {!!desc && desc !== `pw.d_${k}` && <Text style={styles.desc}>{desc}</Text>}
            {body}
          </Animated.View>
        </ScrollView>

        {showNext && (
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            {OPTIONAL.includes(k) && !done[k] && <Button title={t("wiz.skip")} variant="ghost" onPress={next} style={styles.skip} />}
            <Button
              title={last ? (editing ? t("publish.saveChanges") : draft.scheduledAt ? t("adm.scheduleConfirm") : t("publish.submit")) : t("wiz.next")}
              icon={last ? "paper-plane-outline" : undefined}
              onPress={next}
              disabled={!canNext}
              loading={last && busy}
              style={styles.flex}
            />
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

// ------------------------------------------------------------ piezas

function ChoiceCard({ icon, title, desc, badge, onPress }: { icon: Icon; title: string; desc: string; badge?: string; onPress: () => void }) {
  return (
    <PressableScale onPress={() => (haptic.tap(), onPress())} scaleTo={0.98} style={styles.choice}>
      <View style={styles.bigIcon}>
        <Ionicons name={icon} size={22} color={COLORS.primaryDark} />
      </View>
      <View style={styles.flex}>
        <View style={styles.choiceTop}>
          <Text style={styles.bigTitle}>{title}</Text>
          {!!badge && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          )}
        </View>
        <Text style={styles.bigDesc}>{desc}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={COLORS.subtle} />
    </PressableScale>
  );
}

function AgeBox({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const n = parseInt(value || "0", 10);
  const set = (v: number) => {
    haptic.select();
    onChange(v > 0 ? String(Math.min(v, 60)) : "");
  };
  return (
    <View style={styles.ageBox}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.stepper}>
        <Pressable onPress={() => set((n || 18) - 1)} hitSlop={6} style={styles.stepBtn}>
          <Ionicons name="remove" size={20} color={COLORS.ink} />
        </Pressable>
        <TextInput
          value={value}
          onChangeText={(v) => onChange(v.replace(/[^0-9]/g, "").slice(0, 2))}
          keyboardType="number-pad"
          placeholder="—"
          placeholderTextColor={COLORS.subtle}
          style={styles.ageInput}
        />
        <Pressable onPress={() => set((n || 17) + 1)} hitSlop={6} style={styles.stepBtn}>
          <Ionicons name="add" size={20} color={COLORS.ink} />
        </Pressable>
      </View>
    </View>
  );
}

function LocationStep({ country, city, onCountry, onCity }: { country: string; city: string; onCountry: (c: string) => void; onCity: (c: string) => void }) {
  const { t } = useTranslation();
  const regions = REGIONS_BY_ISO[countryCode(country) ?? ""] ?? [];
  const q = city.trim().toLowerCase();
  const shown = regions.filter((r) => !q || r.toLowerCase().includes(q)).slice(0, 40);
  return (
    <View>
      <CountryField label={t("publish.country")} value={country} onChange={onCountry} />
      {!!country && (
        <Animated.View entering={FadeIn}>
          <Text style={[styles.label, { marginTop: 18 }]}>{t("pw.region")}</Text>
          {!regions.includes(city) && (
          <TextInput
            value={city}
            onChangeText={onCity}
            placeholder={regions.length ? t("pw.regionSearch") : t("pw.regionWrite")}
            placeholderTextColor={COLORS.subtle}
            style={styles.input}
          />
          )}
          {shown.length > 0 && !regions.includes(city) && (
            <View style={[styles.chips, { marginTop: 12 }]}>
              {shown.map((r) => (
                <PressableScale key={r} scaleTo={0.96} onPress={() => (haptic.select(), onCity(r))} style={styles.chip}>
                  <Text style={styles.chipText}>{r}</Text>
                </PressableScale>
              ))}
            </View>
          )}
          {regions.includes(city) && (
            <View style={[styles.picked, { marginTop: 0 }]}>
              <Flag country={country} size={18} />
              <Text style={styles.pickedText}>
                {city}, {tc(country)}
              </Text>
              <Pressable onPress={() => onCity("")} hitSlop={8}>
                <Ionicons name="close-circle" size={20} color={COLORS.muted} />
              </Pressable>
            </View>
          )}
        </Animated.View>
      )}
    </View>
  );
}

function OrgStep({ country, value, onChange }: { country: string; value: string; onChange: (o: api.OrgOption | null) => void }) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [list, setList] = useState<api.OrgOption[] | null>(null);
  useEffect(() => {
    if (!country) return;
    let alive = true;
    const id = setTimeout(() => {
      api
        .fetchOrgPagesOfCountry(country, q.trim())
        .then((r) => alive && setList(r))
        .catch(() => alive && setList([]));
    }, 300);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [country, q]);
  const selected = list?.find((o) => o.id === value);
  return (
    <View>
      <View style={styles.searchBox}>
        <Ionicons name="search" size={17} color={COLORS.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t("pw.orgSearch", { country: tc(country) })}
          placeholderTextColor={COLORS.muted}
          style={styles.searchInput}
          autoCorrect={false}
        />
      </View>
      {list === null ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} />
      ) : list.length === 0 ? (
        <Text style={[styles.muted, { marginTop: 16 }]}>{t("pw.orgEmpty")}</Text>
      ) : (
        <View style={[styles.groupCard, { marginTop: 14 }]}>
          {list.slice(0, 60).map((o, i) => {
            const on = o.id === value;
            return (
              <PressableScale
                key={o.id}
                scaleTo={0.99}
                onPress={() => (haptic.select(), onChange(on ? null : o))}
                style={[styles.item, i < Math.min(list.length, 60) - 1 && styles.itemDivider, on && { backgroundColor: COLORS.primarySoft }]}
              >
                <Crest name={o.name} logo={o.logo} size={34} />
                <View style={styles.flex}>
                  <Text style={styles.itemText} numberOfLines={1}>
                    {o.name}
                  </Text>
                  <Text style={styles.optionSub}>{t(`pw.orgType_${o.type}`, { defaultValue: o.type })}</Text>
                </View>
                {on && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
              </PressableScale>
            );
          })}
        </View>
      )}
      {!!value && !selected && list !== null && (
        <Pressable onPress={() => onChange(null)} style={{ marginTop: 12 }}>
          <Text style={styles.link}>{t("pw.orgClear")}</Text>
        </Pressable>
      )}
    </View>
  );
}

function WriteStep({ onBack, onDone }: { onBack: () => void; onDone: (r: api.ExtractResult) => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = () => {
    if (text.trim().length < 15 || busy) return;
    haptic.press();
    setBusy(true);
    setErr("");
    api
      .extractJob(text.trim())
      .then((r) => {
        feedback.success();
        onDone(r);
      })
      .catch((e: Error) => {
        haptic.error();
        setErr(e.message || t("pw.extractError"));
      })
      .finally(() => setBusy(false));
  };
  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("pw.writeTitle")} onBack={onBack} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.lead}>{t("pw.writeLead")}</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t("pw.writePh")}
            placeholderTextColor={COLORS.subtle}
            multiline
            autoFocus
            style={[styles.input, styles.textarea]}
          />
          {!!err && <Text style={styles.error}>{err}</Text>}
          {busy && (
            <Animated.View entering={FadeIn} style={styles.extracting}>
              <ActivityIndicator color={COLORS.primary} />
              <Text style={styles.muted}>{t("pw.extracting")}</Text>
            </Animated.View>
          )}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Button title={t("pw.extract")} icon="sparkles-outline" onPress={go} loading={busy} disabled={text.trim().length < 15} style={styles.flex} />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function ReviewStep({
  draft,
  title,
  onTitle,
  done,
  aiNote,
  error,
  onEdit,
  roleLabel,
}: {
  draft: OfferDraft;
  title: string;
  onTitle: (v: string) => void;
  done: Record<StepKey, boolean>;
  aiNote: { missing: string[]; question: string } | null;
  error: string | null;
  onEdit: (k: StepKey) => void;
  roleLabel: string;
}) {
  const { t } = useTranslation();
  const rows: { k: StepKey; value: string }[] = useMemo(
    () => [
      { k: "role", value: t(draft.type === "player" ? "pw.player" : "pw.staff") },
      { k: "position", value: roleLabel },
      { k: "location", value: [draft.city, tc(draft.country)].filter(Boolean).join(", ") },
      { k: "org", value: draft.orgName },
      {
        k: "pay",
        value: [draft.salary, draft.minAge && draft.maxAge ? t("pw.ageRange", { min: draft.minAge, max: draft.maxAge }) : ""].filter(Boolean).join(" · "),
      },
      {
        k: "reqs",
        value: [tc(draft.minExperience), tc(draft.genre), `${t("publish.euPassport")}: ${draft.euPassport === "Si" ? t("common.yes") : t("common.no")}`].join(" · "),
      },
      { k: "benefits", value: draft.extras.map((x) => tc(x)).join(", ") },
      { k: "description", value: draft.description },
      { k: "logo", value: draft.logo ? t("pw.logoReady") : "" },
    ],
    [draft, roleLabel, t],
  );
  return (
    <View>
      {(error || (aiNote && (aiNote.question || aiNote.missing.length > 0))) && (
        <View style={styles.warnBox}>
          <Ionicons name="alert-circle-outline" size={20} color="#B45309" />
          <Text style={styles.warnText}>{error || aiNote?.question || t("pw.reviewLead")}</Text>
        </View>
      )}
      {/* Vista previa como se verá en el Mercado */}
      <View style={styles.preview}>
        {draft.logo ? (
          <Image source={{ uri: draft.logo }} style={styles.previewLogo} resizeMode="contain" />
        ) : (
          <Crest name={title} size={52} />
        )}
        <View style={styles.flex}>
          <TextInput value={title} onChangeText={onTitle} style={styles.previewTitle} multiline maxLength={80} />
          <View style={styles.previewMeta}>
            {!!draft.country && <Flag country={draft.country} size={14} />}
            <Text style={styles.optionSub} numberOfLines={1}>
              {[draft.city, tc(draft.country)].filter(Boolean).join(", ")}
            </Text>
          </View>
          <Text style={styles.previewHint}>{t("pw.titleHint")}</Text>
        </View>
      </View>
      <View style={[styles.groupCard, { marginTop: 18 }]}>
        {rows.map((r, i) => {
          const ok = done[r.k] || OPTIONAL.includes(r.k);
          return (
            <PressableScale
              key={r.k}
              onPress={() => onEdit(r.k)}
              scaleTo={0.99}
              style={[styles.item, i < rows.length - 1 && styles.itemDivider, !ok && styles.itemWarn]}
            >
              <Ionicons name={STEP_ICON[r.k]} size={20} color={ok ? COLORS.muted : "#B45309"} />
              <View style={styles.flex}>
                <Text style={styles.itemLabel}>{t(`pw.s_${r.k}`)}</Text>
                {r.value ? (
                  <Text style={styles.itemValue} numberOfLines={2}>
                    {r.value}
                  </Text>
                ) : (
                  <Text style={ok ? styles.itemOptional : styles.itemPending}>{ok ? t("wiz.optional") : t("pw.missing")}</Text>
                )}
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
            </PressableScale>
          );
        })}
      </View>
      <Text style={styles.hint}>{t("publish.hint")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  kicker: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark, textTransform: "uppercase", letterSpacing: 1 },
  h1: { fontSize: 30, lineHeight: 36, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.8, marginBottom: 22, marginTop: 4 },
  lead: { fontSize: 15, color: COLORS.muted, lineHeight: 21, marginTop: -12, marginBottom: 22 },
  desc: { fontSize: 15, color: COLORS.muted, lineHeight: 21, marginTop: -14, marginBottom: 22 },
  muted: { fontSize: 14, color: COLORS.muted, lineHeight: 20 },
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    marginBottom: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    ...SHADOW.card,
  },
  choiceTop: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.pill, backgroundColor: COLORS.primarySoft },
  badgeText: { fontSize: 11, fontWeight: "700", color: COLORS.primaryDark },
  tip: { flexDirection: "row", gap: 10, padding: 14, marginTop: 8, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  tipText: { flex: 1, fontSize: 13, color: COLORS.muted, lineHeight: 19 },
  wizHeader: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, height: 56 },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.divider, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  stepContent: { padding: 24, paddingTop: 12, paddingBottom: 40 },
  stepOf: { fontSize: 13, fontWeight: "500", color: COLORS.muted, marginBottom: 6 },
  stack: { gap: 10 },
  bigChoice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 18,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  bigChoiceOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  bigIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  bigIconOn: { backgroundColor: COLORS.primary },
  bigTitle: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  bigDesc: { fontSize: 14, color: COLORS.muted, marginTop: 2, lineHeight: 19 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: RADIUS.pill,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  chipOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  chipText: { fontSize: 14, color: COLORS.ink },
  chipTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  abbr: { fontSize: 11, fontWeight: "700", color: COLORS.muted },
  option: {
    minHeight: 54,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    flexDirection: "row",
    alignItems: "center",
  },
  optionOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  optionText: { flex: 1, fontSize: 15, fontWeight: "500", color: COLORS.ink },
  optionTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  optionSub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  grid2: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  genre: {
    width: "48%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    minHeight: 58,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  genreIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  genreGlyph: { fontSize: 18, fontWeight: "700", color: COLORS.muted },
  genreText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  label: { fontSize: 14, fontWeight: "500", color: COLORS.muted, marginBottom: 10 },
  mtLg: { marginTop: 26 },
  input: {
    fontFamily: FONT.regular,
    minHeight: 54,
    paddingHorizontal: 16,
    fontSize: 16,
    color: COLORS.ink,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  textarea: { minHeight: 180, paddingTop: 14, textAlignVertical: "top", lineHeight: 22 },
  counter: { fontSize: 12, color: COLORS.subtle, textAlign: "right", marginTop: 6 },
  row2: { flexDirection: "row", gap: 12 },
  ageBox: { flex: 1 },
  stepper: { flexDirection: "row", alignItems: "center", height: 56, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  stepBtn: { width: 44, height: "100%", alignItems: "center", justifyContent: "center" },
  ageInput: { flex: 1, minWidth: 0, fontFamily: FONT.regular, fontSize: 20, fontWeight: "700", color: COLORS.ink, textAlign: "center", padding: 0 },
  ageText: { fontSize: 15, fontWeight: "600", color: COLORS.primaryDark, marginTop: 14 },
  error: { fontSize: 13, color: COLORS.danger, marginTop: 10 },
  safe: { flexDirection: "row", gap: 10, padding: 14, marginTop: 16, borderRadius: RADIUS.md, backgroundColor: "#FFFBEB", borderWidth: 1, borderColor: "#FCD34D" },
  safeTitle: { fontSize: 14, fontWeight: "700", color: "#78350F" },
  safeText: { fontSize: 13, color: "#92400E", lineHeight: 18, marginTop: 2 },
  center: { alignItems: "center" },
  logoCircle: {
    width: 168,
    height: 168,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: COLORS.primaryBorder,
  },
  logoImg: { width: 130, height: 130 },
  orgUsed: { fontSize: 13, color: COLORS.muted, marginTop: 12, textAlign: "center" },
  logoBtn: { alignSelf: "stretch", marginTop: 20 },
  picked: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  pickedText: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.primaryDark },
  searchBox: { height: 48, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 },
  searchInput: { flex: 1, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink, padding: 0 },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  groupCard: { borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  item: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 13, paddingHorizontal: 16, backgroundColor: COLORS.white },
  itemDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  itemWarn: { backgroundColor: "#FFFBEB" },
  itemText: { flex: 1, fontSize: 15, fontWeight: "500", color: COLORS.ink },
  itemLabel: { fontSize: 13, color: COLORS.muted },
  itemValue: { fontSize: 15, fontWeight: "500", color: COLORS.ink, marginTop: 2 },
  itemPending: { fontSize: 15, fontWeight: "600", color: "#B45309", marginTop: 2 },
  itemOptional: { fontSize: 15, color: COLORS.subtle, marginTop: 2 },
  use: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  warnBox: { flexDirection: "row", gap: 10, padding: 14, marginBottom: 16, borderRadius: RADIUS.md, backgroundColor: "#FFFBEB", borderWidth: 1, borderColor: "#FCD34D" },
  warnText: { flex: 1, fontSize: 14, color: "#92400E", lineHeight: 20 },
  preview: { flexDirection: "row", gap: 14, padding: 16, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  previewLogo: { width: 52, height: 52 },
  previewTitle: { fontFamily: FONT.bold, fontSize: 17, fontWeight: "700", color: COLORS.ink, padding: 0 },
  previewMeta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  previewHint: { fontSize: 11, color: COLORS.subtle, marginTop: 6 },
  hint: { fontSize: 12, color: COLORS.muted, marginTop: 16, lineHeight: 18, textAlign: "center" },
  extracting: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 16 },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  skip: { paddingHorizontal: 18 },
  adminBox: { marginTop: 18, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  adminTitle: { fontSize: 13, fontWeight: "700", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 },
  adminRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  adminText: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  adminSub: { fontSize: 12, color: COLORS.muted, marginTop: 2, lineHeight: 17 },
});
