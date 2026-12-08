import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import Flag from "../components/Flag";
import { Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import { COLORS, RADIUS } from "../theme";
import { COURSES, Course, TRYOUT_TYPES, isTryout } from "../tryouts";

type Props = { onBack: () => void };

// Abre el contacto como corresponde: mail, link o WhatsApp.
function contactUrl(contact: string) {
  const c = contact.trim();
  if (/^https?:\/\//i.test(c)) return c;
  if (c.includes("@")) return `mailto:${c}`;
  const digits = c.replace(/[^\d]/g, "");
  return digits ? `https://wa.me/${digits}` : null;
}

// Pruebas y cursos (/cursos de la web): pruebas de clubes y academias para jugadores,
// y formación para el cuerpo técnico. Búsqueda, filtro por tipo y detalle con contacto.
export default function TryoutsScreen({ onBack }: Props) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<"tryouts" | "courses">("tryouts");
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Course | null>(null);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return COURSES.filter((c) => (tab === "tryouts" ? isTryout(c.category) : !isTryout(c.category)))
      .filter((c) => !type || c.modality === type)
      .filter(
        (c) =>
          !needle ||
          [c.title, c.modality, c.country, c.description].some((x) => x.toLowerCase().includes(needle)),
      );
  }, [tab, type, q]);

  if (selected) {
    const url = contactUrl(selected.contact);
    const facts: [string, string][] = [
      [t("tryouts.category"), selected.category],
      [t("tryouts.modality"), selected.modality],
      [t("tryouts.country"), selected.country],
      [t("tryouts.language"), selected.language],
    ];
    return (
      <View style={styles.screen}>
        <ScreenHeader title={isTryout(selected.category) ? t("tryouts.tabTryouts") : t("tryouts.tabCourses")} onBack={() => setSelected(null)} />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.badge}>{selected.modality}</Text>
          <Text style={styles.detailTitle}>{selected.title}</Text>
          <Text style={styles.body}>{selected.description}</Text>
          <View style={styles.facts}>
            {facts.map(([k, v]) => (
              <View key={k} style={styles.fact}>
                <Text style={styles.factK}>{k}</Text>
                <Text style={styles.factV}>{v}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.contactLine} selectable>
            {selected.contact}
          </Text>
          {url && (
            <Pressable onPress={() => Linking.openURL(url).catch(() => {})} style={({ pressed }) => [styles.primary, pressed && styles.dim]}>
              <Ionicons name="mail-outline" size={16} color={COLORS.white} />
              <Text style={styles.primaryText}>{t("tryouts.contact")}</Text>
            </Pressable>
          )}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("tryouts.open")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={styles.kicker}>{t("tryouts.kicker")}</Text>
        <Text style={styles.title}>
          {t("tryouts.titleBefore")} <Text style={styles.accent}>{t("tryouts.titleAccent")}</Text>
        </Text>
        <Text style={styles.hint}>{t("tryouts.subtitle")}</Text>

        <View style={styles.tabs}>
          {(["tryouts", "courses"] as const).map((k) => (
            <Pressable
              key={k}
              onPress={() => {
                setTab(k);
                setType("");
              }}
              style={[styles.tab, tab === k && styles.tabOn]}
            >
              <Text style={[styles.tabText, tab === k && styles.tabTextOn]}>
                {k === "tryouts" ? t("tryouts.tabTryouts") : t("tryouts.tabCourses")}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.search}>
          <Ionicons name="search" size={15} color={COLORS.subtle} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t("tryouts.searchPh")}
            placeholderTextColor={COLORS.subtle}
            style={styles.searchInput}
          />
        </View>

        {tab === "tryouts" && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {["", ...TRYOUT_TYPES].map((v) => {
              const on = type === v;
              return (
                <Pressable key={v || "all"} onPress={() => setType(v)} style={[styles.chip, on && styles.chipOn]}>
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{v || t("tryouts.allTypes")}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        <Text style={styles.count}>
          {shown.length} {shown.length === 1 ? t("tryouts.countOne") : t("tryouts.countMany")}
        </Text>

        {shown.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{t("tryouts.noneTitle")}</Text>
            <Text style={styles.hint}>
              {t("tryouts.noneText")} {t("tryouts.noneHint")}
            </Text>
          </View>
        ) : (
          shown.map((c) => (
            <Pressable key={c.id} onPress={() => setSelected(c)} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
              <View style={styles.cardTop}>
                <Text style={styles.badge}>{c.modality}</Text>
                <Text style={styles.place}>
                  <Flag country={c.country} size={13} /> {c.country}
                </Text>
              </View>
              <Text style={styles.cardTitle}>{c.title}</Text>
              <Text style={styles.cardDesc} numberOfLines={2}>
                {c.description}
              </Text>
              <Text style={styles.link}>{t("tryouts.details")} →</Text>
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  kicker: { fontSize: 12, fontWeight: "600", color: COLORS.primaryDark },
  title: { fontSize: 22, fontWeight: "600", color: COLORS.ink, marginTop: 6, lineHeight: 28 },
  accent: { color: COLORS.brand, fontWeight: "600" },
  hint: { fontSize: 14, color: COLORS.muted, marginTop: 6, lineHeight: 20 },
  tabs: { flexDirection: "row", backgroundColor: COLORS.surface, borderRadius: RADIUS.sm, padding: 3, marginTop: 16 },
  tab: { flex: 1, paddingVertical: 8, alignItems: "center", borderRadius: RADIUS.sm - 2 },
  tabOn: { backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border },
  tabText: { fontSize: 13, fontWeight: "500", color: COLORS.muted },
  tabTextOn: { color: COLORS.ink },
  search: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    backgroundColor: COLORS.surface,
  },
  searchInput: { flex: 1, height: 40, fontSize: 14, color: COLORS.ink },
  chips: { gap: 6, paddingTop: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border },
  chipOn: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  chipText: { fontSize: 13, fontWeight: "500", color: COLORS.muted },
  chipTextOn: { color: COLORS.white },
  count: { fontSize: 13, color: COLORS.muted, marginTop: 14, marginBottom: 8 },
  empty: { padding: 20, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, alignItems: "center" },
  emptyTitle: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  card: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 14, marginBottom: 12 },
  pressed: { backgroundColor: COLORS.surface },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  badge: {
    alignSelf: "flex-start",
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.primaryDark,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    overflow: "hidden",
  },
  place: { fontSize: 12, color: COLORS.muted },
  cardTitle: { fontSize: 15, fontWeight: "600", color: COLORS.ink, marginTop: 10 },
  cardDesc: { fontSize: 13, color: COLORS.muted, marginTop: 4, lineHeight: 19 },
  link: { fontSize: 13, fontWeight: "500", color: COLORS.primaryDark, marginTop: 10 },
  detailTitle: { fontSize: 20, fontWeight: "600", color: COLORS.ink, marginTop: 10, lineHeight: 26 },
  body: { fontSize: 15, color: COLORS.ink, marginTop: 10, lineHeight: 22 },
  facts: { marginTop: 16, borderTopWidth: 1, borderTopColor: COLORS.divider },
  fact: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  factK: { fontSize: 13, color: COLORS.muted },
  factV: { fontSize: 13, fontWeight: "500", color: COLORS.ink },
  contactLine: { fontSize: 14, color: COLORS.muted, marginTop: 16 },
  primary: {
    marginTop: 12,
    height: 46,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryText: { fontSize: 15, fontWeight: "500", color: COLORS.white },
  dim: { opacity: 0.85 },
});
