// Reputación (como la web): estrellas y puntaje arriba en el Mercado; al tocar se abre el
// detalle con el nivel, las misiones de la semana, de qué se compone y el próximo paso.
// Solo la ve quien la tiene.
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { COLORS, RADIUS } from "../theme";
import { haptic } from "../ui/feedback";
import Text from "./AppText";

const FACTOR: Record<string, string> = {
  profile: "repFactorProfile",
  responses: "repFactorResponses",
  fit: "repFactorFit",
  views: "repFactorViews",
  constancy: "repFactorConstancy",
  offers: "repFactorOffers",
  sent: "repFactorSent",
  representation: "repFactorRepresentation",
  activity: "repFactorActivity",
  shares: "repFactorShares",
};
const TIP: Record<string, string> = {
  profile: "repTipProfile",
  responses: "repTipResponses",
  constancy: "repTipConstancy",
  fit: "repTipFit",
  views: "repTipViews",
  offers: "repTipOffers",
  sent: "repTipSent",
  representation: "repTipRepresentation",
  activity: "repTipActivity",
  shares: "repTipShares",
};
const LEVEL = { HIGH: "repHigh", MEDIUM: "repMedium", LOW: "repLow" } as const;

function Stars({ score, size = 13 }: { score: number; size?: number }) {
  const full = Math.max(0, Math.min(5, score / 20));
  return (
    <View style={{ flexDirection: "row", gap: 1 }}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, full - i));
        return <Ionicons key={i} name={fill >= 0.75 ? "star" : fill >= 0.25 ? "star-half" : "star-outline"} size={size} color={fill > 0 ? "#F59E0B" : COLORS.subtle} />;
      })}
    </View>
  );
}

