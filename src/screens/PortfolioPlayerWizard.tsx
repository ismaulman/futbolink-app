import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { ReactNode, useEffect, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight, LinearTransition, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import CareerEditor from "../components/CareerEditor";
import Flag from "../components/Flag";
import { POSITIONS } from "../data";
import { tc } from "../i18n";
import { COLORS, FONT, RADIUS } from "../theme";
import Button from "../ui/Button";
import CountryField from "../ui/CountryField";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

// Mismas listas que el formulario de la web (PortfolioPlayerFormModal).
const PLAYER_POSITIONS = POSITIONS.filter((p) => p !== "Todas");
const STAFF_ROLES = [
  "Preparador Físico",
  "Entrenador",
  "Asistente Técnico",
  "Analista Táctico",
  "Utilero",
  "Médico",
  "Fisioterapeuta",
  "Nutricionista",
  "Psicólogo Deportivo",
  "Otro",
];
const GENRES = ["Masculino", "Femenino", "Otro"];
const FEET = ["Derecho", "Izquierdo", "Ambidiestro"];
const SOCIALS: { key: string; label: string; icon: any; ph: string }[] = [
  { key: "transfermarkt", label: "Transfermarkt", icon: "football-outline", ph: "socialPlaceholderTransfermarkt" },
  { key: "x", label: "X (Twitter)", icon: "logo-twitter", ph: "socialPlaceholderX" },
  { key: "youtube", label: "YouTube", icon: "logo-youtube", ph: "socialPlaceholderYoutube" },
  { key: "instagram", label: "Instagram", icon: "logo-instagram", ph: "socialPlaceholderInstagram" },
];
const MAX_VIDEOS = 3;
const MAX_PHOTOS = 3;
const MIN_AGE = 10;
const MAX_AGE = 70;

type StepKey = "type" | "name" | "email" | "birth" | "nat" | "pos" | "body" | "career" | "photo" | "media" | "social" | "review";
const OPTIONAL: StepKey[] = ["email", "birth", "nat", "pos", "body", "career", "photo", "media", "social"];

type Props = {
  agencyId: string;
  agencyEmail?: string;
  player?: api.PortfolioPlayerLive | null; // editar un perfil que todavía gestiona la agencia
  onClose: () => void;
  onSaved: () => void;
  demo?: boolean; // modo demo: la carga rápida y el guardado se simulan
  startQuick?: boolean; // abrir directo con la carga rápida (captura)
};

// Demo: lo que "leería" la IA de una captura de Transfermarkt.
const DEMO_EXTRACT: api.ExtractedPortfolioPlayer = {
  kind: "player",
  name: "Marco",
  lastname: "Bianchi",
  birthday: "14/03/2002",
  age: null,
  genre: "Masculino",
  nationality: "Italia",
  secondNationality: null,
  residence: "Italia",
  primaryPosition: "Delantero Centro",
  secondaryPosition: "Extremo Izquierdo",
  puesto: null,
  skillfulFoot: "Derecho",
  height: 184,
  weight: 78,
  career: [
    { club: "ASD Vibonese", country: "Italia", league: "Serie D", fromYear: 2024, toYear: null },
    { club: "US Locri", country: "Italia", league: "Eccellenza", fromYear: 2022, toYear: 2024 },
    { club: "Reggina Primavera", country: "Italia", league: "Primavera 2", fromYear: 2019, toYear: 2022 },
  ],
  socials: { transfermarkt: "transfermarkt.it/marco-bianchi/profil/spieler/000000", instagram: "@marcobianchi9", x: null, youtube: null },
};

const maskDate = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join("/");
};

