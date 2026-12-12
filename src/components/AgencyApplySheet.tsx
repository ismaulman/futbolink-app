import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { tc } from "../i18n";
import { COLORS, FONT, RADIUS } from "../theme";
import Button from "../ui/Button";
import { feedback, haptic } from "../ui/feedback";
import Avatar from "./Avatar";
import Flag from "./Flag";
import Text from "./AppText";

// "Postular jugadores" de la web (RecruiterApplicationModal): la agencia elige uno o varios
// jugadores de su cartera y los postula a la oferta, con el cupo mensual de su plan.
export default function AgencyApplySheet({
  open,
  myId,
  jobId,
  jobTitle,
  onClose,
  onOpenPortfolio,
}: {
  open: boolean;
  myId: string;
  jobId: string;
  jobTitle: string;
  onClose: () => void;
  onOpenPortfolio?: () => void;
}) {
  const { t } = useTranslation();
  const ao = (k: string, o?: Record<string, unknown>) => t(`ao.${k}`, o);
  const insets = useSafeAreaInsets();
  const [players, setPlayers] = useState<api.PortfolioPlayerLive[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [credits, setCredits] = useState<Awaited<ReturnType<typeof api.fetchRecruitCredits>>>(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState<string>("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<string[] | null>(null);

  useEffect(() => {
    if (!open) return;
    setPlayers(null);
    setLoadError(false);
    setSel([]);
    setQ("");
    setError("");
    setDone(null);
    api.fetchPortfolio(myId).then(setPlayers).catch(() => setLoadError(true));
    api.fetchRecruitCredits().then(setCredits);
  }, [open, myId]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (players ?? []).filter((p) => !s || p.name.toLowerCase().includes(s) || tc(p.position).toLowerCase().includes(s) || p.position.toLowerCase().includes(s));
  }, [players, q]);
  const remaining = credits?.remaining ?? null;
  const free = !!credits?.free;
  const noQuota = free || (remaining !== null && remaining <= 0);
  const over = remaining !== null && sel.length > remaining;

  const toggle = (id: string) => {
    haptic.select();
    setSel((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  };
  const submit = async () => {
    if (!sel.length) return setError(ao("needOne"));
    if (noQuota || over || busy) return;
    setError("");
    const ok: string[] = [];
    const bad: string[] = [];
    for (let i = 0; i < sel.length; i++) {
      const p = players?.find((x) => x.id === sel[i]);
      setBusy(ao("applying", { name: p?.name ?? ao("playerFallback"), current: i + 1, total: sel.length }));
      try {
        await api.recruiterApply(sel[i], jobId, ao("playerMessage", { job: jobTitle }), ao("recruiterMessage"));
        ok.push(p?.name ?? ao("playerFallback"));
      } catch (e) {
        bad.push(`${p?.name ?? ao("playerFallback")}: ${(e as Error)?.message || ao("genericError")}`);
      }
    }
    setBusy("");
    if (ok.length) {
      feedback.success();
      setCredits((c) => (c && c.remaining !== null ? { ...c, remaining: Math.max(0, c.remaining - ok.length) } : c));
      setDone(ok);
      if (bad.length) setError(ao("mixed", { success: ok.length, errors: bad.length }) + "\n" + bad.join("\n"));
    } else {
      haptic.error();
      setError(bad.join("\n") || ao("genericError"));
    }
  };

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.page, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{ao("title")}</Text>
            <Text style={styles.small} numberOfLines={1}>
              {jobTitle}
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={24} color={COLORS.ink} />
          </Pressable>
        </View>

        {done ? (
          <Animated.View entering={FadeIn} style={styles.success}>
            <Animated.View entering={ZoomIn.duration(240)} style={styles.successIcon}>
              <Ionicons name="checkmark" size={36} color={COLORS.white} />
            </Animated.View>
            <Text style={styles.kicker}>{ao("successKicker")}</Text>
            <Text style={styles.successTitle}>{done.length > 1 ? ao("successTitleMany") : ao("successTitle")}</Text>
            <Text style={[styles.small, { textAlign: "center" }]}>{done.length > 1 ? ao("successBodyMany") : ao("successBody")}</Text>
            <View style={{ alignSelf: "stretch", gap: 6, marginTop: 16 }}>
              {done.map((n) => (
                <View key={n} style={styles.doneRow}>
                  <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
                  <Text style={styles.body}>{ao("successOne", { name: n })}</Text>
                </View>
              ))}
            </View>
            {!!error && <Text style={styles.error}>{error}</Text>}
            <Button title={ao("close")} onPress={onClose} style={{ alignSelf: "stretch", marginTop: 20 }} />
          </Animated.View>
        ) : (
          <>
            {credits && (
              <View style={[styles.quota, noQuota && styles.quotaWarn]}>
                <Ionicons name={noQuota ? "alert-circle-outline" : "flash-outline"} size={18} color={noQuota ? "#B45309" : COLORS.primaryDark} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.quotaText}>
                    {free ? ao("quotaFree") : remaining !== null && remaining <= 0 ? ao("quotaNone") : remaining !== null ? ao("quotaLabel", { remaining, total: credits.monthly ?? remaining }) : ao("quotaHint")}
                  </Text>
                  {!free && <Text style={styles.small}>{ao("quotaPlan", { plan: ao(`plan${credits.tier.toUpperCase()}`, { defaultValue: credits.tier }) })}</Text>}
                </View>
                {noQuota && (
                  <Pressable onPress={() => Linking.openURL("https://futbolink.net/manager-subscription")} hitSlop={6}>
                    <Text style={styles.link}>{ao("seePlans")}</Text>
                  </Pressable>
                )}
              </View>
            )}

            {loadError ? (
              <Text style={styles.empty}>{ao("loadError")}</Text>
            ) : players === null ? (
              <View style={{ alignItems: "center", marginTop: 30 }}>
                <ActivityIndicator color={COLORS.primary} />
                <Text style={[styles.small, { marginTop: 8 }]}>{ao("loading")}</Text>
              </View>
            ) : players.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="people-outline" size={30} color={COLORS.subtle} />
                <Text style={styles.emptyTitle}>{ao("emptyTitle")}</Text>
                <Text style={[styles.small, { textAlign: "center" }]}>{ao("emptyBody")}</Text>
                {onOpenPortfolio && <Button title={ao("goPortfolio")} variant="outline" onPress={onOpenPortfolio} style={{ marginTop: 14, alignSelf: "stretch" }} />}
              </View>
            ) : (
              <>
                <View style={styles.searchBox}>
                  <Ionicons name="search" size={16} color={COLORS.subtle} />
                  <TextInput value={q} onChangeText={setQ} placeholder={ao("searchPlaceholder")} placeholderTextColor={COLORS.subtle} style={styles.searchInput} autoCorrect={false} />
                </View>
                <View style={styles.selRow}>
                  <Text style={styles.small}>{ao("selectedCount", { selected: sel.length, total: players.length })}</Text>
                  <Pressable onPress={() => (haptic.tap(), setSel(sel.length === players.length ? [] : players.map((p) => p.id)))} hitSlop={6}>
                    <Text style={styles.link}>{sel.length === players.length ? ao("deselectAll") : ao("selectAll")}</Text>
                  </Pressable>
                </View>
                <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }} keyboardShouldPersistTaps="handled">
                  {list.length === 0 && <Text style={styles.empty}>{ao("noResults")}</Text>}
                  {list.map((p, i) => {
                    const on = sel.includes(p.id);
                    return (
                      <Animated.View key={p.id} entering={FadeInDown.delay(Math.min(i, 8) * 30).duration(220)}>
                        <Pressable onPress={() => toggle(p.id)} style={[styles.row, on && styles.rowOn]}>
                          <Avatar name={p.name} uri={p.photo ?? undefined} size={44} />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.name} numberOfLines={1}>
                              {p.name}
                            </Text>
                            <View style={styles.metaRow}>
                              {!!p.nationality && <Flag country={p.nationality} size={12} />}
                              <Text style={styles.small} numberOfLines={1}>
                                {[p.position ? tc(p.position) : "", p.age ? ao("yearsOld", { age: p.age }) : "", p.club].filter(Boolean).join(" · ")}
                              </Text>
                            </View>
                          </View>
                          <Ionicons name={on ? "checkbox" : "square-outline"} size={24} color={on ? COLORS.primary : COLORS.subtle} />
                        </Pressable>
                      </Animated.View>
                    );
                  })}
                </ScrollView>
              </>
            )}

            {over && <Text style={[styles.error, { paddingHorizontal: 16 }]}>{ao("overQuota", { selected: sel.length, remaining })}</Text>}
            {!!error && <Text style={[styles.error, { paddingHorizontal: 16 }]}>{error}</Text>}
            {!!busy && <Text style={[styles.small, { paddingHorizontal: 16, marginTop: 6 }]}>{busy}</Text>}
            {!!players?.length && (
              <View style={styles.foot}>
                <Button title={ao("cancel")} variant="outline" onPress={onClose} style={{ flex: 1 }} />
                <Button
                  title={busy ? ao("submitting") : sel.length > 1 ? ao("applyMany", { count: sel.length }) : ao("applyOne")}
                  icon="paper-plane-outline"
                  onPress={submit}
                  loading={!!busy}
                  disabled={!sel.length || noQuota || over}
                  style={{ flex: 1.5 }}
                />
              </View>
            )}
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.white },
  head: { flexDirection: "row", alignItems: "center", gap: 12, padding: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  title: { fontSize: 18, fontWeight: "800", color: COLORS.ink },
  small: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  body: { fontSize: 14, color: COLORS.ink },
  link: { fontSize: 13, fontWeight: "700", color: COLORS.primaryDark },
  error: { fontSize: 13, color: COLORS.danger, marginTop: 8 },
  quota: { flexDirection: "row", alignItems: "center", gap: 10, margin: 16, marginBottom: 4, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  quotaWarn: { backgroundColor: "#FFFBEB" },
  quotaText: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 16, marginTop: 12, paddingHorizontal: 12, height: 44, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  searchInput: { flex: 1, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink },
  selRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 18, paddingVertical: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 10, marginBottom: 8, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border },
  rowOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  name: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  foot: { flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  empty: { fontSize: 14, color: COLORS.muted, textAlign: "center", marginTop: 24, paddingHorizontal: 20 },
  emptyBox: { alignItems: "center", margin: 20, padding: 22, borderRadius: RADIUS.md, borderWidth: 1, borderStyle: "dashed", borderColor: COLORS.border },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: COLORS.ink, marginTop: 10, marginBottom: 4 },
  success: { flex: 1, alignItems: "center", padding: 24, paddingTop: 40 },
  successIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  kicker: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark, textTransform: "uppercase", letterSpacing: 0.8 },
  successTitle: { fontSize: 22, fontWeight: "800", color: COLORS.ink, marginTop: 4, marginBottom: 6, textAlign: "center" },
  doneRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
});
