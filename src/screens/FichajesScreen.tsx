import { useState } from "react";
import { FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";
import Flag from "../components/Flag";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import Avatar from "../components/Avatar";
import Crest from "../components/Crest";
import { MOCK_SIGNINGS, Signing } from "../explore";
import { tc } from "../i18n";
import { COLORS, FONT, RADIUS } from "../theme";

type Tab = "latest" | "views" | "loans" | "free";
const TABS: Tab[] = ["latest", "views", "loans", "free"];

// Fichajes confirmados por las dos partes: traspasos, cesiones y agentes libres.
export default function FichajesScreen() {
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState<Tab>("latest");
  const [search, setSearch] = useState("");

  const query = search.trim().toLowerCase();
  let items: Signing[] = MOCK_SIGNINGS.filter((s) => {
    if (tab === "loans" && s.type !== "CESION") return false;
    if (tab === "free" && s.type !== "LIBRE") return false;
    if (!query) return true;
    return [s.playerName, s.fromClub ?? "", s.toClub].some((v) => v.toLowerCase().includes(query));
  });
  items = [...items].sort((a, b) => (tab === "views" ? b.views - a.views : b.date.localeCompare(a.date)));

  const fmt = (date: string) =>
    new Date(date).toLocaleDateString(i18n.language, { day: "numeric", month: "short" });

  return (
    <FlatList
      data={items}
      keyExtractor={(s) => s.id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t("signings.search")}
            placeholderTextColor={COLORS.subtle}
            style={styles.search}
          />
          <View style={styles.tabs}>
            {TABS.map((key) => (
              <Pressable
                key={key}
                onPress={() => setTab(key)}
                style={[styles.chip, tab === key && styles.chipActive]}
              >
                <Text style={[styles.chipText, tab === key && styles.chipTextActive]}>
                  {t(`signings.tab_${key}`)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      }
      ListEmptyComponent={<Text style={styles.empty}>{t("signings.empty")}</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Avatar name={item.playerName} uri={item.playerImg ?? undefined} size={44} />
            <View style={styles.flex}>
              <Text style={styles.name} numberOfLines={1}>
                {item.playerName}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {[tc(item.position), item.age ? t("player.age", { count: item.age }) : ""].filter(Boolean).join(" · ")}
              </Text>
            </View>
            <Text style={styles.type}>{t(`signings.type_${item.type}`)}</Text>
          </View>
          <View style={styles.moveRow}>
            <View style={styles.side}>
              {item.fromClub ? <Crest name={item.fromClub} logo={item.fromLogo} size={34} /> : <View style={styles.freeBox} />}
              <View style={styles.flex}>
                <Text style={styles.club} numberOfLines={1}>
                  {item.fromClub ?? t("signings.freeAgent")}
                </Text>
                {!!item.fromLeague && <Text style={styles.meta} numberOfLines={1}>{item.fromLeague}</Text>}
              </View>
            </View>
            <Text style={styles.arrow}>→</Text>
            <View style={styles.side}>
              {item.type === "BAJA" || !item.toClub ? <View style={styles.freeBox} /> : <Crest name={item.toClub} logo={item.toLogo} size={34} />}
              <View style={styles.flex}>
                <Text style={styles.club} numberOfLines={1}>
                  {item.toClub || t("signings.freeAgent")}
                </Text>
                {!!(item.toLeague || item.toCountry) && (
                  <Text style={styles.meta} numberOfLines={1}>
                    <Flag country={item.toCountry} size={12} /> {item.toLeague ?? tc(item.toCountry)}
                  </Text>
                )}
              </View>
            </View>
          </View>
          <Text style={styles.foot}>
            {item.date ? fmt(item.date) : ""}
            {item.agency ? ` · ${item.agency}` : ""}
          </Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  search: {
    fontFamily: FONT.regular,
    height: 40,
    paddingHorizontal: 12,
    fontSize: 14,
    color: COLORS.ink,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  chipText: { fontSize: 13, color: COLORS.muted },
  chipTextActive: { color: COLORS.primaryDark, fontWeight: "500" },
  empty: { fontSize: 14, color: COLORS.muted, marginTop: 16 },
  flex: { flex: 1, minWidth: 0 },
  card: { padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, marginBottom: 10 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  moveRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12, padding: 10, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface },
  side: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 8 },
  arrow: { fontSize: 16, color: COLORS.subtle },
  club: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  freeBox: { width: 34, height: 34, borderRadius: 10, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  foot: { fontSize: 12, color: COLORS.subtle, marginTop: 8, textAlign: "right" },
  rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  type: { fontSize: 12, color: COLORS.primaryDark, fontWeight: "500" },
  meta: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  move: { fontSize: 14, color: COLORS.ink, marginTop: 6 },
});