// Alta (o edición) de un jugador de la cartera, con los mismos datos que la web pero de a una
// pregunta por pantalla. Solo nombre y apellido son obligatorios.
export default function PortfolioPlayerWizard({ agencyId, agencyEmail, player, onClose, onSaved, demo, startQuick }: Props) {
  const { t } = useTranslation();
  const a = (k: string, o?: Record<string, unknown>) => t(`ap.${k}`, o);
  const w = (k: string) => t(`ppw.${k}`);
  const insets = useSafeAreaInsets();
  const editing = !!player;
  const [f, setF] = useState<api.PortfolioPlayerForm>(() => (player ? api.portfolioFormFrom(player.user.raw ?? {}) : api.EMPTY_PORTFOLIO_FORM));
  const [hasSecond, setHasSecond] = useState(!!f.secondNationality);
  const set = (patch: Partial<api.PortfolioPlayerForm>) => setF((x) => ({ ...x, ...patch }));
  const steps: StepKey[] = (["type", "name", "email", "birth", "nat", "pos", "body", "career", "photo", "media", "social", "review"] as StepKey[]).filter(
    (k) => !(editing && k === "email"),
  );
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<string | null>(null);
  // Carga rápida: captura / enlace / texto → datos del formulario.
  const [quickLink, setQuickLink] = useState(false);
  const [quickText, setQuickText] = useState("");
  const [quickBusy, setQuickBusy] = useState<"image" | "text" | null>(null);
  const [quickError, setQuickError] = useState("");
  const [quickFilled, setQuickFilled] = useState(0);
  const [quickShot, setQuickShot] = useState<string | null>(null);
  const k = steps[step];
  const staff = f.kind === "staff";
  const age = api.ageFromDmy(f.birthday);

  const goStep = (i: number, d: 1 | -1 = 1) => {
    setError("");
    setDir(d);
    setStep(i);
  };
  const back = () => (step === 0 ? onClose() : goStep(step - 1, -1));

  const validate = (): string | null => {
    if (!f.name.trim() || !f.lastname.trim()) return "name";
    if (f.birthday) {
      if (age === undefined) return "birth";
      if (age < MIN_AGE || age > MAX_AGE) return "birth";
    }
    return null;
  };
  const errorFor = (s: string) =>
    s === "name" ? a("errorNameRequired") : age === undefined ? a("errorInvalidBirthday") : a("errorAgeRange", { age, min: MIN_AGE, max: MAX_AGE });

  const save = async () => {
    const bad = validate();
    if (bad) {
      haptic.warning();
      const i = steps.indexOf(bad as StepKey);
      goStep(i, -1);
      setError(errorFor(bad));
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (!demo) await api.savePortfolioPlayer(agencyId, f, player?.id);
      feedback.success();
      setDone(editing ? a("toastUpdated") : f.sendInvitation ? a("toastCreatedInvited") : a("toastCreated"));
      setTimeout(onSaved, 1300);
    } catch (e) {
      haptic.warning();
      const err = e as api.ApiError;
      if (err?.status === 409) {
        setError(err.message && !/^HTTP/.test(err.message) ? err.message : a("errorEmailExists"));
        if (!editing) goStep(steps.indexOf("email"), -1);
      } else setError(err?.message && !/^HTTP/.test(err.message) ? err.message : a("errorCreateFailed"));
    } finally {
      setSaving(false);
    }
  };

  const pick = async (square: boolean) => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8, allowsEditing: true, aspect: square ? [1, 1] : [4, 3] });
    return res.canceled ? null : (res.assets?.[0]?.uri ?? null);
  };

  const runQuick = async (input: { localImage?: string; text?: string }) => {
    setQuickError("");
    setQuickBusy(input.localImage ? "image" : "text");
    if (input.localImage) setQuickShot(input.localImage);
    try {
      let x: api.ExtractedPortfolioPlayer;
      if (demo) {
        await new Promise((r) => setTimeout(r, 1500));
        x = DEMO_EXTRACT;
      } else if (input.localImage) {
        const imageUrl = await api.uploadImage(input.localImage);
        x = await api.extractPortfolioPlayer({ imageUrl });
      } else {
        const v = (input.text ?? "").trim();
        x = await api.extractPortfolioPlayer(/^(https?:\/\/|www\.)\S+$/i.test(v) ? { url: v } : { text: v });
      }
      const { form, filled } = api.formFromExtracted(x, f);
      if (!filled) {
        haptic.warning();
        setQuickError(t("quick.nothing"));
        return;
      }
      setF(form);
      setHasSecond(!!form.secondNationality);
      setQuickFilled(filled);
      feedback.success();
      goStep(steps.indexOf("review"));
    } catch (e) {
      haptic.warning();
      const err = e as api.ApiError;
      setQuickError(err?.status === 422 ? t("quick.blocked") : err?.status === 429 ? t("quick.limit") : err?.status === 0 ? t("quick.offline") : t("quick.failed"));
    } finally {
      setQuickBusy(null);
    }
  };
  const pickShot = async () => {
    haptic.tap();
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.85 });
    const uri = res.canceled ? null : (res.assets?.[0]?.uri ?? null);
    if (uri) runQuick({ localImage: uri });
  };

  // Llegó desde "Cargar con una captura": abre la galería de una.
  useEffect(() => {
    if (startQuick && !editing) pickShot();
  }, []);

  if (quickBusy) {
    return (
      <View style={[styles.screen, styles.doneWrap]}>
        {quickShot && quickBusy === "image" ? (
          <Animated.View entering={FadeIn.duration(200)} style={styles.shotWrap}>
            <Image source={{ uri: quickShot }} style={styles.shot} resizeMode="cover" />
            <View style={styles.shotScan} />
          </Animated.View>
        ) : (
          <Animated.View entering={ZoomIn.duration(240)} style={[styles.doneIcon, { backgroundColor: COLORS.primarySoft }]}>
            <Ionicons name="sparkles" size={38} color={COLORS.primaryDark} />
          </Animated.View>
        )}
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 22 }} />
        <Text style={styles.doneTitle}>{t("quick.reading")}</Text>
        <Text style={styles.doneText}>{t("quick.readingHint")}</Text>
      </View>
    );
  }

  if (done) {
    return (
      <View style={[styles.screen, styles.doneWrap]}>
        <Animated.View entering={ZoomIn.duration(240)} style={styles.doneIcon}>
          <Ionicons name="checkmark" size={42} color={COLORS.white} />
        </Animated.View>
        <Animated.Text entering={FadeInDown.delay(150)} style={styles.doneTitle}>
          {`${f.name} ${f.lastname}`.trim()}
        </Animated.Text>
        <Animated.View entering={FadeInDown.delay(250)}>
          <Text style={styles.doneText}>{done}</Text>
        </Animated.View>
      </View>
    );
  }

  const chips = (options: { value: string; label: string }[], value: string, onChange: (v: string) => void, allowEmpty = true) => (
    <View style={styles.chips}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <PressableScale
            key={o.value}
            scaleTo={0.95}
            onPress={() => (haptic.select(), onChange(on && allowEmpty ? "" : o.value))}
            style={[styles.chip, on && styles.chipOn]}
          >
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{o.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
  const input = (value: string, onChange: (v: string) => void, extra: Partial<React.ComponentProps<typeof TextInput>> = {}) => (
    <TextInput value={value} onChangeText={onChange} placeholderTextColor={COLORS.subtle} style={[styles.input, extra.multiline && styles.textarea]} {...extra} />
  );

  let heading = "";
  let desc = "";
  let body: ReactNode = null;
  let showNext = true;
  switch (k) {
    case "type":
      heading = w("q_type");
      desc = a("createSubtitle");
      showNext = false;
      body = (
        <View style={styles.stack}>
          {!editing && (
            <Animated.View entering={FadeInDown.duration(300)} style={styles.quick}>
              <View style={styles.quickTop}>
                <View style={styles.quickIcon}>
                  <Ionicons name="sparkles" size={20} color={COLORS.white} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.quickTitle}>{t("quick.title")}</Text>
                  <Text style={styles.quickDesc}>{t("quick.desc")}</Text>
                </View>
              </View>
              <View style={styles.quickBtns}>
                <PressableScale onPress={pickShot} style={[styles.quickBtn, styles.quickBtnMain]} accessibilityLabel={t("quick.screenshot")}>
                  <Ionicons name="image-outline" size={18} color={COLORS.white} />
                  <Text style={[styles.quickBtnText, { color: COLORS.white }]}>{t("quick.screenshot")}</Text>
                </PressableScale>
                <PressableScale onPress={() => (haptic.tap(), setQuickLink((v) => !v))} style={[styles.quickBtn, quickLink && styles.quickBtnOn]} accessibilityLabel={t("quick.link")}>
                  <Ionicons name="link-outline" size={18} color={COLORS.primaryDark} />
                  <Text style={styles.quickBtnText}>{t("quick.link")}</Text>
                </PressableScale>
              </View>
              {quickLink && (
                <Animated.View entering={FadeInDown.duration(220)}>
                  {input(quickText, setQuickText, { placeholder: t("quick.linkPh"), multiline: true, autoCapitalize: "none", autoCorrect: false })}
                  <Button title={t("quick.read")} icon="sparkles" size="md" disabled={quickText.trim().length < 6} onPress={() => runQuick({ text: quickText })} />
                </Animated.View>
              )}
              {!!quickError && (
                <Animated.View entering={FadeIn} style={styles.quickError}>
                  <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
                  <Text style={styles.errorText}>{quickError}</Text>
                </Animated.View>
              )}
            </Animated.View>
          )}
          {!editing && <Text style={styles.quickOr}>{t("quick.manual")}</Text>}
          {(["player", "staff"] as const).map((kind) => {
            const on = f.kind === kind;
            return (
              <PressableScale
                key={kind}
                scaleTo={0.98}
                onPress={() => {
                  haptic.select();
                  set(kind === "staff" ? { kind, primaryPosition: "", secondaryPosition: "", skillfulFoot: "" } : { kind, puesto: "" });
                  goStep(step + 1);
                }}
                style={[styles.bigChoice, on && styles.bigChoiceOn]}
              >
                <View style={[styles.bigIcon, on && styles.bigIconOn]}>
                  <Ionicons name={kind === "player" ? "football" : "clipboard"} size={24} color={on ? COLORS.white : COLORS.primaryDark} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.bigTitle}>{a(kind === "player" ? "typePlayer" : "typeStaff")}</Text>
                  <Text style={styles.bigDesc}>{a(kind === "player" ? "typePlayerHint" : "typeStaffHint")}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={COLORS.subtle} />
              </PressableScale>
            );
          })}
        </View>
      );
      break;

    case "name":
      heading = w("q_name");
      body = (
        <View>
          <Text style={styles.label}>{a("name")}</Text>
          {input(f.name, (v) => (set({ name: v.slice(0, 80) }), setError("")), { autoCapitalize: "words", autoFocus: !editing })}
          <Text style={[styles.label, styles.mt]}>{a("lastname")}</Text>
          {input(f.lastname, (v) => (set({ lastname: v.slice(0, 80) }), setError("")), { autoCapitalize: "words" })}
        </View>
      );
      break;

    case "email":
      heading = w("q_email");
      body = (
        <View>
          {input(f.email, (v) => (set({ email: v }), setError("")), {
            placeholder: a("emailPlaceholder"),
            autoCapitalize: "none",
            keyboardType: "email-address",
          })}
          <Text style={styles.hint}>{f.email.trim() ? a("emailInviteHint") : a("emailNoEmailHint", { email: agencyEmail ? ` (${agencyEmail})` : "" })}</Text>
          <Text style={[styles.label, styles.mt]}>
            {a("phone")} {a("optional")}
          </Text>
          {input(f.phone, (v) => set({ phone: v }), { keyboardType: "phone-pad", placeholder: "+54 9 11 1234 5678" })}
        </View>
      );
      break;

    case "birth":
      heading = w("q_birth");
      body = (
        <View>
          {input(f.birthday, (v) => (set({ birthday: maskDate(v) }), setError("")), { placeholder: w("birthPh"), keyboardType: "number-pad" })}
          {age !== undefined && f.birthday.length === 10 && (
            <Animated.Text entering={FadeIn} style={[styles.ageText, (age < MIN_AGE || age > MAX_AGE) && { color: COLORS.danger }]}>
              {a("ageYears", { age })}
              {age < MIN_AGE || age > MAX_AGE ? a("ageOutOfRange", { min: MIN_AGE, max: MAX_AGE }) : ""}
            </Animated.Text>
          )}
          <Text style={[styles.label, styles.mt]}>{a("gender")}</Text>
          {chips(
            GENRES.map((g) => ({ value: g, label: tc(g) })),
            f.genre,
            (v) => set({ genre: v }),
          )}
        </View>
      );
      break;

    case "nat":
      heading = w("q_nat");
      body = (
        <View>
          <CountryField label={a("nationality")} value={f.nationality} onChange={(c: string) => set({ nationality: c })} />
          <View style={styles.mt} />
          <CountryField label={a("residenceCountry")} value={f.residence} onChange={(c: string) => set({ residence: c })} />
          <Text style={[styles.label, styles.mt]}>{a("hasSecondNationality")}</Text>
          {chips(
            [
              { value: "yes", label: a("yes") },
              { value: "no", label: a("no") },
            ],
            hasSecond ? "yes" : "no",
            (v) => {
              setHasSecond(v === "yes");
              if (v !== "yes") set({ secondNationality: "", secondNationalityEuPassport: false });
            },
            false,
          )}
          {hasSecond && (
            <Animated.View entering={FadeIn} style={{ marginTop: 12 }}>
              <CountryField label={a("secondNationality")} value={f.secondNationality} onChange={(c: string) => set({ secondNationality: c })} />
            </Animated.View>
          )}
          <Pressable
            onPress={() => (haptic.select(), set({ pasaporteUe: f.pasaporteUe === "Si" ? "No" : "Si", secondNationalityEuPassport: hasSecond && f.pasaporteUe !== "Si" }))}
            style={styles.checkRow}
          >
            <Ionicons name={f.pasaporteUe === "Si" ? "checkbox" : "square-outline"} size={22} color={f.pasaporteUe === "Si" ? COLORS.primary : COLORS.muted} />
            <View style={styles.flex}>
              <Text style={styles.checkText}>{f.pasaporteUe === "Si" ? a("euPassportYes") : a("euPassport")}</Text>
              <Text style={styles.small}>{f.pasaporteUe === "Si" && hasSecond ? a("euPassportFromSecond") : a("euPassportTap")}</Text>
            </View>
          </Pressable>
        </View>
      );
      break;

    case "pos":
      heading = staff ? w("q_role") : w("q_pos");
      body = staff ? (
        chips(
          STAFF_ROLES.map((r) => ({ value: r, label: tc(r) })),
          f.puesto,
          (v) => set({ puesto: v }),
        )
      ) : (
        <View>
          <Text style={styles.label}>{a("primaryPosition")}</Text>
          {chips(
            PLAYER_POSITIONS.map((p) => ({ value: p, label: tc(p) })),
            f.primaryPosition,
            (v) => set({ primaryPosition: v, secondaryPosition: f.secondaryPosition === v ? "" : f.secondaryPosition }),
          )}
          {!!f.primaryPosition && (
            <Animated.View entering={FadeIn}>
              <Text style={[styles.label, styles.mt]}>
                {a("secondaryPosition")} {a("optional")}
              </Text>
              {chips(
                PLAYER_POSITIONS.filter((p) => p !== f.primaryPosition).map((p) => ({ value: p, label: tc(p) })),
                f.secondaryPosition,
                (v) => set({ secondaryPosition: v }),
              )}
            </Animated.View>
          )}
        </View>
      );
      break;

    case "body":
      heading = w("q_body");
      body = (
        <View>
          <View style={styles.row2}>
            <View style={styles.flex}>
              <Text style={styles.label}>{a("height")} (cm)</Text>
              {input(f.height, (v) => set({ height: v.replace(/\D/g, "").slice(0, 3) }), { keyboardType: "number-pad", placeholder: "180" })}
            </View>
            <View style={styles.flex}>
              <Text style={styles.label}>{a("weight")} (kg)</Text>
              {input(f.weight, (v) => set({ weight: v.replace(/\D/g, "").slice(0, 3) }), { keyboardType: "number-pad", placeholder: "75" })}
            </View>
          </View>
          {!staff && (
            <>
              <Text style={[styles.label, styles.mt]}>{a("skillfulFoot")}</Text>
              {chips(
                FEET.map((x) => ({ value: x, label: tc(x) })),
                f.skillfulFoot,
                (v) => set({ skillfulFoot: v }),
              )}
            </>
          )}
        </View>
      );
      break;

    case "career":
      heading = a("sectionCareerTitle");
      desc = a("sectionCareerBody");
      body = <CareerEditor value={f.career} onChange={(career) => set({ career })} staff={staff} />;
      break;

    case "photo":
      heading = a("profilePhoto");
      body = (
        <View style={styles.center}>
          <PressableScale
            onPress={async () => {
              const uri = await pick(true);
              if (uri) (feedback.success(), set({ imgUrl: uri }));
            }}
            scaleTo={0.97}
            style={styles.photoCircle}
          >
            {f.imgUrl ? <Image source={{ uri: f.imgUrl }} style={styles.photoImg} /> : <Ionicons name="person" size={64} color={COLORS.subtle} />}
          </PressableScale>
          <Button
            title={f.imgUrl ? a("changePhoto") : a("uploadPhoto")}
            icon="camera-outline"
            variant="outline"
            onPress={async () => {
              const uri = await pick(true);
              if (uri) (feedback.success(), set({ imgUrl: uri }));
            }}
            style={{ alignSelf: "stretch", marginTop: 18 }}
          />
          <View style={styles.tips}>
            <Text style={styles.tipsTitle}>{a("idPhotoTitle")}</Text>
            {[1, 2, 3, 4].map((n) => (
              <View key={n} style={styles.tipRow}>
                <Ionicons name="checkmark-circle" size={16} color={COLORS.primary} />
                <Text style={styles.tipText}>{a(`idPhotoTip${n}`)}</Text>
              </View>
            ))}
          </View>
        </View>
      );
      break;

    case "media": {
      heading = w("q_media");
      const videos = f.videos.length ? f.videos : [""];
      body = (
        <View>
          <Text style={styles.label}>{a("youtubeVideos", { max: MAX_VIDEOS })}</Text>
          <View style={styles.stack}>
            {videos.map((v, i) => (
              <View key={i} style={styles.videoRow}>
                <Ionicons name="logo-youtube" size={22} color="#DC2626" />
                <TextInput
                  value={v}
                  onChangeText={(x) => {
                    const list = [...videos];
                    list[i] = x.trim();
                    set({ videos: list });
                  }}
                  placeholder={w("videoPh")}
                  placeholderTextColor={COLORS.subtle}
                  autoCapitalize="none"
                  keyboardType="url"
                  style={[styles.input, styles.flex, styles.minw0]}
                />
              </View>
            ))}
          </View>
          {videos.length < MAX_VIDEOS && !!videos[videos.length - 1] && (
            <Pressable onPress={() => set({ videos: [...videos, ""] })} style={{ marginTop: 10 }}>
              <Text style={styles.link}>+ {w("addVideo")}</Text>
            </Pressable>
          )}
          <Text style={styles.hint}>{a("youtubeHint")}</Text>

          <Text style={[styles.label, styles.mt]}>{a("extraPhotos", { max: MAX_PHOTOS })}</Text>
          <Text style={[styles.small, { marginBottom: 10, marginTop: -4 }]}>{a("extraPhotosHint")}</Text>
          <View style={styles.photoRow}>
            {Array.from({ length: MAX_PHOTOS }).map((_, i) => {
              const uri = f.photos[i];
              const disabled = i > f.photos.length;
              return (
                <PressableScale
                  key={i}
                  disabled={disabled}
                  scaleTo={0.96}
                  onPress={async () => {
                    const got = await pick(false);
                    if (!got) return;
                    const list = [...f.photos];
                    list[i] = got;
                    set({ photos: list.filter(Boolean).slice(0, MAX_PHOTOS) });
                  }}
                  style={[styles.photoSlot, disabled && { opacity: 0.4 }]}
                >
                  {uri ? (
                    <>
                      <Image source={{ uri }} style={StyleSheet.absoluteFill} />
                      <Pressable onPress={() => set({ photos: f.photos.filter((_, j) => j !== i) })} hitSlop={8} style={styles.photoX}>
                        <Ionicons name="close" size={14} color={COLORS.white} />
                      </Pressable>
                    </>
                  ) : (
                    <>
                      <Ionicons name="image-outline" size={24} color={COLORS.subtle} />
                      <Text style={styles.small}>{a("photoN", { n: i + 1 })}</Text>
                    </>
                  )}
                </PressableScale>
              );
            })}
          </View>
        </View>
      );
      break;
    }

    case "social":
      heading = a("sectionSocialTitle");
      desc = a("sectionSocialBody");
      body = (
        <View style={styles.stack}>
          {SOCIALS.map((s) => (
            <View key={s.key} style={styles.videoRow}>
              <View style={styles.socialIcon}>
                <Ionicons name={s.icon} size={20} color={COLORS.ink} />
              </View>
              <TextInput
                value={f.social[s.key] ?? ""}
                onChangeText={(v) => set({ social: { ...f.social, [s.key]: v } })}
                placeholder={a(s.ph)}
                placeholderTextColor={COLORS.subtle}
                autoCapitalize="none"
                style={[styles.input, styles.flex, styles.minw0]}
              />
            </View>
          ))}
        </View>
      );
      break;

    case "review": {
      heading = editing ? w("q_reviewEdit") : w("q_reviewNew");
      desc = a("reviewHint");
      const rows: { key: StepKey; label: string; value: string }[] = [
        { key: "type", label: a("sectionSportTitle"), value: a(staff ? "typeStaff" : "typePlayer") },
        { key: "name", label: a("name").replace(" *", ""), value: `${f.name} ${f.lastname}`.trim() },
        ...(editing ? [] : [{ key: "email" as StepKey, label: a("email"), value: f.email }]),
        { key: "birth", label: a("birthday"), value: [f.birthday, age !== undefined && f.birthday.length === 10 ? a("ageYears", { age }) : "", f.genre ? tc(f.genre) : ""].filter(Boolean).join(" · ") },
        { key: "nat", label: a("nationality"), value: [f.nationality, f.secondNationality].filter(Boolean).map((c) => tc(c)).join(" / ") + (f.pasaporteUe === "Si" ? " · UE" : "") },
        { key: "pos", label: staff ? a("role") : a("primaryPosition"), value: staff ? tc(f.puesto) : [f.primaryPosition, f.secondaryPosition].filter(Boolean).map((p) => tc(p)).join(" / ") },
        { key: "body", label: w("q_body"), value: [f.height && `${f.height} cm`, f.weight && `${f.weight} kg`, f.skillfulFoot && tc(f.skillfulFoot)].filter(Boolean).join(" · ") },
        { key: "career", label: a("sectionCareerTitle"), value: f.career.map((c) => c.club).join(", ") },
        { key: "photo", label: a("profilePhoto"), value: f.imgUrl ? "✓" : "" },
        { key: "media", label: w("q_media"), value: [f.videos.filter(Boolean).length && `${f.videos.filter(Boolean).length} video`, f.photos.length && `${f.photos.length} foto`].filter(Boolean).join(" · ") },
        { key: "social", label: a("sectionSocialTitle"), value: SOCIALS.filter((s) => f.social[s.key]?.trim()).map((s) => s.label).join(", ") },
      ];
      body = (
        <View>
          {quickFilled > 0 && (
            <Animated.View entering={FadeInDown.duration(300)} style={styles.aiBanner}>
              <Ionicons name="sparkles" size={18} color={COLORS.primaryDark} />
              <Text style={styles.aiBannerText}>{t("quick.filled", { count: quickFilled })}</Text>
            </Animated.View>
          )}
          <View style={styles.preview}>
            {f.imgUrl ? <Image source={{ uri: f.imgUrl }} style={styles.previewImg} /> : <View style={[styles.previewImg, styles.previewEmpty]}><Ionicons name="person" size={26} color={COLORS.subtle} /></View>}
            <View style={styles.flex}>
              <Text style={styles.previewName}>{`${f.name} ${f.lastname}`.trim() || "—"}</Text>
              <View style={styles.metaRow}>
                {!!f.nationality && <Flag country={f.nationality} size={13} />}
                <Text style={styles.small}>{staff ? tc(f.puesto) : tc(f.primaryPosition)}</Text>
              </View>
            </View>
          </View>
          <View style={styles.groupCard}>
            {rows.map((r, i) => (
              <PressableScale key={r.key} scaleTo={0.99} onPress={() => goStep(steps.indexOf(r.key), -1)} style={[styles.item, i < rows.length - 1 && styles.itemDivider]}>
                <View style={styles.flex}>
                  <Text style={styles.itemLabel}>{r.label}</Text>
                  <Text style={r.value ? styles.itemValue : styles.itemEmpty} numberOfLines={2}>
                    {r.value || w("missing")}
                  </Text>
                </View>
                <Ionicons name="create-outline" size={18} color={COLORS.subtle} />
              </PressableScale>
            ))}
          </View>
          {!editing && (
            <Pressable onPress={() => (haptic.select(), set({ sendInvitation: !f.sendInvitation }))} style={styles.checkRow}>
              <Ionicons name={f.sendInvitation ? "checkbox" : "square-outline"} size={22} color={f.sendInvitation ? COLORS.primary : COLORS.muted} />
              <View style={styles.flex}>
                <Text style={styles.checkText}>{a("sendInviteNow")}</Text>
                <Text style={styles.small}>{a("sendInviteLater")}</Text>
              </View>
            </Pressable>
          )}
        </View>
      );
      break;
    }
  }

  const last = k === "review";
  const optional = OPTIONAL.includes(k);
  const canNext = k !== "name" || (!!f.name.trim() && !!f.lastname.trim());
  const percent = Math.round(((step + 1) / steps.length) * 100);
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
            <Text style={styles.stepOf}>
              {editing ? a("editPlayer") : a("addPlayer")} · {t("wiz.step", { n: step + 1, total: steps.length })}
              {optional ? ` · ${t("wiz.optional")}` : ""}
            </Text>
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
            {optional && <Button title={t("wiz.skip")} variant="ghost" onPress={() => goStep(step + 1)} style={styles.skip} />}
            <Button
              title={last ? (editing ? a("saveChanges") : a("createProfessional")) : t("wiz.next")}
              icon={last ? "checkmark" : undefined}
              disabled={!canNext}
              loading={last && saving}
              onPress={() => {
                haptic.tap();
                if (last) return save();
                if (k === "birth" && f.birthday && (age === undefined || age < MIN_AGE || age > MAX_AGE)) {
                  haptic.warning();
                  return setError(errorFor("birth"));
                }
                goStep(step + 1);
              }}
              style={styles.flex}
            />
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  quick: { padding: 16, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.primaryBorder, gap: 12 },
  quickTop: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  quickIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  quickTitle: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  quickDesc: { fontSize: 14, color: COLORS.muted, marginTop: 3, lineHeight: 20 },
  quickBtns: { flexDirection: "row", gap: 8 },
  quickBtn: { flex: 1, height: 46, borderRadius: RADIUS.pill, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.primaryBorder },
  quickBtnMain: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  quickBtnOn: { borderColor: COLORS.primary },
  quickBtnText: { fontSize: 15, fontWeight: "700", color: COLORS.primaryDark },
  quickError: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  quickOr: { fontSize: 13, fontWeight: "600", color: COLORS.muted, textAlign: "center", marginVertical: 4 },
  shotWrap: { width: 150, height: 220, borderRadius: RADIUS.md, overflow: "hidden", borderWidth: 1, borderColor: COLORS.border },
  shot: { width: "100%", height: "100%" },
  shotScan: { position: "absolute", left: 0, right: 0, top: "45%", height: 3, backgroundColor: COLORS.primary, opacity: 0.8 },
  aiBanner: { flexDirection: "row", gap: 10, alignItems: "flex-start", padding: 12, borderRadius: RADIUS.sm, backgroundColor: COLORS.primarySoft, marginBottom: 14 },
  aiBannerText: { flex: 1, fontSize: 14, color: COLORS.primaryDark, fontWeight: "600", lineHeight: 20 },
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  minw0: { minWidth: 0 },
  center: { alignItems: "center" },
  wizHeader: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, height: 56 },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.divider, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  stepContent: { padding: 24, paddingTop: 12, paddingBottom: 40 },
  stepOf: { fontSize: 13, fontWeight: "500", color: COLORS.muted, marginBottom: 6 },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.6, marginBottom: 20, marginTop: 4 },
  desc: { fontSize: 14, color: COLORS.muted, lineHeight: 20, marginTop: -12, marginBottom: 18 },
  label: { fontSize: 14, fontWeight: "500", color: COLORS.muted, marginBottom: 10 },
  mt: { marginTop: 22 },
  hint: { fontSize: 13, color: COLORS.muted, lineHeight: 18, marginTop: 10 },
  small: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  stack: { gap: 10 },
  row2: { flexDirection: "row", gap: 12 },
  input: { fontFamily: FONT.regular, minHeight: 52, paddingHorizontal: 16, fontSize: 16, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  textarea: { minHeight: 120, paddingTop: 14, textAlignVertical: "top" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, minHeight: 42, justifyContent: "center", borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  chipText: { fontSize: 14, color: COLORS.ink },
  chipTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  bigChoice: { flexDirection: "row", alignItems: "center", gap: 14, padding: 18, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  bigChoiceOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  bigIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  bigIconOn: { backgroundColor: COLORS.primary },
  bigTitle: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  bigDesc: { fontSize: 14, color: COLORS.muted, marginTop: 2 },
  ageText: { fontSize: 15, fontWeight: "600", color: COLORS.primaryDark, marginTop: 10 },
  checkRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginTop: 20, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  checkText: { fontSize: 14, fontWeight: "500", color: COLORS.ink, lineHeight: 20 },
  photoCircle: { width: 150, height: 150, borderRadius: 75, overflow: "hidden", backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderStyle: "dashed", borderColor: COLORS.primaryBorder },
  photoImg: { width: 150, height: 150 },
  tips: { alignSelf: "stretch", marginTop: 22, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, gap: 6 },
  tipsTitle: { fontSize: 14, fontWeight: "700", color: COLORS.ink, marginBottom: 2 },
  tipRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  tipText: { flex: 1, fontSize: 13, color: COLORS.ink },
  videoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  socialIcon: { width: 46, height: 52, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  photoRow: { flexDirection: "row", gap: 10 },
  photoSlot: { flex: 1, aspectRatio: 1, borderRadius: RADIUS.md, borderWidth: 1.5, borderStyle: "dashed", borderColor: COLORS.border, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center", overflow: "hidden", gap: 4 },
  photoX: { position: "absolute", top: 6, right: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" },
  preview: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, marginBottom: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  previewImg: { width: 52, height: 52, borderRadius: 26 },
  previewEmpty: { backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  previewName: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  groupCard: { borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  item: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, paddingHorizontal: 16, backgroundColor: COLORS.white },
  itemDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  itemLabel: { fontSize: 13, color: COLORS.muted },
  itemValue: { fontSize: 15, fontWeight: "500", color: COLORS.ink, marginTop: 2 },
  itemEmpty: { fontSize: 15, color: COLORS.subtle, marginTop: 2 },
  errorBox: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16, padding: 12, borderRadius: RADIUS.md, backgroundColor: "#FEF2F2" },
  errorText: { flex: 1, fontSize: 14, color: COLORS.danger, lineHeight: 19 },
  footer: { flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, backgroundColor: COLORS.white },
  skip: { paddingHorizontal: 18 },
  doneWrap: { alignItems: "center", justifyContent: "center", padding: 28 },
  doneIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  doneTitle: { fontFamily: FONT.bold, fontSize: 24, fontWeight: "700", color: COLORS.ink, textAlign: "center" },
  doneText: { fontSize: 15, color: COLORS.muted, textAlign: "center", marginTop: 8, lineHeight: 21 },
});
