import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import PlayerRow from "../components/PlayerRow";
import Text from "../components/AppText";
import Flag from "../components/Flag";
import { FilterLeague, SearchParams, SearchUser, fetchLeaguesForFilter, searchUsers } from "../api";
import { MOCK_PLAYERS, POSITIONS, Player, STAFF_PUESTOS } from "../data";
import { tc } from "../i18n";
import { LEAGUES, clubByName } from "../orgs";
import { COUNTRIES } from "../playerProfile";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import { haptic } from "../ui/feedback";

// Buscador de quien recluta, pensado para que se entienda a la primera: arriba el nombre,
// abajo los filtros como una lista de renglones grandes (nada que deslizar de costado), y
// los resultados aparecen solos debajo. Cada filtro abre una sola pantalla de opciones.
type Filters = {
  primaryPosition: string;
  puesto: string;
  age: string; // id de AGE_BANDS
  currentLeagueCountry: string;
  currentLeagueId: string;
  nationality: string;
  skillfulFoot: string;
  pasaporteUe: string;
  genre: string;
  availableForMarket: boolean;
  withoutAgent: boolean;
};
type PickKey = "primaryPosition" | "puesto" | "age" | "currentLeagueCountry" | "currentLeagueId" | "nationality" | "skillfulFoot" | "pasaporteUe" | "genre";

const EMPTY: Filters = {
  primaryPosition: "",
  puesto: "",
  age: "",
  currentLeagueCountry: "",
  currentLeagueId: "",
  nationality: "",
  skillfulFoot: "",
  pasaporteUe: "",
  genre: "",
  availableForMarket: false,
  withoutAgent: false,
};
const AGE_BANDS: { id: string; min?: number; max?: number }[] = [
  { id: "u21", max: 21 },
  { id: "22_25", min: 22, max: 25 },
  { id: "26_30", min: 26, max: 30 },
  { id: "30p", min: 31 },
];
const FEET = ["Derecho", "Izquierdo", "Ambos"];
const GENRES = ["Masculino", "Femenino"];
const PAGE = 20;
const DIV = ["primera", "segunda", "tercera", "cuarta", "quinta", "sexta", "septima", "octava", "novena", "decima"];
const divIdx = (d?: string | null) => {
  const k = String(d ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s*division\s*$/, "").trim();
  const i = DIV.indexOf(k);
  return i < 0 ? 99 : i;
};
const sortLeagues = (l: FilterLeague[]) => [...l].sort((a, b) => divIdx(a.division) - divIdx(b.division) || a.name.localeCompare(b.name, "es", { numeric: true }));

type Props = {
  initialQuery?: string;
  live?: boolean;
  savedIds: string[];
  onOpenPlayer: (player: Player) => void;
  onOpenUser?: (user: SearchUser) => void;
  onOpenUserId?: (id: string) => void;
  onToggleSave: (playerId: string) => void;
  country?: string;
};

