import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Button from "../ui/Button";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import { ToolList, Tool } from "../components/ToolRow";
import { Folder, MyOffer } from "../data";
import { timeAgo } from "../i18n/format";
import { COLORS, RADIUS, SHADOW } from "../theme";

type Props = {
  offers: MyOffer[];
  folders: Folder[];
  onPublish: () => void;
  onOpenOffer: (offer: MyOffer) => void;
  onOpenFolders: () => void;
  // Solo agencias: acceso al portafolio de jugadores representados.
  portfolioCount?: number;
  onOpenPortfolio?: () => void;
  onOpenMatch: () => void;
  // Herramientas que se suman al final (propuestas, scouting…).
  extraTools?: Tool[];
};

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function PanelScreen({
  offers,
  folders,
  onPublish,
  onOpenOffer,
  onOpenFolders,
  portfolioCount,
  onOpenPortfolio,
  onOpenMatch,
  extraTools = [],
}: Props) {
  const { t } = useTranslation();
  const allCandidates = offers.flatMap((o) => o.candidates);

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.titleRow}>
        <Text style={styles.heading}>{t("panel.title")}</Text>
      </View>

      <LinearGradient colors={[COLORS.primary, COLORS.brand]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.stats}>
        <Stat value={offers.filter((o) => o.status === "ACTIVE").length} label={t("panel.activeOffers")} />
        <Stat value={allCandidates.length} label={t("panel.candidates")} />
        <Stat value={allCandidates.filter((c) => c.interested).length} label={t("panel.interested")} />
      </LinearGradient>

      <Button title={t("panel.publish")} icon="add" variant="outline" onPress={onPublish} style={styles.publish} />

      <Text style={styles.section}>{t("panel.myOffers")}</Text>
      {offers.length === 0 ? (
        <Text style={styles.empty}>{t("panel.noOffers")}</Text>
      ) : (
        <View style={styles.list}>
          {offers.map((offer) => {
            const unreviewed = offer.candidates.filter((c) => !c.viewed).length;
            return (
              <Pressable
                key={offer.id}
                onPress={() => onOpenOffer(offer)}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <View style={styles.rowBody}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {offer.title}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {t("myStatus." + offer.status)} · {timeAgo(t, offer.postedHoursAgo)}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {t("panel.candidatesCount", { count: offer.candidates.length })}
                    {unreviewed > 0 ? ` · ${t("panel.unreviewed", { count: unreviewed })}` : ""}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
              </Pressable>
            );
          })}
        </View>
      )}

      <Text style={styles.section}>{t("panel.tools")}</Text>
      <ToolList
        tools={[
          { key: "match", icon: "sparkles-outline", title: t("match.open"), meta: t("match.openHint"), onPress: onOpenMatch },
          ...(onOpenPortfolio
            ? [{ key: "portfolio", icon: "people-outline" as const, title: t("portfolio.title"), meta: t("portfolio.count", { count: portfolioCount ?? 0 }), onPress: onOpenPortfolio }]
            : []),
          { key: "folders", icon: "folder-outline", title: t("folders.title"), meta: t("panel.foldersCount", { count: folders.length }), onPress: onOpenFolders },
          ...extraTools,
        ]}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40 },
  titleRow: { marginBottom: 4 },
  heading: { fontSize: 30, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.8 },
  stats: {
    flexDirection: "row",
    marginTop: 16,
    paddingVertical: 20,
    borderRadius: RADIUS.lg,
    ...SHADOW.float,
  },
  stat: { flex: 1, alignItems: "center" },
  statValue: { fontSize: 30, fontWeight: "700", color: COLORS.white, letterSpacing: -0.5 },
  statLabel: { fontSize: 12, fontWeight: "500", color: COLORS.primaryBorder, marginTop: 2 },
  publish: { marginTop: 16 },
  section: { fontSize: 20, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.4, marginTop: 30, marginBottom: 6 },
  empty: { fontSize: 14, color: COLORS.muted, marginTop: 8 },
  list: { borderTopWidth: 1, borderTopColor: COLORS.divider },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  rowPressed: { backgroundColor: COLORS.surface },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: 16, fontWeight: "500", color: COLORS.ink },
  rowMeta: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
});
