import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import { CoachAvatar } from "./CoachScreen";
import { COLORS, FONT, RADIUS } from "../theme";

const SUPPORT_EMAIL = "futbolink.contacto@gmail.com";

// Preguntas del Centro de ayuda de la web (sin la parte de suscripciones y pagos,
// que se gestiona en la web).
const CATEGORIES: { key: string; count: number }[] = [
  { key: "profile", count: 8 },
  { key: "offers", count: 7 },
  { key: "recruiting", count: 5 },
  { key: "safety", count: 5 },
];

type Props = { onBack: () => void; onOpenCoach?: () => void; onStartTour?: () => void };

export default function HelpScreen({ onBack, onOpenCoach, onStartTour }: Props) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("ALL");
  const [openId, setOpenId] = useState<string | null>(null);

  const items = useMemo(
    () =>
      CATEGORIES.flatMap((c) =>
        Array.from({ length: c.count }, (_, i) => ({
          id: `${c.key}.${i + 1}`,
          category: c.key,
          q: t(`help.${c.key}.${i + 1}.q`),
          a: t(`help.${c.key}.${i + 1}.a`),
        })),
      ),
    [t],
  );

  const needle = query.trim().toLowerCase();
  const visible = items.filter(
    (it) =>
      (category === "ALL" || it.category === category) &&
      (!needle || it.q.toLowerCase().includes(needle) || it.a.toLowerCase().includes(needle)),
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("help.title")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {!!onOpenCoach && (
          <Pressable onPress={onOpenCoach} style={({ pressed }) => [styles.coach, pressed && { opacity: 0.9 }]}>
            <View style={styles.coachTop}>
              <CoachAvatar size={52} />
              <View style={{ flex: 1 }}>
                <Text style={styles.coachTitle}>{t("coach.teaserTitle")}</Text>
                <Text style={styles.coachText}>{t("coach.teaserBody")}</Text>
              </View>
            </View>
            <View style={styles.coachBtn}>
              <Ionicons name="chatbubble-ellipses-outline" size={18} color={COLORS.white} />
              <Text style={styles.coachBtnText}>{t("coach.cta")}</Text>
            </View>
          </Pressable>
        )}
        {!!onStartTour && (
          <Pressable onPress={onStartTour} style={({ pressed }) => [styles.tourRow, pressed && { opacity: 0.85 }]}>
            <Ionicons name="play-circle-outline" size={22} color={COLORS.primaryDark} />
            <View style={{ flex: 1 }}>
              <Text style={styles.tourTitle}>{t("tour.restart")}</Text>
              <Text style={styles.coachText}>{t("tour.restartHint")}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
          </Pressable>
        )}
        <Text style={styles.faqTitle}>{t("coach.faqTitle")}</Text>
        <View style={styles.search}>
          <Ionicons name="search-outline" size={18} color={COLORS.subtle} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t("help.search")}
            placeholderTextColor={COLORS.subtle}
            style={styles.searchInput}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {["ALL", ...CATEGORIES.map((c) => c.key)].map((key) => {
            const active = category === key;
            return (
              <Pressable key={key} onPress={() => setCategory(key)} style={styles.filter}>
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {key === "ALL" ? t("apps.filterAll") : t(`help.cat.${key}`)}
                </Text>
                <View style={[styles.underline, active && styles.underlineActive]} />
              </Pressable>
            );
          })}
        </ScrollView>

        {visible.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{t("help.noResultsTitle")}</Text>
            <Text style={styles.emptyText}>{t("help.noResultsText")}</Text>
          </View>
        ) : (
          visible.map((it) => {
            const open = openId === it.id;
            return (
              <View key={it.id} style={styles.item}>
                <Pressable onPress={() => setOpenId(open ? null : it.id)} style={styles.question}>
                  <Text style={styles.questionText}>{it.q}</Text>
                  <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={COLORS.subtle} />
                </Pressable>
                {open && <Text style={styles.answer}>{it.a}</Text>}
              </View>
            );
          })
        )}

        <View style={styles.support}>
          <Text style={styles.supportTitle}>{t("help.stillNeed")}</Text>
          <Text style={styles.supportText}>{t("help.stillNeedText")}</Text>
          <Pressable onPress={onOpenCoach ?? (() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`))} style={styles.cta}>
            <Text style={styles.ctaText}>{onOpenCoach ? t("coach.cta") : t("help.contact")}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingBottom: 32 },
  coach: { margin: 16, marginBottom: 6, padding: 16, gap: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  coachTop: { flexDirection: "row", alignItems: "center", gap: 14 },
  coachTitle: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  coachText: { fontSize: 14, color: COLORS.muted, marginTop: 2 },
  coachBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 46, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary },
  coachBtnText: { fontSize: 15, fontWeight: "700", color: COLORS.white },
  tourRow: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 16, marginTop: 10, padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  tourTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  faqTitle: { fontSize: 18, fontWeight: "800", color: COLORS.ink, marginHorizontal: 16, marginTop: 18, letterSpacing: -0.3 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    margin: 16,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  searchInput: { flex: 1, fontSize: 15, color: COLORS.ink, fontFamily: FONT.regular },
  filters: { paddingHorizontal: 16, gap: 20, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  filter: { paddingTop: 4 },
  filterText: { fontSize: 14, color: COLORS.muted, paddingBottom: 8 },
  filterTextActive: { color: COLORS.ink, fontWeight: "500" },
  underline: { height: 2, backgroundColor: "transparent" },
  underlineActive: { backgroundColor: COLORS.primary },
  item: { borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  question: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 16 },
  questionText: { flex: 1, fontSize: 15, fontWeight: "500", color: COLORS.ink },
  answer: { fontSize: 14, lineHeight: 21, color: COLORS.muted, paddingHorizontal: 16, paddingBottom: 16 },
  empty: { alignItems: "center", padding: 32 },
  emptyTitle: { fontSize: 16, fontWeight: "500", color: COLORS.ink },
  emptyText: { fontSize: 13, color: COLORS.muted, marginTop: 6, textAlign: "center" },
  support: { alignItems: "center", padding: 24, marginTop: 8 },
  supportTitle: { fontSize: 16, fontWeight: "500", color: COLORS.ink },
  supportText: { fontSize: 13, color: COLORS.muted, marginTop: 4 },
  cta: { marginTop: 16, backgroundColor: COLORS.primary, borderRadius: RADIUS.pill, paddingHorizontal: 22, paddingVertical: 12 },
  ctaText: { color: "#fff", fontWeight: "500", fontSize: 14 },
});
