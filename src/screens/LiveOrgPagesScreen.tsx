import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { ComponentProps, ReactNode, useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import Crest from "../components/Crest";
import Flag from "../components/Flag";
import ScreenHeader from "../components/ScreenHeader";
import { countryCode } from "../flags";
import { tc } from "../i18n";
import { REGIONS_BY_ISO } from "../regionsByIso";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import CountryField from "../ui/CountryField";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

type Icon = ComponentProps<typeof Ionicons>["name"];
type Page = api.MyOrgPage;

// Tipos que puede crear un usuario común (los de admin no se ofrecen), en el orden de la web.
const TYPES: { type: string; icon: Icon }[] = [
  { type: "CLUB", icon: "shield-outline" },
  { type: "AGENCY", icon: "briefcase-outline" },
  { type: "FORMATION_SCHOOL", icon: "school-outline" },
  { type: "ACADEMY", icon: "business-outline" },
  { type: "TOURNAMENT_ORGANIZER", icon: "trophy-outline" },
];
const TYPE_ICON: Record<string, Icon> = Object.fromEntries(TYPES.map((x) => [x.type, x.icon]));

const STATUS_KEY: Record<string, string> = {
  APPROVED: "statusPublished",
  DRAFT: "statusDraft",
  PENDING_REVIEW: "statusInReview",
  REJECTED: "statusRejected",
  DEACTIVATED: "statusDeactivated",
};
const STATUS_COLOR: Record<string, { bg: string; fg: string }> = {
  APPROVED: { bg: "#DCFCE7", fg: "#166534" },
  PENDING_REVIEW: { bg: "#FEF3C7", fg: "#92400E" },
  REJECTED: { bg: "#FEE2E2", fg: "#991B1B" },
  DRAFT: { bg: COLORS.surface, fg: COLORS.muted },
  DEACTIVATED: { bg: COLORS.surface, fg: COLORS.muted },
};

const errText = (e: any, fallback: string) => {
  const m = e?.message;
  return typeof m === "string" && m && !/^\d+$/.test(m) ? m : fallback;
};

// ============================================================ Mis páginas (lista real, como /pages/mine)
type ListProps = {
  agencyOnly: boolean; // agencias solo crean su página de agencia, como la web
  onView: (page: Page) => void;
  onBack: () => void;
  onWizardChange?: (open: boolean) => void; // para esconder la barra de abajo mientras se completa
};

export default function LiveOrgPagesScreen({ agencyOnly, onView, onBack, onWizardChange }: ListProps) {
  const { t } = useTranslation();
  const [pages, setPages] = useState<Page[] | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [wizard, setWizard] = useState<{ mode: "create" } | { mode: "edit"; page: Page; fresh?: boolean } | null>(null);
  const [notice, setNotice] = useState("");
  const wizardOpen = !!wizard;
  useEffect(() => {
    onWizardChange?.(wizardOpen);
  }, [wizardOpen]);
  useEffect(() => () => onWizardChange?.(false), []);

  const load = useCallback(async () => {
    try {
      setError(false);
      setPages(await api.fetchMyOrgPages());
    } catch {
      setError(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(id);
  }, [notice]);

  const upsert = (p: Page) => setPages((c) => (c?.some((x) => x.id === p.id) ? c.map((x) => (x.id === p.id ? p : x)) : [p, ...(c ?? [])]));

  const republish = (page: Page) => {
    Alert.alert(t("org.republishConfirmTitle"), t("org.republishConfirmDescription"), [
      { text: t("org.cancel", { defaultValue: "Cancelar" }), style: "cancel" },
      {
        text: t("org.republishAction"),
        onPress: async () => {
          setBusyId(page.id);
          try {
            const updated = await api.republishOrgPage(page.id);
            upsert(updated);
            feedback.success();
            setNotice(updated.status === "PENDING_REVIEW" ? t("org.republishedToPending") : t("org.republishedToApproved"));
          } catch (e) {
            haptic.warning();
            Alert.alert(t("org.republishError"), errText(e, ""));
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  if (wizard) {
    return (
      <OrgWizard
        key={wizard.mode === "edit" ? "e" + wizard.page.id : "c"}
        mode={wizard.mode}
        page={wizard.mode === "edit" ? wizard.page : null}
        agencyOnly={agencyOnly}
        onClose={() => setWizard(null)}
        onCreated={(p) => {
          upsert(p);
          setWizard({ mode: "edit", page: p, fresh: true });
        }}
        fresh={wizard.mode === "edit" && !!wizard.fresh}
        onSaved={(p) => {
          upsert(p);
          setWizard(null);
          setNotice(t("orgw.saved"));
        }}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("org.myPagesTitle")} onBack={onBack} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        {!!notice && (
          <Animated.View entering={FadeInDown} style={styles.notice}>
            <Ionicons name="checkmark-circle" size={18} color="#166534" />
            <Text style={styles.noticeText}>{notice}</Text>
          </Animated.View>
        )}

        {pages === null && !error && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />}

        {error && (
          <View style={styles.emptyBox}>
            <Ionicons name="cloud-offline-outline" size={34} color={COLORS.subtle} />
            <Text style={styles.emptyText}>{t("orgw.loadError")}</Text>
            <Button title={t("orgw.retry")} variant="outline" size="md" onPress={load} />
          </View>
        )}

        {pages && pages.length === 0 && (
          <Animated.View entering={FadeIn} style={styles.emptyBox}>
            <View style={styles.emptyIcon}>
              <Ionicons name="business-outline" size={30} color={COLORS.primaryDark} />
            </View>
            <Text style={styles.emptyText}>{t("org.myPagesEmpty")}</Text>
          </Animated.View>
        )}

        {pages?.map((page, i) => {
          const sc = STATUS_COLOR[page.status] ?? STATUS_COLOR.DRAFT;
          return (
            <Animated.View key={page.id} entering={FadeInDown.delay(Math.min(i, 6) * 50)} layout={LinearTransition} style={styles.card}>
              {!!page.bannerUrl && <Image source={{ uri: page.bannerUrl }} style={styles.banner} />}
              <View style={styles.cardTop}>
                {page.logoUrl ? (
                  <Image source={{ uri: page.logoUrl }} style={styles.logo} resizeMode="contain" />
                ) : (
                  <View style={styles.logoEmpty}>
                    <Ionicons name={TYPE_ICON[page.type] ?? "business-outline"} size={24} color={COLORS.subtle} />
                  </View>
                )}
                <View style={styles.flex}>
                  <Text style={styles.name} numberOfLines={2}>
                    {page.name}
                  </Text>
                  <View style={styles.metaRow}>
                    <Text style={styles.meta}>{t(`org.type${page.type}`, { defaultValue: page.type })}</Text>
                    {!!page.country && (
                      <>
                        <Text style={styles.meta}>·</Text>
                        <Flag country={page.country} size={13} />
                        <Text style={styles.meta}>{tc(page.country)}</Text>
                      </>
                    )}
                  </View>
                </View>
                <View style={[styles.pill, { backgroundColor: sc.bg }]}>
                  <Text style={[styles.pillText, { color: sc.fg }]}>{t(`org.${STATUS_KEY[page.status] ?? "statusDraft"}`)}</Text>
                </View>
              </View>

              {page.status === "REJECTED" && (
                <View style={styles.rejected}>
                  <Text style={styles.rejectedText}>{t("org.ownerBannerRejected")}</Text>
                  {!!page.rejectionReason && (
                    <Text style={styles.rejectedReason}>
                      {t("org.rejectionReasonLabelInline")} {page.rejectionReason}
                    </Text>
                  )}
                </View>
              )}

              <View style={styles.actions}>
                <PressableScale onPress={() => (haptic.tap(), onView(page))} style={styles.action} scaleTo={0.96}>
                  <Ionicons name="eye-outline" size={16} color={COLORS.ink} />
                  <Text style={styles.actionText}>{t("org.viewPage")}</Text>
                </PressableScale>
                <PressableScale onPress={() => (haptic.tap(), setWizard({ mode: "edit", page }))} style={[styles.action, styles.actionMain]} scaleTo={0.96}>
                  <Ionicons name="create-outline" size={16} color={COLORS.white} />
                  <Text style={[styles.actionText, { color: COLORS.white }]}>{t("org.editPage")}</Text>
                </PressableScale>
              </View>
              {page.status === "REJECTED" && (
                <Button
                  title={t("org.republishAction")}
                  icon="paper-plane-outline"
                  variant="soft"
                  size="md"
                  loading={busyId === page.id}
                  onPress={() => republish(page)}
                  style={{ marginTop: 8 }}
                />
              )}
            </Animated.View>
          );
        })}

        {pages && (
          <Button
            title={pages.length === 0 ? t("org.createFirstPage") : t("org.createPageCta")}
            icon="add"
            onPress={() => setWizard({ mode: "create" })}
            style={{ marginTop: 16 }}
          />
        )}
      </ScrollView>
    </View>
  );
}

// ============================================================ asistente por pasos (crear y editar)
type CreateStep = "type" | "country" | "name";
type EditStep = "name" | "location" | "league" | "about" | "stadium" | "logo" | "contact" | "social" | "photos" | "review";
const OPTIONAL: EditStep[] = ["league", "about", "stadium", "social", "photos"];
const SOCIALS: { key: string; label: string; icon: Icon }[] = [
  { key: "instagram", label: "Instagram", icon: "logo-instagram" },
  { key: "twitter", label: "X (Twitter)", icon: "logo-twitter" },
  { key: "youtube", label: "YouTube", icon: "logo-youtube" },
  { key: "facebook", label: "Facebook", icon: "logo-facebook" },
  { key: "tiktok", label: "TikTok", icon: "logo-tiktok" },
];
const SURFACES = [
  { value: "Césped natural", key: "stadiumSurfaceNatural" },
  { value: "Césped sintético", key: "stadiumSurfaceArtificial" },
  { value: "Césped híbrido", key: "stadiumSurfaceHybrid" },
];
const emailOk = (v: string) => /^.+@.+\..+$/.test(v.trim());
const websiteOk = (v: string) => !v.trim() || /^https?:\/\/[^\s]+\.[^\s]+/.test(v.trim()) || /^[^\s]+\.[a-z]{2,}/i.test(v.trim());

const EMPTY: Page = api.myOrgFrom({ type: "", name: "", country: "" });

type WizardProps = {
  mode: "create" | "edit";
  page: Page | null;
  agencyOnly: boolean;
  fresh: boolean; // recién creada: se avisa y se sigue completando
  onClose: () => void;
  onCreated: (p: Page) => void;
  onSaved: (p: Page) => void;
};

function OrgWizard({ mode, page, agencyOnly, fresh, onClose, onCreated, onSaved }: WizardProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<Page>(page ?? { ...EMPTY, type: agencyOnly ? "AGENCY" : "" });
  const update = (patch: Partial<Page>) => setDraft((d) => ({ ...d, ...patch }));
  const [dir, setDir] = useState<1 | -1>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showFresh, setShowFresh] = useState(fresh);
  const [leagueName, setLeagueName] = useState("");
  useEffect(() => {
    if (draft.type !== "CLUB" || !draft.leagueId || leagueName || !draft.country) return;
    let alive = true;
    api
      .fetchLeaguesOfCountry(draft.country)
      .then((r) => alive && setLeagueName(r.find((l) => l.id === draft.leagueId)?.name ?? ""))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [draft.type, draft.leagueId, draft.country]);

  // Pasos: al crear, lo mínimo (tipo, país, nombre). Al editar, todo de a una pregunta.
  const createSteps: CreateStep[] = agencyOnly ? ["country", "name"] : ["type", "country", "name"];
  const isClub = draft.type === "CLUB";
  const editSteps: EditStep[] = (["name", "location", "league", "about", "stadium", "logo", "contact", "social", "photos", "review"] as EditStep[]).filter(
    (k) => isClub || (k !== "league" && k !== "stadium"),
  );
  const steps: string[] = mode === "create" ? createSteps : editSteps;
  const [step, setStep] = useState(mode === "edit" && !fresh ? editSteps.length - 1 : 0);
  const k = steps[step];

  // ---------------------------------------------------- coincidencias (solo al crear, como la web)
  const [dups, setDups] = useState<api.OrgDuplicate[]>([]);
  const [dupLoading, setDupLoading] = useState(false);
  const [willBePending, setWillBePending] = useState(false);
  const [notMine, setNotMine] = useState(false);
  useEffect(() => {
    if (mode !== "create" || k !== "name") return;
    const name = draft.name.trim();
    if (!draft.type || !draft.country || name.length < 2) {
      setDups([]);
      setWillBePending(false);
      return;
    }
    let alive = true;
    const id = setTimeout(async () => {
      setDupLoading(true);
      try {
        const r = await api.checkOrgDuplicates(name, draft.type, draft.country);
        if (!alive) return;
        setDups(r.matches);
        setWillBePending(r.willBePending);
      } catch {
        // si falla la búsqueda, no se bloquea el alta
      } finally {
        alive && setDupLoading(false);
      }
    }, 400);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [mode, k, draft.name, draft.type, draft.country]);

  // ---------------------------------------------------- qué falta
  const done: Record<string, boolean> = {
    type: !!draft.type,
    country: !!draft.country.trim(),
    name: !!draft.name.trim() && (mode === "edit" || dups.length === 0 || notMine),
    location: !!draft.country.trim(),
    league: !!draft.leagueId,
    about: !!draft.description.trim() || !!draft.foundationYear.trim(),
    stadium: !!draft.stadiumName.trim(),
    logo: !!draft.logoUrl,
    contact: emailOk(draft.contactEmail) && !!draft.phone.trim() && websiteOk(draft.website),
    social: Object.values(draft.socialMedia).some((v) => !!v?.trim()),
    photos: draft.photoUrls.length > 0,
    review: true,
  };
  const required = editSteps.filter((s) => !OPTIONAL.includes(s) && s !== "review");
  const missing = required.filter((s) => !done[s]);

  const goStep = (i: number, d: 1 | -1 = 1) => {
    setError("");
    setDir(d);
    setStep(i);
  };
  const back = () => {
    if (step === 0 || (mode === "edit" && !fresh && k === "review")) return onClose();
    goStep(step - 1, -1);
  };

  const next = async () => {
    haptic.tap();
    if (mode === "create" && k === "name") {
      if (dups.length > 0 && !notMine) {
        haptic.warning();
        return setError(t("org.confirmDuplicateGate"));
      }
      setBusy(true);
      try {
        const created = await api.createOrgPage(draft.type, draft.name, draft.country);
        feedback.success();
        onCreated(created);
      } catch (e) {
        haptic.warning();
        setError(errText(e, t("org.createError")));
      } finally {
        setBusy(false);
      }
      return;
    }
    if (k === "contact") {
      if (!emailOk(draft.contactEmail)) return setError(draft.contactEmail.trim() ? t("org.contactEmailInvalid") : t("org.contactEmailRequired"));
      if (!draft.phone.trim()) return setError(t("org.phoneRequired"));
      if (!websiteOk(draft.website)) return setError(t("org.websiteInvalid"));
    }
    if (k === "review") {
      if (missing.length) {
        haptic.warning();
        return goStep(editSteps.indexOf(missing[0]), -1);
      }
      setBusy(true);
      try {
        const saved = await api.updateOrgPage(draft, true);
        feedback.success();
        onSaved(saved);
      } catch (e) {
        haptic.warning();
        setError(errText(e, t("orgw.saveError")));
      } finally {
        setBusy(false);
      }
      return;
    }
    goStep(step + 1);
  };

  // ---------------------------------------------------- subir imágenes
  const [uploading, setUploading] = useState<string | null>(null);
  const pickImage = async (slot: string, square: boolean, apply: (url: string) => void) => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsEditing: true,
      aspect: square ? [1, 1] : [16, 9],
    });
    const uri = res.canceled ? null : res.assets?.[0]?.uri;
    if (!uri) return;
    setUploading(slot);
    setError("");
    try {
      const url = await api.uploadImage(uri);
      feedback.success();
      apply(url);
    } catch {
      haptic.warning();
      setError(t("orgw.uploadError"));
    } finally {
      setUploading(null);
    }
  };

  // ---------------------------------------------------- recién creada
  if (showFresh) {
    return (
      <View style={[styles.screen, styles.freshWrap]}>
        <Animated.View entering={FadeInDown.springify()} style={styles.freshIcon}>
          <Ionicons name="checkmark" size={40} color={COLORS.white} />
        </Animated.View>
        <Text style={styles.freshTitle}>{t("orgw.createdTitle")}</Text>
        <Text style={styles.freshName}>{draft.name}</Text>
        <Text style={styles.freshText}>{t("org.createdCompleteToast")}</Text>
        <Button title={t("orgw.completeNow")} onPress={() => (haptic.press(), setShowFresh(false))} style={styles.freshBtn} />
        <Button title={t("orgw.later")} variant="ghost" onPress={onClose} style={styles.freshBtn} />
      </View>
    );
  }

  // ---------------------------------------------------- cuerpo de cada paso
  let body: ReactNode = null;
  let heading = "";
  let desc = "";
  let showNext = true;

  switch (k) {
    case "type":
      heading = t("orgw.q_type");
      showNext = false;
      body = (
        <View style={styles.stack}>
          {TYPES.map((o) => {
            const on = draft.type === o.type;
            return (
              <PressableScale
                key={o.type}
                scaleTo={0.98}
                onPress={() => {
                  haptic.select();
                  update({ type: o.type, leagueId: "" });
                  goStep(step + 1);
                }}
                style={[styles.bigChoice, on && styles.bigChoiceOn]}
              >
                <View style={[styles.bigIcon, on && styles.bigIconOn]}>
                  <Ionicons name={o.icon} size={22} color={on ? COLORS.white : COLORS.primaryDark} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.bigTitle}>{t(`org.type${o.type}`)}</Text>
                  <Text style={styles.bigDesc}>{t(`org.type${o.type}Desc`)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={COLORS.subtle} />
              </PressableScale>
            );
          })}
        </View>
      );
      break;

    case "country":
      heading = t("orgw.q_country");
      desc = t("orgw.d_country");
      body = <CountryField label={t("org.country")} value={draft.country} onChange={(c: string) => update({ country: c, region: "" })} />;
      break;

    case "name":
      heading = t("orgw.q_name");
      desc = t("orgw.d_name");
      body = (
        <View>
          {mode === "create" && (
            <View style={styles.creating}>
              <Ionicons name={TYPE_ICON[draft.type] ?? "business-outline"} size={16} color={COLORS.primaryDark} />
              <Text style={styles.creatingText}>
                {t("org.creatingTypeLabel")} <Text style={styles.creatingStrong}>{t(`org.type${draft.type}`)}</Text>
              </Text>
              {!!draft.country && <Flag country={draft.country} size={14} />}
            </View>
          )}
          <TextInput
            value={draft.name}
            onChangeText={(v) => {
              update({ name: v });
              setNotMine(false);
              setError("");
            }}
            placeholder={t("org.namePlaceholder")}
            placeholderTextColor={COLORS.subtle}
            autoFocus={mode === "create"}
            style={styles.input}
          />
          {mode === "create" && dupLoading && dups.length === 0 && (
            <View style={styles.searching}>
              <ActivityIndicator size="small" color={COLORS.muted} />
              <Text style={styles.muted}>{t("org.duplicateSearching")}</Text>
            </View>
          )}
          {mode === "create" && dups.length > 0 && (
            <Animated.View entering={FadeInDown} style={styles.dupBox}>
              <View style={styles.dupHead}>
                <Ionicons name="alert-circle" size={18} color="#B45309" />
                <Text style={styles.dupTitle}>{willBePending ? t("org.duplicateMatchTitleHigh") : t("org.duplicateMatchTitle")}</Text>
              </View>
              <Text style={styles.dupHint}>{willBePending ? t("org.duplicateWillBePending") : t("org.duplicateMatchHint")}</Text>
              {dups.slice(0, 5).map((m) => (
                <View key={m.id} style={styles.dupRow}>
                  <Crest name={m.name} logo={null} size={28} />
                  <View style={styles.flex}>
                    <Text style={styles.dupName} numberOfLines={1}>
                      {m.name}
                    </Text>
                    {!!m.country && <Text style={styles.muted}>{tc(m.country)}</Text>}
                  </View>
                  <Text style={styles.dupScore}>
                    {Math.round(m.score * 100)}% {t("org.similarity")}
                  </Text>
                </View>
              ))}
              <Pressable
                onPress={() => {
                  haptic.select();
                  setNotMine(!notMine);
                  setError("");
                }}
                style={styles.check}
              >
                <Ionicons name={notMine ? "checkbox" : "square-outline"} size={22} color={notMine ? COLORS.primary : COLORS.muted} />
                <Text style={styles.checkText}>{t("org.confirmNotMine")}</Text>
              </Pressable>
            </Animated.View>
          )}
        </View>
      );
      break;

    case "location": {
      heading = t("orgw.q_location");
      const regions = REGIONS_BY_ISO[countryCode(draft.country) ?? ""] ?? [];
      const q = draft.region.trim().toLowerCase();
      const picked = regions.includes(draft.region);
      const shown = regions.filter((r) => !q || r.toLowerCase().includes(q)).slice(0, 40);
      body = (
        <View>
          <CountryField label={t("org.country")} value={draft.country} onChange={(c: string) => update({ country: c, region: "", leagueId: "" })} />
          {!!draft.country && (
            <Animated.View entering={FadeIn}>
              <Text style={[styles.label, { marginTop: 18 }]}>{t("org.region")}</Text>
              {picked ? (
                <View style={styles.picked}>
                  <Flag country={draft.country} size={18} />
                  <Text style={styles.pickedText}>
                    {draft.region}, {tc(draft.country)}
                  </Text>
                  <Pressable onPress={() => update({ region: "" })} hitSlop={8}>
                    <Ionicons name="close-circle" size={20} color={COLORS.muted} />
                  </Pressable>
                </View>
              ) : (
                <>
                  <TextInput
                    value={draft.region}
                    onChangeText={(v) => update({ region: v })}
                    placeholder={regions.length ? t("org.regionSelectPlaceholder") : t("org.regionPlaceholder")}
                    placeholderTextColor={COLORS.subtle}
                    style={styles.input}
                  />
                  {shown.length > 0 && (
                    <View style={[styles.chips, { marginTop: 12 }]}>
                      {shown.map((r) => (
                        <PressableScale key={r} scaleTo={0.96} onPress={() => (haptic.select(), update({ region: r }))} style={styles.chip}>
                          <Text style={styles.chipText}>{r}</Text>
                        </PressableScale>
                      ))}
                    </View>
                  )}
                </>
              )}
            </Animated.View>
          )}
        </View>
      );
      break;
    }

    case "league":
      heading = t("orgw.q_league");
      desc = t("orgw.d_league");
      body = <LeagueStep
          country={draft.country}
          value={draft.leagueId}
          onChange={(l) => {
            update({ leagueId: l.id });
            setLeagueName(l.id ? l.name : "");
          }}
        />;
      break;

    case "about":
      heading = t("orgw.q_about");
      desc = t("orgw.d_about");
      body = (
        <View>
          <Text style={styles.label}>{t("org.foundationYear")}</Text>
          <TextInput
            value={draft.foundationYear}
            onChangeText={(v) => update({ foundationYear: v.replace(/[^0-9]/g, "").slice(0, 4) })}
            placeholder={t("org.foundationYearPlaceholder")}
            placeholderTextColor={COLORS.subtle}
            keyboardType="number-pad"
            style={[styles.input, { width: 140 }]}
          />
          <Text style={[styles.label, styles.mtLg]}>{t("org.description")}</Text>
          <TextInput
            value={draft.description}
            onChangeText={(v) => update({ description: v })}
            placeholder={t("org.descriptionPlaceholder")}
            placeholderTextColor={COLORS.subtle}
            multiline
            style={[styles.input, styles.textarea]}
          />
        </View>
      );
      break;

    case "stadium":
      heading = t("orgw.q_stadium");
      body = (
        <View>
          <Text style={styles.label}>{t("org.stadiumNameLabel")}</Text>
          <TextInput
            value={draft.stadiumName}
            onChangeText={(v) => update({ stadiumName: v.slice(0, 120) })}
            placeholderTextColor={COLORS.subtle}
            style={styles.input}
          />
          <View style={[styles.row2, styles.mtLg]}>
            <View style={styles.flex}>
              <Text style={styles.label}>{t("org.stadiumCapacityLabel")}</Text>
              <TextInput
                value={draft.stadiumCapacity}
                onChangeText={(v) => update({ stadiumCapacity: v.replace(/\D/g, "").slice(0, 6) })}
                keyboardType="number-pad"
                placeholder="—"
                placeholderTextColor={COLORS.subtle}
                style={[styles.input, styles.minw0]}
              />
            </View>
            <View style={styles.flex}>
              <Text style={styles.label}>{t("org.stadiumYearLabel")}</Text>
              <TextInput
                value={draft.stadiumYear}
                onChangeText={(v) => update({ stadiumYear: v.replace(/\D/g, "").slice(0, 4) })}
                keyboardType="number-pad"
                placeholder="—"
                placeholderTextColor={COLORS.subtle}
                style={[styles.input, styles.minw0]}
              />
            </View>
          </View>
          <Text style={[styles.label, styles.mtLg]}>{t("org.stadiumSurfaceLabel")}</Text>
          <View style={styles.chips}>
            {SURFACES.map((sf) => {
              const on = draft.stadiumSurface === sf.value;
              return (
                <PressableScale
                  key={sf.value}
                  scaleTo={0.96}
                  onPress={() => (haptic.select(), update({ stadiumSurface: on ? "" : sf.value }))}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{t(`org.${sf.key}`)}</Text>
                </PressableScale>
              );
            })}
          </View>
          <Text style={[styles.label, styles.mtLg]}>{t("org.stadiumPhotoLabel")}</Text>
          <ImageSlot
            url={draft.stadiumPhotoUrl}
            wide
            loading={uploading === "stadium"}
            onPick={() => pickImage("stadium", false, (url) => update({ stadiumPhotoUrl: url }))}
            onRemove={() => update({ stadiumPhotoUrl: "" })}
          />
        </View>
      );
      break;

    case "logo":
      heading = t("orgw.q_logo");
      desc = t("orgw.d_logo");
      body = (
        <View>
          <View style={styles.center}>
            <PressableScale
              onPress={() => pickImage("logo", true, (url) => update({ logoUrl: url }))}
              scaleTo={0.97}
              style={styles.logoCircle}
            >
              {uploading === "logo" ? (
                <ActivityIndicator color={COLORS.primary} />
              ) : draft.logoUrl ? (
                <Image source={{ uri: draft.logoUrl }} style={styles.logoImg} resizeMode="contain" />
              ) : (
                <Ionicons name="image-outline" size={46} color={COLORS.subtle} />
              )}
            </PressableScale>
            <Button
              title={draft.logoUrl ? t("orgw.change") : t("org.uploadLogo")}
              icon="cloud-upload-outline"
              variant="outline"
              onPress={() => pickImage("logo", true, (url) => update({ logoUrl: url }))}
              style={styles.logoBtn}
            />
          </View>
          <Text style={[styles.label, styles.mtLg]}>
            {t("org.coverPhoto")} · {t("org.optional")}
          </Text>
          <ImageSlot
            url={draft.bannerUrl}
            wide
            loading={uploading === "cover"}
            onPick={() => pickImage("cover", false, (url) => update({ bannerUrl: url }))}
            onRemove={() => update({ bannerUrl: "" })}
          />
        </View>
      );
      break;

    case "contact":
      heading = t("orgw.q_contact");
      desc = t("orgw.d_contact");
      body = (
        <View>
          <Text style={styles.label}>{t("org.contactEmail")}</Text>
          <TextInput
            value={draft.contactEmail}
            onChangeText={(v) => (update({ contactEmail: v }), setError(""))}
            placeholder={t("org.contactEmailPlaceholder")}
            placeholderTextColor={COLORS.subtle}
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
          />
          <Text style={[styles.label, styles.mtLg]}>{t("org.phone")}</Text>
          <TextInput
            value={draft.phone}
            onChangeText={(v) => (update({ phone: v }), setError(""))}
            placeholder="+54 9 11 1234 5678"
            placeholderTextColor={COLORS.subtle}
            keyboardType="phone-pad"
            style={styles.input}
          />
          <Text style={[styles.label, styles.mtLg]}>
            {t("org.website")} · {t("org.optional")}
          </Text>
          <TextInput
            value={draft.website}
            onChangeText={(v) => (update({ website: v }), setError(""))}
            placeholder={t("org.websitePlaceholder")}
            placeholderTextColor={COLORS.subtle}
            autoCapitalize="none"
            keyboardType="url"
            style={styles.input}
          />
        </View>
      );
      break;

    case "social":
      heading = t("orgw.q_social");
      desc = t("orgw.d_social");
      body = (
        <View style={styles.stack}>
          {SOCIALS.map((so) => (
            <View key={so.key} style={styles.socialRow}>
              <View style={styles.socialIcon}>
                <Ionicons name={so.icon} size={20} color={COLORS.ink} />
              </View>
              <TextInput
                value={draft.socialMedia[so.key] ?? ""}
                onChangeText={(v) => update({ socialMedia: { ...draft.socialMedia, [so.key]: v } })}
                placeholder={so.label}
                placeholderTextColor={COLORS.subtle}
                autoCapitalize="none"
                style={[styles.input, styles.flex, styles.minw0]}
              />
            </View>
          ))}
        </View>
      );
      break;

    case "photos":
      heading = t("orgw.q_photos");
      desc = t("orgw.d_photos");
      body = (
        <View style={styles.stack}>
          {[0, 1, 2].map((i) => (
            <ImageSlot
              key={i}
              url={draft.photoUrls[i] ?? ""}
              wide
              label={`${t("org.photoSlot")} ${i + 1}`}
              loading={uploading === "photo" + i}
              disabled={i > draft.photoUrls.length}
              onPick={() =>
                pickImage("photo" + i, false, (url) =>
                  setDraft((d) => {
                    const list = [...d.photoUrls];
                    list[i] = url;
                    return { ...d, photoUrls: list.filter(Boolean).slice(0, 3) };
                  }),
                )
              }
              onRemove={() => setDraft((d) => ({ ...d, photoUrls: d.photoUrls.filter((_, j) => j !== i) }))}
            />
          ))}
        </View>
      );
      break;

    case "review": {
      heading = t("orgw.q_review");
      const rows: { key: EditStep; label: string; value: string }[] = [
        { key: "name", label: t("org.name"), value: draft.name },
        { key: "location", label: t("org.country"), value: [draft.region, tc(draft.country)].filter(Boolean).join(", ") },
        ...(isClub ? [{ key: "league" as EditStep, label: t("org.league"), value: draft.leagueId ? leagueName || "✓" : "" }] : []),
        { key: "about", label: t("org.description"), value: [draft.foundationYear, draft.description].filter(Boolean).join(" · ") },
        ...(isClub ? [{ key: "stadium" as EditStep, label: t("org.stadiumTitle"), value: draft.stadiumName }] : []),
        { key: "logo", label: t("org.logo"), value: draft.logoUrl ? "✓" : "" },
        { key: "contact", label: t("org.contactEmail"), value: [draft.contactEmail, draft.phone].filter(Boolean).join(" · ") },
        {
          key: "social",
          label: t("org.socialMedia"),
          value: SOCIALS.filter((so) => draft.socialMedia[so.key]?.trim())
            .map((so) => so.label)
            .join(", "),
        },
        { key: "photos", label: t("org.photosTitle"), value: draft.photoUrls.length ? String(draft.photoUrls.length) : "" },
      ];
      body = (
        <View>
          <View style={styles.preview}>
            {draft.bannerUrl ? <Image source={{ uri: draft.bannerUrl }} style={styles.previewBanner} /> : <View style={[styles.previewBanner, styles.previewBannerEmpty]} />}
            <View style={styles.previewBody}>
              {draft.logoUrl ? (
                <Image source={{ uri: draft.logoUrl }} style={styles.previewLogo} resizeMode="contain" />
              ) : (
                <View style={[styles.previewLogo, styles.logoEmpty]}>
                  <Ionicons name={TYPE_ICON[draft.type] ?? "business-outline"} size={22} color={COLORS.subtle} />
                </View>
              )}
              <View style={styles.flex}>
                <Text style={styles.name} numberOfLines={2}>
                  {draft.name}
                </Text>
                <View style={styles.metaRow}>
                  <Text style={styles.meta}>{t(`org.type${draft.type}`, { defaultValue: draft.type })}</Text>
                  {!!draft.country && <Flag country={draft.country} size={13} />}
                </View>
              </View>
            </View>
          </View>
          <View style={[styles.groupCard, { marginTop: 16 }]}>
            {rows.map((r, i) => {
              const miss = !done[r.key] && !OPTIONAL.includes(r.key);
              return (
                <PressableScale
                  key={r.key}
                  scaleTo={0.99}
                  onPress={() => goStep(editSteps.indexOf(r.key), -1)}
                  style={[styles.item, i < rows.length - 1 && styles.itemDivider, miss && styles.itemWarn]}
                >
                  <View style={styles.flex}>
                    <Text style={styles.itemLabel}>{r.label}</Text>
                    <Text style={miss ? styles.itemPending : r.value ? styles.itemValue : styles.itemOptional} numberOfLines={2}>
                      {miss ? t("orgw.missing") : r.value || "—"}
                    </Text>
                  </View>
                  <Ionicons name="create-outline" size={18} color={COLORS.subtle} />
                </PressableScale>
              );
            })}
          </View>
        </View>
      );
      break;
    }
  }

  const last = mode === "create" ? k === "name" : k === "review";
  const canNext =
    k === "review" ||
    (mode === "create" && k === "name" ? !!draft.name.trim() : done[k] || OPTIONAL.includes(k as EditStep) || k === "contact");
  const optional = mode === "edit" && OPTIONAL.includes(k as EditStep);
  const percent = Math.round(((step + 1) / steps.length) * 100);
  const title =
    mode === "create" ? t("org.createTitle") : t("wiz.step", { n: step + 1, total: steps.length }) + (optional ? ` · ${t("wiz.optional")}` : "");

  return (
    <View style={styles.screen}>
      <View style={styles.wizHeader}>
        <PressableScale onPress={back} style={styles.round} scaleTo={0.9}>
          <Ionicons name="chevron-back" size={22} color={COLORS.ink} />
        </PressableScale>
        <View style={styles.track}>
          <Animated.View layout={LinearTransition} style={[styles.fill, { width: `${percent}%` }]} />
        </View>
        <PressableScale onPress={onClose} style={styles.round} scaleTo={0.9}>
          <Ionicons name="close" size={22} color={COLORS.ink} />
        </PressableScale>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.stepContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Animated.View key={k} entering={dir === 1 ? FadeInRight.duration(260) : FadeInLeft.duration(260)}>
            <Text style={styles.stepOf}>{title}</Text>
            <Text style={styles.h1}>{heading}</Text>
            {!!desc && <Text style={styles.desc}>{desc}</Text>}
            {body}
            {!!error && (
              <Animated.View entering={FadeIn} style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </Animated.View>
            )}
          </Animated.View>
        </ScrollView>

        {showNext && (
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            {optional && !done[k] && <Button title={t("wiz.skip")} variant="ghost" onPress={() => goStep(step + 1)} style={styles.skip} />}
            <Button
              title={
                last
                  ? mode === "create"
                    ? busy
                      ? t("org.creatingPage")
                      : t("org.createPageCta")
                    : t("org.saveChanges")
                  : t("wiz.next")
              }
              icon={last ? (mode === "create" ? "add" : "checkmark") : undefined}
              onPress={next}
              disabled={!canNext || !!uploading}
              loading={busy}
              style={styles.flex}
            />
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

// ------------------------------------------------------------ piezas

function LeagueStep({ country, value, onChange }: { country: string; value: string; onChange: (l: api.OrgOption) => void }) {
  const { t } = useTranslation();
  const [list, setList] = useState<api.OrgOption[] | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    if (!country) return setList([]);
    let alive = true;
    setList(null);
    api
      .fetchLeaguesOfCountry(country)
      .then((r) => alive && setList(r))
      .catch(() => alive && setList([]));
    return () => {
      alive = false;
    };
  }, [country]);
  const norm = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const shown = (list ?? []).filter((l) => !q.trim() || norm(l.name).includes(norm(q.trim())));
  if (list === null)
    return (
      <View style={styles.searching}>
        <ActivityIndicator size="small" color={COLORS.muted} />
        <Text style={styles.muted}>{t("org.loadingLeagues")}</Text>
      </View>
    );
  if (list.length === 0) return <Text style={styles.muted}>{t("org.noLeagues")}</Text>;
  return (
    <View>
      {list.length > 8 && (
        <View style={[styles.searchBox, { marginBottom: 12 }]}>
          <Ionicons name="search" size={18} color={COLORS.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t("orgw.searchLeague")}
            placeholderTextColor={COLORS.subtle}
            style={styles.searchInput}
          />
        </View>
      )}
      <View style={styles.groupCard}>
        {[{ id: "", name: t("orgw.noLeague"), type: "", logo: null } as api.OrgOption, ...shown].map((l, i, arr) => {
          const on = value === l.id;
          return (
            <PressableScale
              key={l.id || "none"}
              scaleTo={0.99}
              onPress={() => (haptic.select(), onChange(l))}
              style={[styles.item, i < arr.length - 1 && styles.itemDivider, on && { backgroundColor: COLORS.primarySoft }]}
            >
              {l.id ? <Crest name={l.name} logo={l.logo} size={32} /> : <Ionicons name="remove-circle-outline" size={28} color={COLORS.subtle} />}
              <Text style={[styles.itemText, on && { color: COLORS.primaryDark, fontWeight: "600" }]} numberOfLines={2}>
                {l.name}
              </Text>
              {on && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

function ImageSlot({
  url,
  wide,
  label,
  loading,
  disabled,
  onPick,
  onRemove,
}: {
  url: string;
  wide?: boolean;
  label?: string;
  loading?: boolean;
  disabled?: boolean;
  onPick: () => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  return (
    <PressableScale onPress={onPick} disabled={disabled || loading} scaleTo={0.98} style={[styles.slot, wide && styles.slotWide, disabled && { opacity: 0.45 }]}>
      {loading ? (
        <ActivityIndicator color={COLORS.primary} />
      ) : url ? (
        <>
          <Image source={{ uri: url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <Pressable onPress={onRemove} hitSlop={8} style={styles.slotRemove}>
            <Ionicons name="close" size={16} color={COLORS.white} />
          </Pressable>
        </>
      ) : (
        <View style={styles.center}>
          <Ionicons name="image-outline" size={28} color={COLORS.subtle} />
          <Text style={styles.slotText}>{label ?? t("org.uploadShort")}</Text>
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  minw0: { minWidth: 0 },
  content: { padding: 16, paddingBottom: 40 },
  notice: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: "#DCFCE7" },
  noticeText: { flex: 1, fontSize: 14, color: "#166534" },
  emptyBox: { alignItems: "center", gap: 12, paddingVertical: 32 },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 15, color: COLORS.muted, textAlign: "center", lineHeight: 21, paddingHorizontal: 20 },
  card: {
    padding: 14,
    marginBottom: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
    ...SHADOW.card,
  },
  banner: { height: 84, marginTop: -14, marginHorizontal: -14, marginBottom: 12 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  logo: { width: 52, height: 52 },
  logoEmpty: { width: 52, height: 52, borderRadius: 14, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 3, flexWrap: "wrap" },
  meta: { fontSize: 13, color: COLORS.muted },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.pill, alignSelf: "flex-start" },
  pillText: { fontSize: 11, fontWeight: "700" },
  rejected: { marginTop: 12, padding: 12, borderRadius: RADIUS.sm, backgroundColor: "#FEF2F2" },
  rejectedText: { fontSize: 13, color: "#991B1B", lineHeight: 18 },
  rejectedReason: { fontSize: 13, color: "#7F1D1D", fontWeight: "600", marginTop: 6 },
  actions: { flexDirection: "row", gap: 8, marginTop: 14 },
  action: {
    flex: 1,
    height: 40,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  actionMain: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  actionText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  // asistente
  freshWrap: { alignItems: "center", justifyContent: "center", padding: 28 },
  freshIcon: { width: 84, height: 84, borderRadius: 42, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  freshTitle: { fontSize: 26, fontWeight: "700", color: COLORS.ink, textAlign: "center" },
  freshName: { fontSize: 17, fontWeight: "600", color: COLORS.primaryDark, marginTop: 6, textAlign: "center" },
  freshText: { fontSize: 15, color: COLORS.muted, textAlign: "center", lineHeight: 21, marginTop: 12, marginBottom: 24 },
  freshBtn: { alignSelf: "stretch", marginTop: 8 },
  wizHeader: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, height: 56 },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.divider, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  stepContent: { padding: 24, paddingTop: 12, paddingBottom: 40 },
  stepOf: { fontSize: 13, fontWeight: "500", color: COLORS.muted, marginBottom: 6 },
  h1: { fontSize: 30, lineHeight: 36, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.8, marginBottom: 22, marginTop: 4 },
  desc: { fontSize: 15, color: COLORS.muted, lineHeight: 21, marginTop: -14, marginBottom: 22 },
  muted: { fontSize: 13, color: COLORS.muted },
  stack: { gap: 10 },
  bigChoice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  bigChoiceOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  bigIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  bigIconOn: { backgroundColor: COLORS.primary },
  bigTitle: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  bigDesc: { fontSize: 14, color: COLORS.muted, marginTop: 2, lineHeight: 19 },
  creating: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 8, marginBottom: 14, borderRadius: RADIUS.pill, backgroundColor: COLORS.primarySoft },
  creatingText: { fontSize: 13, color: COLORS.primaryDark },
  creatingStrong: { fontSize: 13, fontWeight: "700", color: COLORS.primaryDark },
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
  textarea: { minHeight: 160, paddingTop: 14, textAlignVertical: "top", lineHeight: 22 },
  label: { fontSize: 14, fontWeight: "500", color: COLORS.muted, marginBottom: 10 },
  mtLg: { marginTop: 24 },
  row2: { flexDirection: "row", gap: 12 },
  searching: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14 },
  dupBox: { marginTop: 16, padding: 14, borderRadius: RADIUS.md, backgroundColor: "#FFFBEB", borderWidth: 1, borderColor: "#FCD34D" },
  dupHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  dupTitle: { fontSize: 15, fontWeight: "700", color: "#78350F" },
  dupHint: { fontSize: 13, color: "#92400E", lineHeight: 18, marginTop: 6, marginBottom: 8 },
  dupRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#FCD34D" },
  dupName: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  dupScore: { fontSize: 12, fontWeight: "600", color: "#B45309" },
  check: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#FCD34D" },
  checkText: { flex: 1, fontSize: 14, fontWeight: "500", color: COLORS.ink, lineHeight: 19 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, height: 40, justifyContent: "center", borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  chipText: { fontSize: 14, color: COLORS.ink },
  chipTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  picked: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  pickedText: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.primaryDark },
  searchBox: { height: 48, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 },
  searchInput: { flex: 1, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink, padding: 0 },
  groupCard: { borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  item: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 13, paddingHorizontal: 16, backgroundColor: COLORS.white },
  itemDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  itemWarn: { backgroundColor: "#FFFBEB" },
  itemText: { flex: 1, fontSize: 15, fontWeight: "500", color: COLORS.ink },
  itemLabel: { fontSize: 13, color: COLORS.muted },
  itemValue: { fontSize: 15, fontWeight: "500", color: COLORS.ink, marginTop: 2 },
  itemPending: { fontSize: 15, fontWeight: "600", color: "#B45309", marginTop: 2 },
  itemOptional: { fontSize: 15, color: COLORS.subtle, marginTop: 2 },
  center: { alignItems: "center", justifyContent: "center" },
  logoCircle: {
    width: 160,
    height: 160,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: COLORS.primaryBorder,
  },
  logoImg: { width: 124, height: 124 },
  logoBtn: { alignSelf: "stretch", marginTop: 18 },
  slot: {
    height: 120,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  slotWide: { height: 150 },
  slotText: { fontSize: 13, color: COLORS.muted, marginTop: 6 },
  slotRemove: { position: "absolute", top: 8, right: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" },
  socialRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  socialIcon: { width: 46, height: 54, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  preview: { borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden", ...SHADOW.card },
  previewBanner: { height: 90, width: "100%" },
  previewBannerEmpty: { backgroundColor: COLORS.primarySoft },
  previewBody: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  previewLogo: { width: 52, height: 52 },
  errorBox: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16, padding: 12, borderRadius: RADIUS.md, backgroundColor: "#FEF2F2" },
  errorText: { flex: 1, fontSize: 14, color: COLORS.danger, lineHeight: 19 },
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
});
