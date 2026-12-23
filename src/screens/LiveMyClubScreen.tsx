import { Ionicons } from "@expo/vector-icons";
import { ReactNode, useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInLeft, FadeInRight, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import AvatarImg from "../components/Avatar";
import Text from "../components/AppText";
import Crest from "../components/Crest";
import Flag from "../components/Flag";
import ScreenHeader from "../components/ScreenHeader";
import { POSITIONS } from "../data";
import { tc } from "../i18n";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import CountryField from "../ui/CountryField";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";


const PLAYER_POSITIONS = POSITIONS.filter((p) => p !== "Todas");
const AGE_PRESETS = [
  { key: "ageAny", min: null, max: null },
  { key: "ageU21", min: null, max: 21 },
  { key: "age21_25", min: 21, max: 25 },
  { key: "age26_30", min: 26, max: 30 },
  { key: "age30p", min: 30, max: null },
] as const;
const STEPS = 6;

type Props = {
  onOpenUser: (u: api.SearchUser) => void;
  onOpenMatch: (q: api.MatchQuery) => void; // "Ver más": Recruit Match con lo que busca el club
  onOpenPage: (pageId: string) => void;
  onOpenPlans: () => void;
  onCreatePage: () => void;
  onBack: () => void;
  onEditingChange?: (open: boolean) => void;
};

// "Mi club" de la web (/mi-club): lo que busca el club, de a una pregunta por pantalla. Queda en la
// página pública del club y sirve de búsqueda: te sugiere los jugadores que encajan (Recruit Match).
export default function LiveMyClubScreen({ onOpenUser, onOpenMatch, onOpenPage, onOpenPlans, onCreatePage, onBack, onEditingChange }: Props) {
  const { t, i18n } = useTranslation();
  const p = (k: string, o?: Record<string, unknown>) => t(`pro.${k}`, o);
  const insets = useSafeAreaInsets();
  const [clubs, setClubs] = useState<api.MyClubRow[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [pageId, setPageId] = useState("");
  const [form, setForm] = useState<api.ClubNeeds>(api.EMPTY_CLUB_NEEDS);
  const [editing, setEditing] = useState(false);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [suggest, setSuggest] = useState<Record<string, api.MatchResponse | null>>({});
  const [planNeeded, setPlanNeeded] = useState(false);
  const [pendingName, setPendingName] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoadError(false);
    api
      .fetchMyClubs()
      .then((rows) => {
        setClubs(rows);
        setPageId((cur) => (rows.some((c) => c.id === cur) ? cur : (rows[0]?.id ?? "")));
      })
      .catch(() => {
        setClubs([]);
        setLoadError(true);
      });
  }, []);
  useEffect(load, [load]);

  const club = clubs?.find((c) => c.id === pageId) ?? null;

  const loadSuggestions = useCallback(async (n: api.ClubNeeds) => {
    if (!n.positions.length) return setSuggest({});
    setPlanNeeded(false);
    setSuggest(Object.fromEntries(n.positions.map((x) => [x, null])));
    for (const pos of n.positions) {
      try {
        const r = await api.matchSearch(api.needsToMatch(n, pos));
        setSuggest((s) => ({ ...s, [pos]: r }));
      } catch (e) {
        const st = (e as api.ApiError)?.status;
        if (st === 401 || st === 403) {
          setPlanNeeded(true);
          setSuggest({});
          return;
        }
        setSuggest((s) => ({ ...s, [pos]: { rows: [], total: 0, locked: false, offset: 0, criteria: null } }));
      }
    }
  }, []);

  useEffect(() => {
    if (!club) return;
    const n = club.needs ? { ...api.EMPTY_CLUB_NEEDS, ...club.needs } : { ...api.EMPTY_CLUB_NEEDS, season: api.currentSeason() };
    setForm(n);
    setEditing(!club.needs);
    setStep(0);
    setError("");
    if (club.needs) loadSuggestions(n);
    else setSuggest({});
  }, [club?.id, club?.needs, loadSuggestions]);

  useEffect(() => {
    onEditingChange?.(editing);
  }, [editing]);
  useEffect(() => () => onEditingChange?.(false), []);

  const set = <K extends keyof api.ClubNeeds>(k: K, v: api.ClubNeeds[K]) => setForm((f) => ({ ...f, [k]: v }));
  const goStep = (i: number, d: 1 | -1 = 1) => {
    setDir(d);
    setStep(i);
  };

  const save = async () => {
    if (!club) return;
    setSaving(true);
    setError("");
    try {
      const saved = await api.saveClubNeeds(club.id, form);
      feedback.success();
      setClubs((cs) => (cs ?? []).map((c) => (c.id === club.id ? { ...c, needs: saved, needsUpdatedAt: saved.updatedAt ?? new Date().toISOString() } : c)));
      setEditing(false);
    } catch (e) {
      haptic.warning();
      setError((e as Error)?.message && !/^HTTP|NEEDS_/.test((e as Error).message) ? (e as Error).message : t("orgw.saveError"));
    } finally {
      setSaving(false);
    }
  };

  const clear = () => {
    if (!club) return;
    const run = async () => {
      try {
        await api.clearClubNeeds(club.id);
        haptic.success();
        setClubs((cs) => (cs ?? []).map((c) => (c.id === club.id ? { ...c, needs: null, needsUpdatedAt: null } : c)));
      } catch {
        haptic.warning();
      }
    };
    if (Platform.OS === "web") {
      if (globalThis.confirm?.(p("confirmClear"))) run();
      return;
    }
    Alert.alert(p("confirmClear"), undefined, [
      { text: t("common.cancel"), style: "cancel" },
      { text: p("clearSearch"), style: "destructive", onPress: run },
    ]);
  };

  const ageKey = (n: api.ClubNeeds) => AGE_PRESETS.find((a) => a.min === n.minAge && a.max === n.maxAge)?.key ?? "ageAny";
  const budgetLabel = (v: string | null) => (v ? (api.SALARY_RANGES.find((r) => r.value === v)?.label ?? v) : p("budgetAny"));

  // ------------------------------------------------------------ cargando / sin club
  if (clubs === null) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title={p("clubTitle")} onBack={onBack} />
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
      </View>
    );
  }
  if (!clubs.length) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title={p("clubTitle")} onBack={onBack} />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {loadError ? (
            <View style={styles.center}>
              <Text style={styles.muted}>{t("orgw.loadError")}</Text>
              <Button title={t("orgw.retry")} variant="outline" size="md" onPress={load} style={{ marginTop: 12 }} />
            </View>
          ) : pendingName ? (
            <Animated.View entering={FadeIn.duration(180)} style={[styles.card, styles.center]}>
              <View style={styles.bigIcon}>
                <Ionicons name="time-outline" size={28} color={COLORS.primaryDark} />
              </View>
              <Text style={styles.cardTitle}>
                {t("club.pendingTitle")}: {pendingName}
              </Text>
              <Text style={[styles.muted, { textAlign: "center", marginTop: 6 }]}>{t("club.pendingText")}</Text>
              <Button title={p("noClubsCta")} variant="ghost" onPress={() => setPendingName(null)} style={{ marginTop: 8 }} />
            </Animated.View>
          ) : (
            <ClubLink
              onDone={(linked, name) => {
                if (linked) {
                  setClubs(null);
                  load();
                } else setPendingName(name || "…");
              }}
              onCreatePage={onCreatePage}
            />
          )}
        </ScrollView>
      </View>
    );
  }

  // ------------------------------------------------------------ preguntas (una por pantalla)
  if (editing && club) {
    const canNext = step !== 0 || form.positions.length > 0;
    const last = step === STEPS - 1;
    const Option = ({ on, onPress, children }: { on: boolean; onPress: () => void; children: ReactNode }) => (
      <PressableScale scaleTo={0.98} onPress={() => (haptic.select(), onPress())} style={[styles.option, on && styles.optionOn]}>
        <Text style={[styles.optionText, on && styles.optionTextOn]}>{children}</Text>
        <View style={[styles.tick, on && styles.tickOn]}>{on && <Ionicons name="checkmark" size={14} color={COLORS.white} />}</View>
      </PressableScale>
    );
    let body: ReactNode = null;
    switch (step) {
      case 0:
        body = (
          <View style={styles.chips}>
            {PLAYER_POSITIONS.map((pos) => {
              const on = form.positions.includes(pos);
              return (
                <PressableScale
                  key={pos}
                  scaleTo={0.95}
                  onPress={() => {
                    haptic.select();
                    set("positions", on ? form.positions.filter((x) => x !== pos) : [...form.positions, pos].slice(0, 8));
                  }}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  {on && <Ionicons name="checkmark" size={15} color={COLORS.primaryDark} />}
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{tc(pos)}</Text>
                </PressableScale>
              );
            })}
          </View>
        );
        break;
      case 1:
        body = (
          <View style={styles.stack}>
            {AGE_PRESETS.map((a) => (
              <Option key={a.key} on={ageKey(form) === a.key} onPress={() => setForm((f) => ({ ...f, minAge: a.min, maxAge: a.max }))}>
                {p(a.key)}
              </Option>
            ))}
          </View>
        );
        break;
      case 2:
        body = (
          <View style={styles.stack}>
            <Option on={form.citizenshipMode === "EU_AND_NON_EU"} onPress={() => set("citizenshipMode", "EU_AND_NON_EU")}>
              {p("euAndNonEu")}
            </Option>
            <Option on={form.citizenshipMode === "EU_ONLY"} onPress={() => set("citizenshipMode", "EU_ONLY")}>
              {p("euOnly")}
            </Option>
          </View>
        );
        break;
      case 3:
        body = (
          <View style={styles.stack}>
            <Option on={!form.budgetMax} onPress={() => set("budgetMax", null)}>
              {p("budgetAny")}
            </Option>
            {api.SALARY_RANGES.map((r) => (
              <Option key={r.value} on={form.budgetMax === r.value} onPress={() => set("budgetMax", r.value)}>
                {r.label}
              </Option>
            ))}
          </View>
        );
        break;
      case 4:
        body = (
          <View style={styles.stack}>
            <Option on={form.availabilityType === "IMMEDIATE"} onPress={() => set("availabilityType", "IMMEDIATE")}>
              {p("availNow")}
            </Option>
            <Option on={form.availabilityType === "WITHIN_3_MONTHS"} onPress={() => set("availabilityType", "WITHIN_3_MONTHS")}>
              {p("avail3m")}
            </Option>
            <Option on={!form.availabilityType} onPress={() => set("availabilityType", null)}>
              {p("availAny")}
            </Option>
          </View>
        );
        break;
      case 5:
        body = (
          <TextInput
            value={form.notes ?? ""}
            onChangeText={(v) => set("notes", v.slice(0, 500))}
            placeholder={p("notesPh")}
            placeholderTextColor={COLORS.subtle}
            multiline
            style={[styles.input, styles.textarea]}
          />
        );
        break;
    }
    return (
      <View style={styles.screen}>
        <View style={styles.wizHeader}>
          <PressableScale
            onPress={() => (step > 0 ? goStep(step - 1, -1) : club.needs ? setEditing(false) : onBack())}
            style={styles.round}
            scaleTo={0.9}
          >
            <Ionicons name="chevron-back" size={22} color={COLORS.ink} />
          </PressableScale>
          <View style={styles.track}>
            <Animated.View layout={LinearTransition} style={[styles.fill, { width: `${((step + 1) / STEPS) * 100}%` }]} />
          </View>
          <PressableScale onPress={() => (club.needs ? setEditing(false) : onBack())} style={styles.round} scaleTo={0.9}>
            <Ionicons name="close" size={22} color={COLORS.ink} />
          </PressableScale>
        </View>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={styles.stepContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Animated.View key={step} entering={dir === 1 ? FadeInRight.duration(260) : FadeInLeft.duration(260)}>
              <View style={styles.clubTag}>
                <Crest name={club.name} logo={club.logoUrl} size={22} />
                <Text style={styles.clubTagText} numberOfLines={1}>
                  {club.name}
                </Text>
              </View>
              <Text style={styles.stepOf}>
                {p("stepOf", { n: step + 1, total: STEPS })}
                {last ? ` · ${p("optional")}` : ""}
              </Text>
              <Text style={styles.h1}>{p(`q${step + 1}`)}</Text>
              {step === 0 && <Text style={styles.desc}>{p("q1Hint")}</Text>}
              {body}
              {!!error && (
                <Animated.View entering={FadeIn} style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
                  <Text style={styles.errorText}>{error}</Text>
                </Animated.View>
              )}
            </Animated.View>
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <Button
              title={last ? (club.needs ? p("update") : p("publish")) : p("next")}
              icon={last ? "checkmark" : undefined}
              disabled={!canNext}
              loading={last && saving}
              onPress={() => (haptic.tap(), last ? save() : goStep(step + 1))}
              style={styles.flex}
            />
          </View>
        </KeyboardAvoidingView>
      </View>
    );
  }

  // ------------------------------------------------------------ resumen + jugadores que encajan
  const n = club?.needs;
  const facts = n
    ? [
        { k: p("ageRange"), v: p(ageKey(n)) },
        { k: p("nationalityRule"), v: n.citizenshipMode === "EU_ONLY" ? p("euOnly") : p("euAndNonEu") },
        { k: p("budget"), v: budgetLabel(n.budgetMax) },
        { k: p("when"), v: n.availabilityType === "IMMEDIATE" ? p("availNow") : n.availabilityType === "WITHIN_3_MONTHS" ? p("avail3m") : p("availAny") },
      ]
    : [];
  const updated = club?.needsUpdatedAt ? new Date(club.needsUpdatedAt).toLocaleDateString(i18n.language, { day: "numeric", month: "short", year: "numeric" }) : "";

  return (
    <View style={styles.screen}>
      <ScreenHeader title={p("clubTitle")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.sub}>{p("clubSub")}</Text>

        {clubs.length > 1 && (
          <View style={{ marginBottom: 14 }}>
            <Text style={styles.kicker}>{p("chooseClub")}</Text>
            <View style={styles.stack}>
              {clubs.map((c) => {
                const on = c.id === pageId;
                return (
                  <PressableScale key={c.id} scaleTo={0.98} onPress={() => (haptic.select(), setPageId(c.id))} style={[styles.option, on && styles.optionOn]}>
                    <Crest name={c.name} logo={c.logoUrl} size={30} />
                    <View style={styles.flex}>
                      <Text style={[styles.optionText, on && styles.optionTextOn]} numberOfLines={1}>
                        {c.name}
                      </Text>
                      <Text style={styles.small}>{c.owner ? p("youManage") : p("currentClub")}</Text>
                    </View>
                  </PressableScale>
                );
              })}
            </View>
          </View>
        )}

        {club && n && (
          <Animated.View entering={FadeIn.duration(180)} style={styles.summary}>
            <View style={styles.summaryTop}>
              <Crest name={club.name} logo={club.logoUrl} size={44} />
              <View style={styles.flex}>
                <Text style={styles.summaryTitle}>{p("summaryTitle", { club: club.name })}</Text>
                <Text style={styles.small}>
                  {n.season || api.currentSeason()} · {p("publicAt")}
                </Text>
              </View>
            </View>
            <View style={[styles.chips, { marginTop: 14 }]}>
              {n.positions.map((pos) => (
                <View key={pos} style={styles.posPill}>
                  <Text style={styles.posPillText}>{tc(pos)}</Text>
                </View>
              ))}
            </View>
            <View style={styles.facts}>
              {facts.map((f) => (
                <View key={f.k} style={styles.fact}>
                  <Text style={styles.factK}>{f.k}</Text>
                  <Text style={styles.factV}>{f.v}</Text>
                </View>
              ))}
            </View>
            {!!n.notes && <Text style={styles.notes}>"{n.notes}"</Text>}
            {!!updated && <Text style={[styles.small, { marginTop: 10 }]}>{p("updatedOn", { date: updated })}</Text>}
            <Button title={p("editSearch")} icon="create-outline" size="md" onPress={() => (setStep(0), setEditing(true))} style={{ marginTop: 16 }} />
            <Button title={p("seePage")} icon="open-outline" size="md" variant="outline" onPress={() => onOpenPage(club.id)} style={{ marginTop: 8 }} />
            <Pressable onPress={clear} hitSlop={6} style={{ alignSelf: "center", marginTop: 12 }}>
              <Text style={[styles.link, { color: COLORS.danger }]}>{p("clearSearch")}</Text>
            </Pressable>
          </Animated.View>
        )}

        {n && (
          <>
            <Text style={styles.section}>{p("suggested")}</Text>
            <Text style={styles.sub}>{p("suggestedSub")}</Text>
            {planNeeded ? (
              <View style={[styles.card, styles.center]}>
                <Ionicons name="lock-closed-outline" size={26} color={COLORS.muted} />
                <Text style={[styles.muted, { textAlign: "center", marginTop: 8 }]}>{p("planNeeded")}</Text>
                <Button title={p("seePlans")} size="md" onPress={onOpenPlans} style={{ marginTop: 12 }} />
              </View>
            ) : (
              n.positions.map((pos, i) => {
                const r = suggest[pos];
                return (
                  <Animated.View key={pos} entering={FadeIn.duration(180)} style={styles.card}>
                    <View style={styles.posHead}>
                      <Text style={styles.posTitle}>{tc(pos)}</Text>
                      {r && r.total > 0 && (
                        <Pressable onPress={() => (haptic.tap(), onOpenMatch(api.needsToMatch(n, pos, 20)))} hitSlop={6}>
                          <Text style={styles.link}>
                            {p("seeMore")} ({r.total}) →
                          </Text>
                        </Pressable>
                      )}
                    </View>
                    {r === null || r === undefined ? (
                      <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 12 }} />
                    ) : r.rows.length === 0 ? (
                      <Text style={styles.small}>{p("noSuggestions")}</Text>
                    ) : (
                      r.rows.slice(0, 3).map((row) => (
                        <PressableScale key={row.user.id} scaleTo={0.98} onPress={() => onOpenUser(row.user)} style={styles.playerRow}>
                          <AvatarImg name={row.user.name} uri={row.user.imgUrl ?? undefined} size={42} />
                          <View style={styles.flex}>
                            <Text style={styles.playerName} numberOfLines={1}>
                              {row.user.name}
                            </Text>
                            <View style={styles.metaRow}>
                              {!!row.user.nationality && <Flag country={row.user.nationality} size={12} />}
                              <Text style={styles.small} numberOfLines={1}>
                                {[row.user.age ? `${row.user.age}` : "", row.user.club || row.league].filter(Boolean).join(" · ")}
                              </Text>
                            </View>
                          </View>
                          {row.score !== null && (
                            <View style={[styles.score, { backgroundColor: row.score >= 70 ? COLORS.primarySoft : COLORS.surface }]}>
                              <Text style={[styles.scoreText, { color: row.score >= 70 ? COLORS.primaryDark : COLORS.ink }]}>{Math.round(row.score)}%</Text>
                            </View>
                          )}
                        </PressableScale>
                      ))
                    )}
                  </Animated.View>
                );
              })
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

// ------------------------------------------------------------ asociarse a su club (como el registro)
function ClubLink({ onDone, onCreatePage }: { onDone: (linked: boolean, name: string) => void; onCreatePage: () => void }) {
  const { t } = useTranslation();
  const [country, setCountry] = useState("");
  const [q, setQ] = useState("");
  const [list, setList] = useState<api.OrgOption[] | null>(null);
  const [clubId, setClubId] = useState("");
  const [manual, setManual] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!country || manual) return;
    let alive = true;
    const id = setTimeout(() => {
      api
        .fetchClubOptions(country, q)
        .then((r) => alive && setList(r))
        .catch(() => alive && setList([]));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [country, q, manual]);

  const canSave = !!country && (manual ? name.trim().length >= 2 : !!clubId);
  const save = async () => {
    setSaving(true);
    setError(false);
    try {
      const linked = await api.setCurrentClub(manual ? { clubName: name.trim(), country } : { clubPageId: clubId });
      feedback.success();
      onDone(linked, manual ? name.trim() : "");
    } catch {
      haptic.warning();
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Animated.View entering={FadeIn}>
      <View style={[styles.bigIcon, { marginBottom: 14 }]}>
        <Ionicons name="shield-outline" size={28} color={COLORS.primaryDark} />
      </View>
      <Text style={styles.h2}>{t("pro.noClubsTitle")}</Text>
      <Text style={[styles.sub, { marginTop: 6 }]}>{t("pro.noClubsText")}</Text>
      <CountryField
        label={t("onb.clubCountryLabel")}
        value={country}
        onChange={(c: string) => {
          setCountry(c);
          setClubId("");
          setQ("");
          setList(null);
        }}
      />
      {!!country && !manual && (
        <Animated.View entering={FadeIn} style={{ marginTop: 14 }}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color={COLORS.muted} />
            <TextInput value={q} onChangeText={setQ} placeholder={t("onb.clubSearchPlaceholder")} placeholderTextColor={COLORS.subtle} style={styles.searchInput} />
          </View>
          <View style={[styles.stack, { marginTop: 10 }]}>
            {list === null ? (
              <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 10 }} />
            ) : list.length === 0 ? (
              <Text style={styles.small}>{t("onb.clubNoResults")}</Text>
            ) : (
              list.slice(0, 30).map((c) => {
                const on = clubId === c.id;
                return (
                  <PressableScale key={c.id} scaleTo={0.98} onPress={() => (haptic.select(), setClubId(c.id))} style={[styles.option, on && styles.optionOn]}>
                    <Crest name={c.name} logo={c.logo} size={30} />
                    <Text style={[styles.optionText, on && styles.optionTextOn]} numberOfLines={1}>
                      {c.name}
                    </Text>
                    {on && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
                  </PressableScale>
                );
              })
            )}
          </View>
          <Pressable onPress={() => (setManual(true), setClubId(""))} hitSlop={6} style={{ marginTop: 14 }}>
            <Text style={styles.link}>{t("onb.clubNotFound")}</Text>
          </Pressable>
        </Animated.View>
      )}
      {!!country && manual && (
        <Animated.View entering={FadeIn} style={{ marginTop: 14 }}>
          <Text style={styles.label}>{t("onb.clubManualLabel")}</Text>
          <TextInput value={name} onChangeText={(v) => setName(v.slice(0, 120))} style={styles.input} placeholderTextColor={COLORS.subtle} />
          <Text style={[styles.small, { marginTop: 6 }]}>{t("onb.clubManualHint")}</Text>
          <Pressable onPress={onCreatePage} hitSlop={6} style={{ marginTop: 14 }}>
            <Text style={styles.link}>{t("club.createPage")} →</Text>
            <Text style={styles.small}>{t("club.createHint")}</Text>
          </Pressable>
          <Pressable onPress={() => setManual(false)} hitSlop={6} style={{ marginTop: 14 }}>
            <Text style={styles.link}>{t("onb.clubBackToList")}</Text>
          </Pressable>
        </Animated.View>
      )}
      {error && <Text style={[styles.errorText, { marginTop: 12 }]}>{t("club.error")}</Text>}
      <Button title={t("common.save", { defaultValue: "Guardar" })} icon="checkmark" disabled={!canSave} loading={saving} onPress={save} style={{ marginTop: 20 }} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  center: { alignItems: "center" },
  sub: { fontSize: 14, color: COLORS.muted, lineHeight: 20, marginBottom: 14 },
  muted: { fontSize: 14, color: COLORS.muted, lineHeight: 20 },
  small: { fontSize: 12, color: COLORS.muted },
  kicker: { fontSize: 12, fontWeight: "700", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 8 },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  h2: { fontSize: 22, fontWeight: "700", color: COLORS.ink },
  label: { fontSize: 14, fontWeight: "500", color: COLORS.muted, marginBottom: 8 },
  card: { padding: 14, marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  cardTitle: { fontSize: 17, fontWeight: "700", color: COLORS.ink, textAlign: "center", marginTop: 12 },
  bigIcon: { width: 56, height: 56, borderRadius: 16, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  stack: { gap: 8 },
  option: { minHeight: 54, paddingHorizontal: 14, paddingVertical: 8, gap: 12, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white, flexDirection: "row", alignItems: "center" },
  optionOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  optionText: { flex: 1, fontSize: 15, fontWeight: "500", color: COLORS.ink },
  optionTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  tickOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 14, height: 42, borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  chipText: { fontSize: 14, color: COLORS.ink },
  chipTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  input: { fontFamily: FONT.regular, minHeight: 52, paddingHorizontal: 16, fontSize: 16, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  textarea: { minHeight: 160, paddingTop: 14, textAlignVertical: "top", lineHeight: 22 },
  searchBox: { height: 46, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 },
  searchInput: { flex: 1, minWidth: 0, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink, padding: 0 },
  wizHeader: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, height: 56 },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.divider, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  stepContent: { padding: 24, paddingTop: 12, paddingBottom: 40 },
  clubTag: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingLeft: 6, paddingRight: 12, paddingVertical: 5, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, marginBottom: 12, maxWidth: "100%" },
  clubTagText: { fontSize: 13, fontWeight: "600", color: COLORS.ink, flexShrink: 1 },
  stepOf: { fontSize: 13, fontWeight: "500", color: COLORS.muted, marginBottom: 6 },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.6, marginBottom: 20, marginTop: 4 },
  desc: { fontSize: 14, color: COLORS.muted, marginTop: -12, marginBottom: 18 },
  errorBox: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16, padding: 12, borderRadius: RADIUS.md, backgroundColor: "#FEF2F2" },
  errorText: { flex: 1, fontSize: 14, color: COLORS.danger, lineHeight: 19 },
  footer: { flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, backgroundColor: COLORS.white },
  summary: { padding: 16, marginBottom: 18, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.primaryBorder, ...SHADOW.card },
  summaryTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  summaryTitle: { fontSize: 18, fontWeight: "700", color: COLORS.ink },
  posPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary },
  posPillText: { fontSize: 13, fontWeight: "600", color: COLORS.white },
  facts: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  fact: { width: "48%", flexGrow: 1, padding: 10, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface },
  factK: { fontSize: 11, color: COLORS.muted, fontWeight: "600" },
  factV: { fontSize: 14, color: COLORS.ink, fontWeight: "600", marginTop: 2 },
  notes: { fontSize: 14, color: COLORS.ink, fontStyle: "italic", marginTop: 12, lineHeight: 20 },
  actions: { flexDirection: "row", gap: 8, marginTop: 16 },
  section: { fontSize: 18, fontWeight: "700", color: COLORS.ink, marginBottom: 4 },
  posHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  posTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  playerRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  playerName: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  score: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: RADIUS.pill },
  scoreText: { fontSize: 13, fontWeight: "700" },
});
