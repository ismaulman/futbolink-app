import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { ReactNode, useEffect, useRef, useState } from "react";
import * as DocumentPicker from "expo-document-picker";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInLeft, FadeInRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Avatar from "../components/Avatar";
import Text from "../components/AppText";
import CareerEditor from "../components/CareerEditor";
import PositionPicker from "../components/PositionPicker";
import { FootPicker, LanguagePicker, NumberStepper } from "../components/ProfilePickers";
import ProgressRing from "../components/ProgressRing";
import ScreenHeader from "../components/ScreenHeader";
import VideoList from "../components/VideoList";
import { Profile, Role } from "../data";
import { tc } from "../i18n";
import { completeness, isFieldDone } from "../profileProgress";
import {
  AVAILABILITIES,
  GENDERS,
  MAX_EXTRA_PHOTOS,
  MAX_VIDEOS,
  SALARY_RANGES,
  SOCIAL_NETWORKS,
  ageFrom,
  maskDate,
} from "../playerProfile";
import Chips from "../ui/Chips";
import { REGIONS_BY_COUNTRY } from "../playerProfile";
import CountryField from "../ui/CountryField";
import { COLORS, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import Input from "../ui/Input";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";
import { parseVideo } from "../video";
import { track } from "../analytics";

type Props = {
  name: string;
  role: Role;
  profile: Profile;
  onSave: (name: string, profile: Profile) => void;
  onBack: () => void;
  // Abrir directo en un paso (por ejemplo "photo" desde Verificación).
  startAt?: StepKey;
  // Avisa si está dentro de un paso (ahí no va el menú de abajo) o en la lista (sí va).
  onInStep?: (inStep: boolean) => void;
  // Representante: el agente actual (si tiene) y cómo ir a buscar uno.
  agent?: { id: string; name: string; imgUrl: string | null } | null;
  onFindAgent?: () => void;
  onOpenAgent?: (id: string) => void;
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
  photo: "image-outline",
  name: "person-outline",
  birth: "calendar-outline",
  nationality: "document-text-outline",
  residence: "location-outline",
  position: "locate-outline",
  body: "analytics-outline",
  career: "briefcase-outline",
  media: "film-outline",
  cv: "document-attach-outline",
  languages: "language-outline",
  contact: "call-outline",
  socials: "link-outline",
  compat: "globe-outline",
  agency: "business-outline",
};

// Pasos que no suman al porcentaje (igual que en la web).
const OPTIONAL: StepKey[] = ["languages", "compat"];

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
export default function EditProfileScreen({ name, role, profile, onSave, onBack, startAt, onInStep, agent, onFindAgent, onOpenAgent }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [draftName, setDraftName] = useState(name);
  const [draft, setDraft] = useState<Profile>(profile);
  const [videoInput, setVideoInput] = useState("");
  const [videoError, setVideoError] = useState(false);
  const isPlayer = role === "player";
  const [agentByHand, setAgentByHand] = useState(!!profile.agent && !agent);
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

  // Al volver a la lista se guarda lo cambiado (desde la lista se puede ir a otra pestaña).
  const lastSaved = useRef(JSON.stringify([name, profile]));
  function save(close = true) {
    lastSaved.current = JSON.stringify([draftName, draft]);
    track("profile_progress", { percent, career_clubs: draft.career.length });
    onSave(draftName.trim().length >= 2 ? draftName.trim() : name, draft);
    if (close) onBack();
  }
  useEffect(() => {
    onInStep?.(step !== null);
    if (step !== null) return;
    if (JSON.stringify([draftName, draft]) !== lastSaved.current) save(false);
  }, [step]);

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
  // Vista previa del valor cargado en cada sección (para la lista del resumen).
  const preview = (key: StepKey): string => {
    switch (key) {
      case "photo":
        return draft.photoUri || draft.hasPhoto ? t("wiz.s_photo") : "";
      case "name":
        return draftName;
      case "birth":
        return [ageFrom(draft.birthday) !== null ? t("wiz.age", { n: ageFrom(draft.birthday) }) : "", draft.gender ? tc(draft.gender) : ""].filter(Boolean).join(" · ");
      case "nationality":
        return [draft.nationality, draft.secondNationality].filter(Boolean).map((c) => tc(c)).join(" / ") + (draft.euPassport ? ` · ${t("profile.euPassport")}` : "");
      case "residence":
        return draft.location ? [tc(draft.location), draft.region].filter(Boolean).join(" · ") : "";
      case "position":
        return [draft.position, draft.secondaryPosition].filter(Boolean).map((p) => tc(p)).join(" · ");
      case "body":
        return [draft.heightCm && `${draft.heightCm} cm`, draft.weightKg && `${draft.weightKg} kg`, draft.foot && tc(draft.foot)].filter(Boolean).join(" · ");
      case "career":
        return draft.career.length ? draft.career.map((c) => c.club).slice(0, 2).join(", ") : "";
      case "media":
        return draft.videoUrls.length || draft.extraPhotos.length ? `${draft.videoUrls.length} videos · ${draft.extraPhotos.length} fotos` : "";
      case "cv":
        return draft.cvName;
      case "contact":
        return draft.phone;
      case "socials":
        return SOCIAL_NETWORKS.filter((n) => !!draft.socials[n.key]).map((n) => n.label).join(", ") || draft.social;
      case "languages":
        return draft.languages.map((l) => l.language).join(", ");
      case "compat":
        return draft.markets.map((c) => tc(c)).join(", ");
      case "agency":
        return draft.agencyName;
    }
  };

  const GROUPS: { key: string; steps: StepKey[] }[] = [
    { key: "personal", steps: ["photo", "name", "birth", "nationality", "residence", "agency"] },
    { key: "sport", steps: ["position", "body", "career"] },
    { key: "media", steps: ["media", "cv"] },
    { key: "contact", steps: ["contact", "socials", "languages"] },
    { key: "prefs", steps: ["compat"] },
  ];

  if (step === null) {
    const firstPending = steps.findIndex((k) => !isDone(k) && !OPTIONAL.includes(k));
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
          <View style={styles.strengthCard}>
            <View style={styles.strengthTop}>
              <Avatar name={draftName} uri={draft.photoUri} size={52} />
              <View style={styles.flex}>
                <Text style={styles.strengthName}>{draftName}</Text>
                <Text style={styles.strengthText}>{t("wiz.strength", { n: percent })}</Text>
              </View>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${percent}%` }]} />
            </View>
            {firstPending >= 0 && (
              <Button title={t("wiz.continue")} size="md" onPress={() => goStep(firstPending)} style={styles.mtMd} />
            )}
          </View>

          {GROUPS.map((g) => {
            const items = g.steps.filter((k) => steps.includes(k));
            if (!items.length) return null;
            return (
              <View key={g.key} style={styles.group}>
                <Text style={styles.groupTitle}>{t("wiz.g_" + g.key)}</Text>
                <View style={styles.groupCard}>
                  {items.map((k, i) => {
                    const done = isDone(k);
                    const value = preview(k);
                    return (
                      <PressableScale
                        key={k}
                        onPress={() => goStep(steps.indexOf(k))}
                        scaleTo={0.99}
                        style={[styles.item, i < items.length - 1 && styles.itemDivider]}
                      >
                        <Ionicons name={STEP_ICON[k]} size={20} color={COLORS.muted} />
                        <View style={styles.flex}>
                          <Text style={styles.itemText}>{t("wiz.q_" + (k === "career" && !isPlayer ? "careerStaff" : k))}</Text>
                          {done && !!value ? (
                            <Text style={styles.itemValue} numberOfLines={1}>
                              {value}
                            </Text>
                          ) : (
                            <Text style={OPTIONAL.includes(k) ? styles.itemOptional : styles.itemPending}>
                              {OPTIONAL.includes(k) ? t("wiz.optional") : t("wiz.pending")}
                            </Text>
                          )}
                        </View>
                        <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
                      </PressableScale>
                    );
                  })}
                </View>
              </View>
            );
          })}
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
          <PressableScale onPress={() => pick(false)} style={styles.photoCircle} scaleTo={0.97}>
            {draft.photoUri ? (
              <Avatar name={draftName} uri={draft.photoUri} size={160} />
            ) : (
              <View style={styles.photoEmpty}>
                <Ionicons name="person" size={72} color={COLORS.border} />
              </View>
            )}
          </PressableScale>
          <View style={styles.photoBtns}>
            <Button title={draft.photoUri ? t("wiz.changePhoto") : t("wiz.choosePhoto")} variant="outline" onPress={() => pick(false)} />
            {Platform.OS !== "web" && <Button title={t("wiz.takePhoto")} variant="outline" onPress={() => pick(true)} />}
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
      // Como la web: con el país, también la región (Italia y España, las que valida el servidor).
      body = (
        <>
          <CountryField label={t("wiz.residence")} value={draft.location} onChange={(v) => update({ location: v, region: v === draft.location ? draft.region : "" })} />
          {!!REGIONS_BY_COUNTRY[draft.location] && (
            <>
              <Text style={[styles.label, styles.mt]}>{t("onb.regionLabel")}</Text>
              <Text style={styles.regionHint}>{t("onb.regionText")}</Text>
              <Chips options={REGIONS_BY_COUNTRY[draft.location].map((r) => ({ value: r, label: r }))} value={draft.region} onChange={(v) => update({ region: v })} />
            </>
          )}
        </>
      );
      break;
    case "position":
      body = (
        <PositionPicker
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
          <FootPicker value={draft.foot} onChange={(v) => update({ foot: v })} />
          <View style={[styles.row2, styles.mtLg]}>
            <NumberStepper label={t("wiz.height")} unit="cm" value={draft.heightCm} start={175} min={140} max={215} onChange={(v) => update({ heightCm: v })} />
            <NumberStepper label={t("wiz.weight")} unit="kg" value={draft.weightKg} start={70} min={40} max={130} onChange={(v) => update({ weightKg: v })} />
          </View>
        </>
      );
      break;
    case "career":
      if (!isPlayer) title = t("wiz.q_careerStaff");
      body = <CareerEditor value={draft.career} onChange={(career) => update({ career })} staff={!isPlayer} includeAgency={role === "agency"} />;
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
          <View style={styles.cvFile}>
            <Ionicons name="document-outline" size={28} color={draft.cvName ? COLORS.primaryDark : COLORS.subtle} />
            <Text style={[styles.cvName, !draft.cvName && styles.cvEmpty]} numberOfLines={1}>
              {draft.cvName || "PDF"}
            </Text>
            {!!draft.cvName && <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />}
          </View>
          <View style={styles.photoBtns}>
            <Button title={t("wiz.cvUpload")} variant="outline" onPress={pickCv} />
            {!!draft.cvName && <Button title={t("wiz.removePhoto")} variant="ghost" size="md" onPress={() => update({ cvName: "" })} />}
          </View>
        </View>
      );
      break;
    case "languages":
      body = (
        <>
          <LanguagePicker value={draft.languages} onChange={(languages) => update({ languages })} />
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
          {isPlayer && (
            <View style={styles.agentBox}>
              <Text style={styles.label}>{t("wiz.agentTitle")}</Text>
              {agent ? (
                <PressableScale onPress={() => (save(false), onOpenAgent?.(agent.id))} style={styles.agentCard}>
                  <Avatar name={agent.name} uri={agent.imgUrl ?? undefined} size={44} />
                  <View style={styles.flex}>
                    <Text style={styles.agentName}>{agent.name}</Text>
                    <Text style={styles.agentSub}>{t("wiz.agentYours")}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
                </PressableScale>
              ) : (
                <>
                  {onFindAgent && (
                    <PressableScale onPress={() => (save(false), onFindAgent())} style={styles.agentFind}>
                      <View style={styles.agentFindIcon}>
                        <Ionicons name="search" size={18} color={COLORS.white} />
                      </View>
                      <View style={styles.flex}>
                        <Text style={styles.agentFindTitle}>{t("wiz.agentFind")}</Text>
                        <Text style={styles.agentSub}>{t("wiz.agentFindSub")}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={COLORS.primaryDark} />
                    </PressableScale>
                  )}
                  {agentByHand || !onFindAgent ? (
                    <Input label={t("wiz.agentOutside")} value={draft.agent} onChangeText={(v) => update({ agent: v })} />
                  ) : (
                    <PressableScale onPress={() => setAgentByHand(true)} style={styles.agentHand}>
                      <Text style={styles.agentHandText}>{t("wiz.agentNotHere")}</Text>
                    </PressableScale>
                  )}
                </>
              )}
            </View>
          )}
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
            {!!t("wiz.d_" + k) && <Text style={styles.desc}>{t("wiz.d_" + k)}</Text>}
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
  agentBox: { marginTop: 8 },
  agentCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.primaryBorder, backgroundColor: COLORS.primarySoft },
  agentName: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  agentSub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  agentFind: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.primaryBorder, backgroundColor: COLORS.primarySoft },
  agentFindIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  agentFindTitle: { fontSize: 16, fontWeight: "700", color: COLORS.primaryDark },
  agentHand: { paddingVertical: 12, alignSelf: "flex-start" },
  agentHandText: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  regionHint: { fontSize: 13, color: COLORS.muted, marginBottom: 10, marginTop: -4 },
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 120 },
  mt: { marginTop: 12 },
  item: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, paddingHorizontal: 16, backgroundColor: COLORS.white },
  itemText: { fontSize: 16, fontWeight: "500", color: COLORS.ink },
  wizHeader: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, height: 56 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.divider, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  pct: { width: 44, fontSize: 13, fontWeight: "600", color: COLORS.muted, textAlign: "right" },
  stepContent: { padding: 24, paddingTop: 12, paddingBottom: 40 },
  stepOf: { fontSize: 13, fontWeight: "500", color: COLORS.muted, marginBottom: 6 },
  desc: { fontSize: 15, color: COLORS.muted, lineHeight: 21, marginTop: -14, marginBottom: 22 },
  strengthCard: { padding: 18, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  strengthTop: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 14 },
  strengthName: { fontSize: 18, fontWeight: "700", color: COLORS.ink },
  strengthText: { fontSize: 14, color: COLORS.muted, marginTop: 2 },
  mtMd: { marginTop: 16 },
  group: { marginTop: 24 },
  groupTitle: { fontSize: 13, fontWeight: "600", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 8, marginLeft: 4 },
  groupCard: { borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  itemDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  itemValue: { fontSize: 14, color: COLORS.muted, marginTop: 2 },
  itemPending: { fontSize: 14, fontWeight: "500", color: COLORS.primaryDark, marginTop: 2 },
  itemOptional: { fontSize: 14, color: COLORS.subtle, marginTop: 2 },
  cvFile: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: 64,
    paddingHorizontal: 18,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  cvEmpty: { color: COLORS.subtle, fontWeight: "400" },
  h1: { fontSize: 30, lineHeight: 36, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.8, marginBottom: 22 },
  label: { fontSize: 14, fontWeight: "500", color: COLORS.muted, marginBottom: 10 },
  photoWrap: { alignItems: "center" },
  mtLg: { marginTop: 26 },
  ageText: { fontSize: 15, fontWeight: "600", color: COLORS.primaryDark, marginTop: -4, marginBottom: 16 },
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
  cvName: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.ink },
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
  photoCircle: { width: 168, height: 168, borderRadius: 84, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  photoEmpty: { width: 160, height: 160, borderRadius: 80, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "flex-end", overflow: "hidden" },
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
