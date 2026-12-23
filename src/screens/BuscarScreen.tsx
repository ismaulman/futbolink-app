import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Avatar from "../components/Avatar";
import Crest from "../components/Crest";
import PlayerRow from "../components/PlayerRow";
import PressableScale from "../ui/PressableScale";
import Text from "../components/AppText";
import Flag from "../components/Flag";
import { abbrOf } from "../components/PositionField";
import { FilterLeague, SearchParams, SearchUser, fetchLeaguesForFilter, fetchMostViewedWeek, searchUsers } from "../api";
import { MOCK_PLAYERS, POSITIONS, Player, STAFF_PUESTOS } from "../data";
import { tc } from "../i18n";
import { LEAGUES, clubByName } from "../orgs";
import { COUNTRIES } from "../playerProfile";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import { haptic } from "../ui/feedback";

// Buscador de quien recluta (staff que recluta y agencias), como PlayerSearch de la web:
// todos los filtros de la web, resultados del servidor, cupo de búsquedas de prueba.
type Filters = {
  primaryPosition: string;
  nationality: string;
  minAge: string;
  maxAge: string;
  minHeight: string;
  maxHeight: string;
  skillfulFoot: string;
  pasaporteUe: string;
  genre: string;
  role: "" | "PLAYER" | "RECRUITER";
  puesto: string;
  currentLeagueCountry: string;
  currentLeagueId: string;
  withoutAgent: boolean;
  availableForMarket: boolean;
  withMarketValue: boolean;
  minMarketValueK: string;
  maxMarketValueK: string;
};

const EMPTY: Filters = {
  primaryPosition: "",
  nationality: "",
  minAge: "",
  maxAge: "",
  minHeight: "",
  maxHeight: "",
  skillfulFoot: "",
  pasaporteUe: "",
  genre: "",
  role: "",
  puesto: "",
  currentLeagueCountry: "",
  currentLeagueId: "",
  withoutAgent: false,
  availableForMarket: false,
  withMarketValue: false,
  minMarketValueK: "",
  maxMarketValueK: "",
};
const PAGE = 20;
const FEET = ["Derecho", "Izquierdo", "Ambos"];
const GENRES = ["Masculino", "Femenino"];

type Props = {
  initialQuery?: string;
  live?: boolean;
  savedIds: string[];
  onOpenPlayer: (player: Player) => void;
  onOpenUser?: (user: SearchUser) => void;
  onOpenUserId?: (id: string) => void;
  onToggleSave: (playerId: string) => void;
  country?: string; // país de quien busca: ligas que se muestran primero
};

// Franjas de edad del filtro rápido.
const AGE_BANDS: { id: string; min?: number; max?: number }[] = [
  { id: "u21", max: 21 },
  { id: "22_25", min: 22, max: 25 },
  { id: "26_30", min: 26, max: 30 },
  { id: "30p", min: 31 },
];
const MEDAL = ["#E3A81B", "#9CA3AF", "#B7773D"];
const DIV = ["primera", "segunda", "tercera", "cuarta", "quinta", "sexta", "septima", "octava", "novena", "decima"];
const divIdx = (d?: string | null) => {
  const k = String(d ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s*division\s*$/, "").trim();
  const i = DIV.indexOf(k);
  return i < 0 ? 99 : i;
};
// Primero las divisiones más altas; después por nombre.
const sortLeagues = (l: FilterLeague[]) => [...l].sort((a, b) => divIdx(a.division) - divIdx(b.division) || a.name.localeCompare(b.name, "es", { numeric: true })).slice(0, 30);

const n = (v: string) => (v.trim() === "" ? undefined : Number(v));

