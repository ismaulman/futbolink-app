import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useState } from "react";
import { Linking, Modal, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { GUIDE_IDS, GUIDE_LANGS, GUIDE_UI, GUIDES as ARTICLES, GuideId, GuideLang, guideUrl } from "../content/guides";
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

  // Las guías escritas de la web (/es/guias, /it/guide…), en el idioma de la app.
  const glang: GuideLang = (GUIDE_LANGS as string[]).includes(i18n.language) ? (i18n.language as GuideLang) : "es";
  const ui = GUIDE_UI[glang];
  const [reading, setReading] = useState<GuideId | null>(null);

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("guides.kicker")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>{ui.guides}</Text>
        <Text style={styles.hint}>{ui.indexIntro}</Text>
        {GUIDE_IDS.map((id, i) => {
          const g = ARTICLES[id][glang];
          return (
            <Animated.View key={id} entering={FadeInDown.delay(i * 40).duration(240)}>
              <Pressable onPress={() => setReading(id)} style={({ pressed }) => [styles.article, pressed && styles.dim]}>
                <View style={styles.articleIcon}>
                  <Ionicons name={ARTICLE_ICON[id]} size={22} color={COLORS.primaryDark} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.cardTitle}>{g.h1}</Text>
                  <Text style={styles.cardBody} numberOfLines={2}>
                    {g.description}
                  </Text>
                  <Text style={styles.readLink}>{ui.read} →</Text>
                </View>
              </Pressable>
            </Animated.View>
          );
        })}

        <Text style={[styles.title, { marginTop: 28 }]}>{t("guides.title")}</Text>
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
      <ArticleReader id={reading} lang={glang} onClose={() => setReading(null)} />
    </View>
  );
}

const ARTICLE_ICON: Record<GuideId, ComponentProps<typeof Ionicons>["name"]> = {
  "work-in-football": "briefcase-outline",
  "find-a-club": "shield-outline",
  "physio-jobs": "medkit-outline",
  "coach-jobs": "clipboard-outline",
  "find-players": "search-outline",
  "player-profile": "person-circle-outline",
};

// Lectura de una guía: intro, secciones, preguntas frecuentes y enlace a la web.
function ArticleReader({ id, lang, onClose }: { id: GuideId | null; lang: GuideLang; onClose: () => void }) {
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  if (!id) return <Modal visible={false} />;
  const g = ARTICLES[id][lang];
  const ui = GUIDE_UI[lang];
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.reader}>
        <View style={styles.readerHead}>
          <Pressable onPress={() => Share.share({ message: `${g.h1} ${guideUrl(lang, id)}` }).catch(() => {})} hitSlop={10} style={styles.round}>
            <Ionicons name="share-outline" size={19} color={COLORS.ink} />
          </Pressable>
          <View style={styles.flex} />
          <Pressable onPress={onClose} hitSlop={10} style={styles.round}>
            <Ionicons name="close" size={20} color={COLORS.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.readerBody} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeIn}>
            <Text style={styles.readerKicker}>{ui.guides}</Text>
            <Text style={styles.readerTitle}>{g.h1}</Text>
            <Text style={styles.readerIntro}>{g.intro}</Text>
            {g.sections.map((sec) => (
              <View key={sec.h2} style={styles.sec}>
                <Text style={styles.secTitle}>{sec.h2}</Text>
                {!!sec.p && <Text style={styles.secText}>{sec.p}</Text>}
                {sec.items?.map((it) => (
                  <View key={it} style={styles.bullet}>
                    <View style={styles.dot} />
                    <Text style={[styles.secText, styles.flex]}>{it}</Text>
                  </View>
                ))}
              </View>
            ))}
            <Text style={styles.secTitle}>{ui.faq}</Text>
            {g.faq.map((f, i) => (
              <Pressable key={f.q} onPress={() => setFaqOpen(faqOpen === i ? null : i)} style={styles.faq}>
                <View style={styles.faqHead}>
                  <Text style={[styles.faqQ, styles.flex]}>{f.q}</Text>
                  <Ionicons name={faqOpen === i ? "remove" : "add"} size={18} color={COLORS.primaryDark} />
                </View>
                {faqOpen === i && <Text style={styles.secText}>{f.a}</Text>}
              </Pressable>
            ))}
            <View style={styles.ctaBox}>
              <Text style={styles.ctaText}>{g.cta}</Text>
            </View>
            <Pressable onPress={() => Linking.openURL(guideUrl(lang, id)).catch(() => {})} style={({ pressed }) => [styles.secondary, pressed && styles.dim]}>
              <Ionicons name="open-outline" size={15} color={COLORS.ink} />
              <Text style={styles.secondaryText}>futbolink.net</Text>
            </Pressable>
          </Animated.View>
        </ScrollView>
      </View>
    </Modal>
  );
}


const styles = StyleSheet.create({
  article: { flexDirection: "row", gap: 14, padding: 14, marginBottom: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  articleIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  readLink: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark, marginTop: 6 },
  reader: { flex: 1, backgroundColor: COLORS.white },
  readerHead: { flexDirection: "row", alignItems: "center", padding: 16, paddingBottom: 4 },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  readerBody: { padding: 22, paddingTop: 8, paddingBottom: 48 },
  readerKicker: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark, textTransform: "uppercase", letterSpacing: 1 },
  readerTitle: { fontSize: 26, lineHeight: 32, fontWeight: "700", color: COLORS.ink, marginTop: 6, letterSpacing: -0.5 },
  readerIntro: { fontSize: 16, lineHeight: 24, color: COLORS.ink, marginTop: 14 },
  sec: { marginTop: 22 },
  secTitle: { fontSize: 18, fontWeight: "700", color: COLORS.ink, marginTop: 22, marginBottom: 8 },
  secText: { fontSize: 15, lineHeight: 23, color: COLORS.ink },
  bullet: { flexDirection: "row", gap: 10, marginTop: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.primary, marginTop: 9 },
  faq: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider, gap: 6 },
  faqHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  faqQ: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  ctaBox: { marginTop: 24, padding: 16, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  ctaText: { fontSize: 15, fontWeight: "600", color: COLORS.primaryDark, lineHeight: 22 },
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
