import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown, LinearTransition } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import Avatar from "../components/Avatar";
import Flag from "../components/Flag";
import ScreenHeader from "../components/ScreenHeader";
import { tc } from "../i18n";
import { COLORS, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import PressableScale from "../ui/PressableScale";
import { haptic } from "../ui/feedback";

type Props = {
  ids: string[];
  onChange: (ids: string[]) => void;
  scout: boolean; // quien recluta: suma la nota de los informes y lo que busca su club
  onOpenPlayer: (id: string) => void;
  onFindPlayers: () => void;
  onOpenMyClub?: () => void;
  onOpenPlans: () => void;
  onBack: () => void;
};

type Dim = { key: string; score: number | null; why: string | null };
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const isGk = (p?: string | null) => /arquer|portier|goalkeeper|guarda|porter/i.test(String(p ?? ""));
const ageOf = (u: any): number | null => {
  if (u?.birthday) {
    const b = new Date(u.birthday);
    if (!Number.isNaN(+b)) return Math.floor((Date.now() - +b) / (365.25 * 24 * 3600 * 1000));
  }
  return typeof u?.age === "number" ? u.age : null;
};
const isEu = (u: any) => /^s[ií]|^yes|^true/i.test(String(u?.pasaporteUe ?? "")) || !!u?.secondNationalityEuPassport;
const salaryRank = (v?: string | null) => api.SALARY_RANGES.findIndex((r) => r.value === v);
const nameOf = (u: any) => `${u?.name ?? ""} ${u?.lastname ?? ""}`.trim();

// Comparar jugadores de la web: hasta 3 (según el plan), un porcentaje por área con el dato real
// que lo explica y el "Índice FutboLink" (promedio de las áreas con datos).
export default function LiveCompareScreen({ ids: allIds, onChange, scout, onOpenPlayer, onFindPlayers, onOpenMyClub, onOpenPlans, onBack }: Props) {
  const { t, i18n } = useTranslation();
  const p = (k: string, o?: Record<string, unknown>) => t(`pro.${k}`, o);
  const lang = i18n.language;
  const num = (v: number, d: number) => v.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
  const [access, setAccess] = useState<api.ScoutAccess | null>(null);
  const [data, setData] = useState<Record<string, api.CompareData | "error">>({});
  const [club, setClub] = useState<{ name: string; needs: api.ClubNeeds } | null>(null);

  useEffect(() => {
    if (!scout) return;
    api.fetchScoutAccess().then(setAccess);
    api
      .fetchMyClubs()
      .then((rows) => {
        const c = rows.find((x) => x.needs?.positions?.length);
        if (c?.needs) setClub({ name: c.name, needs: c.needs });
      })
      .catch(() => undefined);
  }, [scout]);

  const max = access?.limits.compare ?? 3;
  const ids = allIds.slice(-max);
  const cut = allIds.length > ids.length;

  useEffect(() => {
    ids.forEach((id) => {
      if (data[id]) return;
      api
        .fetchCompareData(id, scout)
        .then((d) => setData((cur) => ({ ...cur, [id]: d })))
        .catch(() => setData((cur) => ({ ...cur, [id]: "error" })));
    });
  }, [ids.join(","), scout]);

  const list = ids.map((id) => data[id]).filter((d): d is api.CompareData => !!d && d !== "error");
  const ready = ids.length > 0 && ids.every((id) => data[id]);

  const dimsOf = (d: api.CompareData): Dim[] => {
    const u = d.user;
    const s = d.seasons;
    const sum = (k: keyof api.Season) => s.reduce((a, r) => a + (Number(r[k]) || 0), 0);
    const M = sum("matches");
    const MIN = sum("minutes");
    const dims: Dim[] = [];
    if (isGk(u.primaryPosition)) {
      const cs = sum("cleanSheets");
      const gc = sum("goalsConceded");
      dims.push({ key: "d_cleanSheets", score: M ? clamp(cs / M / 0.5) : null, why: M ? p("why_cleanSheets", { v: Math.round((cs / M) * 100) }) : null });
      dims.push({ key: "d_conceded", score: MIN ? clamp(1 - ((gc / MIN) * 90) / 2.5) : null, why: MIN ? p("why_conceded", { v: num((gc / MIN) * 90, 2) }) : null });
    } else {
      const g = sum("goals");
      const a = sum("assists");
      dims.push({ key: "d_scoring", score: MIN ? clamp(((g / MIN) * 90) / 0.8) : null, why: MIN ? p("why_scoring", { v: num((g / MIN) * 90, 2) }) : null });
      dims.push({ key: "d_creation", score: MIN ? clamp(((a / MIN) * 90) / 0.5) : null, why: MIN ? p("why_creation", { v: num((a / MIN) * 90, 2) }) : null });
    }
    if (M && MIN) {
      const perMatch = MIN / M;
      const startPct = sum("starts") / M;
      dims.push({
        key: "d_continuity",
        score: clamp((perMatch / 90) * 0.6 + startPct * 0.4),
        why: p("why_continuity", { v: Math.round(perMatch), s: Math.round(startPct * 100) }),
      });
    } else dims.push({ key: "d_continuity", score: null, why: null });
    dims.push({ key: "d_experience", score: M ? clamp(M / 60) : null, why: M ? p("why_experience", { v: M }) : null });
    const highlights = !!((u.videoUrls ?? []).find(Boolean) || u.videoUrl);
    const fm = d.matches.length;
    dims.push({
      key: "d_video",
      score: clamp(Math.min(1, fm / 5) * 0.8 + (highlights ? 0.2 : 0)),
      why: p("why_video", { m: fm, h: highlights ? p("why_withHighlights") : "" }),
    });
    if (scout) {
      const avg = d.reportScores.length ? d.reportScores.reduce((a, b) => a + b, 0) / d.reportScores.length : null;
      dims.push({ key: "d_scout", score: avg != null ? clamp((avg - 1) / 4) : null, why: avg != null ? p("why_scout", { v: num(avg, 1) }) : null });
    }
    if (club) {
      const n = club.needs;
      const checks: boolean[] = [];
      checks.push(!!u.primaryPosition && n.positions.includes(u.primaryPosition));
      const age = ageOf(u);
      if (n.minAge || n.maxAge) checks.push(age != null && (!n.minAge || age >= n.minAge) && (!n.maxAge || age <= n.maxAge));
      if (n.citizenshipMode === "EU_ONLY") checks.push(isEu(u));
      if (n.budgetMax) checks.push(!u.expectedSalary || salaryRank(u.expectedSalary) <= salaryRank(n.budgetMax));
      if (n.availabilityType) {
        const type = u.availability?.type;
        const soon = type === "FROM_DATE" && u.availability?.date && Date.parse(u.availability.date) - Date.now() < 90 * 864e5;
        checks.push(type === "IMMEDIATE" || (n.availabilityType === "WITHIN_3_MONTHS" && !!soon));
      }
      const ok = checks.filter(Boolean).length;
      dims.push({ key: "d_fit", score: ok / checks.length, why: p("why_fit", { v: ok, t: checks.length }) });
    }
    return dims;
  };

  const table = useMemo(() => {
    if (!ready || !list.length) return null;
    const byPlayer: Record<string, Dim[]> = Object.fromEntries(list.map((d) => [d.user.id, dimsOf(d)]));
    const keys = [...new Set(list.flatMap((d) => byPlayer[d.user.id].map((x) => x.key)))];
    const best: Record<string, number> = {};
    for (const k of keys) best[k] = Math.max(0, ...list.map((d) => byPlayer[d.user.id].find((x) => x.key === k)?.score ?? 0));
    const index: Record<string, number | null> = Object.fromEntries(
      list.map((d) => {
        const vals = byPlayer[d.user.id].map((x) => x.score).filter((v): v is number => v !== null);
        return [d.user.id, vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) : null];
      }),
    );
    const wins: Record<string, number> = Object.fromEntries(
      list.map((d) => [
        d.user.id,
        keys.filter((k) => {
          const v = byPlayer[d.user.id].find((x) => x.key === k)?.score;
          return v != null && v > 0 && v === best[k] && list.length > 1;
        }).length,
      ]),
    );
    return { byPlayer, keys, best, index, wins };
  }, [ready, list.map((d) => d.user.id).join(","), club, scout, lang]);

  const ranking = table ? [...list].sort((a, b) => (table.index[b.user.id] ?? -1) - (table.index[a.user.id] ?? -1)) : [];
  const leader = ranking[0];
  const tie = !!table && ranking.length > 1 && Math.abs((table.index[ranking[0].user.id] ?? 0) - (table.index[ranking[1].user.id] ?? 0)) < 5;

  const remove = (id: string) => {
    haptic.tap();
    onChange(allIds.filter((x) => x !== id));
  };

  const league = (u: any) => {
    const tr = (Array.isArray(u.trayectorias) ? u.trayectorias : []).map((x: any) => {
      try {
        return typeof x === "string" ? JSON.parse(x) : x;
      } catch {
        return null;
      }
    }).filter(Boolean);
    const cur = tr.find((x: any) => !x?.fechaFinalizacion) ?? tr[0];
    return [cur?.liga, cur?.club].filter(Boolean).join(" · ") || u.currentLeagueCountry || "—";
  };
  const basics: { label: string; value: (d: api.CompareData) => string }[] = [
    { label: p("age"), value: (d) => String(ageOf(d.user) ?? "—") },
    { label: p("position"), value: (d) => (d.user.primaryPosition ? tc(d.user.primaryPosition) : "—") },
    { label: p("nationality"), value: (d) => (d.user.nationality ? tc(d.user.nationality) : "—") },
    { label: p("euPassport"), value: (d) => (isEu(d.user) ? p("yes") : p("no")) },
    { label: p("height"), value: (d) => (d.user.height ? `${d.user.height} cm` : "—") },
    { label: p("currentLeague"), value: (d) => league(d.user) },
    {
      label: p("availability"),
      value: (d) => (d.user.availability?.type ? `${t(`sct.av_${d.user.availability.type}`)}${d.user.availability.date ? ` ${d.user.availability.date}` : ""}` : "—"),
    },
    { label: p("salary"), value: (d) => (d.user.expectedSalary ? (api.SALARY_RANGES.find((r) => r.value === d.user.expectedSalary)?.label ?? d.user.expectedSalary) : "—") },
  ];

  return (
    <View style={styles.screen}>
      <ScreenHeader title={p("compareTitle")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.sub}>{p("compareSub")}</Text>
        {cut && access && !access.paid && (
          <Pressable onPress={onOpenPlans} style={styles.limitBox}>
            <Ionicons name="lock-closed" size={16} color="#92400E" />
            <Text style={styles.limitText}>
              {t("sct.lim_compare", { max })} <Text style={styles.link}>{t("sct.seePlansShort")} →</Text>
            </Text>
          </Pressable>
        )}

        {ids.length === 0 ? (
          <Animated.View entering={FadeIn} style={[styles.card, styles.center]}>
            <View style={styles.emptyIcon}>
              <Ionicons name="git-compare-outline" size={28} color={COLORS.primaryDark} />
            </View>
            <Text style={[styles.muted, { textAlign: "center", marginTop: 12 }]}>{p("compareEmpty")}</Text>
            <Button title={p("findPlayers")} icon="search" size="md" onPress={onFindPlayers} style={{ marginTop: 14 }} />
          </Animated.View>
        ) : !table ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* Jugadores e índice */}
            <Animated.View entering={FadeInDown} style={styles.hero}>
              <Text style={styles.heroKicker}>{p("indexTitle")}</Text>
              <View style={styles.heroRow}>
                {list.map((d) => {
                  const id = d.user.id;
                  const isLeader = !tie && list.length > 1 && leader?.user.id === id;
                  return (
                    <Animated.View key={id} layout={LinearTransition} style={[styles.col, isLeader && styles.colLeader]}>
                      <Pressable onPress={() => remove(id)} hitSlop={8} style={styles.x}>
                        <Ionicons name="close" size={16} color={isLeader ? COLORS.subtle : "rgba(255,255,255,0.75)"} />
                      </Pressable>
                      {isLeader && <Ionicons name="trophy" size={16} color="#F59E0B" style={{ marginBottom: 2 }} />}
                      <Pressable onPress={() => onOpenPlayer(id)} style={styles.center}>
                        <Avatar name={nameOf(d.user)} uri={d.user.imgUrl ?? undefined} size={48} />
                        <Text style={[styles.colName, isLeader && { color: COLORS.ink }]} numberOfLines={2}>
                          {nameOf(d.user)}
                        </Text>
                      </Pressable>
                      <Text style={[styles.colMeta, isLeader && { color: COLORS.muted }]} numberOfLines={1}>
                        {[d.user.primaryPosition ? tc(d.user.primaryPosition) : "", ageOf(d.user) ?? ""].filter(Boolean).join(" · ")}
                      </Text>
                      <Text style={[styles.colIndex, isLeader && { color: COLORS.primaryDark }]}>{table.index[id] ?? "—"}</Text>
                      <Text style={[styles.colOf, isLeader && { color: COLORS.subtle }]}>/ 100</Text>
                      {list.length > 1 && (
                        <Text style={[styles.colWins, isLeader && { color: COLORS.primaryDark }]} numberOfLines={2}>
                          {p("bestIn", { n: table.wins[id], total: table.keys.length })}
                        </Text>
                      )}
                    </Animated.View>
                  );
                })}
              </View>
              {list.length > 1 && leader && (
                <Text style={styles.verdict}>{tie ? p("tieLine") : p("verdictLine", { name: nameOf(leader.user), pct: table.index[leader.user.id] ?? 0 })}</Text>
              )}
              <Text style={styles.heroHint}>{p("indexHint")}</Text>
            </Animated.View>

            {scout && (
              <Text style={styles.fit}>
                {club ? (
                  p("fitWith", { club: club.name })
                ) : (
                  <>
                    {p("setNeeds")}{" "}
                    {onOpenMyClub && (
                      <Text style={styles.link} onPress={onOpenMyClub}>
                        {p("clubTitle")} →
                      </Text>
                    )}
                  </>
                )}
              </Text>
            )}

            {/* Áreas con porcentaje y porqué */}
            {table.keys.map((k, i) => (
              <Animated.View key={k} entering={FadeInDown.delay(Math.min(i, 6) * 50)} style={styles.card}>
                <Text style={styles.cardTitle}>{p(k)}</Text>
                {list.map((d) => {
                  const id = d.user.id;
                  const dim = table.byPlayer[id].find((x) => x.key === k);
                  const pct = dim?.score != null ? Math.round(dim.score * 100) : null;
                  const lead = dim?.score != null && dim.score > 0 && dim.score === table.best[k] && list.length > 1;
                  const rel = dim?.score != null && table.best[k] > 0 ? Math.round((dim.score / table.best[k]) * 100) : null;
                  return (
                    <View key={id} style={styles.dimRow}>
                      <Avatar name={nameOf(d.user)} uri={d.user.imgUrl ?? undefined} size={30} />
                      <View style={styles.flex}>
                        <View style={styles.dimTop}>
                          <Text style={styles.dimName} numberOfLines={1}>
                            {nameOf(d.user)}
                          </Text>
                          <Text style={[styles.dimPct, lead && { color: COLORS.primaryDark }]}>{pct == null ? "—" : `${pct}%`}</Text>
                        </View>
                        <View style={styles.track}>
                          {pct != null && <View style={[styles.fill, { width: `${Math.max(3, pct)}%`, backgroundColor: lead ? COLORS.primary : "#86EFAC" }]} />}
                        </View>
                        <Text style={styles.why}>
                          {dim?.why ?? p("noData")}
                          {lead ? (
                            <Text style={styles.whyLead}> · {p("leader")}</Text>
                          ) : rel != null && list.length > 1 ? (
                            <Text> · {p("ofBest", { pct: rel })}</Text>
                          ) : null}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </Animated.View>
            ))}

            {/* Datos del jugador */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{p("basics")}</Text>
              <View style={styles.tRow}>
                <View style={styles.tLabelCell} />
                {list.map((d) => (
                  <View key={d.user.id} style={styles.tCell}>
                    <Avatar name={nameOf(d.user)} uri={d.user.imgUrl ?? undefined} size={28} />
                  </View>
                ))}
              </View>
              {basics.map((r, i) => (
                <View key={r.label} style={[styles.tRow, i % 2 === 0 && styles.tRowAlt]}>
                  <Text style={styles.tLabel}>{r.label}</Text>
                  {list.map((d) => (
                    <View key={d.user.id} style={styles.tCell}>
                      {r.label === p("nationality") && !!d.user.nationality && <Flag country={d.user.nationality} size={12} />}
                      <Text style={styles.tValue}>{r.value(d)}</Text>
                    </View>
                  ))}
                </View>
              ))}
              <View style={styles.tRow}>
                <Text style={styles.tLabel}>{p("matchesTitle")}</Text>
                {list.map((d) => (
                  <View key={d.user.id} style={styles.tCell}>
                    {d.matches.length ? (
                      <PressableScale onPress={() => Linking.openURL(d.matches[0].videoUrl).catch(() => undefined)} style={styles.play}>
                        <Ionicons name="play" size={12} color={COLORS.white} />
                        <Text style={styles.playText}>{d.matches.length}</Text>
                      </PressableScale>
                    ) : (
                      <Text style={styles.tValue}>—</Text>
                    )}
                  </View>
                ))}
              </View>
            </View>

            <Text style={styles.small}>{p("disclaimer")}</Text>
            {list.length < max && (
              <Pressable onPress={onFindPlayers} style={styles.addRow}>
                <Ionicons name="add-circle-outline" size={20} color={COLORS.primaryDark} />
                <Text style={[styles.link, styles.flex]}>{p("addPlayerHint")}</Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  center: { alignItems: "center" },
  content: { padding: 16, paddingBottom: 40 },
  sub: { fontSize: 14, color: COLORS.muted, lineHeight: 20, marginBottom: 14 },
  muted: { fontSize: 14, color: COLORS.muted, lineHeight: 20 },
  small: { fontSize: 12, color: COLORS.muted, lineHeight: 17, marginTop: 4 },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  limitBox: { flexDirection: "row", gap: 8, padding: 12, marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: "#FFFBEB", borderWidth: 1, borderColor: "#FCD34D" },
  limitText: { flex: 1, fontSize: 13, color: "#92400E", lineHeight: 19 },
  emptyIcon: { width: 60, height: 60, borderRadius: 18, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  card: { padding: 14, marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  cardTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink, marginBottom: 10 },
  hero: { padding: 14, marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.brand },
  heroKicker: { fontSize: 12, fontWeight: "700", color: "rgba(255,255,255,0.85)", textTransform: "uppercase", letterSpacing: 0.8 },
  heroRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  col: { flex: 1, minWidth: 0, alignItems: "center", paddingVertical: 12, paddingHorizontal: 6, borderRadius: RADIUS.md, backgroundColor: "rgba(255,255,255,0.12)" },
  colLeader: { backgroundColor: COLORS.white },
  x: { position: "absolute", top: 4, right: 4, padding: 4, zIndex: 2 },
  colName: { fontSize: 13, fontWeight: "700", color: COLORS.white, textAlign: "center", marginTop: 6 },
  colMeta: { fontSize: 11, color: "rgba(255,255,255,0.75)", marginTop: 2, textAlign: "center" },
  colIndex: { fontSize: 30, fontWeight: "800", color: COLORS.white, marginTop: 6 },
  colOf: { fontSize: 10, fontWeight: "700", color: "rgba(255,255,255,0.6)" },
  colWins: { fontSize: 11, color: "rgba(255,255,255,0.85)", marginTop: 4, textAlign: "center" },
  verdict: { fontSize: 14, fontWeight: "600", color: COLORS.white, marginTop: 12 },
  heroHint: { fontSize: 11, color: "rgba(255,255,255,0.7)", marginTop: 6 },
  fit: { fontSize: 13, color: COLORS.muted, marginBottom: 12, lineHeight: 19 },
  dimRow: { flexDirection: "row", gap: 10, paddingVertical: 8 },
  dimTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  dimName: { flex: 1, fontSize: 14, fontWeight: "600", color: COLORS.ink },
  dimPct: { fontSize: 14, fontWeight: "800", color: COLORS.ink },
  track: { height: 7, borderRadius: 4, backgroundColor: COLORS.divider, marginTop: 6, overflow: "hidden" },
  fill: { height: 7, borderRadius: 4 },
  why: { fontSize: 12, color: COLORS.muted, marginTop: 5, lineHeight: 17 },
  whyLead: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark },
  tRow: { flexDirection: "row", alignItems: "center", paddingVertical: 9, paddingHorizontal: 4 },
  tRowAlt: { backgroundColor: "#F8FBF7", borderRadius: 6 },
  tLabelCell: { width: 96 },
  tLabel: { width: 96, fontSize: 12, fontWeight: "600", color: COLORS.muted },
  tCell: { flex: 1, minWidth: 0, alignItems: "center", gap: 3 },
  tValue: { fontSize: 12, color: COLORS.ink, textAlign: "center" },
  play: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, height: 26, borderRadius: 13, backgroundColor: COLORS.primary },
  playText: { fontSize: 12, fontWeight: "700", color: COLORS.white },
  addRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14, padding: 12, borderRadius: RADIUS.md, borderWidth: 1, borderStyle: "dashed", borderColor: COLORS.primaryBorder },
});
