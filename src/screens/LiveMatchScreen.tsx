import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import VerifiedBadge from "../components/VerifiedBadge";
import { ActivityIndicator, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, TextInput, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import Avatar from "../components/Avatar";
import Crest from "../components/Crest";
import Flag from "../components/Flag";
import { abbrOf } from "../components/PositionField";
import ScreenHeader from "../components/ScreenHeader";
import { ClubMark } from "../components/PlayerRow";
import Svg, { Circle } from "react-native-svg";
import { POSITIONS, STAFF_ROLES } from "../data";
import { tc } from "../i18n";
import { OfferDraft } from "../offerDraft";
import { COUNTRIES } from "../playerProfile";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";
import { track } from "../analytics";

type Props = {
  onOpenUser: (u: api.SearchUser) => void;
  onBack: () => void;
  initial?: api.MatchQuery | null; // abierto desde "Mi club": arranca con lo que busca el club
  onPublishOffer?: (seed: Partial<OfferDraft>) => void; // "Publicar esta búsqueda como oferta"
};

// Recruit Match de la web, en versión app: chat con IA que arma los filtros, formulario
// (posición obligatoria, el resto ordena y no descarta), liga mínima por país, nacionalidades,
// filtros según el plan, alerta de la búsqueda y publicarla como oferta.

const STATUS_COLOR = { match: COLORS.primary, partial: "#F59E0B", miss: "#EF4444", unknown: "#9CA3AF" } as const;
const STATUS_ICON = { match: "checkmark-circle", partial: "remove-circle", miss: "close-circle", unknown: "help-circle" } as const;
const PLAYER_POS = POSITIONS.filter((p) => p !== "Todas");
const ALL = "*";
const PAGE = 20;
const MIN_LOADER_MS = 700;
// Filtro → capacidad del plan (igual que recruitFilterGate de la web).
const CAP = { age: "age", nationality: "nationality", citizenship: "pasaporteUe", league: "leagueExperience", availability: "availability", budget: "contract" } as const;
const SAL_ORDER = api.SALARY_RANGES.map((r) => r.value);
const salLabel = (v?: string | null) => api.SALARY_RANGES.find((r) => r.value === v)?.label ?? v ?? "";

type League = { leagueId?: string; leagueCountry?: string; name?: string; division?: string | null; logoUrl?: string | null; leagueLevel?: number };
type Msg = { id: number; role: "user" | "assistant"; content: string; local?: boolean };
type Filters = api.MatchQuery;
const EMPTY: Filters = { position: "", profileKind: "FOOTBALLER", genre: "Masculino", sport: "Fútbol 11" };

// Se guarda la búsqueda mientras la app está abierta: si abrís un perfil y volvés, está todo igual.
let memo: { filters: Filters; league: League; res: api.MatchResponse | null; msgs: Msg[] } | null = null;
export const resetMatchMemo = () => {
  memo = null;
};

const toDdMm = (iso?: string) => {
  const m = String(iso ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
};
const toIso = (v: string) => {
  const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : undefined;
};

export default function LiveMatchScreen({ onOpenUser, onBack, initial, onPublishOffer }: Props) {
  const { t } = useTranslation();
  const rm = (k: string, o?: Record<string, unknown>) => t(`rm.${k}`, o);
  const fromClub = !!initial?.position;
  const start = fromClub ? null : memo;
  const [filters, setFilters] = useState<Filters>(start?.filters ?? { ...EMPTY, ...(initial ?? {}) });
  const [league, setLeague] = useState<League>(start?.league ?? {});
  const [res, setRes] = useState<api.MatchResponse | null>(start?.res ?? null);
  const [msgs, setMsgs] = useState<Msg[]>(start?.msgs ?? []);
  const [featured, setFeatured] = useState<api.MatchResponse | null>(null);
  const [ent, setEnt] = useState<api.RecruitEntitlements | null | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [alert, setAlert] = useState<"idle" | "saving" | "saved">("idle");
  const scroll = useRef<ScrollViewInstance>(null);
  const resultsY = useRef(0);
  const kind = filters.profileKind;

  useEffect(() => {
    memo = { filters, league, res, msgs };
  }, [filters, league, res, msgs]);

  useEffect(() => {
    api.fetchRecruitEntitlements().then((e) => {
      setEnt(e);
      if (e && !e.caps.canSearch) setLocked(true);
    });
  }, []);
  const canUse = useCallback((cap: string) => !ent || ent.caps.allowedFilters.includes(cap), [ent]);

  useEffect(() => {
    setFeatured(null);
    api
      .matchFeatured(kind)
      .then(setFeatured)
      .catch((e: api.ApiError) => (e?.status === 401 || e?.status === 403 ? setLocked(true) : setFeatured({ rows: [], total: 0, locked: true, offset: 0, criteria: null })));
  }, [kind]);

  // Nunca se manda un filtro que el plan no habilita (el servidor igual lo rechaza).
  const strip = useCallback(
    (f: Filters): Filters => {
      const n = { ...f };
      if (!canUse(CAP.age)) n.minAge = n.maxAge = undefined;
      if (!canUse(CAP.nationality)) {
        n.nationalities = undefined;
        if (n.citizenshipMode === "NATIONALITIES") n.citizenshipMode = undefined;
      }
      if (!canUse(CAP.citizenship) && n.citizenshipMode === "EU_ONLY") n.citizenshipMode = undefined;
      if (!canUse(CAP.league)) n.leagueId = n.leagueLevel = n.leagueCountry = undefined;
      if (!canUse(CAP.availability)) n.availabilityType = n.availableBy = undefined;
      if (!canUse(CAP.budget)) n.budgetMin = n.budgetMax = undefined;
      return n;
    },
    [canUse],
  );

  const search = async (f: Filters = filters, offset = 0, source: "AI" | "MANUAL" = "MANUAL") => {
    if (!f.position) return setError(f.profileKind === "STAFF" ? rm("needPuesto") : rm("needPosition"));
    haptic.press();
    setError("");
    setLoading(true);
    const t0 = Date.now();
    const wait = async () => {
      const left = MIN_LOADER_MS - (Date.now() - t0);
      if (offset === 0 && left > 0) await new Promise((r) => setTimeout(r, left));
    };
    try {
      const r = await api.matchSearch({ ...strip(f), offset }, source);
      await wait();
      setRes((cur) => (offset && cur ? { ...r, rows: [...cur.rows, ...r.rows.filter((x) => !cur.rows.some((c) => c.user.id === x.user.id))] } : r));
      if (!offset) {
        setAlert("idle");
        feedback.success();
        // Con la IA no se baja: así se lee su respuesta arriba de los resultados.
        if (source === "MANUAL") setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, resultsY.current - 8), animated: true }), 120);
      }
      track("recruit_match_search", { source, kind: f.profileKind, results: r.total });
    } catch (e) {
      await wait();
      const err = e as api.ApiError;
      if ((err?.status === 401 || err?.status === 403) && !/capab/i.test(err?.message ?? "")) setLocked(true);
      else setError(err?.message || t("api.errServer"));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    if (fromClub) search(filters);
  }, []);

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));
  // Al elegir posición o quitar un criterio se vuelve a buscar solo (sin botón "Buscar").
  const auto = useRef(false);
  useEffect(() => {
    if (!auto.current) return;
    auto.current = false;
    if (filters.position) search(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, league]);
  const pickPosition = (p: string) => {
    haptic.select();
    if (!p) {
      set({ position: "" });
      setRes(null);
      return;
    }
    auto.current = true;
    set({ position: p, offset: 0 });
  };

  // Chips arriba de los resultados: cada criterio se puede quitar de a uno.
  const chips = useMemo(() => {
    const out: { key: string; label: string; clear: () => void }[] = [];
    const f = filters;
    if (f.minAge || f.maxAge) out.push({ key: "age", label: `${rm("age")} ${f.minAge ?? "…"}–${f.maxAge ?? "…"}`, clear: () => set({ minAge: undefined, maxAge: undefined }) });
    if (f.nationalities?.length && !f.nationalities.includes(ALL))
      out.push({
        key: "nat",
        label: f.nationalities.length === 1 ? tc(f.nationalities[0]) : rm("nationalitiesCount", { count: f.nationalities.length }),
        clear: () => set({ nationalities: undefined, citizenshipMode: f.citizenshipMode === "NATIONALITIES" ? undefined : f.citizenshipMode }),
      });
    if (f.citizenshipMode && f.citizenshipMode !== "NATIONALITIES") out.push({ key: "cit", label: rm(`cit${f.citizenshipMode}`), clear: () => set({ citizenshipMode: undefined }) });
    if (f.leagueId || f.leagueLevel)
      out.push({
        key: "league",
        label: rm("fromLeague", { name: league.name || league.division || (f.leagueLevel ? rm("level", { n: f.leagueLevel }) : "") }),
        clear: () => {
          setLeague({});
          set({ leagueId: undefined, leagueLevel: undefined, leagueCountry: undefined });
        },
      });
    if (f.availabilityType) out.push({ key: "av", label: f.availabilityType === "BY_DATE" ? `${rm("avBY_DATE")} ${toDdMm(f.availableBy)}` : rm(`av${f.availabilityType}`), clear: () => set({ availabilityType: undefined, availableBy: undefined }) });
    if (f.budgetMin || f.budgetMax) out.push({ key: "budget", label: `${f.budgetMin ? salLabel(f.budgetMin) : "…"} – ${f.budgetMax ? salLabel(f.budgetMax) : "…"}`, clear: () => set({ budgetMin: undefined, budgetMax: undefined }) });
    return out;
  }, [filters, league, t]);

  // ------------------------------------------------ chat con IA
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const nextId = useRef(msgs.length);
  const append = (...items: Omit<Msg, "id">[]) => setMsgs((m) => [...m, ...items.map((x) => ({ ...x, id: nextId.current++ }))]);
  const sendAi = async () => {
    const message = draft.trim();
    if (!message || thinking || loading) return;
    haptic.tap();
    const history = msgs.filter((m) => !m.local).map(({ role, content }) => ({ role, content }));
    append({ role: "user", content: message });
    setDraft("");
    setThinking(true);
    try {
      // La liga viaja por nombre: la IA no conoce ids y el servidor la vuelve a buscar.
      const { genre: _g, sport: _s, leagueId: _l, offset: _o, limit: _li, ...rest } = filters;
      const current = { ...rest, ...(league.name ? { leagueName: league.name, leagueCountry: league.leagueCountry } : {}) };
      const p = await api.matchParse(message, history, current);
      const next: Filters = { position: "", profileKind: "FOOTBALLER", genre: filters.genre, sport: filters.sport, ...(p.filters as Partial<Filters>), offset: 0 } as Filters;
      const lg: League = p.league ? { ...p.league } : next.leagueLevel ? { leagueLevel: next.leagueLevel, leagueCountry: next.leagueCountry } : {};
      const allowed = strip(next);
      const lockedNames = (
        [
          ["minAge", CAP.age, "age"],
          ["nationalities", CAP.nationality, "nationality"],
          ["citizenshipMode", CAP.citizenship, "citizenship"],
          ["leagueLevel", CAP.league, "minLeague"],
          ["leagueId", CAP.league, "minLeague"],
          ["availabilityType", CAP.availability, "availability"],
          ["budgetMax", CAP.budget, "budget"],
        ] as [keyof Filters, string, string][]
      )
        .filter(([k, cap]) => !canUse(cap) && next[k] !== undefined && allowed[k] === undefined)
        .map(([, , l]) => rm(l));
      append({ role: "assistant", content: p.reply || "👍" }, ...(lockedNames.length ? [{ role: "assistant" as const, content: rm("aiLocked", { filters: [...new Set(lockedNames)].join(", ") }), local: true }] : []));
      // El formulario muestra lo que de verdad se usa (sin los filtros que el plan no incluye).
      setFilters(allowed);
      setLeague(allowed.leagueId || allowed.leagueLevel ? lg : {});
      if (allowed.position) search(allowed, 0, "AI");
    } catch (e) {
      append({ role: "assistant", content: (e as Error)?.message || rm("aiError"), local: true });
    } finally {
      setThinking(false);
    }
  };

  // ------------------------------------------------ alerta y publicar
  const saveAlert = async () => {
    if (!res?.criteria?.position) return;
    if (ent && !ent.caps.canReceiveAlerts) {
      haptic.warning();
      setError(rm("alertsNeedPlan"));
      return;
    }
    setAlert("saving");
    try {
      await api.createAlertFromSearch(res.criteria, res.criteria.profileKind === "STAFF" ? "STAFF" : "PLAYER");
      api.matchEvent("ALERT_SAVED");
      feedback.success();
      setAlert("saved");
    } catch (e) {
      setAlert("idle");
      setError((e as Error)?.message || t("api.errServer"));
    }
  };
  const publish = () => {
    const c = res?.criteria?.position ? (res.criteria as any) : null;
    const position = c?.position ?? filters.position;
    if (!position) return setError(filters.profileKind === "STAFF" ? rm("needPuesto") : rm("needPosition"));
    const staff = (c?.profileKind ?? filters.profileKind) === "STAFF";
    const country = String(c?.leagueCountry ?? filters.leagueCountry ?? league.leagueCountry ?? "").trim();
    const euOnly = c ? c.citizenship?.mode === "EU_ONLY" : filters.citizenshipMode === "EU_ONLY";
    const minAge = c?.minAge ?? filters.minAge;
    const maxAge = c?.maxAge ?? filters.maxAge;
    haptic.tap();
    onPublishOffer?.({
      type: staff ? "staff" : "player",
      position: staff ? position : "",
      positions: staff ? [] : [position],
      country,
      minAge: minAge ? String(minAge) : "",
      maxAge: maxAge ? String(maxAge) : "",
      ...(euOnly ? { euPassport: "Si" as const } : {}),
      genre: filters.genre || "Masculino",
      sport: filters.sport || "Fútbol 11",
    });
  };

  const reset = () => {
    haptic.tap();
    setFilters({ ...EMPTY });
    setLeague({});
    setRes(null);
    setMsgs([]);
    setError("");
  };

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
          <Button title={rm("seePlans")} icon="open-outline" onPress={() => (track("plans_web_opened", { from: "recruit_match" }), Linking.openURL("https://futbolink.net/manager-subscription"))} style={{ alignSelf: "stretch", marginTop: 18 }} />
        </View>
      </View>
    );

  const options = kind === "STAFF" ? STAFF_ROLES : PLAYER_POS;
  const shown = res ?? featured;
  const searchedLocked = res ? res.locked || (ent ? !ent.caps.canSeeCompatibility : false) : true;

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={rm("title")}
        onBack={onBack}
        right={
          <Pressable onPress={() => (haptic.tap(), setHelpOpen(true))} hitSlop={10} style={styles.helpBtn}>
            <Ionicons name="help-circle-outline" size={24} color={COLORS.ink} />
          </Pressable>
        }
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {ent !== undefined && ent && <PlanBanner ent={ent} />}

          {/* ---------- IA: describilo con tus palabras ---------- */}
          <View style={styles.ai}>
            {(msgs.length > 0 || thinking) && (
              <View style={styles.bubbles}>
                {msgs.map((m) => (
                  <Animated.View key={m.id} entering={FadeIn.duration(160)} style={[styles.bubble, m.role === "user" ? styles.bubbleMe : m.local ? styles.bubbleWarn : styles.bubbleAi]}>
                    <Text style={[styles.bubbleText, m.role === "user" && { color: COLORS.white }, m.local && { color: "#92400E" }]}>{m.content}</Text>
                  </Animated.View>
                ))}
                {thinking && (
                  <View style={[styles.bubble, styles.bubbleAi, { flexDirection: "row", gap: 8, alignItems: "center" }]}>
                    <ActivityIndicator size="small" color={COLORS.primary} />
                    <Text style={styles.bubbleText}>{rm("aiThinking")}</Text>
                  </View>
                )}
                <Pressable onPress={() => setMsgs([])} hitSlop={8} style={{ alignSelf: "flex-end" }}>
                  <Text style={styles.link}>{rm("aiReset")}</Text>
                </Pressable>
              </View>
            )}
            <View style={styles.aiInputRow}>
              <Ionicons name="sparkles" size={18} color={COLORS.primary} style={{ marginBottom: 12 }} />
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder={rm("aiPlaceholderShort")}
                placeholderTextColor={COLORS.subtle}
                style={styles.aiInput}
                multiline
                maxLength={1000}
                returnKeyType="send"
                blurOnSubmit
                onSubmitEditing={sendAi}
              />
              <Pressable onPress={sendAi} disabled={!draft.trim() || thinking || loading} style={[styles.send, (!draft.trim() || thinking) && { opacity: 0.35 }]} accessibilityLabel={rm("search")}>
                <Ionicons name="arrow-up" size={18} color={COLORS.white} />
              </Pressable>
            </View>
          </View>

          {/* ---------- Jugadores / Staff ---------- */}
          <View style={styles.seg}>
            {(["FOOTBALLER", "STAFF"] as const).map((k) => (
              <Pressable
                key={k}
                onPress={() => {
                  if (k === kind) return;
                  haptic.select();
                  set({ profileKind: k, position: "" });
                  setRes(null);
                }}
                style={[styles.segBtn, kind === k && styles.segOn]}
              >
                <Text style={[styles.segText, kind === k && styles.segTextOn]}>{rm(k === "STAFF" ? "staff" : "footballer")}</Text>
              </Pressable>
            ))}
          </View>

          {/* ---------- Posición: todas a la vista; al tocar, busca sola ---------- */}
          <Text style={styles.label}>{kind === "STAFF" ? rm("pickPuesto") : rm("pickPosition")}</Text>
          <View style={styles.posGrid}>
            {options.map((p) => {
              const on = filters.position === p;
              return (
                <Pressable key={p} onPress={() => pickPosition(on ? "" : p)} style={[styles.pos, kind === "STAFF" && styles.posWide, on && styles.posOn]} accessibilityState={{ selected: on }} accessibilityLabel={tc(p)}>
                  {kind === "FOOTBALLER" && <Text style={[styles.posAbbr, on && styles.posAbbrOn]}>{abbrOf(p)}</Text>}
                  <Text style={[styles.posText, on && styles.posTextOn]} numberOfLines={2}>
                    {tc(p)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* ---------- Criterios: se quitan al toque; "Más criterios" abre el resto ---------- */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.critWrap} contentContainerStyle={styles.critRow}>
            <Pressable onPress={() => (haptic.tap(), setMoreOpen(true))} style={styles.moreChip}>
              <Ionicons name="options-outline" size={16} color={COLORS.ink} />
              <Text style={styles.moreChipText}>{rm("refineShort")}</Text>
              {chips.length > 0 && (
                <View style={styles.countPill}>
                  <Text style={styles.countText}>{chips.length}</Text>
                </View>
              )}
            </Pressable>
            {chips.map((c) => (
              <Pressable
                key={c.key}
                onPress={() => {
                  haptic.tap();
                  auto.current = true;
                  c.clear();
                }}
                style={styles.activeChip}
                accessibilityLabel={c.label}
              >
                <Text style={styles.activeChipText} numberOfLines={1}>
                  {c.label}
                </Text>
                <Ionicons name="close" size={14} color={COLORS.white} />
              </Pressable>
            ))}
          </ScrollView>
          {!!error && <Text style={styles.error}>{error}</Text>}

          {/* ---------- resultados ---------- */}
          <View onLayout={(e) => (resultsY.current = e.nativeEvent.layout.y)}>
            {loading && !res?.rows.length ? (
              <Calculating />
            ) : shown === null ? (
              <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} />
            ) : (
              <>
                <View style={styles.resHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.section}>{res ? rm("results", { total: res.total }) : rm("featuredTitle")}</Text>
                    {!res && <Text style={styles.hint}>{rm("featuredSubtitle")}</Text>}
                  </View>
                  {res && (
                    <Pressable onPress={reset} hitSlop={8}>
                      <Text style={styles.link}>{rm("clearAll")}</Text>
                    </Pressable>
                  )}
                </View>

                {res?.criteria?.position && (
                  <Animated.View entering={FadeIn.duration(180)} style={styles.alertBox}>
                    <Ionicons name="notifications-outline" size={20} color={COLORS.primaryDark} />
                    <Text style={[styles.body, { flex: 1 }]}>{rm("alertAsk")}</Text>
                    <Pressable onPress={saveAlert} disabled={alert !== "idle"} style={[styles.alertBtn, alert === "saved" && { backgroundColor: COLORS.primarySoft }]}>
                      {alert === "saving" ? (
                        <ActivityIndicator size="small" color={COLORS.white} />
                      ) : (
                        <Text style={[styles.alertBtnText, alert === "saved" && { color: COLORS.primaryDark }]}>{alert === "saved" ? rm("alertSaved") : rm("alertSave")}</Text>
                      )}
                    </Pressable>
                  </Animated.View>
                )}

                {res && ent?.caps.maxResults != null && (
                  <Pressable onPress={() => Linking.openURL("https://futbolink.net/manager-subscription")} style={styles.capNote}>
                    <Text style={styles.capNoteText}>
                      {rm("capNote", { n: ent.caps.maxResults })} <Text style={{ fontWeight: "700", textDecorationLine: "underline" }}>{rm("seePlans")}</Text>
                    </Text>
                  </Pressable>
                )}

                {shown.rows.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Ionicons name="search-outline" size={28} color={COLORS.subtle} />
                    <Text style={styles.empty}>{res ? rm("empty") : rm("featuredEmpty")}</Text>
                    {res && onPublishOffer && <Button title={rm("publishAsOffer")} icon="add" variant="outline" onPress={publish} style={{ marginTop: 12, alignSelf: "stretch" }} />}
                  </View>
                ) : (
                  <View style={styles.list}>
                  {res && searchedLocked && <Text style={[styles.hint, { paddingVertical: 10 }]}>{rm("compatLocked")}</Text>}
                  {shown.rows.map((r, i) => (
                    <MatchCard
                      key={r.user.id}
                      r={r}
                      i={i}
                      locked={searchedLocked}
                      hideWhy={!res}
                      onOpen={() => {
                        api.matchProfileView(r.user.id);
                        onOpenUser(r.user);
                      }}
                    />
                  ))}
                  </View>
                )}
                {res && res.rows.length < res.total && (ent?.caps.maxResults == null || res.rows.length < ent.caps.maxResults) && (
                  <Button title={rm("more")} variant="outline" onPress={() => search(filters, res.rows.length)} loading={loading} style={{ marginTop: 10 }} />
                )}
                {res && res.rows.length > 0 && onPublishOffer && (
                  <Pressable onPress={publish} style={styles.publishCard}>
                    <Ionicons name="megaphone-outline" size={22} color={COLORS.primaryDark} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>{rm("publishBanner")}</Text>
                      <Text style={styles.hint}>{res.total < 5 ? rm("publishFew") : rm("publishMany")}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={COLORS.primaryDark} />
                  </Pressable>
                )}
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <FiltersSheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        filters={filters}
        league={league}
        canUse={canUse}
        onChange={setFilters}
        onLeague={setLeague}
        onApply={() => {
          setMoreOpen(false);
          if (filters.position) search(filters);
        }}
      />
      <HelpSheet open={helpOpen} onClose={() => setHelpOpen(false)} />
    </View>
  );
}

// ------------------------------------------------------------ plan
function PlanBanner({ ent }: { ent: api.RecruitEntitlements }) {
  const { t } = useTranslation();
  const rm = (k: string, o?: Record<string, unknown>) => t(`rm.${k}`, o);
  const c = ent.caps;
  const miss = [
    c.maxResults !== null ? rm("missMore", { n: c.maxResults }) : "",
    !c.canViewContacts ? rm("missContacts") : "",
    !c.canSeeCompatibility ? rm("missCompat") : "",
    !c.canUseShortlist ? rm("missFolders") : "",
    !c.canReceiveAlerts ? rm("missAlerts") : "",
  ].filter(Boolean);
  const free = ent.tier === "FREE";
  const full = miss.length === 0;
  if (full && !free) return null; // con todo incluido no hace falta ocupar lugar
  return (
    <Pressable onPress={() => (track("plans_web_opened", { from: "recruit_match_banner" }), Linking.openURL("https://futbolink.net/manager-subscription"))} style={styles.plan}>
      <Ionicons name={free ? "lock-closed" : "flash"} size={18} color={COLORS.primaryDark} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{!free ? rm("planActive", { tier: ent.tier.charAt(0) + ent.tier.slice(1).toLowerCase() }) : full ? rm("planFull") : rm("planFree")}</Text>
        <Text style={styles.hint} numberOfLines={2}>
          {full ? rm("planFullText") : miss.join(" · ")}
        </Text>
      </View>
      <View style={styles.planBtn}>
        <Text style={styles.planBtnText}>{free ? rm("subscribe") : rm("upgrade")}</Text>
      </View>
    </Pressable>
  );
}

// ------------------------------------------------------------ "calculando"
function Calculating() {
  const { t } = useTranslation();
  const steps = ["calculating", "analyzing", "matching", "almost"];
  const [i, setI] = useState(0);
  const spin = useSharedValue(0);
  useEffect(() => {
    spin.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.linear }), -1);
    const id = setInterval(() => setI((n) => Math.min(n + 1, steps.length - 1)), 550);
    return () => clearInterval(id);
  }, []);
  const ring = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  return (
    <Animated.View entering={FadeIn} style={styles.calc}>
      <View style={styles.calcRingWrap}>
        <Animated.View style={[styles.calcRing, ring]} />
        <Ionicons name="sparkles" size={24} color={COLORS.primary} />
      </View>
      <Animated.Text key={i} entering={FadeIn.duration(180)} style={styles.calcText}>
        {t(`rm.${steps[i]}`)}…
      </Animated.Text>
      <Text style={styles.hint}>{t("rm.searchingHint")}</Text>
    </Animated.View>
  );
}

