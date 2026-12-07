import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Linking, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import { COLORS, RADIUS } from "../theme";

type Props = { onBack: () => void };

type Guide = {
  id: string;
  titleKey: string;
  bodyKey: string;
  stepPrefix: string;
  steps: number;
  videoLangs: ("it" | "en")[];
  videoFile: string;
};

// Las mismas guías de /guias en la web (los videos se sirven desde la web).
const GUIDES: Guide[] = [
  {
    id: "proposte",
    titleKey: "proposalsTitle",
    bodyKey: "proposalsBody",
    stepPrefix: "propStep",
    steps: 10,
    videoLangs: ["it", "en"],
    videoFile: "propuestas",
  },
  {
    id: "pubblicare",
    titleKey: "publishTitle",
    bodyKey: "publishBody",
    stepPrefix: "pubStep",
    steps: 7,
    videoLangs: ["it"],
    videoFile: "publicar",
  },
];

const WEB = "https://www.futbolink.net";
const LANG_NAME: Record<string, string> = { it: "Italiano", en: "English" };

// Guías paso a paso: cómo publicar una búsqueda y cómo enviar propuestas, con el video completo.
export default function GuidesScreen({ onBack }: Props) {
  const { t, i18n } = useTranslation();
  const [openId, setOpenId] = useState<string>(GUIDES[0].id);
  const [step, setStep] = useState(1);

  const videoLang = (g: Guide) =>
    (g.videoLangs as string[]).includes(i18n.language) ? i18n.language : g.videoLangs.includes("en") ? "en" : g.videoLangs[0];
  const videoUrl = (g: Guide) => `${WEB}/tutoriales/${g.videoFile}-${videoLang(g)}-v.mp4`;

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("guides.kicker")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>{t("guides.title")}</Text>
        <Text style={styles.hint}>{t("guides.lead")}</Text>

        {GUIDES.map((g) => {
          const open = openId === g.id;
          const lang = videoLang(g);
          return (
            <View key={g.id} style={styles.card}>
              <Pressable
                onPress={() => {
                  setOpenId(open ? "" : g.id);
                  setStep(1);
                }}
                style={styles.cardHead}
              >
                <View style={styles.flex}>
                  <Text style={styles.cardTitle}>{t("guides." + g.titleKey)}</Text>
                  <Text style={styles.cardBody}>{t("guides." + g.bodyKey)}</Text>
                </View>
                <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={COLORS.subtle} />
              </Pressable>

              {open && (
                <>
                  <Text style={styles.label}>{t("guides.stepByStep")}</Text>
                  {Array.from({ length: g.steps }, (_, i) => i + 1).map((n) => {
                    const on = step === n;
                    return (
                      <Pressable key={n} onPress={() => setStep(n)} style={[styles.step, on && styles.stepOn]}>
                        <View style={[styles.num, on && styles.numOn]}>
                          <Text style={[styles.numText, on && styles.numTextOn]}>{n}</Text>
                        </View>
                        <View style={styles.flex}>
                          <Text style={styles.stepTitle}>{t(`guides.${g.stepPrefix}${n}Title`)}</Text>
                          {on && <Text style={styles.stepBody}>{t(`guides.${g.stepPrefix}${n}Body`)}</Text>}
                        </View>
                      </Pressable>
                    );
                  })}

                  <View style={styles.nav}>
                    <Pressable disabled={step === 1} onPress={() => setStep(step - 1)} style={[styles.navBtn, step === 1 && styles.off]}>
                      <Ionicons name="chevron-back" size={16} color={COLORS.ink} />
                    </Pressable>
                    <Text style={styles.navText}>
                      {t("guides.stepWord")} {step}/{g.steps}
                    </Text>
                    <Pressable disabled={step === g.steps} onPress={() => setStep(step + 1)} style={[styles.navBtn, step === g.steps && styles.off]}>
                      <Ionicons name="chevron-forward" size={16} color={COLORS.ink} />
                    </Pressable>
                  </View>

                  <Pressable onPress={() => Linking.openURL(videoUrl(g)).catch(() => {})} style={({ pressed }) => [styles.primary, pressed && styles.dim]}>
                    <Ionicons name="play" size={15} color={COLORS.white} />
                    <Text style={styles.primaryText}>{t("guides.watchVideo")}</Text>
                  </Pressable>
                  {lang !== i18n.language && <Text style={styles.small}>{t("guides.onlyIn", { lang: LANG_NAME[lang] })}</Text>}
                  <Pressable
                    onPress={() => Share.share({ message: `${t("guides." + g.titleKey)} ${WEB}/guias` }).catch(() => {})}
                    style={({ pressed }) => [styles.secondary, pressed && styles.dim]}
                  >
                    <Ionicons name="share-social-outline" size={15} color={COLORS.ink} />
                    <Text style={styles.secondaryText}>{t("invite.share")}</Text>
                  </Pressable>
                </>
              )}
            </View>
          );
        })}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  flex: { flex: 1 },
  title: { fontSize: 22, fontWeight: "600", color: COLORS.ink, lineHeight: 28 },
  hint: { fontSize: 14, color: COLORS.muted, marginTop: 6, lineHeight: 20, marginBottom: 6 },
  card: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 14, marginTop: 12 },
  cardHead: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  cardBody: { fontSize: 13, color: COLORS.muted, marginTop: 4, lineHeight: 19 },
  label: { fontSize: 11, fontWeight: "600", color: COLORS.subtle, textTransform: "uppercase", marginTop: 14, marginBottom: 6 },
  step: { flexDirection: "row", gap: 10, paddingVertical: 9, paddingHorizontal: 8, borderRadius: RADIUS.sm },
  stepOn: { backgroundColor: COLORS.primarySoft },
  num: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  numOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  numText: { fontSize: 12, color: COLORS.muted },
  numTextOn: { color: COLORS.white, fontWeight: "600" },
  stepTitle: { fontSize: 14, fontWeight: "500", color: COLORS.ink, marginTop: 2 },
  stepBody: { fontSize: 13, color: COLORS.muted, marginTop: 4, lineHeight: 19 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 },
  navBtn: { padding: 8 },
  navText: { fontSize: 13, color: COLORS.muted },
  off: { opacity: 0.3 },
  primary: {
    marginTop: 10,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryText: { fontSize: 15, fontWeight: "500", color: COLORS.white },
  secondary: {
    marginTop: 8,
    height: 42,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  secondaryText: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
  dim: { opacity: 0.85 },
  small: { fontSize: 12, color: COLORS.muted, marginTop: 6, textAlign: "center" },
});