export default function BuscarScreen({ initialQuery = "", live, onOpenPlayer, onOpenUser }: Props) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState(initialQuery);
  const [staff, setStaff] = useState(false);
  const [f, setF] = useState<Filters>(EMPTY);
  const [more, setMore] = useState(false);
  const [pick, setPick] = useState<PickKey | null>(null);
  const [leagues, setLeagues] = useState<FilterLeague[]>([]);
  const [leagueName, setLeagueName] = useState("");
  const [results, setResults] = useState<SearchUser[]>([]);
  const [total, setTotal] = useState(0);
  const [trial, setTrial] = useState<null | { remaining: number; limit: number }>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const band = AGE_BANDS.find((b) => b.id === f.age);
  const puestoEs = (id: string) => String(i18n.t(`puesto.${id}`, { lng: "es" }));
  const active = (Object.keys(f) as (keyof Filters)[]).filter((k) => (staff ? k !== "primaryPosition" : k !== "puesto") && f[k] !== "" && f[k] !== false).length;

  const params = (offset: number): SearchParams => ({
    name: query.trim() || undefined,
    role: "PLAYER",
    primaryPosition: !staff ? f.primaryPosition || undefined : undefined,
    puesto: staff && f.puesto ? puestoEs(f.puesto) : undefined,
    minAge: band?.min,
    maxAge: band?.max,
    currentLeagueCountry: f.currentLeagueCountry || undefined,
    currentLeagueId: f.currentLeagueId || undefined,
    nationality: f.nationality || undefined,
    skillfulFoot: f.skillfulFoot || undefined,
    pasaporteUe: f.pasaporteUe || undefined,
    genre: f.genre || undefined,
    availableForMarket: f.availableForMarket || undefined,
    withoutAgent: f.withoutAgent || undefined,
    limit: PAGE,
    offset,
  });

  // Cada búsqueda tiene su número: si llega tarde una anterior, no pisa los resultados nuevos.
  const needPuesto = staff && !f.puesto; // el staff se busca por puesto (Entrenador, Preparador físico…)
  const run = (offset = 0) => {
    if (!live) return;
    if (needPuesto) {
      seq.current++;
      setResults([]);
      setTotal(0);
      setLoading(false);
      setError("");
      return;
    }
    const my = ++seq.current;
    setLoading(true);
    setError("");
    searchUsers(params(offset))
      .then((r) => {
        if (my !== seq.current) return;
        // El servidor devuelve jugadores y staff juntos: se muestran los del tipo elegido.
        const users = r.users.filter((u) => (staff ? !u.isPlayer : u.isPlayer || !u.puesto));
        setResults((cur) => (offset === 0 ? users : [...cur, ...users.filter((u) => !cur.some((c) => c.id === u.id))]));
        setTotal(r.total);
        if (r.trial) setTrial({ remaining: r.trial.remaining, limit: r.trial.limit });
      })
      .catch((e: Error) => {
        if (my !== seq.current) return;
        if (offset === 0) setResults([]);
        setError(e.message);
      })
      .finally(() => my === seq.current && setLoading(false));
  };

  useEffect(() => {
    if (!live) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => run(0), query ? 450 : 150);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, query, f, staff]);

  // Ligas del país elegido (para el renglón "Liga").
  useEffect(() => {
    if (!f.currentLeagueCountry) return setLeagues([]);
    if (!live) {
      setLeagues(LEAGUES.filter((l) => l.country === f.currentLeagueCountry).map((l) => ({ id: l.id, name: l.name, division: l.division, logoUrl: l.logo ?? null })));
      return;
    }
    let alive = true;
    fetchLeaguesForFilter(f.currentLeagueCountry)
      .then((r) => alive && setLeagues(sortLeagues(r)))
      .catch(() => alive && setLeagues([]));
    return () => {
      alive = false;
    };
  }, [live, f.currentLeagueCountry]);

  // Demo: los mismos filtros sobre los jugadores de ejemplo.
  const demo = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (staff) return [];
    return MOCK_PLAYERS.filter((p) => {
      if (q && ![p.name, p.club, p.country].some((v) => v.toLowerCase().includes(q))) return false;
      if (f.primaryPosition && p.position !== f.primaryPosition) return false;
      if (band?.min && p.age < band.min) return false;
      if (band?.max && p.age > band.max) return false;
      if (f.nationality && p.country !== f.nationality) return false;
      if (f.skillfulFoot && p.foot !== f.skillfulFoot) return false;
      if (f.currentLeagueId && clubByName(p.club)?.leagueId !== f.currentLeagueId) return false;
      return true;
    });
  }, [query, f, band, staff]);

  // Opciones de cada filtro.
  const optionsOf = (k: PickKey): { value: string; label: string; flag?: boolean; hint?: string }[] => {
    switch (k) {
      case "primaryPosition":
        return POSITIONS.filter((p) => p !== "Todas").map((p) => ({ value: p, label: tc(p) }));
      case "puesto":
        return STAFF_PUESTOS.map((p) => ({ value: p, label: t(`puesto.${p}`) }));
      case "age":
        return AGE_BANDS.map((b) => ({ value: b.id, label: t(`bs.age_${b.id}`) }));
      case "currentLeagueCountry":
      case "nationality":
        return COUNTRIES.map((c) => ({ value: c.name, label: tc(c.name), flag: true }));
      case "currentLeagueId":
        return leagues.map((l) => ({ value: l.id, label: l.name, hint: l.division ? tc(l.division) : undefined }));
      case "skillfulFoot":
        return FEET.map((x) => ({ value: x, label: tc(x) }));
      case "pasaporteUe":
        return [
          { value: "Si", label: t("common.yes") },
          { value: "No", label: t("common.no") },
        ];
      case "genre":
        return GENRES.map((x) => ({ value: x, label: tc(x) }));
    }
  };
  const labelOf = (k: PickKey) =>
    ({
      primaryPosition: t("search.position"),
      puesto: t("gs.puesto"),
      age: t("offer.age"),
      currentLeagueCountry: t("bs2.country"),
      currentLeagueId: t("gs.league"),
      nationality: t("gs.nationality"),
      skillfulFoot: t("search.foot"),
      pasaporteUe: t("profile.euPassport"),
      genre: t("offer.gender"),
    })[k];
  const valueOf = (k: PickKey) => {
    const v = f[k];
    if (!v) return "";
    if (k === "age") return t(`bs.age_${v}`);
    if (k === "puesto") return t(`puesto.${v}`);
    if (k === "currentLeagueId") return leagueName || leagues.find((l) => l.id === v)?.name || "";
    if (k === "pasaporteUe") return v === "Si" ? t("common.yes") : t("common.no");
    return tc(v);
  };
  const choose = (k: PickKey, v: string) => {
    haptic.select();
    setPick(null);
    if (k === "currentLeagueId") setLeagueName(leagues.find((l) => l.id === v)?.name ?? "");
    setF((c) => ({ ...c, [k]: v, ...(k === "currentLeagueCountry" && v !== c.currentLeagueCountry ? { currentLeagueId: "" } : {}) }));
  };

  const Row = ({ k, last }: { k: PickKey; last?: boolean }) => {
    const disabled = k === "currentLeagueId" && !f.currentLeagueCountry;
    const val = valueOf(k);
    return (
      <Pressable
        onPress={() => !disabled && (haptic.tap(), setPick(k))}
        style={({ pressed }) => [styles.row, !last && styles.rowLine, pressed && { backgroundColor: COLORS.surface }]}
        accessibilityRole="button"
        accessibilityLabel={labelOf(k)}
      >
        <Text style={[styles.rowLabel, disabled && { color: COLORS.subtle }]}>{labelOf(k)}</Text>
        <View style={styles.rowRight}>
          {(k === "currentLeagueCountry" || k === "nationality") && !!f[k] && <Flag country={f[k]} size={16} />}
          <Text style={[styles.rowValue, !!val && styles.rowValueOn]} numberOfLines={1}>
            {val || (disabled ? t("bs2.pickCountryFirst") : t("bs2.any"))}
          </Text>
          {!!val ? (
            <Pressable onPress={() => setF((c) => ({ ...c, [k]: "", ...(k === "currentLeagueCountry" ? { currentLeagueId: "" } : {}) }))} hitSlop={12} accessibilityLabel={t("search.clear")}>
              <Ionicons name="close-circle" size={20} color={COLORS.subtle} />
            </Pressable>
          ) : (
            <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
          )}
        </View>
      </Pressable>
    );
  };
  const Toggle = ({ k, label, last }: { k: "availableForMarket" | "withoutAgent"; label: string; last?: boolean }) => (
    <View style={[styles.row, !last && styles.rowLine]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Switch value={f[k]} onValueChange={(v) => (haptic.select(), setF((c) => ({ ...c, [k]: v })))} trackColor={{ true: COLORS.primary, false: COLORS.border }} thumbColor={COLORS.white} />
    </View>
  );

  const count = live ? total : demo.length;
  const header = (
    <View>
      <Text style={styles.title}>{t("bs2.title")}</Text>
      <View style={styles.search}>
        <Ionicons name="search" size={20} color={COLORS.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t("bs2.placeholder")}
          placeholderTextColor={COLORS.subtle}
          style={styles.searchInput}
          autoCorrect={false}
          returnKeyType="search"
        />
        {!!query && (
          <Pressable onPress={() => setQuery("")} hitSlop={12} accessibilityLabel={t("search.clear")}>
            <Ionicons name="close-circle" size={20} color={COLORS.subtle} />
          </Pressable>
        )}
      </View>

      <View style={styles.seg}>
        {[false, true].map((s) => (
          <Pressable key={String(s)} onPress={() => (haptic.select(), setStaff(s))} style={[styles.segItem, staff === s && styles.segOn]} accessibilityState={{ selected: staff === s }}>
            <Text style={[styles.segText, staff === s && styles.segTextOn]}>{s ? t("bs2.staff") : t("bs.players")}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.filtersHead}>
        <Text style={styles.section}>{t("bs2.filters")}</Text>
        {active > 0 && (
          <Pressable onPress={() => (haptic.tap(), setF(EMPTY))} hitSlop={10}>
            <Text style={styles.link}>{t("bs2.clearAll")}</Text>
          </Pressable>
        )}
      </View>
      <View style={styles.card}>
        {staff ? <Row k="puesto" /> : <Row k="primaryPosition" />}
        <Row k="age" />
        <Row k="currentLeagueCountry" />
        <Row k="currentLeagueId" />
        {!staff && <Toggle k="availableForMarket" label={t("bs.availableShort")} />}
        <Toggle k="withoutAgent" label={t("bs.withoutAgent")} last={!more} />
        {more && (
          <>
            <Row k="nationality" />
            {!staff && <Row k="skillfulFoot" />}
            <Row k="pasaporteUe" />
            <Row k="genre" last />
          </>
        )}
      </View>
      <Pressable onPress={() => (haptic.tap(), setMore((m) => !m))} style={styles.moreBtn} hitSlop={6}>
        <Text style={styles.link}>{more ? t("bs2.lessFilters") : t("bs2.moreFilters")}</Text>
        <Ionicons name={more ? "chevron-up" : "chevron-down"} size={16} color={COLORS.primaryDark} />
      </Pressable>

      {!!trial && (
        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={18} color={COLORS.primaryDark} />
          <Text style={styles.noteText}>{t("bs.trial", { n: trial.remaining, limit: trial.limit })}</Text>
        </View>
      )}
      {!!error && (
        <View style={styles.note}>
          <Ionicons name="lock-closed-outline" size={18} color={COLORS.primaryDark} />
          <Text style={styles.noteText}>{error}</Text>
        </View>
      )}

      <View style={styles.resHead}>
        <Text style={styles.section}>{needPuesto ? t("bs2.staff") : loading && results.length === 0 ? t("bs2.searching") : staff ? t("bs2.countStaff", { count }) : t("bs2.countPlayers", { count })}</Text>
        {loading && <ActivityIndicator color={COLORS.primary} />}
      </View>
    </View>
  );

  const rowOf = (u: SearchUser) => ({
    id: u.id,
    name: u.name,
    photo: u.imgUrl,
    position: u.isPlayer ? u.position : u.puesto,
    isPlayer: u.isPlayer,
    age: u.age,
    country: u.nationality,
    club: u.hasClub ? u.club : "",
    clubLogo: u.clubLogo,
    verified: u.verified,
  });

  const pickOptions = pick ? optionsOf(pick) : [];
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
          ListEmptyComponent={!loading && !error ? <Text style={styles.empty}>{needPuesto ? t("bs2.pickPuesto") : t("bs2.none")}</Text> : undefined}
          renderItem={({ item, index }) => (
            <View style={styles.listItem}>
              <PlayerRow first={index === 0} onPress={() => onOpenUser?.(item)} p={rowOf(item)} />
            </View>
          )}
        />
      ) : (
        <FlatList
          data={demo}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.content}
          ListHeaderComponent={header}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={styles.empty}>{needPuesto ? t("bs2.pickPuesto") : t("bs2.none")}</Text>}
          renderItem={({ item, index }) => (
            <View style={styles.listItem}>
              <PlayerRow
                first={index === 0}
                onPress={() => onOpenPlayer(item)}
                p={{ id: item.id, name: item.name, photo: item.photo ?? null, position: item.position, isPlayer: true, age: item.age, country: item.country, club: item.club, verified: item.verified }}
              />
            </View>
          )}
        />
      )}

      {/* Una sola pantalla de opciones por filtro (nunca una ventana dentro de otra). */}
      <Modal visible={!!pick} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPick(null)}>
        {pick && (
          <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>{labelOf(pick)}</Text>
              <Pressable onPress={() => setPick(null)} hitSlop={12} accessibilityLabel={t("common.close")}>
                <Text style={styles.link}>{t("common.close")}</Text>
              </Pressable>
            </View>
            <ScrollView>
              <Pressable onPress={() => choose(pick, "")} style={styles.option}>
                <Text style={[styles.optionText, !f[pick] && styles.optionOn]}>{t("bs2.any")}</Text>
                {!f[pick] && <Ionicons name="checkmark" size={22} color={COLORS.primaryDark} />}
              </Pressable>
              {pickOptions.map((o) => {
                const on = f[pick] === o.value;
                return (
                  <Pressable key={o.value} onPress={() => choose(pick, o.value)} style={styles.option}>
                    {o.flag && <Flag country={o.value} size={20} />}
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.optionText, on && styles.optionOn]}>{o.label}</Text>
                      {!!o.hint && <Text style={styles.optionHint}>{o.hint}</Text>}
                    </View>
                    {on && <Ionicons name="checkmark" size={22} color={COLORS.primaryDark} />}
                  </Pressable>
                );
              })}
              {pick === "currentLeagueId" && pickOptions.length === 0 && <Text style={styles.empty}>{t("bs.noLeagues")}</Text>}
            </ScrollView>
          </View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: "700", color: COLORS.ink, marginBottom: 12, letterSpacing: -0.3 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, height: 52, paddingHorizontal: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  searchInput: { flex: 1, fontFamily: FONT.regular, fontSize: 17, color: COLORS.ink },
  seg: { flexDirection: "row", padding: 4, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, marginTop: 14 },
  segItem: { flex: 1, height: 44, borderRadius: RADIUS.sm, alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: COLORS.white, ...SHADOW.card },
  segText: { fontSize: 16, fontWeight: "600", color: COLORS.muted },
  segTextOn: { color: COLORS.ink },
  filtersHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 22, marginBottom: 8 },
  section: { fontSize: 18, fontWeight: "700", color: COLORS.ink },
  link: { fontSize: 15, fontWeight: "600", color: COLORS.primaryDark },
  card: { borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, paddingHorizontal: 14 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 56, gap: 12 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  rowLabel: { fontSize: 16, color: COLORS.ink },
  rowRight: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1, maxWidth: "62%" },
  rowValue: { fontSize: 16, color: COLORS.subtle, flexShrink: 1 },
  rowValueOn: { color: COLORS.primaryDark, fontWeight: "600" },
  moreBtn: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", paddingVertical: 12 },
  note: { flexDirection: "row", gap: 8, alignItems: "flex-start", padding: 12, borderRadius: RADIUS.sm, backgroundColor: COLORS.primarySoft, marginTop: 4 },
  noteText: { flex: 1, fontSize: 14, color: COLORS.primaryDark, lineHeight: 20 },
  resHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 18, marginBottom: 6 },
  listItem: { paddingHorizontal: 2 },
  empty: { fontSize: 15, color: COLORS.muted, textAlign: "center", paddingVertical: 28 },
  sheet: { flex: 1, backgroundColor: COLORS.white },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  sheetTitle: { fontSize: 20, fontWeight: "700", color: COLORS.ink },
  option: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  optionText: { fontSize: 17, color: COLORS.ink },
  optionHint: { fontSize: 13, color: COLORS.muted, marginTop: 1 },
  optionOn: { color: COLORS.primaryDark, fontWeight: "700" },
});