// ------------------------------------------------------------ tarjeta
// Anillo de compatibilidad alrededor de la foto: se llena según el porcentaje.
function ScoreRing({ score, color, size = 58, children }: { score: number | null; color: string; size?: number; children: React.ReactNode }) {
  const r = (size - 4) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={COLORS.border} strokeWidth={3} fill="none" />
        {score !== null && (
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={3} fill="none" strokeLinecap="round" strokeDasharray={`${(c * score) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        )}
      </Svg>
      {children}
    </View>
  );
}

function MatchCard({ r, i, locked, hideWhy, onOpen }: { r: api.MatchRow; i: number; locked: boolean; hideWhy: boolean; onOpen: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const u = r.user;
  const role = u.isPlayer ? u.position : u.puesto;
  const showScore = !locked && r.score !== null;
  const tone = !showScore ? COLORS.border : r.score! >= 75 ? COLORS.primary : r.score! >= 50 ? "#F59E0B" : "#EF4444";
  const known = r.breakdown.filter((b) => b.status !== "unknown");
  return (
    <View style={[styles.card, i === 0 && { borderTopWidth: 0 }]}>
      <PressableScale onPress={onOpen} scaleTo={0.98} style={styles.cardTop} accessibilityLabel={u.name}>
        <ScoreRing score={showScore ? r.score : null} color={tone}>
          <Avatar name={u.name} uri={u.imgUrl ?? undefined} size={48} />
        </ScoreRing>
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {u.name}
            </Text>
            <VerifiedBadge size={15} userId={u.id} show={u.verified} />
          </View>
          <View style={styles.metaRow}>
            {!!u.nationality && <Flag country={u.nationality} size={13} />}
            <Text style={styles.meta} numberOfLines={1}>
              {[u.age ? t("pr.age", { n: u.age }) : "", role ? tc(role) : ""].filter(Boolean).join(" · ")}
            </Text>
          </View>
          {showScore && (
            <Text style={[styles.scoreLine, { color: tone }]}>{t("rm.compatShort", { n: r.score })}</Text>
          )}
        </View>
        <ClubMark club={u.hasClub ? u.club : ""} logo={r.clubLogo} />
      </PressableScale>
      {!hideWhy && showScore && known.length > 0 && (
        <>
          <Pressable onPress={() => (haptic.tap(), setOpen((o) => !o))} style={styles.whyRow}>
            <View style={styles.dots}>
              {known.map((b) => (
                <View key={b.key} style={[styles.dot, { backgroundColor: STATUS_COLOR[b.status] }]} />
              ))}
            </View>
            <Text style={styles.why}>{open ? t("rm.whyHide") : t("rm.why")}</Text>
            <Ionicons name={open ? "chevron-up" : "chevron-down"} size={14} color={COLORS.primaryDark} />
          </Pressable>
          {open &&
            known.map((b) => (
              <View key={b.key} style={styles.bd}>
                <Ionicons name={STATUS_ICON[b.status] ?? "help-circle"} size={16} color={STATUS_COLOR[b.status] ?? COLORS.muted} />
                <Text style={styles.bdText}>{t(`rm.breakdown_${b.key}_${b.status}`, { defaultValue: b.label ?? b.key })}</Text>
              </View>
            ))}
        </>
      )}
    </View>
  );
}

// ------------------------------------------------------------ más criterios (pantalla completa)
function FiltersSheet({
  open,
  onClose,
  filters: f,
  league,
  canUse,
  onChange,
  onLeague,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  filters: Filters;
  league: League;
  canUse: (cap: string) => boolean;
  onChange: (f: Filters) => void;
  onLeague: (l: League) => void;
  onApply: () => void;
}) {
  const { t } = useTranslation();
  const rm = (k: string, o?: Record<string, unknown>) => t(`rm.${k}`, o);
  const insets = useSafeAreaInsets();
  const [natOpen, setNatOpen] = useState(false);
  const [leagueOpen, setLeagueOpen] = useState(false);
  const [dateText, setDateText] = useState(toDdMm(f.availableBy));
  const set = (patch: Partial<Filters>) => onChange({ ...f, ...patch, offset: 0 });
  const nats = f.nationalities ?? [];
  const setGenreSport = (patch: Partial<Filters>) => {
    onLeague({});
    onChange({ ...f, ...patch, leagueId: undefined, leagueLevel: undefined, leagueCountry: undefined, offset: 0 });
  };
  const Label = ({ icon, text, cap }: { icon: keyof typeof Ionicons.glyphMap; text: string; cap?: string }) => (
    <View style={styles.fLabelRow}>
      <Ionicons name={icon} size={16} color={COLORS.primaryDark} />
      <Text style={styles.fLabel}>{text}</Text>
      {cap && !canUse(cap) && (
        <View style={styles.proPill}>
          <Ionicons name="lock-closed" size={10} color="#92400E" />
          <Text style={styles.proText}>{rm("planPro")}</Text>
        </View>
      )}
    </View>
  );
  const Locked = ({ cap, children }: { cap: string; children: React.ReactNode }) => (
    <View pointerEvents={canUse(cap) ? "auto" : "none"} style={!canUse(cap) && { opacity: 0.45 }}>
      {children}
    </View>
  );
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.white, paddingBottom: Math.max(insets.bottom, 12) }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>{rm("filtersTitle")}</Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={24} color={COLORS.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
          <Label icon="flag-outline" text={rm("nationality")} cap={CAP.nationality} />
          <Locked cap={CAP.nationality}>
            <Pressable onPress={() => setNatOpen(true)} style={styles.pickBtn}>
              {nats.length === 1 && nats[0] !== ALL && <Flag country={nats[0]} size={14} />}
              <Text style={[styles.pickText, !nats.length && { color: COLORS.subtle }]} numberOfLines={1}>
                {!nats.length ? rm("selectNationality") : nats.includes(ALL) ? rm("allNationalities") : nats.length === 1 ? tc(nats[0]) : rm("nationalitiesCount", { count: nats.length })}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />
            </Pressable>
          </Locked>

          <Label icon="male-female-outline" text={rm("genreLabel")} />
          <Seg value={f.genre || "Masculino"} options={[["Masculino", rm("genreMale")], ["Femenino", rm("genreFemale")]]} onChange={(v) => setGenreSport({ genre: v })} />

          <Label icon="football-outline" text={rm("sportLabel")} />
          <Seg value={f.sport || "Fútbol 11"} options={[["Fútbol 11", rm("sportFootball11")], ["Futsal", rm("sportFutsal")]]} onChange={(v) => setGenreSport({ sport: v })} />

          <Label icon="calendar-number-outline" text={rm("age")} cap={CAP.age} />
          <Locked cap={CAP.age}>
            <View style={styles.row2}>
              <TextInput value={f.minAge ? String(f.minAge) : ""} onChangeText={(v) => set({ minAge: Number(v.replace(/\D/g, "").slice(0, 2)) || undefined })} keyboardType="number-pad" placeholder={rm("ageFrom")} placeholderTextColor={COLORS.subtle} style={styles.input} />
              <TextInput value={f.maxAge ? String(f.maxAge) : ""} onChangeText={(v) => set({ maxAge: Number(v.replace(/\D/g, "").slice(0, 2)) || undefined })} keyboardType="number-pad" placeholder={rm("ageTo")} placeholderTextColor={COLORS.subtle} style={styles.input} />
            </View>
            <Text style={styles.hint}>{rm("ageHint")}</Text>
          </Locked>

          <Label icon="document-text-outline" text={rm("citizenship")} />
          <View style={styles.wrap}>
            <Chip on={!f.citizenshipMode || f.citizenshipMode === "NATIONALITIES"} label={rm("noPreference")} onPress={() => set({ citizenshipMode: nats.length && !nats.includes(ALL) ? "NATIONALITIES" : undefined })} />
            <Chip on={f.citizenshipMode === "EU_ONLY"} locked={!canUse(CAP.citizenship)} label={rm("citEU_ONLY") + (!canUse(CAP.citizenship) ? ` (${rm("planPro")})` : "")} onPress={() => canUse(CAP.citizenship) && set({ citizenshipMode: "EU_ONLY" })} />
            <Chip on={f.citizenshipMode === "EU_AND_NON_EU"} label={rm("citEU_AND_NON_EU")} onPress={() => set({ citizenshipMode: "EU_AND_NON_EU" })} />
          </View>

          <Label icon="trophy-outline" text={rm("minLeague")} cap={CAP.league} />
          <Locked cap={CAP.league}>
            <Pressable onPress={() => setLeagueOpen(true)} style={styles.pickBtn}>
              {league.name ? <Crest name={league.name} logo={league.logoUrl} size={22} /> : <Ionicons name="trophy-outline" size={18} color={COLORS.subtle} />}
              <View style={{ flex: 1 }}>
                <Text style={[styles.pickText, !league.name && !league.division && { color: COLORS.subtle }]} numberOfLines={1}>
                  {league.name || league.division || rm("pickLeague")}
                </Text>
                {!!league.name && (
                  <Text style={styles.hint} numberOfLines={1}>
                    {[league.division, league.leagueCountry ? tc(league.leagueCountry) : ""].filter(Boolean).join(" · ")}
                  </Text>
                )}
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />
            </Pressable>
            <Text style={styles.hint}>{rm("leagueHint")}</Text>
          </Locked>

          <Label icon="time-outline" text={rm("availability")} cap={CAP.availability} />
          <Locked cap={CAP.availability}>
            <View style={styles.wrap}>
              {["", "IMMEDIATE", "WITHIN_3_MONTHS", "BY_DATE"].map((a) => (
                <Chip key={a || "none"} on={(f.availabilityType ?? "") === a} label={a ? rm(`av${a}`) : rm("noPreference")} onPress={() => set({ availabilityType: a || undefined, availableBy: a === "BY_DATE" ? f.availableBy : undefined })} />
              ))}
            </View>
            {f.availabilityType === "BY_DATE" && (
              <Animated.View entering={FadeIn}>
                <TextInput
                  value={dateText}
                  onChangeText={(v) => {
                    const d = v.replace(/\D/g, "").slice(0, 8);
                    const masked = [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join("/");
                    setDateText(masked);
                    set({ availableBy: toIso(masked) });
                  }}
                  keyboardType="number-pad"
                  placeholder={rm("dateLabel")}
                  placeholderTextColor={COLORS.subtle}
                  style={[styles.input, { marginTop: 10, flex: 0 }]}
                />
              </Animated.View>
            )}
          </Locked>

          <Label icon="cash-outline" text={rm("budget")} cap={CAP.budget} />
          <Locked cap={CAP.budget}>
            <Text style={styles.subLabel}>{rm("budgetFrom")}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              <Chip on={!f.budgetMin} label="—" onPress={() => set({ budgetMin: undefined })} />
              {api.SALARY_RANGES.map((s) => (
                <Chip
                  key={s.value}
                  on={f.budgetMin === s.value}
                  label={s.label}
                  onPress={() => {
                    const fixMax = f.budgetMax && SAL_ORDER.indexOf(f.budgetMax) < SAL_ORDER.indexOf(s.value);
                    set({ budgetMin: s.value, budgetMax: fixMax ? s.value : f.budgetMax });
                  }}
                />
              ))}
            </ScrollView>
            <Text style={styles.subLabel}>{rm("budgetTo")}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              <Chip on={!f.budgetMax} label="—" onPress={() => set({ budgetMax: undefined })} />
              {api.SALARY_RANGES.filter((s) => !f.budgetMin || SAL_ORDER.indexOf(s.value) >= SAL_ORDER.indexOf(f.budgetMin)).map((s) => (
                <Chip key={s.value} on={f.budgetMax === s.value} label={s.label} onPress={() => set({ budgetMax: s.value })} />
              ))}
            </ScrollView>
            <Text style={styles.hint}>{rm("budgetHint")}</Text>
          </Locked>
        </ScrollView>
        <View style={styles.sheetFoot}>
          <Button
            title={rm("clearAll")}
            variant="outline"
            onPress={() => {
              onLeague({});
              setDateText("");
              onChange({ position: f.position, profileKind: f.profileKind, genre: f.genre, sport: f.sport });
            }}
            style={{ flex: 1 }}
          />
          <Button title={f.position ? rm("search") : rm("apply")} icon={f.position ? "search" : undefined} onPress={onApply} style={{ flex: 1.4 }} />
        </View>
      </KeyboardAvoidingView>

      <NationalitySheet
        open={natOpen}
        values={nats}
        onClose={() => setNatOpen(false)}
        onChange={(next) => {
          const all = next.includes(ALL);
          onChange({ ...f, nationalities: next.length ? next : undefined, citizenshipMode: !next.length || all ? (f.citizenshipMode === "NATIONALITIES" ? undefined : f.citizenshipMode) : "NATIONALITIES", offset: 0 });
        }}
      />
      <LeaguePicker
        open={leagueOpen}
        genre={f.genre}
        sport={f.sport}
        selected={league}
        onClose={() => setLeagueOpen(false)}
        onPick={(l) => {
          onLeague(l);
          onChange({ ...f, leagueId: l.leagueId, leagueLevel: undefined, leagueCountry: l.leagueCountry, offset: 0 });
          setLeagueOpen(false);
        }}
      />
    </Modal>
  );
}

// ------------------------------------------------------------ nacionalidades
function NationalitySheet({ open, values, onClose, onChange }: { open: boolean; values: string[]; onClose: () => void; onChange: (v: string[]) => void }) {
  const { t } = useTranslation();
  const rm = (k: string, o?: Record<string, unknown>) => t(`rm.${k}`, o);
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const all = values.includes(ALL);
  const list = COUNTRIES.filter((c) => !q.trim() || tc(c.name).toLowerCase().includes(q.trim().toLowerCase()) || c.name.toLowerCase().includes(q.trim().toLowerCase()));
  const toggle = (name: string) => {
    haptic.select();
    const base = values.filter((v) => v !== ALL);
    onChange(base.includes(name) ? base.filter((v) => v !== name) : [...base, name]);
  };
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: COLORS.white, paddingBottom: Math.max(insets.bottom, 12) }}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>{rm("nationality")}</Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <Text style={styles.link}>{rm("ready")}</Text>
          </Pressable>
        </View>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color={COLORS.subtle} />
          <TextInput value={q} onChangeText={setQ} placeholder={rm("searchCountry")} placeholderTextColor={COLORS.subtle} style={styles.searchInput} autoCorrect={false} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 20 }}>
          <View style={[styles.wrap, { marginBottom: 6 }]}>
            <Chip on={all} label={rm("allNationalities")} onPress={() => onChange(all ? [] : [ALL])} />
            {values.length > 0 && <Chip on={false} label={rm("clearNationalities")} onPress={() => onChange([])} />}
          </View>
          {list.map((c) => {
            const on = !all && values.includes(c.name);
            return (
              <Pressable key={c.name} onPress={() => toggle(c.name)} style={styles.listRow}>
                <Flag country={c.name} size={18} />
                <Text style={[styles.body, { flex: 1 }]}>{tc(c.name)}</Text>
                <Ionicons name={on ? "checkbox" : "square-outline"} size={22} color={on ? COLORS.primary : COLORS.subtle} />
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

// ------------------------------------------------------------ liga mínima: país → ligas por división
function LeaguePicker({ open, genre, sport, selected, onClose, onPick }: { open: boolean; genre?: string; sport?: string; selected: League; onClose: () => void; onPick: (l: League) => void }) {
  const { t } = useTranslation();
  const rm = (k: string, o?: Record<string, unknown>) => t(`rm.${k}`, o);
  const insets = useSafeAreaInsets();
  const [countries, setCountries] = useState<string[] | null>(null);
  const [cErr, setCErr] = useState(false);
  const [country, setCountry] = useState(selected.leagueCountry ?? "");
  const [q, setQ] = useState("");
  const [leagues, setLeagues] = useState<api.FilterLeague[] | null>(null);
  useEffect(() => {
    if (!open) return;
    setCountry(selected.leagueCountry ?? "");
    setQ("");
    if (countries) return;
    setCErr(false);
    api
      .fetchLeagueCountries()
      .then(setCountries)
      .catch(() => setCErr(true));
  }, [open]);
  useEffect(() => {
    if (!open || !country) return setLeagues(null);
    setLeagues(null);
    api
      .fetchLeaguesForFilter(country, genre, sport)
      .then(setLeagues)
      .catch(() => setLeagues([]));
  }, [open, country, genre, sport]);
  const groups = useMemo(() => {
    const out: { division: string; items: api.FilterLeague[] }[] = [];
    for (const l of leagues ?? []) {
      const d = (l.division ?? "").trim();
      const last = out[out.length - 1];
      if (last && last.division === d) last.items.push(l);
      else out.push({ division: d, items: [l] });
    }
    return out;
  }, [leagues]);
  const shownCountries = (countries ?? []).filter((c) => !q.trim() || tc(c).toLowerCase().includes(q.trim().toLowerCase()) || c.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: COLORS.white, paddingBottom: Math.max(insets.bottom, 12) }}>
        <View style={styles.sheetHead}>
          {country ? (
            <Pressable onPress={() => (haptic.tap(), setCountry(""))} hitSlop={8} style={{ marginRight: 8 }}>
              <Ionicons name="chevron-back" size={24} color={COLORS.ink} />
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.sheetTitle} numberOfLines={1}>
              {country ? tc(country) : rm("leagueModalTitle")}
            </Text>
            {!country && <Text style={styles.hint}>{rm("leagueModalHint")}</Text>}
          </View>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={24} color={COLORS.ink} />
          </Pressable>
        </View>
        {!country ? (
          <>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={16} color={COLORS.subtle} />
              <TextInput value={q} onChangeText={setQ} placeholder={rm("searchCountry")} placeholderTextColor={COLORS.subtle} style={styles.searchInput} autoCorrect={false} />
            </View>
            {cErr ? (
              <Text style={styles.empty}>{rm("countriesError")}</Text>
            ) : countries === null ? (
              <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} />
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 20 }}>
                {shownCountries.map((c) => (
                  <Pressable key={c} onPress={() => (haptic.select(), setCountry(c))} style={styles.listRow}>
                    <Flag country={c} size={18} />
                    <Text style={[styles.body, { flex: 1 }]}>{tc(c)}</Text>
                    {selected.leagueCountry === c && <Ionicons name="checkmark" size={18} color={COLORS.primary} />}
                    <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </>
        ) : leagues === null ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} />
        ) : (
          <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 20 }}>
            <Pressable onPress={() => onPick({ leagueCountry: country })} style={styles.listRow}>
              <Ionicons name="globe-outline" size={20} color={COLORS.muted} />
              <Text style={[styles.body, { flex: 1 }]}>{rm("anyLeague")}</Text>
            </Pressable>
            {leagues.length === 0 && <Text style={styles.empty}>{rm("noLeagues")}</Text>}
            {groups.map((g, gi) => (
              <View key={g.division + gi}>
                {!!g.division && <Text style={styles.divHead}>{g.division}</Text>}
                {g.items.map((l) => {
                  const on = selected.leagueId === l.id;
                  return (
                    <Pressable
                      key={l.id}
                      onPress={() => {
                        haptic.select();
                        onPick({ leagueId: l.id, leagueCountry: country, name: l.name, division: l.division, logoUrl: l.logoUrl });
                      }}
                      style={[styles.listRow, on && { backgroundColor: COLORS.primarySoft }]}
                    >
                      <Crest name={l.name} logo={l.logoUrl} size={28} />
                      <Text style={[styles.body, { flex: 1 }, on && { fontWeight: "700", color: COLORS.primaryDark }]}>{l.name}</Text>
                      {on && <Ionicons name="checkmark" size={18} color={COLORS.primary} />}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

// ------------------------------------------------------------ cómo funciona
function HelpSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const n = 6;
  useEffect(() => {
    if (open) setI(0);
  }, [open]);
  const icons: (keyof typeof Ionicons.glyphMap)[] = ["people-outline", "football-outline", "options-outline", "funnel-outline", "sparkles-outline", "notifications-outline"];
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.help, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Text style={styles.hint}>{t("rm.guideStep", { n: i + 1, total: n })}</Text>
        <Animated.View key={i} entering={FadeIn.duration(180)} style={{ alignItems: "center", marginVertical: 14 }}>
          <View style={styles.helpIcon}>
            <Ionicons name={icons[i]} size={28} color={COLORS.white} />
          </View>
          <Text style={styles.helpTitle}>{t(`rm.guide${i + 1}Title`)}</Text>
          <Text style={[styles.body, { textAlign: "center", color: COLORS.muted }]}>{t(`rm.guide${i + 1}Desc`)}</Text>
        </Animated.View>
        <View style={styles.helpDots}>
          {Array.from({ length: n }).map((_, k) => (
            <View key={k} style={[styles.helpDot, k === i && { backgroundColor: COLORS.primary, width: 18 }]} />
          ))}
        </View>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 16 }}>
          {i > 0 && <Button title={t("rm.prev")} variant="outline" onPress={() => setI(i - 1)} style={{ flex: 1 }} />}
          <Button title={i === n - 1 ? t("rm.guideDone") : t("rm.next")} onPress={() => (haptic.tap(), i === n - 1 ? onClose() : setI(i + 1))} style={{ flex: 1.4 }} />
        </View>
      </View>
    </Modal>
  );
}

function Seg({ value, options, onChange }: { value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <View style={styles.seg}>
      {options.map(([v, l]) => (
        <Pressable key={v} onPress={() => (haptic.select(), onChange(v))} style={[styles.segBtn, value === v && styles.segOn]}>
          <Text style={[styles.segText, value === v && styles.segTextOn]}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Chip({ on, label, onPress, locked }: { on: boolean; label: string; onPress: () => void; locked?: boolean }) {
  return (
    <Pressable onPress={() => (haptic.select(), onPress())} style={[styles.chip, on && styles.chipOn, locked && { opacity: 0.5 }]}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 48 },
  h1: { fontSize: 19, lineHeight: 25, fontWeight: "700", color: COLORS.ink, marginBottom: 14 },
  helpBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  link: { fontSize: 13, fontWeight: "700", color: COLORS.primaryDark },
  body: { fontSize: 14, color: COLORS.ink, lineHeight: 20 },
  rowTitle: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  plan: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft, marginBottom: 12 },
  planBtn: { paddingHorizontal: 12, height: 32, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  planBtnText: { fontSize: 12, fontWeight: "700", color: COLORS.white },
  ai: { marginTop: 4 },
  aiHead: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  aiIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  aiTitle: { fontSize: 15, fontWeight: "800", color: COLORS.ink },
  aiSub: { fontSize: 12, color: COLORS.muted, lineHeight: 17, marginTop: 2 },
  bubbles: { gap: 6, marginTop: 12 },
  bubble: { maxWidth: "88%", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16 },
  bubbleMe: { alignSelf: "flex-end", backgroundColor: COLORS.primary, borderBottomRightRadius: 4 },
  bubbleAi: { alignSelf: "flex-start", backgroundColor: COLORS.surface, borderBottomLeftRadius: 4 },
  bubbleWarn: { alignSelf: "flex-start", backgroundColor: "#FFFBEB", borderWidth: 1, borderColor: "#FDE68A" },
  bubbleText: { fontSize: 14, color: COLORS.ink, lineHeight: 19 },
  aiInputRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingLeft: 14, paddingRight: 5, paddingVertical: 5, borderRadius: 24, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, ...SHADOW.card },
  aiInput: { flex: 1, fontFamily: FONT.regular, minHeight: 40, maxHeight: 110, paddingTop: 10, paddingBottom: 10, fontSize: 15, color: COLORS.ink },
  send: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  orRow: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 14 },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: COLORS.border },
  orText: { fontSize: 12, color: COLORS.muted },
  form: { padding: 14, borderRadius: RADIUS.lg, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  seg: { flexDirection: "row", backgroundColor: COLORS.surface, borderRadius: RADIUS.sm, padding: 3, marginTop: 16 },
  segBtn: { flex: 1, height: 34, borderRadius: RADIUS.sm - 2, alignItems: "center", justifyContent: "center" },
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
  moreRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16, paddingVertical: 10, paddingHorizontal: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  moreText: { flex: 1, fontSize: 14, fontWeight: "700", color: COLORS.primaryDark },
  countPill: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  countText: { fontSize: 12, fontWeight: "800", color: COLORS.white },
  activeChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 12, paddingRight: 10, height: 34, borderRadius: 17, backgroundColor: COLORS.ink },
  activeChipText: { fontSize: 13, fontWeight: "600", color: COLORS.white, maxWidth: 200 },
  row2: { flexDirection: "row", gap: 10 },
  input: { flex: 1, minWidth: 0, fontFamily: FONT.regular, height: 46, paddingHorizontal: 14, fontSize: 15, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border },
  hint: { fontSize: 12, color: COLORS.muted, lineHeight: 17, marginTop: 6 },
  error: { fontSize: 13, color: COLORS.danger, marginTop: 10 },
  resHead: { flexDirection: "row", alignItems: "flex-end", gap: 10, marginTop: 22 },
  section: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  alertBox: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, marginTop: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  alertBtn: { height: 34, paddingHorizontal: 14, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  alertBtnText: { fontSize: 13, fontWeight: "700", color: COLORS.white },
  capNote: { marginTop: 10, padding: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  capNoteText: { fontSize: 12, color: COLORS.primaryDark, lineHeight: 17 },
  emptyBox: { alignItems: "center", padding: 22, marginTop: 12, borderRadius: RADIUS.md, borderWidth: 1, borderStyle: "dashed", borderColor: COLORS.border, backgroundColor: COLORS.white },
  empty: { fontSize: 14, color: COLORS.muted, textAlign: "center", marginTop: 12, paddingHorizontal: 16 },
  posGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  pos: { width: "31.5%", minHeight: 58, paddingHorizontal: 6, paddingVertical: 8, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center", gap: 2 },
  posWide: { width: "48.5%", minHeight: 48 },
  posOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  posAbbr: { fontSize: 15, fontWeight: "800", color: COLORS.ink },
  posAbbrOn: { color: COLORS.white },
  posText: { fontSize: 11, color: COLORS.muted, textAlign: "center", lineHeight: 14 },
  posTextOn: { color: COLORS.white, fontWeight: "600" },
  critWrap: { marginHorizontal: -16, marginTop: 14 },
  critRow: { gap: 8, paddingHorizontal: 16 },
  moreChip: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  moreChipText: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  list: { marginTop: 10, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, paddingHorizontal: 12 },
  scoreLine: { fontSize: 12, fontWeight: "700", marginTop: 3 },
  card: { paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontSize: 15, fontWeight: "700", color: COLORS.ink, flexShrink: 1 },
  meta: { fontSize: 12, color: COLORS.muted, marginTop: 2, flexShrink: 1 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  price: { fontSize: 12, fontWeight: "600", color: COLORS.primaryDark, marginTop: 4 },
  score: { width: 58, height: 58, borderRadius: 29, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  scoreText: { fontSize: 15, fontWeight: "800" },
  scoreLocked: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  whyRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8, marginLeft: 70 },
  why: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  dots: { flexDirection: "row", gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  bd: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  bdText: { flex: 1, fontSize: 13, color: COLORS.ink },
  publishCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, marginTop: 16, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  calc: { alignItems: "center", paddingVertical: 34 },
  calcRingWrap: { width: 72, height: 72, alignItems: "center", justifyContent: "center" },
  calcRing: { position: "absolute", width: 72, height: 72, borderRadius: 36, borderWidth: 4, borderColor: COLORS.primarySoft, borderTopColor: COLORS.primary },
  calcText: { fontSize: 16, fontWeight: "700", color: COLORS.ink, marginTop: 14, fontFamily: FONT.regular },
  lockedBox: { alignItems: "center", padding: 28, marginTop: 30 },
  lockIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  lockTitle: { fontSize: 19, fontWeight: "700", color: COLORS.ink, textAlign: "center", marginTop: 16 },
  lockBody: { fontSize: 14, color: COLORS.muted, textAlign: "center", lineHeight: 20, marginTop: 8 },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  sheetTitle: { fontSize: 18, fontWeight: "800", color: COLORS.ink, flexShrink: 1 },
  sheetFoot: { flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  fLabelRow: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 20, marginBottom: 10 },
  fLabel: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  proPill: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: RADIUS.pill, backgroundColor: "#FEF3C7" },
  proText: { fontSize: 10, fontWeight: "800", color: "#92400E" },
  subLabel: { fontSize: 12, fontWeight: "600", color: COLORS.muted, marginBottom: 6, marginTop: 4 },
  pickBtn: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border },
  pickText: { flex: 1, fontSize: 15, color: COLORS.ink },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 18, marginVertical: 12, paddingHorizontal: 12, height: 44, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  searchInput: { flex: 1, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink },
  listRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 6, borderRadius: RADIUS.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider },
  divHead: { fontSize: 12, fontWeight: "800", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 18, marginBottom: 4 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  help: { backgroundColor: COLORS.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20 },
  helpIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  helpTitle: { fontSize: 18, fontWeight: "800", color: COLORS.ink, marginBottom: 6, textAlign: "center" },
  helpDots: { flexDirection: "row", justifyContent: "center", gap: 6 },
  helpDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.border },
});