export default function BuscarScreen({ initialQuery = "", live, savedIds, country = "", onOpenPlayer, onOpenUser, onOpenUserId, onToggleSave }: Props) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState(initialQuery);
  // Quien recluta busca jugadores: arranca en "Jugadores".
  const [f, setF] = useState<Filters>({ ...EMPTY, role: "PLAYER" });
  const [draft, setDraft] = useState<Filters>({ ...EMPTY, role: "PLAYER" });
  const [sheet, setSheet] = useState(false);
  const [pick, setPick] = useState<null | { key: keyof Filters; title: string; options: { value: string; label: string }[] }>(null);
  const [onlySaved, setOnlySaved] = useState(false);
  const [results, setResults] = useState<SearchUser[]>([]);
  const [total, setTotal] = useState(0);
  const [trial, setTrial] = useState<null | { remaining: number; limit: number; resultsCap: number }>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [quick, setQuick] = useState<null | { key: "primaryPosition" | "age" | "pasaporteUe" | "leagueCountry"; title: string; options: { value: string; label: string }[] }>(null);
  const [leagueLabel, setLeagueLabel] = useState("");
  const [leagueCountry, setLeagueCountry] = useState(country || "Italia");
  const [leagues, setLeagues] = useState<FilterLeague[] | null>(null);
  const [sheetLeagues, setSheetLeagues] = useState<FilterLeague[]>([]);
  const [top, setTop] = useState<{ id: string; rank: number; name: string; position: string; country: string; photo: string | null; age: number; views: number }[]>([]);

  // Top 10 de la semana (en demo, jugadores de ejemplo).
  useEffect(() => {
    if (!live) {
      setTop(
        [...MOCK_PLAYERS]
          .sort((a, b) => b.views - a.views)
          .slice(0, 10)
          .map((p, i) => ({ id: p.id, rank: i + 1, name: p.name, position: p.position, country: p.country, photo: p.photo ?? null, age: p.age, views: Math.max(12, Math.round(p.views / 6)) })),
      );
      return;
    }
    let alive = true;
    fetchMostViewedWeek().then((r) => alive && setTop(r.map((m) => ({ id: m.id, rank: m.rank, name: m.name, position: m.position, country: m.nationality, photo: m.imgUrl, age: m.age, views: m.views }))));
    return () => {
      alive = false;
    };
  }, [live]);
  const openTop = (m: { id: string }) => {
    const d = !live ? MOCK_PLAYERS.find((p) => p.id === m.id) : undefined;
    if (d) onOpenPlayer(d);
    else onOpenUserId?.(m.id);
  };

  // Ligas del país elegido, con logo, para ver sus jugadores.
  useEffect(() => {
    let alive = true;
    if (!live) {
      setLeagues(LEAGUES.filter((l) => l.country === leagueCountry).map((l) => ({ id: l.id, name: l.name, division: l.division, logoUrl: l.logo ?? null })));
      return;
    }
    setLeagues(null);
    fetchLeaguesForFilter(leagueCountry, "Masculino", "Fútbol 11")
      .then((r) => alive && setLeagues(sortLeagues(r)))
      .catch(() => alive && setLeagues([]));
    return () => {
      alive = false;
    };
  }, [live, leagueCountry]);
  // Ligas reales para el filtro "Liga" de la hoja de filtros.
  useEffect(() => {
    if (!live || !draft.currentLeagueCountry) return setSheetLeagues([]);
    let alive = true;
    fetchLeaguesForFilter(draft.currentLeagueCountry)
      .then((r) => alive && setSheetLeagues(sortLeagues(r)))
      .catch(() => alive && setSheetLeagues([]));
    return () => {
      alive = false;
    };
  }, [live, draft.currentLeagueCountry]);

  // Filtros activos (sin contar Jugadores/Staff ni el país de la liga, que va con la liga).
  const active = Object.entries(f).filter(([k, v]) => v !== "" && v !== false && k !== "role" && k !== "currentLeagueCountry").length;
  // El puesto se manda como lo guarda la web (en castellano).
  const puestoEs = (id: string) => String(i18n.t(`puesto.${id}`, { lng: "es" }));

  const params = (offset: number): SearchParams => ({
    name: query.trim() || undefined,
    primaryPosition: f.primaryPosition || undefined,
    nationality: f.nationality || undefined,
    minAge: n(f.minAge),
    maxAge: n(f.maxAge),
    minHeight: n(f.minHeight),
    maxHeight: n(f.maxHeight),
    skillfulFoot: f.skillfulFoot || undefined,
    pasaporteUe: f.pasaporteUe || undefined,
    genre: f.genre || undefined,
    role: f.role || undefined,
    puesto: f.puesto ? puestoEs(f.puesto) : undefined,
    currentLeagueCountry: f.currentLeagueCountry || undefined,
    currentLeagueId: f.currentLeagueId || undefined,
    withoutAgent: f.withoutAgent || undefined,
    availableForMarket: f.availableForMarket || undefined,
    withMarketValue: f.withMarketValue || undefined,
    minMarketValueK: n(f.minMarketValueK),
    maxMarketValueK: n(f.maxMarketValueK),
    limit: PAGE,
    offset,
  });

  const run = (offset = 0) => {
    if (!live) return;
    setLoading(true);
    setError("");
    searchUsers(params(offset))
      .then((r) => {
        setResults((cur) => (offset === 0 ? r.users : [...cur, ...r.users.filter((u) => !cur.some((c) => c.id === u.id))]));
        setTotal(r.total);
        if (r.trial) setTrial(r.trial);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  };

  // Búsqueda con una pequeña espera mientras se escribe.
  useEffect(() => {
    if (!live) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => run(0), 400);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, query, f]);

  // Modo demo: los mismos filtros sobre los jugadores de ejemplo.
  const demo = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MOCK_PLAYERS.filter((p) => {
      if (onlySaved && !savedIds.includes(p.id)) return false;
      if (q && ![p.name, p.club, p.country].some((v) => v.toLowerCase().includes(q))) return false;
      if (f.primaryPosition && p.position !== f.primaryPosition) return false;
      if (f.nationality && p.country !== f.nationality) return false;
      if (f.minAge && p.age < Number(f.minAge)) return false;
      if (f.maxAge && p.age > Number(f.maxAge)) return false;
      if (f.skillfulFoot && p.foot !== f.skillfulFoot) return false;
      if (f.currentLeagueId && clubByName(p.club)?.leagueId !== f.currentLeagueId) return false;
      return true;
    });
  }, [query, f, onlySaved, savedIds]);

  const openPick = (key: keyof Filters, title: string, options: { value: string; label: string }[]) => {
    haptic.select();
    setPick({ key, title, options });
  };
  const leaguesOfCountry: { id: string; name: string }[] = live ? sheetLeagues : LEAGUES.filter((l) => !draft.currentLeagueCountry || l.country === draft.currentLeagueCountry);
  const leagueName = leaguesOfCountry.find((l) => l.id === draft.currentLeagueId)?.name ?? (draft.currentLeagueId === f.currentLeagueId ? leagueLabel : "");

  const Select = ({ k, label, value }: { k: keyof Filters; label: string; value: string }) => (
    <Pressable
      onPress={() => {
        const opts =
          k === "primaryPosition"
            ? POSITIONS.filter((p) => p !== "Todas").map((p) => ({ value: p, label: tc(p) }))
            : k === "nationality" || k === "currentLeagueCountry"
              ? COUNTRIES.map((c) => ({ value: c.name, label: tc(c.name) }))
              : k === "skillfulFoot"
                ? FEET.map((x) => ({ value: x, label: tc(x) }))
                : k === "genre"
                  ? GENRES.map((x) => ({ value: x, label: tc(x) }))
                  : k === "pasaporteUe"
                    ? [
                        { value: "Si", label: t("common.yes") },
                        { value: "No", label: t("common.no") },
                      ]
                    : k === "puesto"
                      ? STAFF_PUESTOS.map((p) => ({ value: p, label: t(`puesto.${p}`) }))
                      : k === "currentLeagueId"
                        ? leaguesOfCountry.map((l) => ({ value: l.id, label: l.name }))
                        : [];
        openPick(k, label, opts);
      }}
      style={styles.select}
    >
      <Text style={styles.selectLabel}>{label}</Text>
      <View style={styles.selectRow}>
        {(k === "nationality" || k === "currentLeagueCountry") && !!value && <Flag country={value} size={16} />}
        <Text style={[styles.selectValue, !value && styles.placeholder]} numberOfLines={1}>
          {value ? (k === "puesto" ? t(`puesto.${value}`) : k === "currentLeagueId" ? leagueName : k === "pasaporteUe" ? (value === "Si" ? t("common.yes") : t("common.no")) : tc(value)) : t("bs.any")}
        </Text>
        <Ionicons name="chevron-down" size={16} color={COLORS.muted} />
      </View>
    </Pressable>
  );

  const Range = ({ a, b, label, unit }: { a: keyof Filters; b: keyof Filters; label: string; unit?: string }) => (
    <View style={styles.rangeWrap}>
      <Text style={styles.selectLabel}>{label}</Text>
      <View style={styles.rangeRow}>
        <TextInput
          value={String(draft[a])}
          onChangeText={(v) => setDraft((d) => ({ ...d, [a]: v.replace(/[^0-9]/g, "") }))}
          placeholder={t("bs.min")}
          placeholderTextColor={COLORS.subtle}
          keyboardType="number-pad"
          style={styles.rangeInput}
        />
        <Text style={styles.dash}>–</Text>
        <TextInput
          value={String(draft[b])}
          onChangeText={(v) => setDraft((d) => ({ ...d, [b]: v.replace(/[^0-9]/g, "") }))}
          placeholder={t("bs.max")}
          placeholderTextColor={COLORS.subtle}
          keyboardType="number-pad"
          style={styles.rangeInput}
        />
        {!!unit && <Text style={styles.unit}>{unit}</Text>}
      </View>
    </View>
  );

  const Toggle = ({ k, label, hint }: { k: keyof Filters; label: string; hint?: string }) => (
    <View style={styles.toggle}>
      <View style={styles.flex}>
        <Text style={styles.toggleLabel}>{label}</Text>
        {!!hint && <Text style={styles.hint}>{hint}</Text>}
      </View>
      <Switch
        value={!!draft[k]}
        onValueChange={(v) => setDraft((d) => ({ ...d, [k]: v }))}
        trackColor={{ true: COLORS.primary, false: COLORS.border }}
        thumbColor={COLORS.white}
      />
    </View>
  );

  // Filtros rápidos: se aplican al toque, sin abrir la hoja.
  const toggle = (k: "availableForMarket" | "withoutAgent") => {
    haptic.select();
    setF((c) => ({ ...c, [k]: !c[k] }));
  };
  const quickPick = (key: "primaryPosition" | "age" | "pasaporteUe") => {
    haptic.select();
    if (key === "primaryPosition") setQuick({ key, title: t("search.position"), options: POSITIONS.filter((p) => p !== "Todas").map((p) => ({ value: p, label: tc(p) })) });
    else if (key === "age") setQuick({ key, title: t("offer.age"), options: AGE_BANDS.map((b) => ({ value: b.id, label: t(`bs.age_${b.id}`) })) });
    else setQuick({ key, title: t("profile.euPassport"), options: [{ value: "Si", label: t("common.yes") }, { value: "No", label: t("common.no") }] });
  };
  const ageBand = AGE_BANDS.find((b) => String(b.min ?? "") === f.minAge && String(b.max ?? "") === f.maxAge);
  const openLeague = (l: { id: string; name: string; country: string }) => {
    haptic.select();
    setLeagueLabel(l.name);
    setF((c) => ({ ...c, role: "PLAYER", currentLeagueCountry: l.country, currentLeagueId: l.id }));
  };
  const idle = !query.trim() && active === 0 && !onlySaved;
  const QChip = ({ on, label, onPress, caret, onClear }: { on: boolean; label: string; onPress: () => void; caret?: boolean; onClear?: () => void }) => (
    <Pressable onPress={on && onClear ? onClear : onPress} style={[styles.qchip, on && styles.qchipOn]} accessibilityState={{ selected: on }}>
      <Text style={[styles.qchipText, on && styles.qchipTextOn]} numberOfLines={1}>
        {label}
      </Text>
      {on && onClear ? <Ionicons name="close" size={14} color={COLORS.white} /> : caret ? <Ionicons name="chevron-down" size={14} color={COLORS.muted} /> : null}
    </Pressable>
  );

  const header = (
    <View>
      <View style={styles.searchRow}>
        <View style={styles.search}>
          <Ionicons name="search" size={17} color={COLORS.subtle} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t("bs.placeholder")}
            placeholderTextColor={COLORS.subtle}
            style={styles.searchInput}
            autoCorrect={false}
            returnKeyType="search"
          />
          {!!query && (
            <Pressable onPress={() => setQuery("")} hitSlop={10} accessibilityLabel={t("search.clear")}>
              <Ionicons name="close-circle" size={18} color={COLORS.subtle} />
            </Pressable>
          )}
        </View>
        <Pressable
          onPress={() => {
            setDraft(f);
            setSheet(true);
          }}
          style={[styles.filterBtn, active > 0 && styles.filterBtnOn]}
          accessibilityLabel={t("search.filters")}
        >
          <Ionicons name="options-outline" size={20} color={active > 0 ? COLORS.white : COLORS.ink} />
          {active > 0 && <Text style={styles.filterCount}>{active}</Text>}
        </Pressable>
      </View>

      {/* Jugadores / Staff / Todos */}
      <View style={styles.seg}>
        {(
          [
            ["PLAYER", t("bs.players")],
            ["RECRUITER", t("bs.segStaff")],
            ["", t("bs.all")],
          ] as [Filters["role"], string][]
        ).map(([v, l]) => {
          const on = f.role === v && !onlySaved;
          return (
            <Pressable key={l} onPress={() => (haptic.select(), setOnlySaved(false), setF((c) => ({ ...c, role: v })))} style={[styles.segItem, on && styles.segOn]} accessibilityState={{ selected: on }}>
              <Text style={[styles.segText, on && styles.segTextOn]}>{l}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Filtros rápidos */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipsWrap} keyboardShouldPersistTaps="handled">
        {!!f.currentLeagueId && <QChip on label={leagueLabel || t("gs.league")} onPress={() => undefined} onClear={() => setF((c) => ({ ...c, currentLeagueId: "", currentLeagueCountry: "" }))} />}
        <QChip
          on={!!f.primaryPosition}
          label={f.primaryPosition ? tc(f.primaryPosition) : t("search.position")}
          caret
          onPress={() => quickPick("primaryPosition")}
          onClear={() => setF((c) => ({ ...c, primaryPosition: "" }))}
        />
        <QChip
          on={!!(f.minAge || f.maxAge)}
          label={ageBand ? t(`bs.age_${ageBand.id}`) : f.minAge || f.maxAge ? `${f.minAge || "…"}–${f.maxAge || "…"}` : t("offer.age")}
          caret
          onPress={() => quickPick("age")}
          onClear={() => setF((c) => ({ ...c, minAge: "", maxAge: "" }))}
        />
        <QChip on={f.availableForMarket} label={t("bs.availableShort")} onPress={() => toggle("availableForMarket")} />
        <QChip on={f.withoutAgent} label={t("bs.withoutAgent")} onPress={() => toggle("withoutAgent")} />
        <QChip
          on={!!f.pasaporteUe}
          label={f.pasaporteUe ? `${t("bs.euShort")}: ${f.pasaporteUe === "Si" ? t("common.yes") : t("common.no")}` : t("bs.euShort")}
          caret
          onPress={() => quickPick("pasaporteUe")}
          onClear={() => setF((c) => ({ ...c, pasaporteUe: "" }))}
        />
        {!live && <QChip on={onlySaved} label={t("search.tabSaved")} onPress={() => setOnlySaved((v) => !v)} />}
      </ScrollView>

      {!!trial && (
        <View style={styles.trial}>
          <Ionicons name="flash-outline" size={15} color={COLORS.primaryDark} />
          <Text style={styles.trialText}>{t("bs.trial", { n: trial.remaining, limit: trial.limit })}</Text>
        </View>
      )}

      {idle && (
        <View>
          {/* Top 10 de la semana */}
          {top.length > 0 && (
            <View style={styles.block}>
              <View style={styles.blockHead}>
                <Text style={styles.blockTitle}>{t("bs.topWeek")}</Text>
                <Text style={styles.blockSub}>{t("bs.topWeekSub")}</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip} style={styles.stripWrap}>
                {top.map((p) => (
                  <PressableScale key={p.id} scaleTo={0.98} onPress={() => openTop(p)} style={styles.topTile} accessibilityLabel={p.name}>
                    <View>
                      <Avatar name={p.name} uri={p.photo ?? undefined} size={64} />
                      <View style={[styles.rankBadge, p.rank <= 3 && { backgroundColor: MEDAL[p.rank - 1] }]}>
                        <Text style={styles.rankText}>{p.rank}</Text>
                      </View>
                    </View>
                    <Text style={styles.topName} numberOfLines={1}>
                      {p.name}
                    </Text>
                    <View style={styles.topMeta}>
                      {!!p.country && <Flag country={p.country} size={11} />}
                      <Text style={styles.topMetaText} numberOfLines={1}>
                        {[abbrOf(p.position), p.age ? t("pr.age", { n: p.age }) : ""].filter(Boolean).join(" · ")}
                      </Text>
                    </View>
                    <Text style={styles.topViews}>{t("bs.views", { count: p.views })}</Text>
                  </PressableScale>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Jugadores por liga */}
          <View style={styles.block}>
            <View style={styles.blockHeadRow}>
              <View style={styles.flex}>
                <Text style={styles.blockTitle}>{t("bs.byLeague")}</Text>
                <Text style={styles.blockSub}>{t("bs.byLeagueSub")}</Text>
              </View>
              <Pressable onPress={() => setQuick({ key: "leagueCountry", title: t("bs.leagueCountry"), options: COUNTRIES.map((c) => ({ value: c.name, label: tc(c.name) })) })} style={styles.countryBtn}>
                {!!leagueCountry && <Flag country={leagueCountry} size={14} />}
                <Text style={styles.countryText} numberOfLines={1}>
                  {tc(leagueCountry)}
                </Text>
                <Ionicons name="chevron-down" size={14} color={COLORS.muted} />
              </Pressable>
            </View>
            {leagues === null ? (
              <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 20 }} />
            ) : leagues.length === 0 ? (
              <Text style={styles.blockSub}>{t("bs.noLeagues")}</Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip} style={styles.stripWrap}>
                {leagues.map((l) => (
                  <PressableScale key={l.id} scaleTo={0.98} onPress={() => openLeague({ id: l.id, name: l.name, country: leagueCountry })} style={styles.leagueTile} accessibilityLabel={l.name}>
                    <Crest name={l.name} logo={l.logoUrl} size={48} />
                    <Text style={styles.leagueName} numberOfLines={2}>
                      {l.name}
                    </Text>
                    {!!l.division && <Text style={styles.leagueDiv}>{tc(l.division)}</Text>}
                  </PressableScale>
                ))}
              </ScrollView>
            )}
          </View>

          <Text style={[styles.blockTitle, { marginTop: 22 }]}>{t("bs.recent")}</Text>
        </View>
      )}

      {!idle && <Text style={styles.count}>{live ? t("search.count", { count: total }) : t("search.count", { count: demo.length })}</Text>}
      {!!error && (
        <View style={styles.lock}>
          <Ionicons name="lock-closed-outline" size={16} color={COLORS.primaryDark} />
          <Text style={styles.lockText}>{error}</Text>
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.screen}>
      {live ? (
        <FlatList
          data={results}
          keyExtractor={(u) => u.id}
          contentContainerStyle={styles.content}
          ListHeaderComponent={header}
          keyboardShouldPersistTaps="handled"
          onEndReachedThreshold={0.4}
          onEndReached={() => !loading && results.length < total && run(results.length)}
          ListFooterComponent={loading ? <ActivityIndicator color={COLORS.primary} style={styles.loader} /> : undefined}
          ListEmptyComponent={!loading && !error ? <Text style={styles.empty}>{t("search.empty")}</Text> : undefined}
          renderItem={({ item, index }) => (
            <PlayerRow
              first={index === 0}
              onPress={() => onOpenUser?.(item)}
              p={{
                id: item.id,
                name: item.name,
                photo: item.imgUrl,
                position: item.isPlayer ? item.position : item.puesto || (item.role === "RECRUITER" ? t("bs.recruiter") : ""),
                isPlayer: item.isPlayer,
                age: item.age,
                country: item.nationality,
                club: item.hasClub ? item.club : item.isPlayer ? "" : item.agencyName || item.club,
                clubLogo: item.clubLogo,
                verified: item.verified,
              }}
            />
          )}
        />
      ) : (
        <FlatList
          data={demo}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.content}
          ListHeaderComponent={header}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={styles.empty}>{onlySaved ? t("search.emptySaved") : t("search.empty")}</Text>}
          renderItem={({ item, index }) => (
            <PlayerRow
              first={index === 0}
              onPress={() => onOpenPlayer(item)}
              p={{ id: item.id, name: item.name, photo: item.photo ?? null, position: item.position, isPlayer: true, age: item.age, country: item.country, club: item.club, verified: item.verified }}
            />
          )}
        />
      )}

      {/* Lista de opciones de un filtro rápido (se aplica al toque) */}
      <Modal visible={!!quick} transparent animationType="fade" onRequestClose={() => setQuick(null)}>
        <Pressable style={styles.backdrop} onPress={() => setQuick(null)} />
        {quick && (
          <View style={[styles.pick, { paddingBottom: insets.bottom + 10 }]}>
            <Text style={styles.sheetTitle}>{quick.title}</Text>
            <ScrollView style={styles.pickList}>
              {quick.options.map((o) => {
                const on = quick.key === "age" ? ageBand?.id === o.value : quick.key === "leagueCountry" ? leagueCountry === o.value : f[quick.key] === o.value;
                return (
                  <Pressable
                    key={o.value}
                    onPress={() => {
                      haptic.select();
                      if (quick.key === "leagueCountry") setLeagueCountry(o.value);
                      else if (quick.key === "age") {
                        const b = AGE_BANDS.find((x) => x.id === o.value)!;
                        setF((c) => (on ? { ...c, minAge: "", maxAge: "" } : { ...c, minAge: b.min ? String(b.min) : "", maxAge: b.max ? String(b.max) : "" }));
                      } else setF((c) => ({ ...c, [quick.key]: on ? "" : o.value }));
                      setQuick(null);
                    }}
                    style={styles.option}
                  >
                    {quick.key === "leagueCountry" && <Flag country={o.value} size={18} />}
                    <Text style={[styles.optionText, on && styles.optionOn]}>{o.label}</Text>
                    {on && <Ionicons name="checkmark" size={18} color={COLORS.primaryDark} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}
      </Modal>

      {/* Filtros completos, como la web */}
      <Modal visible={sheet} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSheet(false)}>
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Pressable onPress={() => setDraft({ ...EMPTY, role: draft.role })} hitSlop={8}>
              <Text style={styles.clear}>{t("search.clear")}</Text>
            </Pressable>
            <Text style={styles.sheetTitle}>{t("search.filters")}</Text>
            <Pressable onPress={() => setSheet(false)} hitSlop={8}>
              <Ionicons name="close" size={24} color={COLORS.ink} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
            <Text style={styles.group}>{t("bs.gPlayer")}</Text>
            <Select k="primaryPosition" label={t("search.position")} value={draft.primaryPosition} />
            <Select k="nationality" label={t("gs.nationality")} value={draft.nationality} />
            <Range a="minAge" b="maxAge" label={t("offer.age")} />
            <Range a="minHeight" b="maxHeight" label={t("profile.height")} unit="cm" />
            <Select k="skillfulFoot" label={t("search.foot")} value={draft.skillfulFoot} />
            <Select k="pasaporteUe" label={t("profile.euPassport")} value={draft.pasaporteUe} />
            <Select k="genre" label={t("offer.gender")} value={draft.genre} />

            <Text style={styles.group}>{t("bs.gLeague")}</Text>
            <Select k="currentLeagueCountry" label={t("bs.leagueCountry")} value={draft.currentLeagueCountry} />
            <Select k="currentLeagueId" label={t("gs.league")} value={draft.currentLeagueId} />

            <Text style={styles.group}>{t("bs.gMarket")}</Text>
            <Toggle k="availableForMarket" label={t("bs.available")} hint={t("bs.availableHint")} />
            <Toggle k="withoutAgent" label={t("bs.withoutAgent")} />
            <Toggle k="withMarketValue" label={t("bs.withValue")} />
            {draft.withMarketValue && <Range a="minMarketValueK" b="maxMarketValueK" label={t("bs.value")} unit="K €" />}

            <Text style={styles.group}>{t("bs.gStaff")}</Text>
            <Select k="puesto" label={t("gs.puesto")} value={draft.puesto} />
          </ScrollView>
          <View style={[styles.sheetFoot, { paddingBottom: insets.bottom + 12 }]}>
            <Pressable
              onPress={() => {
                haptic.select();
                if (draft.currentLeagueId) setLeagueLabel(leaguesOfCountry.find((l) => l.id === draft.currentLeagueId)?.name ?? leagueLabel);
                setF(draft);
                setSheet(false);
              }}
              style={styles.apply}
            >
              <Text style={styles.applyText}>{t("bs.apply")}</Text>
            </Pressable>
          </View>
        </View>

        {/* Lista de opciones de un filtro */}
        <Modal visible={!!pick} transparent animationType="fade" onRequestClose={() => setPick(null)}>
          <Pressable style={styles.backdrop} onPress={() => setPick(null)} />
          {pick && (
            <View style={[styles.pick, { paddingBottom: insets.bottom + 10 }]}>
              <Text style={styles.sheetTitle}>{pick.title}</Text>
              <ScrollView style={styles.pickList}>
                {pick.options.map((o) => {
                  const on = draft[pick.key] === o.value;
                  return (
                    <Pressable
                      key={o.value}
                      onPress={() => {
                        haptic.select();
                        setDraft((d) => ({
                          ...d,
                          [pick.key]: on ? "" : o.value,
                          ...(pick.key === "currentLeagueCountry" ? { currentLeagueId: "" } : {}),
                        }));
                        setPick(null);
                      }}
                      style={styles.option}
                    >
                      {(pick.key === "nationality" || pick.key === "currentLeagueCountry") && <Flag country={o.value} size={18} />}
                      <Text style={[styles.optionText, on && styles.optionOn]}>{o.label}</Text>
                      {on && <Ionicons name="checkmark" size={18} color={COLORS.primaryDark} />}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </Modal>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  seg: { flexDirection: "row", padding: 3, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface, marginTop: 12 },
  segItem: { flex: 1, height: 34, borderRadius: RADIUS.sm - 2, alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: COLORS.white, ...SHADOW.card },
  segText: { fontSize: 14, fontWeight: "600", color: COLORS.muted },
  segTextOn: { color: COLORS.ink },
  chipsWrap: { marginHorizontal: -16, marginTop: 10 },
  qchip: { flexDirection: "row", alignItems: "center", gap: 4, height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  qchipOn: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  qchipText: { fontSize: 13, fontWeight: "600", color: COLORS.ink, maxWidth: 180 },
  qchipTextOn: { color: COLORS.white },
  block: { marginTop: 22 },
  blockHead: { marginBottom: 2 },
  blockHeadRow: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  blockTitle: { fontSize: 18, fontWeight: "700", color: COLORS.ink },
  blockSub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  stripWrap: { marginHorizontal: -16, marginTop: 12 },
  strip: { gap: 10, paddingHorizontal: 16 },
  topTile: { width: 112, alignItems: "center", paddingVertical: 12, paddingHorizontal: 6, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  rankBadge: { position: "absolute", top: -4, left: -6, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5, backgroundColor: COLORS.ink, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: COLORS.white },
  rankText: { fontSize: 11, fontWeight: "800", color: COLORS.white },
  topName: { fontSize: 13, fontWeight: "700", color: COLORS.ink, marginTop: 8, maxWidth: 100 },
  topMeta: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  topMetaText: { fontSize: 12, color: COLORS.muted },
  topViews: { fontSize: 11, fontWeight: "600", color: COLORS.primaryDark, marginTop: 4 },
  countryBtn: { flexDirection: "row", alignItems: "center", gap: 5, height: 32, paddingHorizontal: 10, borderRadius: 16, backgroundColor: COLORS.surface, maxWidth: 150 },
  countryText: { fontSize: 13, fontWeight: "600", color: COLORS.ink, flexShrink: 1 },
  leagueTile: { width: 104, alignItems: "center", paddingVertical: 14, paddingHorizontal: 6, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  leagueName: { fontSize: 13, fontWeight: "700", color: COLORS.ink, textAlign: "center", marginTop: 8, lineHeight: 16 },
  leagueDiv: { fontSize: 11, color: COLORS.muted, marginTop: 2, textAlign: "center" },
  lock: { flexDirection: "row", gap: 8, alignItems: "flex-start", padding: 12, borderRadius: RADIUS.sm, backgroundColor: COLORS.primarySoft, marginTop: 12 },
  lockText: { flex: 1, fontSize: 13, color: COLORS.primaryDark, lineHeight: 18 },
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.8 },
  content: { padding: 16, paddingBottom: 40 },
  loader: { marginVertical: 20 },
  searchRow: { flexDirection: "row", gap: 10 },
  search: { flex: 1, height: 46, borderRadius: RADIUS.pill, backgroundColor: COLORS.white, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: COLORS.border },
  searchInput: { flex: 1, fontSize: 16, color: COLORS.ink, fontFamily: FONT.regular },
  filterBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  filterBtnOn: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  filterCount: { position: "absolute", top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: COLORS.primary, color: COLORS.white, fontSize: 11, fontWeight: "700", textAlign: "center", lineHeight: 18, overflow: "hidden" },
  chips: { gap: 8, paddingVertical: 2, paddingHorizontal: 16 },
  chip: { height: 34, paddingHorizontal: 14, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, justifyContent: "center" },
  chipOn: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  chipText: { fontSize: 13, color: COLORS.ink },
  chipTextOn: { color: COLORS.white, fontWeight: "600" },
  trial: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: RADIUS.sm, backgroundColor: COLORS.primarySoft, marginBottom: 8 },
  trialText: { flex: 1, fontSize: 13, color: COLORS.primaryDark },
  count: { fontSize: 13, color: COLORS.muted, marginBottom: 8 },
  error: { fontSize: 13, color: COLORS.danger, marginBottom: 8 },
  empty: { fontSize: 15, color: COLORS.muted, textAlign: "center", marginTop: 24 },
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.white, marginBottom: 10, ...SHADOW.card },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  name: { flexShrink: 1, fontSize: 16, fontWeight: "700", color: COLORS.ink },
  position: { fontSize: 13, fontWeight: "500", color: COLORS.ink, marginTop: 2 },
  abbr: { fontWeight: "800", color: COLORS.primaryDark },
  meta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  sheet: { flex: 1, backgroundColor: COLORS.white },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 56, paddingHorizontal: 20, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  sheetTitle: { fontSize: 17, fontWeight: "700", color: COLORS.ink, marginBottom: 6 },
  clear: { fontSize: 15, fontWeight: "600", color: COLORS.primaryDark },
  sheetBody: { padding: 20, paddingBottom: 40 },
  group: { fontSize: 12, fontWeight: "700", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.6, marginTop: 18, marginBottom: 8 },
  select: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  selectLabel: { fontSize: 12, color: COLORS.muted },
  selectRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 3 },
  selectValue: { flex: 1, fontSize: 16, color: COLORS.ink },
  placeholder: { color: COLORS.subtle },
  rangeWrap: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  rangeRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  rangeInput: { flex: 1, flexBasis: 0, minWidth: 0, height: 42, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface, paddingHorizontal: 12, fontSize: 16, color: COLORS.ink, fontFamily: FONT.regular },
  dash: { color: COLORS.muted },
  unit: { fontSize: 13, color: COLORS.muted },
  toggle: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  toggleLabel: { fontSize: 15, color: COLORS.ink },
  hint: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  sheetFoot: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  apply: { height: 50, borderRadius: RADIUS.sm, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  applyText: { fontSize: 16, fontWeight: "700", color: COLORS.white },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.35)" },
  pick: { position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "70%", backgroundColor: COLORS.white, borderTopLeftRadius: RADIUS.lg, borderTopRightRadius: RADIUS.lg, padding: 20 },
  pickList: { marginTop: 6 },
  option: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  optionText: { flex: 1, fontSize: 16, color: COLORS.ink },
  optionOn: { fontWeight: "700", color: COLORS.primaryDark },
});
