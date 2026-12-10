import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown, LinearTransition } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import Avatar from "../components/Avatar";
import Flag from "../components/Flag";
import { abbrOf } from "../components/PositionField";
import ScreenHeader from "../components/ScreenHeader";
import { POSITIONS, STAFF_ROLES } from "../data";
import { tc } from "../i18n";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import PressableScale from "../ui/PressableScale";
import { haptic } from "../ui/feedback";
import { track } from "../analytics";

type Props = {
  onOpenUser: (u: api.SearchUser) => void;
  onBack: () => void;
  initial?: api.MatchQuery | null; // abierto desde "Mi club": arranca con lo que busca el club
};

const STATUS_COLOR = { match: COLORS.primary, partial: "#F59E0B", miss: "#EF4444", unknown: "#9CA3AF" } as const;
const STATUS_ICON = { match: "checkmark-circle", partial: "remove-circle", miss: "close-circle", unknown: "help-circle" } as const;
const LEVELS = [1, 2, 3, 4, 5, 6];
const PLAYER_POS = POSITIONS.filter((p) => p !== "Todas");

// Recruit Match de la web: elegís posición o puesto (lo único obligatorio) y el resto ordena,
// no descarta. Cada perfil trae su Compatibilidad y por qué.
export default function LiveMatchScreen({ onOpenUser, onBack, initial }: Props) {
  const { t } = useTranslation();
  const rm = (k: string, o?: Record<string, unknown>) => t(`rm.${k}`, o);
  const [kind, setKind] = useState<"FOOTBALLER" | "STAFF">(initial?.profileKind ?? "FOOTBALLER");
  const [position, setPosition] = useState(initial?.position ?? "");
  const [more, setMore] = useState(false);
  const [minAge, setMinAge] = useState(initial?.minAge ? String(initial.minAge) : "");
  const [maxAge, setMaxAge] = useState(initial?.maxAge ? String(initial.maxAge) : "");
  const [cit, setCit] = useState(initial?.citizenshipMode ?? "");
  const [level, setLevel] = useState<number | null>(null);
  const [avail, setAvail] = useState(initial?.availabilityType ?? "");
  const [budget, setBudget] = useState(initial?.budgetMax ?? "");
  const [featured, setFeatured] = useState<api.MatchResponse | null>(null);
  const [res, setRes] = useState<api.MatchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setFeatured(null);
    api
      .matchFeatured(kind)
      .then(setFeatured)
      .catch((e: api.ApiError) => (e?.status === 401 || e?.status === 403 ? setLocked(true) : setFeatured({ rows: [], total: 0, locked: true })));
  }, [kind]);

  const query = (offset = 0): api.MatchQuery => ({
    genre: initial?.genre,
    sport: initial?.sport,
    position,
    profileKind: kind,
    minAge: Number(minAge) || undefined,
    maxAge: Number(maxAge) || undefined,
    citizenshipMode: cit || undefined,
    leagueLevel: level ?? undefined,
    availabilityType: avail || undefined,
    budgetMax: budget || undefined,
    offset,
  });
  const search = async (offset = 0) => {
    if (!position) return setError(kind === "STAFF" ? rm("needPuesto") : rm("needPosition"));
    haptic.press();
    setError("");
    setLoading(true);
    try {
      const r = await api.matchSearch(query(offset));
      setRes((cur) => (offset && cur ? { ...r, rows: [...cur.rows, ...r.rows.filter((x) => !cur.rows.some((c) => c.user.id === x.user.id))] } : r));
    } catch (e) {
      const err = e as api.ApiError;
      if (err?.status === 401 || err?.status === 403) setLocked(true);
      else setError(err?.message || t("api.errServer"));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    if (initial?.position) search(0);
  }, []);

  if (locked)
    return (
      <View style={styles.screen}>
        <ScreenHeader title={rm("title")} onBack={onBack} />
        <View style={styles.lockedBox}>
          <View style={styles.lockIcon}>
            <Ionicons name="sparkles" size={28} color={COLORS.white} />
          </View>
          <Text style={styles.lockTitle}>{rm("lockedTitle")}</Text>
          <Text style={styles.lockBody}>{rm("lockedBody")}</Text>
          <Button title={rm("seePlans")} icon="open-outline" onPress={() => (track("plans_web_opened", { from: "scouting" }), 0) || Linking.openURL("https://futbolink.net/manager-subscription")} style={{ alignSelf: "stretch", marginTop: 18 }} />
        </View>
      </View>
    );

  const options = kind === "STAFF" ? STAFF_ROLES : PLAYER_POS;
  const shown = res ?? featured;
  const criteria = [minAge || maxAge, cit, level, avail, budget].filter(Boolean).length;

  return (
    <View style={styles.screen}>
      <ScreenHeader title={rm("title")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={styles.kicker}>{rm("kicker")}</Text>
        <Text style={styles.h1}>{rm("heroHeadline")}</Text>

        <View style={styles.form}>
          <View style={styles.seg}>
            {(["FOOTBALLER", "STAFF"] as const).map((k) => (
              <Pressable
                key={k}
                onPress={() => {
                  haptic.select();
                  setKind(k);
                  setPosition("");
                  setRes(null);
                }}
                style={[styles.segBtn, kind === k && styles.segOn]}
              >
                <Text style={[styles.segText, kind === k && styles.segTextOn]}>{rm(k === "STAFF" ? "staff" : "footballer")}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>
            {kind === "STAFF" ? rm("puestoLabel") : rm("positionLabel")} <Text style={styles.req}>· {rm("required")}</Text>
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
            {options.map((p) => {
              const on = position === p;
              return (
                <Pressable key={p} onPress={() => (haptic.select(), setPosition(on ? "" : p))} style={[styles.chip, on && styles.chipOn]}>
                  {kind === "FOOTBALLER" && <Text style={[styles.abbr, on && styles.chipTextOn]}>{abbrOf(p)}</Text>}
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{tc(p)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable onPress={() => setMore((m) => !m)} style={styles.moreRow}>
            <Ionicons name="options-outline" size={17} color={COLORS.primaryDark} />
            <Text style={styles.moreText}>
              {rm("refine")}
              {criteria ? ` · ${criteria} ${criteria === 1 ? rm("criteriaOne") : rm("criteriaMany")}` : ""}
            </Text>
            <Ionicons name={more ? "chevron-up" : "chevron-down"} size={16} color={COLORS.primaryDark} />
          </Pressable>

          {more && (
            <Animated.View entering={FadeIn}>
              <Text style={styles.label}>{rm("age")}</Text>
              <View style={styles.row2}>
                <TextInput value={minAge} onChangeText={(v) => setMinAge(v.replace(/\D/g, "").slice(0, 2))} keyboardType="number-pad" placeholder={rm("ageFrom")} placeholderTextColor={COLORS.subtle} style={styles.input} />
                <TextInput value={maxAge} onChangeText={(v) => setMaxAge(v.replace(/\D/g, "").slice(0, 2))} keyboardType="number-pad" placeholder={rm("ageTo")} placeholderTextColor={COLORS.subtle} style={styles.input} />
              </View>
              <Text style={styles.hint}>{rm("ageHint")}</Text>

              <Text style={styles.label}>{rm("citizenship")}</Text>
              <View style={styles.wrap}>
                {["", "EU_ONLY", "EU_AND_NON_EU"].map((c) => (
                  <Chip key={c || "none"} on={cit === c} label={c ? rm(`cit${c}`) : rm("noPreference")} onPress={() => setCit(c)} />
                ))}
              </View>

              <Text style={styles.label}>{rm("minLeague")}</Text>
              <View style={styles.wrap}>
                <Chip on={level === null} label={rm("noPreference")} onPress={() => setLevel(null)} />
                {LEVELS.map((n) => (
                  <Chip key={n} on={level === n} label={rm("level", { n })} onPress={() => setLevel(level === n ? null : n)} />
                ))}
              </View>
              <Text style={styles.hint}>
                {rm("levelHint")} · {rm("leagueHint")}
              </Text>

              <Text style={styles.label}>{rm("availability")}</Text>
              <View style={styles.wrap}>
                {["", "IMMEDIATE", "WITHIN_3_MONTHS"].map((a) => (
                  <Chip key={a || "none"} on={avail === a} label={a ? rm(`av${a}`) : rm("noPreference")} onPress={() => setAvail(a)} />
                ))}
              </View>

              <Text style={styles.label}>{rm("budget")}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                <Chip on={!budget} label={rm("noPreference")} onPress={() => setBudget("")} />
                {api.SALARY_RANGES.map((s) => (
                  <Chip key={s.value} on={budget === s.value} label={s.label} onPress={() => setBudget(budget === s.value ? "" : s.value)} />
                ))}
              </ScrollView>
              <Text style={styles.hint}>{rm("budgetHint")}</Text>
            </Animated.View>
          )}

          {!!error && <Text style={styles.error}>{error}</Text>}
          <Button title={loading ? rm("searching") : rm("search")} icon="search" onPress={() => search(0)} loading={loading} style={{ marginTop: 14 }} />
          <Text style={styles.hint}>{rm("noFilterDrops")}</Text>
        </View>

        {shown === null ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} />
        ) : (
          <>
            <Text style={styles.section}>{res ? rm("results", { total: res.total }) : rm("featuredTitle")}</Text>
            {!res && <Text style={styles.hint}>{rm("featuredSubtitle")}</Text>}
            {shown.rows.length === 0 ? (
              <Text style={styles.empty}>{res ? rm("empty") : rm("featuredEmpty")}</Text>
            ) : (
              shown.rows.map((r, i) => <MatchCard key={r.user.id} r={r} i={i} locked={shown.locked} onOpen={() => onOpenUser(r.user)} />)
            )}
            {res && res.rows.length < res.total && (
              <Button title={rm("more")} variant="outline" onPress={() => search(res.rows.length)} loading={loading} style={{ marginTop: 6 }} />
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function MatchCard({ r, i, locked, onOpen }: { r: api.MatchRow; i: number; locked: boolean; onOpen: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const u = r.user;
  const role = u.isPlayer ? u.position : u.puesto;
  const tone = r.score === null ? COLORS.muted : r.score >= 75 ? COLORS.primary : r.score >= 50 ? "#F59E0B" : "#EF4444";
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(i, 8) * 35).duration(240)} layout={LinearTransition} style={styles.card}>
      <PressableScale onPress={onOpen} scaleTo={0.99} style={styles.cardTop}>
        <Avatar name={u.name} uri={u.imgUrl ?? undefined} size={52} />
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {u.name}
            </Text>
            {u.verified && <Ionicons name="checkmark-circle" size={14} color={COLORS.primary} />}
          </View>
          <Text style={styles.meta} numberOfLines={1}>
            {[role ? tc(role) : "", u.age ? t("player.age", { count: u.age }) : ""].filter(Boolean).join(" · ")}
          </Text>
          <View style={styles.metaRow}>
            {!!u.nationality && <Flag country={u.nationality} size={12} />}
            <Text style={styles.meta} numberOfLines={1}>
              {[u.nationality ? tc(u.nationality) : "", r.league].filter(Boolean).join(" · ")}
            </Text>
          </View>
        </View>
        {!locked && r.score !== null && (
          <View style={[styles.score, { borderColor: tone }]}>
            <Text style={[styles.scoreText, { color: tone }]}>{r.score}%</Text>
          </View>
        )}
      </PressableScale>
      {!locked && r.breakdown.length > 0 && (
        <>
          <Pressable onPress={() => setOpen((o) => !o)} style={styles.whyRow}>
            <Text style={styles.why}>{t("rm.why")}</Text>
            <Ionicons name={open ? "chevron-up" : "chevron-down"} size={14} color={COLORS.primaryDark} />
          </Pressable>
          {open &&
            r.breakdown.map((b) => (
              <Animated.View key={b.key} entering={FadeIn} style={styles.bd}>
                <Ionicons name={STATUS_ICON[b.status] ?? "help-circle"} size={16} color={STATUS_COLOR[b.status] ?? COLORS.muted} />
                <Text style={styles.bdText}>{t(`rm.breakdown_${b.key}_${b.status}`, { defaultValue: b.key })}</Text>
              </Animated.View>
            ))}
        </>
      )}
    </Animated.View>
  );
}

function Chip({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={() => (haptic.select(), onPress())} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  kicker: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark, textTransform: "uppercase", letterSpacing: 1 },
  h1: { fontSize: 20, lineHeight: 26, fontWeight: "700", color: COLORS.ink, marginTop: 4, marginBottom: 14 },
  form: { padding: 14, borderRadius: RADIUS.lg, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  seg: { flexDirection: "row", backgroundColor: COLORS.surface, borderRadius: RADIUS.pill, padding: 3 },
  segBtn: { flex: 1, height: 38, borderRadius: RADIUS.pill, alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: COLORS.white, ...SHADOW.card },
  segText: { fontSize: 14, color: COLORS.muted },
  segTextOn: { color: COLORS.ink, fontWeight: "700" },
  label: { fontSize: 14, fontWeight: "700", color: COLORS.ink, marginTop: 16, marginBottom: 8 },
  req: { fontSize: 12, fontWeight: "500", color: COLORS.muted },
  chipsRow: { gap: 8, paddingRight: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, height: 36, paddingHorizontal: 12, borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  chipText: { fontSize: 13, color: COLORS.ink },
  chipTextOn: { color: COLORS.primaryDark, fontWeight: "700" },
  abbr: { fontSize: 11, fontWeight: "700", color: COLORS.muted },
  moreRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 14 },
  moreText: { flex: 1, fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  row2: { flexDirection: "row", gap: 10 },
  input: { flex: 1, minWidth: 0, fontFamily: FONT.regular, height: 46, paddingHorizontal: 14, fontSize: 15, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border },
  hint: { fontSize: 12, color: COLORS.muted, lineHeight: 17, marginTop: 6 },
  error: { fontSize: 13, color: COLORS.danger, marginTop: 10 },
  section: { fontSize: 17, fontWeight: "700", color: COLORS.ink, marginTop: 22 },
  empty: { fontSize: 14, color: COLORS.muted, textAlign: "center", marginTop: 20 },
  card: { padding: 14, marginTop: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontSize: 15, fontWeight: "700", color: COLORS.ink, flexShrink: 1 },
  meta: { fontSize: 12, color: COLORS.muted, marginTop: 2, flexShrink: 1 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  score: { width: 58, height: 58, borderRadius: 29, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  scoreText: { fontSize: 15, fontWeight: "800" },
  whyRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 10 },
  why: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  bd: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  bdText: { flex: 1, fontSize: 13, color: COLORS.ink },
  lockedBox: { alignItems: "center", padding: 28, marginTop: 30 },
  lockIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  lockTitle: { fontSize: 19, fontWeight: "700", color: COLORS.ink, textAlign: "center", marginTop: 16 },
  lockBody: { fontSize: 14, color: COLORS.muted, textAlign: "center", lineHeight: 20, marginTop: 8 },
});
