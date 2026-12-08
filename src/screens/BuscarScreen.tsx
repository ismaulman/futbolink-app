import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Avatar from "../components/Avatar";
import Text from "../components/AppText";
import Flag from "../components/Flag";
import { abbrOf } from "../components/PositionField";
import { SearchParams, SearchUser, searchUsers } from "../api";
import { MOCK_PLAYERS, POSITIONS, Player, STAFF_PUESTOS } from "../data";
import { tc } from "../i18n";
import { LEAGUES } from "../orgs";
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
  onToggleSave: (playerId: string) => void;
};

const n = (v: string) => (v.trim() === "" ? undefined : Number(v));

export default function BuscarScreen({ initialQuery = "", live, savedIds, onOpenPlayer, onOpenUser, onToggleSave }: Props) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState(initialQuery);
  const [f, setF] = useState<Filters>(EMPTY);
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [sheet, setSheet] = useState(false);
  const [pick, setPick] = useState<null | { key: keyof Filters; title: string; options: { value: string; label: string }[] }>(null);
  const [onlySaved, setOnlySaved] = useState(false);
  const [results, setResults] = useState<SearchUser[]>([]);
  const [total, setTotal] = useState(0);
  const [trial, setTrial] = useState<null | { remaining: number; limit: number; resultsCap: number }>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const active = Object.entries(f).filter(([k, v]) => v !== "" && v !== false && !(k === "role" && !v)).length;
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
      return true;
    });
  }, [query, f, onlySaved, savedIds]);

  const openPick = (key: keyof Filters, title: string, options: { value: string; label: string }[]) => {
    haptic.select();
    setPick({ key, title, options });
  };
  const leaguesOfCountry = LEAGUES.filter((l) => !draft.currentLeagueCountry || l.country === draft.currentLeagueCountry);
  const leagueName = LEAGUES.find((l) => l.id === draft.currentLeagueId)?.name ?? "";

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
        </View>
        <Pressable
          onPress={() => {
            setDraft(f);
            setSheet(true);
          }}
          style={[styles.filterBtn, active > 0 && styles.filterBtnOn]}
        >
          <Ionicons name="options-outline" size={20} color={active > 0 ? COLORS.white : COLORS.ink} />
          {active > 0 && <Text style={styles.filterCount}>{active}</Text>}
        </Pressable>
      </View>

      {/* Tipo de perfil, como las pestañas de la web */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {(
          [
            ["", t("bs.all")],
            ["PLAYER", t("bs.players")],
            ["RECRUITER", t("bs.recruiters")],
          ] as [Filters["role"], string][]
        ).map(([v, l]) => (
          <Pressable key={l} onPress={() => setF((c) => ({ ...c, role: v }))} style={[styles.chip, f.role === v && !onlySaved && styles.chipOn]}>
            <Text style={[styles.chipText, f.role === v && !onlySaved && styles.chipTextOn]}>{l}</Text>
          </Pressable>
        ))}
        {!live && (
          <Pressable onPress={() => setOnlySaved((v) => !v)} style={[styles.chip, onlySaved && styles.chipOn]}>
            <Text style={[styles.chipText, onlySaved && styles.chipTextOn]}>{t("search.tabSaved")}</Text>
          </Pressable>
        )}
      </ScrollView>

      {!!trial && (
        <View style={styles.trial}>
          <Ionicons name="flash-outline" size={16} color={COLORS.primaryDark} />
          <Text style={styles.trialText}>{t("bs.trial", { n: trial.remaining, limit: trial.limit })}</Text>
        </View>
      )}
      <Text style={styles.count}>{live ? t("search.count", { count: total }) : t("search.count", { count: demo.length })}</Text>
      {!!error && <Text style={styles.error}>{error}</Text>}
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
          ListEmptyComponent={!loading ? <Text style={styles.empty}>{t("search.empty")}</Text> : undefined}
          renderItem={({ item }) => (
            <Pressable onPress={() => onOpenUser?.(item)} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
              <Avatar name={item.name} uri={item.imgUrl ?? undefined} size={54} />
              <View style={styles.flex}>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  {item.verified && <Ionicons name="checkmark-circle" size={15} color={COLORS.primary} />}
                </View>
                {item.isPlayer ? (
                  <Text style={styles.position} numberOfLines={1}>
                    {!!item.position && <Text style={styles.abbr}>{abbrOf(item.position)} </Text>}
                    {tc(item.position)}
                    {item.age ? ` · ${t("player.age", { count: item.age })}` : ""}
                  </Text>
                ) : (
                  <Text style={styles.position} numberOfLines={1}>
                    {item.puesto || (item.role === "RECRUITER" ? t("bs.recruiter") : "")}
                  </Text>
                )}
                <Text style={styles.meta} numberOfLines={1}>
                  {!!item.nationality && <Flag country={item.nationality} size={12} />} {[tc(item.nationality), item.club || item.agencyName, item.height].filter(Boolean).join(" · ")}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
            </Pressable>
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
          renderItem={({ item }) => (
            <Pressable onPress={() => onOpenPlayer(item)} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
              <Avatar name={item.name} size={54} />
              <View style={styles.flex}>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  {item.verified && <Ionicons name="checkmark-circle" size={15} color={COLORS.primary} />}
                </View>
                <Text style={styles.position} numberOfLines={1}>
                  <Text style={styles.abbr}>{abbrOf(item.position)} </Text>
                  {tc(item.position)} · {t("player.age", { count: item.age })}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  <Flag country={item.country} size={12} /> {tc(item.country)} · {item.club} · {item.height}
                </Text>
              </View>
              <Pressable onPress={() => onToggleSave(item.id)} hitSlop={10}>
                <Ionicons name={savedIds.includes(item.id) ? "bookmark" : "bookmark-outline"} size={20} color={savedIds.includes(item.id) ? COLORS.primary : COLORS.muted} />
              </Pressable>
            </Pressable>
          )}
        />
      )}

      {/* Filtros completos, como la web */}
      <Modal visible={sheet} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSheet(false)}>
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Pressable onPress={() => setDraft(EMPTY)} hitSlop={8}>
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
  screen: { flex: 1, backgroundColor: COLORS.surface },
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
  chips: { gap: 8, paddingVertical: 12 },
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