export default function ReputationBadge({ rep }: { rep: api.Reputation }) {
  const { t } = useTranslation();
  const r = (k: string, o?: any) => String(t(`rep.${k}`, o));
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<"CLUB" | "MULTI">(rep.scope ?? "MULTI");
  const recruiter = rep.kind === "RECRUITER" || rep.kind === "AGENCY";
  const R = 30;
  const C = 2 * Math.PI * R;
  const tone = rep.level === "HIGH" ? COLORS.primaryDark : rep.level === "MEDIUM" ? COLORS.amber : COLORS.muted;
  const detail = recruiter
    ? [r("repDetailRecruiter", { o: rep.offers ?? 0, s: rep.sent ?? 0 }), rep.answered + rep.ignored > 0 ? r("repDetailAnswered", { a: rep.answered, t: rep.answered + rep.ignored }) : ""]
    : [
        rep.answered + rep.ignored > 0 ? r("repDetailProposals", { a: rep.answered, t: rep.answered + rep.ignored }) : "",
        (rep.applied ?? 0) > 0 ? r("repDetailApplied", { m: rep.matching ?? 0, n: rep.applied ?? 0 }) : "",
      ];

  const chooseScope = (next: "CLUB" | "MULTI") => {
    if (next === scope) return;
    const prev = scope;
    haptic.select();
    setScope(next);
    api.setRecruitScope(next).catch(() => setScope(prev));
  };

  return (
    <>
      <Pressable onPress={() => (haptic.tap(), setOpen(true))} style={({ pressed }) => [styles.badge, pressed && { opacity: 0.7 }]} accessibilityLabel={`${r("repTitle")}: ${rep.score}/100`}>
        <Ionicons name="star" size={14} color="#F59E0B" />
        <Text style={styles.badgeNum}>{rep.score}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable onPress={() => undefined} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.grip} />
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16, paddingBottom: 8 }}>
              <Animated.View entering={FadeIn} style={styles.head}>
                <View style={styles.ring}>
                  <Svg width={76} height={76} viewBox="0 0 76 76" style={{ transform: [{ rotate: "-90deg" }] }}>
                    <Circle cx={38} cy={38} r={R} stroke={COLORS.divider} strokeWidth={7} fill="none" />
                    <Circle cx={38} cy={38} r={R} stroke={COLORS.primary} strokeWidth={7} strokeLinecap="round" fill="none" strokeDasharray={`${C}`} strokeDashoffset={C - (C * rep.score) / 100} />
                  </Svg>
                  <Text style={styles.ringNum}>{rep.score}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.kicker}>{r("repTitle")}</Text>
                  <Stars score={rep.score} size={15} />
                  <Text style={[styles.level, { color: tone }]}>{r(LEVEL[rep.level])}</Text>
                  <Text style={styles.sub}>{recruiter ? r("repSubtitleRecruiter") : r("repSubtitle")}</Text>
                  <Text style={styles.private}>{r("repPrivate")}</Text>
                </View>
              </Animated.View>

              {!!rep.xp && (
                <View style={styles.box}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.boxTitle}>{r("repLevel", { n: rep.xp.level })}</Text>
                    <Text style={styles.small}>
                      {r("repLevelOf", { m: rep.xp.maxLevel })} · {r("repXpTotal", { x: rep.xp.total })}
                    </Text>
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${rep.xp.maxed || !rep.xp.levelSize ? 100 : Math.round((rep.xp.inLevel / rep.xp.levelSize) * 100)}%` }]} />
                  </View>
                  <Text style={styles.small}>{rep.xp.maxed ? r("repLevelMax") : r("repLevelNext", { x: rep.xp.toNext, n: rep.xp.level + 1 })}</Text>
                </View>
              )}

              {!!rep.missions?.items.length && (
                <View style={styles.box}>
                  <Text style={styles.boxTitle}>{r("repMissionsTitle")}</Text>
                  <Text style={styles.small}>{r("repMissionsHelp")}</Text>
                  {rep.missions.items.map((m) => (
                    <View key={m.key} style={styles.mission}>
                      <View style={[styles.check, m.done && styles.checkOn]}>{m.done && <Ionicons name="checkmark" size={13} color={COLORS.white} />}</View>
                      <Text style={[styles.missionText, m.done && styles.done]}>{String(t(`rep.repMission_${m.key}`, { defaultValue: m.key }))}</Text>
                      {m.target > 1 && (
                        <Text style={styles.small}>
                          {m.progress}/{m.target}
                        </Text>
                      )}
                      <Text style={styles.xp}>{r("repMissionXp", { x: m.xp })}</Text>
                    </View>
                  ))}
                </View>
              )}

              {rep.kind === "RECRUITER" && (
                <View style={styles.box}>
                  <Text style={styles.boxTitle}>{r("repScopeTitle")}</Text>
                  <Text style={styles.small}>{r("repScopeHelp")}</Text>
                  <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
                    {(["CLUB", "MULTI"] as const).map((v) => (
                      <Pressable key={v} onPress={() => chooseScope(v)} style={[styles.chip, scope === v && styles.chipOn]}>
                        <Text style={[styles.chipText, scope === v && { color: COLORS.white }]}>{v === "CLUB" ? r("repScopeClub") : r("repScopeMulti")}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}

              <View style={{ gap: 10 }}>
                {rep.factors.map((f) => (
                  <View key={f.key}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.factor}>{FACTOR[f.key] ? r(FACTOR[f.key]) : f.key}</Text>
                      <Text style={styles.small}>
                        {f.points}/{f.max}
                      </Text>
                    </View>
                    <View style={[styles.track, { height: 6 }]}>
                      <View style={[styles.fill, { width: `${f.max ? (f.points / f.max) * 100 : 0}%`, backgroundColor: COLORS.primaryBorder }]} />
                    </View>
                  </View>
                ))}
              </View>

              {!!rep.next && !!TIP[rep.next] && <Text style={styles.tip}>{r(TIP[rep.next])}</Text>}
              {(rep.penalty ?? 0) > 0 && <Text style={styles.warn}>{r("repDetailPenalty", { n: rep.ignored, p: rep.penalty })}</Text>}
              {(rep.genderPenalty ?? 0) > 0 && <Text style={styles.warn}>{r("repDetailGenderPenalty", { n: rep.wrongGenderApplied ?? 0, p: rep.genderPenalty })}</Text>}
              {detail.filter(Boolean).map((d) => (
                <Text key={d} style={styles.small}>
                  {d}
                </Text>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: "row", alignItems: "center", gap: 4, height: 32, paddingHorizontal: 9, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  badgeNum: { fontSize: 14, fontWeight: "800", color: COLORS.ink },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  sheet: { maxHeight: "90%", backgroundColor: COLORS.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 10 },
  grip: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: COLORS.border, marginBottom: 14 },
  head: { flexDirection: "row", alignItems: "center", gap: 16 },
  ring: { width: 76, height: 76, alignItems: "center", justifyContent: "center" },
  ringNum: { position: "absolute", fontSize: 22, fontWeight: "800", color: COLORS.ink },
  kicker: { fontSize: 11, fontWeight: "700", color: COLORS.primaryDark, textTransform: "uppercase", letterSpacing: 1 },
  level: { fontSize: 18, fontWeight: "800", marginTop: 2 },
  sub: { fontSize: 12, color: COLORS.muted, lineHeight: 17, marginTop: 2 },
  private: { fontSize: 11, color: COLORS.subtle, marginTop: 4 },
  box: { padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, gap: 6 },
  boxTitle: { fontSize: 15, fontWeight: "800", color: COLORS.ink },
  rowBetween: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
  small: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  track: { height: 8, borderRadius: 4, backgroundColor: COLORS.divider, overflow: "hidden", marginTop: 4 },
  fill: { height: "100%", borderRadius: 4, backgroundColor: COLORS.primary },
  mission: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6 },
  check: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  missionText: { flex: 1, fontSize: 14, color: COLORS.ink },
  done: { color: COLORS.muted, textDecorationLine: "line-through" },
  xp: { fontSize: 11, fontWeight: "700", color: COLORS.primaryDark, backgroundColor: COLORS.primarySoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: "hidden" },
  chip: { paddingHorizontal: 12, height: 34, justifyContent: "center", borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border },
  chipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  factor: { fontSize: 13, color: COLORS.ink, flex: 1 },
  tip: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark, backgroundColor: COLORS.primarySoft, padding: 12, borderRadius: RADIUS.sm, overflow: "hidden", lineHeight: 19 },
  warn: { fontSize: 12, fontWeight: "600", color: "#B91C1C", backgroundColor: "#FEF2F2", padding: 10, borderRadius: RADIUS.sm, overflow: "hidden" },
});
