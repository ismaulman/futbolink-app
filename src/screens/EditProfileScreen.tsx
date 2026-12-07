import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { ReactNode, useState } from "react";
import * as DocumentPicker from "expo-document-picker";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInLeft, FadeInRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Avatar from "../components/Avatar";
import Text from "../components/AppText";
import CareerEditor from "../components/CareerEditor";
import PositionField from "../components/PositionField";
import ProgressRing from "../components/ProgressRing";
import ScreenHeader from "../components/ScreenHeader";
import VideoList from "../components/VideoList";
import { Profile, Role } from "../data";
import { tc } from "../i18n";
import { completeness, isFieldDone } from "../profileProgress";
import {
  AVAILABILITIES,
  BODY_STRUCTURES,
  FEET,
  GENDERS,
  LANGUAGE_LEVELS,
  LANGUAGES,
  MAX_EXTRA_PHOTOS,
  MAX_VIDEOS,
  SALARY_RANGES,
  SOCIAL_NETWORKS,
  ageFrom,
  maskDate,
} from "../playerProfile";
import Chips from "../ui/Chips";
import CountryField from "../ui/CountryField";
import { COLORS, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import Input from "../ui/Input";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";
import { parseVideo } from "../video";

type Props = {
  name: string;
  role: Role;
  profile: Profile;
  onSave: (name: string, profile: Profile) => void;
  onBack: () => void;
  // Abrir directo en un paso (por ejemplo "photo" desde Verificación).
  startAt?: StepKey;
};

type StepKey =
  | "photo"
  | "name"
  | "birth"
  | "nationality"
  | "residence"
  | "position"
  | "body"
  | "career"
  | "media"
  | "cv"
  | "languages"
  | "contact"
  | "socials"
  | "compat"
  | "agency";

const STEP_ICON: Record<StepKey, keyof typeof Ionicons.glyphMap> = {
  photo: "camera",
  name: "person",
  birth: "calendar",
  nationality: "flag",
  residence: "location",
  position: "football",
  body: "body",
  career: "trophy",
  media: "videocam",
  cv: "document-text",
  languages: "language",
  contact: "call",
  socials: "at",
  compat: "airplane",
  agency: "briefcase",
};

// Pasos que no suman al porcentaje (igual que en la web).
const OPTIONAL: StepKey[] = ["languages", "compat"];
const onlyDigits = (v: string) => v.replace(/[^0-9]/g, "").slice(0, 3);

// Sí / No grandes.
function YesNo({ value, onChange, yes, no }: { value: boolean | null; onChange: (v: boolean) => void; yes: string; no: string }) {
  return (
    <View style={styles.yesno}>
      {[true, false].map((v) => {
        const on = value === v;
        return (
          <PressableScale key={String(v)} feel="select" onPress={() => onChange(v)} style={[styles.yn, on && styles.ynOn]}>
            <Text style={[styles.ynText, on && styles.ynTextOn]}>{v ? yes : no}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

// Editar perfil por pasos: una cosa por pantalla, con el porcentaje de perfil completo
// arriba. Se abre en un resumen con lo que falta; "Completar lo que falta" va al primer paso pendiente.
export default function EditProfileScreen({ name, role, profile, onSave, onBack, startAt }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [draftName, setDraftName] = useState(name);
  const [draft, setDraft] = useState<Profile>(profile);
  const [videoInput, setVideoInput] = useState("");
  const [videoError, setVideoError] = useState(false);
  const isPlayer = role === "player";
  const [secondOpen, setSecondOpen] = useState<boolean | null>(profile.secondNationality ? true : null);

  const steps: StepKey[] = isPlayer
    ? ["photo", "name", "birth", "nationality", "residence", "position", "body", "career", "media", "cv", "contact", "socials", "languages", "compat"]
    : ["photo", "name", "birth", "nationality", "residence", ...(role === "agency" ? (["agency"] as StepKey[]) : []), "career", "contact", "socials", "languages"];
  const [step, setStep] = useState<number | null>(startAt ? Math.max(0, steps.indexOf(startAt)) : null);
  const [dir, setDir] = useState<1 | -1>(1);

  const { percent } = completeness(role, draftName, draft);
  const update = (patch: Partial<Profile>) => setDraft((d) => ({ ...d, ...patch }));

  const isDone = (k: StepKey) => {
    switch (k) {
      case "photo":
        return isFieldDone("photo", draft);
      case "name":
        return draftName.trim().length >= 2;
      case "birth":
        return isFieldDone("birthday", draft) && isFieldDone("gender", draft);
      case "nationality":
        return isFieldDone("country", draft) && draft.euPassport !== null;
      case "residence":
        return isFieldDone("location", draft);
      case "position":
        return isFieldDone("position", draft);
      case "body":
        return isFieldDone("foot", draft) && isFieldDone("body", draft);
      case "career":
        return isPlayer ? isFieldDone("career", draft) : isFieldDone("currentClub", draft);
      case "media":
        return isFieldDone("video", draft);
      case "cv":
        return isFieldDone("cv", draft);
      case "languages":
        return draft.languages.length > 0;
      case "contact":
        return isFieldDone("phone", draft);
      case "socials":
        return isFieldDone("social", draft);
      case "compat":
        return draft.markets.length > 0 && !!draft.availability;
      case "agency":
        return !!draft.agencyName.trim();
    }
  };

  const save = (close = true) => {
    onSave(draftName.trim().length >= 2 ? draftName.trim() : name, draft);
    if (close) onBack();
  };

  const goStep = (i: number | null, d: 1 | -1 = 1) => {
    setDir(d);
    setStep(i);
  };
  const next = () => {
    haptic.tap();
    if (step === null) return;
    if (step >= steps.length - 1) {
      feedback.success();
      save(false);
      goStep(null, -1);
      return;
    }
    goStep(step + 1);
  };

  // ------------------------------------------------------------ foto
  const pick = async (camera: boolean) => {
    try {
      if (camera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return;
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 };
      const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (!res.canceled && res.assets?.[0]?.uri) {
        feedback.success();
        update({ photoUri: res.assets[0].uri, hasPhoto: true });
      }
    } catch {
      haptic.error();
    }
  };

  const pickExtra = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
      if (!res.canceled && res.assets?.[0]?.uri) {
        feedback.toggled();
        update({ extraPhotos: [...draft.extraPhotos, res.assets[0].uri].slice(0, MAX_EXTRA_PHOTOS) });
      }
    } catch {
      haptic.error();
    }
  };

  const pickCv = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: true });
      if (!res.canceled && res.assets?.[0]) {
        feedback.success();
        update({ cvName: res.assets[0].name || "CV.pdf" });
      }
    } catch {
      haptic.error();
    }
  };

  // ------------------------------------------------------------ resumen
  if (step === null) {
    const firstPending = steps.findIndex((k) => !isDone(k));
    return (
      <View style={styles.screen}>
        <ScreenHeader
          title={t("wiz.summary")}
          onBack={() => {
            save(false);
            onBack();
          }}
        />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeIn.duration(300)} style={styles.summaryTop}>
            <View>
              <ProgressRing percent={percent} size={132} label={t("wiz.complete")} />
              {!!draft.photoUri && (
                <View style={styles.ringAvatar}>
                  <Avatar name={draftName} uri={draft.photoUri} size={44} ring />
                </View>
              )}
            </View>
            <Text style={styles.summaryName}>{draftName}</Text>
            {percent === 100 && <Text style={styles.allDone}>{t("wiz.allDone")}</Text>}
          </Animated.View>

          {firstPending >= 0 && (
            <Button title={t("wiz.continue")} icon="sparkles" onPress={() => goStep(firstPending)} style={styles.mb} />
          )}

          <View style={styles.list}>
            {steps.map((k, i) => {
              const done = isDone(k);
              return (
                <PressableScale key={k} onPress={() => goStep(i)} scaleTo={0.98} style={styles.item}>
                  <View style={[styles.itemIcon, done && styles.itemIconDone]}>
                    <Ionicons name={STEP_ICON[k]} size={18} color={done ? COLORS.white : COLORS.primaryDark} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.itemText}>{t("wiz.s_" + k)}</Text>
                    {OPTIONAL.includes(k) && <Text style={styles.optional}>{t("wiz.optional")}</Text>}
                  </View>
                  {done ? (
                    <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />
                  ) : (
                    <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
                  )}
                </PressableScale>
              );
            })}
          </View>
        </ScrollView>
      </View>
    );
  }

  // ------------------------------------------------------------ pasos
  const k = steps[step];
  let body: ReactNode;
  let title = t("wiz.q_" + k);
  let canNext = true;

  switch (k) {
    case "photo":
      body = (
        <View style={styles.photoWrap}>
          <PressableScale onPress={() => pick(false)} style={styles.photoCircle} scaleTo={0.96}>
            {draft.photoUri ? (
              <Avatar name={draftName} uri={draft.photoUri} size={168} />
            ) : (
              <View style={styles.photoEmpty}>
                <Ionicons name="camera" size={40} color={COLORS.primaryDark} />
              </View>
            )}
            <View style={styles.photoBadge}>
              <Ionicons name={draft.photoUri ? "pencil" : "add"} size={20} color={COLORS.white} />
            </View>
          </PressableScale>
          <Text style={styles.hint}>{t("wiz.photoHint")}</Text>
          <View style={styles.photoBtns}>
            <Button title={draft.photoUri ? t("wiz.changePhoto") : t("wiz.choosePhoto")} icon="images-outline" variant="outline" onPress={() => pick(false)} />
            {Platform.OS !== "web" && <Button title={t("wiz.takePhoto")} icon="camera-outline" variant="outline" onPress={() => pick(true)} />}
            {!!draft.photoUri && (
              <Button title={t("wiz.removePhoto")} variant="ghost" size="md" onPress={() => update({ photoUri: "", hasPhoto: false })} />
            )}
          </View>
        </View>
      );
      break;
    case "name":
      canNext = draftName.trim().length >= 2;
      body = (
        <>
          <Input label={t("edit.name")} value={draftName} onChangeText={setDraftName} textContentType="name" />
          <Input
            label={t("wiz.username")}
            value={draft.username}
            onChangeText={(v) => update({ username: v.toLowerCase().replace(/[^a-z0-9._]/g, "") })}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </>
      );
      break;
    case "birth": {
      const age = ageFrom(draft.birthday);
      body = (
        <>
          <Input
            label={t("wiz.birthday")}
            value={draft.birthday}
            onChangeText={(v) => update({ birthday: maskDate(v) })}
            keyboardType="number-pad"
          />
          {age !== null && <Text style={styles.ageText}>{t("wiz.age", { n: age })}</Text>}
          <Text style={styles.label}>{t("wiz.gender")}</Text>
          <Chips size="lg" options={GENDERS.map((g) => ({ value: g, label: tc(g) }))} value={draft.gender} onChange={(v) => update({ gender: v })} />
        </>
      );
      break;
    }
    case "nationality":
      body = (
        <>
          <CountryField label={t("edit.nationality")} value={draft.nationality} onChange={(v) => update({ nationality: v })} />
          <Text style={styles.label}>{t("wiz.secondQ")}</Text>
          <YesNo
            value={secondOpen || !!draft.secondNationality ? true : draft.secondNationality === "" && secondOpen === false ? false : null}
            onChange={(v) => {
              setSecondOpen(v);
              if (!v) update({ secondNationality: "" });
            }}
            yes={t("wiz.yes")}
            no={t("wiz.no")}
          />
          {(secondOpen || !!draft.secondNationality) && (
            <View style={styles.mt}>
              <CountryField label={t("wiz.secondNat")} value={draft.secondNationality} onChange={(v) => update({ secondNationality: v })} />
            </View>
          )}
          <Text style={[styles.label, styles.mt]}>{t("wiz.euQ")}</Text>
          <YesNo value={draft.euPassport} onChange={(v) => update({ euPassport: v })} yes={t("wiz.yes")} no={t("wiz.no")} />
        </>
      );
      break;
    case "residence":
      body = <CountryField label={t("wiz.residence")} value={draft.location} onChange={(v) => update({ location: v })} />;
      break;
    case "position":
      body = (
        <PositionField
          primary={draft.position}
          secondary={draft.secondaryPosition}
          onPrimary={(v) => update({ position: v })}
          onSecondary={(v) => update({ secondaryPosition: v })}
        />
      );
      break;
    case "body":
      body = (
        <>
          <Text style={styles.label}>{t("wiz.foot")}</Text>
          <Chips size="lg" options={FEET.map((f) => ({ value: f, label: tc(f) }))} value={draft.foot} onChange={(v) => update({ foot: v })} />
          <View style={[styles.row2, styles.mt]}>
            <View style={styles.flex}>
              <Input label={t("edit.height")} value={draft.heightCm} keyboardType="number-pad" onChangeText={(v) => update({ heightCm: onlyDigits(v) })} />
            </View>
            <View style={styles.flex}>
              <Input label={t("edit.weight")} value={draft.weightKg} keyboardType="number-pad" onChangeText={(v) => update({ weightKg: onlyDigits(v) })} />
            </View>
          </View>
          <Text style={styles.label}>{t("wiz.bodyStructure")}</Text>
          <Chips options={BODY_STRUCTURES.map((b) => ({ value: b, label: b }))} value={draft.bodyStructure} onChange={(v) => update({ bodyStructure: v })} />
        </>
      );
      break;
    case "career":
      if (!isPlayer) title = t("wiz.q_careerStaff");
      body = <CareerEditor value={draft.career} onChange={(career) => update({ career })} />;
      break;
    case "media":
      body = (
        <>
          <Text style={styles.label}>{t("wiz.videos")}</Text>
          {draft.videoUrls.length < MAX_VIDEOS && (
            <>
              <Input
                label={t("video.placeholder")}
                value={videoInput}
                onChangeText={(v) => {
                  setVideoInput(v);
                  setVideoError(false);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                error={videoError ? t("video.invalid") : undefined}
              />
              <Button
                title={t("video.add")}
                icon="add"
                variant="soft"
                size="md"
                onPress={() => {
                  const v = parseVideo(videoInput);
                  if (!v) {
                    haptic.error();
                    return setVideoError(true);
                  }
                  feedback.toggled();
                  setVideoInput("");
                  setDraft((d) => (d.videoUrls.includes(v.url) ? d : { ...d, videoUrls: [...d.videoUrls, v.url].slice(0, MAX_VIDEOS) }));
                }}
              />
            </>
          )}
          <View style={styles.mt}>
            <VideoList urls={draft.videoUrls} onRemove={(url) => update({ videoUrls: draft.videoUrls.filter((u) => u !== url) })} />
          </View>

          <Text style={[styles.label, styles.mtLg]}>{t("wiz.extraPhotos")}</Text>
          <View style={styles.photos}>
            {Array.from({ length: MAX_EXTRA_PHOTOS }, (_, i) => {
              const uri = draft.extraPhotos[i];
              return (
                <PressableScale
                  key={i}
                  onPress={() => (uri ? update({ extraPhotos: draft.extraPhotos.filter((_, j) => j !== i) }) : pickExtra())}
                  style={styles.slot}
                >
                  {uri ? (
                    <>
                      <Image source={{ uri }} style={styles.slotImg} />
                      <View style={styles.slotX}>
                        <Ionicons name="close" size={14} color={COLORS.white} />
                      </View>
                    </>
                  ) : (
                    <Ionicons name="add" size={28} color={COLORS.primaryDark} />
                  )}
                </PressableScale>
              );
            })}
          </View>
        </>
      );
      break;
    case "cv":
      body = (
        <View style={styles.photoWrap}>
          <View style={[styles.cvIcon, !!draft.cvName && styles.cvIconOn]}>
            <Ionicons name={draft.cvName ? "checkmark" : "document-text"} size={40} color={draft.cvName ? COLORS.white : COLORS.primaryDark} />
          </View>
          {draft.cvName ? <Text style={styles.cvName}>{draft.cvName}</Text> : <Text style={styles.hint}>{t("wiz.cvHint")}</Text>}
          <View style={styles.photoBtns}>
            <Button title={t("wiz.cvUpload")} icon="cloud-upload-outline" variant="outline" onPress={pickCv} />
            {!!draft.cvName && <Button title={t("wiz.removePhoto")} variant="ghost" size="md" onPress={() => update({ cvName: "" })} />}
          </View>
        </View>
      );
      break;
    case "languages":
      body = (
        <>
          {draft.languages.map((l, i) => (
            <View key={l.language} style={styles.langRow}>
              <Text style={styles.langName}>
                {LANGUAGES.find((x) => x.name === l.language)?.flag} {l.language}
              </Text>
              <View style={styles.levels}>
                {LANGUAGE_LEVELS.map((lv) => {
                  const on = l.level === lv;
                  return (
                    <PressableScale
                      key={lv}
                      feel="select"
                      onPress={() => update({ languages: draft.languages.map((x, j) => (j === i ? { ...x, level: lv } : x)) })}
                      style={[styles.lv, on && styles.lvOn]}
                    >
                      <Text style={[styles.lvText, on && styles.lvTextOn]}>{lv}</Text>
                    </PressableScale>
                  );
                })}
                <PressableScale onPress={() => update({ languages: draft.languages.filter((_, j) => j !== i) })} style={styles.lvX}>
                  <Ionicons name="close" size={16} color={COLORS.muted} />
                </PressableScale>
              </View>
            </View>
          ))}
          <Text style={[styles.label, styles.mt]}>{t("wiz.addLanguage")}</Text>
          <Chips
            options={LANGUAGES.filter((x) => !draft.languages.some((l) => l.language === x.name)).map((x) => ({ value: x.name, label: `${x.flag} ${x.name}` }))}
            value=""
            onChange={(v: string) => v && update({ languages: [...draft.languages, { language: v, level: "Intermedio" }] })}
          />
        </>
      );
      break;
    case "agency":
      body = <Input label={t("edit.agencyName")} value={draft.agencyName} onChangeText={(v) => update({ agencyName: v })} />;
      break;
    case "contact":
      body = (
        <>
          <Input label={t("edit.phone")} value={draft.phone} keyboardType="phone-pad" onChangeText={(v) => update({ phone: v })} textContentType="telephoneNumber" />
          {isPlayer && <Input label={t("wiz.agent")} value={draft.agent} onChangeText={(v) => update({ agent: v })} />}
        </>
      );
      break;
    case "socials":
      body = (
        <>
          {SOCIAL_NETWORKS.map((n) => (
            <View key={n.key} style={styles.socialRow}>
              <View style={styles.socialIcon}>
                <Ionicons name={n.icon as keyof typeof Ionicons.glyphMap} size={20} color={COLORS.ink} />
              </View>
              <View style={styles.flex}>
                <Input
                  label={n.label}
                  value={draft.socials[n.key] ?? ""}
                  onChangeText={(v) => update({ socials: { ...draft.socials, [n.key]: v } })}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            </View>
          ))}
        </>
      );
      break;
    case "compat":
      body = (
        <>
          <Text style={styles.subHint}>{t("wiz.compatHint")}</Text>
          <CountryField label={t("wiz.markets")} value={draft.markets} onChange={(v) => update({ markets: v })} />
          <Text style={[styles.label, styles.mt]}>{t("wiz.availability")}</Text>
          <View style={styles.stack}>
            {AVAILABILITIES.map((a) => {
              const on = draft.availability === a;
              return (
                <PressableScale key={a} feel="select" onPress={() => update({ availability: on ? "" : a })} style={[styles.option, on && styles.optionOn]}>
                  <Text style={[styles.optionText, on && styles.optionTextOn]}>{t("wiz.av_" + a)}</Text>
                  {on && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
                </PressableScale>
              );
            })}
          </View>
          {(draft.availability === "FROM_DATE" || draft.availability === "UNDER_CONTRACT_UNTIL") && (
            <View style={styles.mt}>
              <Input
                label={t("wiz.date")}
                value={draft.availabilityDate}
                onChangeText={(v) => update({ availabilityDate: maskDate(v) })}
                keyboardType="number-pad"
              />
            </View>
          )}
          <Text style={[styles.label, styles.mt]}>{t("wiz.salary")}</Text>
          <Chips
            options={[{ value: "TALK", label: t("wiz.salaryTalk") }, ...SALARY_RANGES.map((r) => ({ value: r.value, label: r.label }))]}
            value={draft.salary || "TALK"}
            onChange={(v: string) => update({ salary: v === "TALK" ? "" : v })}
          />
        </>
      );
      break;
  }

  const last = step === steps.length - 1;
  return (
    <View style={styles.screen}>
      <View style={styles.wizHeader}>
        <PressableScale onPress={() => (step === 0 ? goStep(null, -1) : goStep(step - 1, -1))} style={styles.back} scaleTo={0.9}>
          <Ionicons name="chevron-back" size={22} color={COLORS.ink} />
        </PressableScale>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${percent}%` }]} />
        </View>
        <Text style={styles.pct}>{percent}%</Text>
        <PressableScale onPress={() => goStep(null, -1)} style={styles.back} scaleTo={0.9}>
          <Ionicons name="close" size={22} color={COLORS.ink} />
        </PressableScale>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.stepContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Animated.View key={k} entering={dir === 1 ? FadeInRight.duration(260) : FadeInLeft.duration(260)}>
            <Text style={styles.stepOf}>{t("wiz.step", { n: step + 1, total: steps.length })}</Text>
            <Text style={styles.h1}>{title}</Text>
            {body}
          </Animated.View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Button title={t("wiz.skip")} variant="ghost" onPress={next} style={styles.skip} />
          <Button title={last ? t("wiz.done") : t("wiz.next")} onPress={next} disabled={!canNext} style={styles.flex} />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  mb: { marginBottom: 18 },
  mt: { marginTop: 12 },
  summaryTop: { alignItems: "center", paddingVertical: 12 },
  ringAvatar: { position: "absolute", bottom: -6, right: -6 },
  summaryName: { fontSize: 22, fontWeight: "700", color: COLORS.ink, marginTop: 14 },
  allDone: { fontSize: 15, fontWeight: "600", color: COLORS.primaryDark, marginTop: 4 },
  list: { gap: 10, marginTop: 6 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW.card,
  },
  itemIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  itemIconDone: { backgroundColor: COLORS.primary },
  itemText: { flex: 1, fontSize: 16, fontWeight: "500", color: COLORS.ink },
  wizHeader: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, height: 56 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: COLORS.divider, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  pct: { width: 44, fontSize: 14, fontWeight: "700", color: COLORS.primaryDark, textAlign: "right" },
  stepContent: { padding: 24, paddingTop: 12, paddingBottom: 40 },
  stepOf: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark, marginBottom: 6 },
  h1: { fontSize: 30, lineHeight: 36, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.8, marginBottom: 22 },
  hint: { fontSize: 15, color: COLORS.muted, textAlign: "center", marginTop: 18, lineHeight: 21 },
  label: { fontSize: 14, fontWeight: "500", color: COLORS.muted, marginBottom: 10 },
  photoWrap: { alignItems: "center" },
  mtLg: { marginTop: 26 },
  ageText: { fontSize: 15, fontWeight: "600", color: COLORS.primaryDark, marginTop: -4, marginBottom: 16 },
  subHint: { fontSize: 14, color: COLORS.muted, marginBottom: 16, lineHeight: 20 },
  optional: { fontSize: 12, color: COLORS.subtle, marginTop: 1 },
  yesno: { flexDirection: "row", gap: 10 },
  yn: { flex: 1, height: 52, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  ynOn: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  ynText: { fontSize: 16, fontWeight: "500", color: COLORS.ink },
  ynTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  photos: { flexDirection: "row", gap: 10 },
  slot: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: RADIUS.md,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  slotImg: { width: "100%", height: "100%" },
  slotX: { position: "absolute", top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: COLORS.overlay, alignItems: "center", justifyContent: "center" },
  cvIcon: { width: 110, height: 110, borderRadius: 30, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  cvIconOn: { backgroundColor: COLORS.primary },
  cvName: { fontSize: 16, fontWeight: "600", color: COLORS.ink, marginTop: 16 },
  langRow: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  langName: { fontSize: 16, fontWeight: "600", color: COLORS.ink, marginBottom: 8 },
  levels: { flexDirection: "row", gap: 6, alignItems: "center" },
  lv: { flex: 1, height: 36, borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  lvOn: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  lvText: { fontSize: 12, fontWeight: "500", color: COLORS.muted },
  lvTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  lvX: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  socialRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  socialIcon: { width: 44, height: 58, alignItems: "center", justifyContent: "center" },
  stack: { gap: 8 },
  option: {
    minHeight: 54,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  optionOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  optionText: { flex: 1, fontSize: 15, fontWeight: "500", color: COLORS.ink },
  optionTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  photoCircle: { width: 176, height: 176, borderRadius: 88, alignItems: "center", justifyContent: "center", ...SHADOW.float, backgroundColor: COLORS.white },
  photoEmpty: {
    width: 168,
    height: 168,
    borderRadius: 84,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: COLORS.primaryBorder,
  },
  photoBadge: {
    position: "absolute",
    right: 8,
    bottom: 8,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primary,
    borderWidth: 3,
    borderColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  photoBtns: { alignSelf: "stretch", gap: 10, marginTop: 22 },
  row2: { flexDirection: "row", gap: 10 },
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
