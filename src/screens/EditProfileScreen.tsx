import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { ReactNode, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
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
import { completeness } from "../profileProgress";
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

type StepKey = "photo" | "name" | "place" | "position" | "body" | "video" | "career" | "contact" | "agency";

const STEP_ICON: Record<StepKey, keyof typeof Ionicons.glyphMap> = {
  photo: "camera",
  name: "person",
  place: "location",
  position: "football",
  body: "body",
  video: "videocam",
  career: "trophy",
  contact: "call",
  agency: "briefcase",
};

const FEET = ["Derecho", "Izquierdo", "Ambos"];
const onlyDigits = (v: string) => v.replace(/[^0-9]/g, "").slice(0, 3);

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

  const steps: StepKey[] = [
    "photo",
    "name",
    "place",
    ...(isPlayer ? (["position", "body", "video"] as StepKey[]) : []),
    ...(role === "agency" ? (["agency"] as StepKey[]) : []),
    "career",
    "contact",
  ];
  const [step, setStep] = useState<number | null>(startAt ? Math.max(0, steps.indexOf(startAt)) : null);
  const [dir, setDir] = useState<1 | -1>(1);

  const { percent } = completeness(role, draftName, draft);
  const update = (patch: Partial<Profile>) => setDraft((d) => ({ ...d, ...patch }));

  const isDone = (k: StepKey) => {
    switch (k) {
      case "photo":
        return !!draft.photoUri || draft.hasPhoto;
      case "name":
        return draftName.trim().length >= 2;
      case "place":
        return !!draft.nationality.trim() && !!draft.location.trim();
      case "position":
        return !!draft.position;
      case "body":
        return !!draft.heightCm && !!draft.weightKg;
      case "video":
        return draft.videoUrls.length > 0;
      case "career":
        return draft.career.length > 0;
      case "contact":
        return !!draft.phone.trim() && !!draft.social.trim();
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
                  <Text style={styles.itemText}>{t(k === "career" && !isPlayer ? "wiz.s_career" : "wiz.s_" + k)}</Text>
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
      body = <Input label={t("edit.name")} value={draftName} onChangeText={setDraftName} autoFocus textContentType="name" />;
      break;
    case "place":
      body = (
        <>
          <Input label={t("edit.nationality")} value={draft.nationality} onChangeText={(v) => update({ nationality: v })} />
          <Input label={t("edit.location")} value={draft.location} onChangeText={(v) => update({ location: v })} />
        </>
      );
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
          <Text style={styles.label}>{t("profile.foot")}</Text>
          <View style={styles.feet}>
            {FEET.map((f) => {
              const on = draft.foot === f;
              return (
                <PressableScale key={f} feel="select" onPress={() => update({ foot: f })} style={[styles.foot, on && styles.footOn]}>
                  <Text style={[styles.footText, on && styles.footTextOn]}>{tc(f)}</Text>
                </PressableScale>
              );
            })}
          </View>
          <View style={styles.row2}>
            <View style={styles.flex}>
              <Input label={t("edit.height")} value={draft.heightCm} keyboardType="number-pad" onChangeText={(v) => update({ heightCm: onlyDigits(v) })} />
            </View>
            <View style={styles.flex}>
              <Input label={t("edit.weight")} value={draft.weightKg} keyboardType="number-pad" onChangeText={(v) => update({ weightKg: onlyDigits(v) })} />
            </View>
          </View>
        </>
      );
      break;
    case "video":
      body = (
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
              setDraft((d) => (d.videoUrls.includes(v.url) ? d : { ...d, videoUrls: [...d.videoUrls, v.url] }));
            }}
          />
          <View style={styles.mt}>
            <VideoList urls={draft.videoUrls} onRemove={(url) => update({ videoUrls: draft.videoUrls.filter((u) => u !== url) })} />
          </View>
        </>
      );
      break;
    case "career":
      if (!isPlayer) title = t("wiz.q_careerStaff");
      body = <CareerEditor value={draft.career} onChange={(career) => update({ career })} />;
      break;
    case "agency":
      body = <Input label={t("edit.agencyName")} value={draft.agencyName} onChangeText={(v) => update({ agencyName: v })} />;
      break;
    case "contact":
      body = (
        <>
          <Input label={t("edit.phone")} value={draft.phone} keyboardType="phone-pad" onChangeText={(v) => update({ phone: v })} textContentType="telephoneNumber" />
          <Input
            label={t("edit.social")}
            value={draft.social}
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={(v) => update({ social: v })}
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
  feet: { flexDirection: "row", gap: 8, marginBottom: 18 },
  foot: { flex: 1, height: 52, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  footOn: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  footText: { fontSize: 15, fontWeight: "500", color: COLORS.ink },
  footTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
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
