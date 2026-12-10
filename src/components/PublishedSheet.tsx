import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { tc } from "../i18n";
import { COLORS, RADIUS } from "../theme";
import Button from "../ui/Button";
import Text from "./AppText";

export type PublishedInfo = { jobId: string; inReview: boolean };

// Pantalla final de "publicar oferta", como la de la web: publicada (o en revisión),
// cuántos perfiles coinciden, a cuántos se les avisa y acceso al Recruit Match.
export default function PublishedSheet({
  info,
  onClose,
  onOpenMatch,
  onOpenPanel,
}: {
  info: PublishedInfo | null;
  onClose: () => void;
  onOpenMatch?: () => void;
  onOpenPanel: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [preview, setPreview] = useState<api.JobMatchPreview | null | undefined>(undefined);
  useEffect(() => {
    if (!info) return;
    setPreview(undefined);
    if (!info.jobId) return setPreview(null);
    api.fetchJobMatchPreview(info.jobId).then(setPreview);
  }, [info?.jobId]);
  if (!info) return null;
  const p = preview;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View entering={FadeInDown.springify().damping(16)} style={[styles.card, { marginBottom: Math.max(insets.bottom, 16) }]}>
          <Animated.View entering={ZoomIn.delay(120).springify()} style={[styles.icon, info.inReview && { backgroundColor: "#F59E0B" }]}>
            <Ionicons name={info.inReview ? "time" : "checkmark"} size={34} color={COLORS.white} />
          </Animated.View>
          <Text style={styles.kicker}>{t("publish.pubKicker")}</Text>
          <Text style={styles.title}>{info.inReview ? t("publish.pubReviewTitle") : t("publish.pubTitle")}</Text>
          <Text style={styles.lead}>{info.inReview ? t("publish.pubReview") : t("publish.pubLead")}</Text>

          {p === undefined ? (
            <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 14 }} />
          ) : p && p.total > 0 ? (
            <Animated.View entering={FadeIn.delay(150)} style={styles.match}>
              <Text style={styles.matchBig}>{p.kind === "STAFF" ? t("publish.pubMatchStaff", { n: p.total }) : t("publish.pubMatchPlayers", { n: p.total })}</Text>
              <Text style={styles.matchText}>
                {p.notified > 0 ? (info.inReview ? t("publish.pubNotifiedReview", { n: p.notified }) : t("publish.pubNotified", { n: p.notified })) : t("publish.pubFindThem")}
                {p.inCountry > 0 && p.country ? " " + t("publish.pubInCountry", { n: p.inCountry, country: tc(p.country) }) : ""}
              </Text>
              {onOpenMatch && (
                <Pressable onPress={onOpenMatch} hitSlop={6} style={{ marginTop: 8 }}>
                  <Text style={styles.link}>{t("publish.pubSeeMatch")} →</Text>
                </Pressable>
              )}
            </Animated.View>
          ) : null}

          <View style={styles.actions}>
            <Button title={t("publish.pubGoPanel")} variant="outline" onPress={onOpenPanel} style={{ flex: 1 }} />
            <Button title={t("common.close")} onPress={onClose} style={{ flex: 1 }} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)", paddingHorizontal: 12 },
  card: { backgroundColor: COLORS.white, borderRadius: 24, padding: 22, alignItems: "center" },
  icon: { width: 68, height: 68, borderRadius: 34, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  kicker: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark, textTransform: "uppercase", letterSpacing: 0.8 },
  title: { fontSize: 22, fontWeight: "800", color: COLORS.ink, marginTop: 4, textAlign: "center" },
  lead: { fontSize: 14, color: COLORS.muted, lineHeight: 20, textAlign: "center", marginTop: 6 },
  match: { alignSelf: "stretch", marginTop: 16, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  matchBig: { fontSize: 16, fontWeight: "800", color: COLORS.primaryDark },
  matchText: { fontSize: 13, color: COLORS.ink, lineHeight: 19, marginTop: 4 },
  link: { fontSize: 14, fontWeight: "700", color: COLORS.primaryDark },
  actions: { flexDirection: "row", gap: 10, alignSelf: "stretch", marginTop: 18 },
});
