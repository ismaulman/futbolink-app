import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, SlideInDown, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Avatar from "../components/Avatar";
import Text from "../components/AppText";
import { MiniMove, SigningMove, TypeTag } from "../components/SigningBits";
import Flag from "../components/Flag";
import { tc } from "../i18n";
import { COLORS, FONT, RADIUS } from "../theme";
import { haptic } from "../ui/feedback";

// Fichajes reales (futbolink.net/fichajes): ventana de mercado, pestañas, filtros, buscador,
// más vistos de la semana, ranking de agencias, pulgar y detalle (que suma una visita).
type Tab = "latest" | "views" | "loans" | "free";
type Picker = null | "country" | "league" | "position";


const useF = () => {
  const { t, i18n } = useTranslation();
  const f = (k: string, o?: Record<string, unknown>) => t(`fich.${k}`, o);
  const win = (w: string) => {
    const [y, k] = w.split("-");
    return `${k === "W" ? f("winter") : f("summer")} ${y}`;
  };
  const date = (iso: string) => {
    const d = new Date(`${iso}T00:00:00`);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(i18n.language, { day: "numeric", month: "short", year: "numeric" });
  };
  return { f, t, win, date, lang: i18n.language };
};

// ------------------------------------------------------------ pulgar
function Like({ s, onChange }: { s: api.LiveSigning; onChange: (patch: Partial<api.LiveSigning>) => void }) {
  const { f } = useF();
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const logged = api.hasSession();
  return (
    <Pressable
      hitSlop={8}
      disabled={!logged}
      accessibilityLabel={s.liked ? f("likeRemove") : f("likeGive")}
      onPress={async () => {
        const next = !s.liked;
        if (next) {
          haptic.success();
          scale.value = withSequence(withTiming(1.12, { duration: 120 }), withTiming(1, { duration: 160 }));
        } else haptic.tap();
        onChange({ liked: next, likesCount: Math.max(0, (s.likesCount ?? 0) + (next ? 1 : -1)) });
        try {
          const r = await api.likeSigning(s.id);
          if (r && typeof r.likesCount === "number") onChange({ liked: !!r.liked, likesCount: r.likesCount });
        } catch {
          onChange({ liked: s.liked, likesCount: s.likesCount });
        }
      }}
      style={styles.metaBtn}
    >
      <Animated.View style={anim}>
        <Ionicons name={s.liked ? "thumbs-up" : "thumbs-up-outline"} size={17} color={s.liked ? COLORS.primaryDark : COLORS.muted} />
      </Animated.View>
      <Text style={[styles.metaText, s.liked && { color: COLORS.primaryDark }]}>{s.likesCount ?? 0}</Text>
    </Pressable>
  );
}

function PlayerLine({ s, size = 46 }: { s: api.LiveSigning; size?: number }) {
  const { f } = useF();
  return (
    <View style={styles.playerRow}>
      <Avatar name={s.playerName} uri={s.playerImgUrl ?? undefined} size={size} />
      <View style={styles.flex}>
        <View style={styles.rowC}>
          <Text style={[styles.playerName, size > 50 && { fontSize: 19 }]} numberOfLines={1}>
            {s.playerName}
          </Text>
          {!!s.playerNationality && <Flag country={s.playerNationality} size={14} />}
          {!!s.playerSecondNationality && <Flag country={s.playerSecondNationality} size={14} />}
        </View>
        <Text style={styles.sub} numberOfLines={1}>
          {[s.playerPosition ? tc(s.playerPosition) : "", s.playerAge ? f("ageYears", { age: s.playerAge }) : ""].filter(Boolean).join(" · ")}
        </Text>
      </View>
    </View>
  );
}

function SigningCard({ s, onOpen, onChange }: { s: api.LiveSigning; onOpen: () => void; onChange: (p: Partial<api.LiveSigning>) => void }) {
  const { f, date, lang } = useF();
  return (
    <Pressable onPress={onOpen} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.cardTop}>
        <PlayerLine s={s} />
        <TypeTag type={s.type} />
      </View>
      <View style={styles.moveWrap}>
        <SigningMove s={s} />
      </View>
      <View style={styles.cardFoot}>
        <View style={[styles.rowC, styles.flex]}>
          <Ionicons name="checkmark-circle" size={14} color={COLORS.primaryDark} />
          <Text style={styles.sub} numberOfLines={1}>
            {date(s.signingDate)}
            {s.agencyName ? ` · ${f("viaAgency", { agency: s.agencyName })}` : ""}
          </Text>
        </View>
        <View style={styles.rowC}>
          <View style={styles.metaBtn}>
            <Ionicons name="eye-outline" size={16} color={COLORS.muted} />
            <Text style={styles.metaText}>{(s.viewsCount ?? 0).toLocaleString(lang)}</Text>
          </View>
          <Like s={s} onChange={onChange} />
        </View>
      </View>
    </Pressable>
  );
}

// ------------------------------------------------------------ pantalla
export default function FichajesScreen({ onOpenPlayer }: { onOpenPlayer?: (id: string) => void }) {
  const { f, win, date, lang } = useF();
  const insets = useSafeAreaInsets();
  const [summary, setSummary] = useState<api.SigningsSummary | null>(null);
  const [windows, setWindows] = useState<string[]>([]);
  const [windowSel, setWindowSel] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("latest");
  const [country, setCountry] = useState("");
  const [league, setLeague] = useState("");
  const [position, setPosition] = useState("");
  const [q, setQ] = useState("");
  const [qd, setQd] = useState("");
  const [items, setItems] = useState<api.LiveSigning[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [top, setTop] = useState<api.LiveSigning[]>([]);
  const [ranking, setRanking] = useState<Awaited<ReturnType<typeof api.fetchSigningsRanking>>>([]);
  const [picker, setPicker] = useState<Picker>(null);
  const [open, setOpen] = useState<api.LiveSigning | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const reqId = useRef(0);

  useEffect(() => {
    const id = setTimeout(() => setQd(q.trim()), 350);
    return () => clearTimeout(id);
  }, [q]);

  // Ventanas, cifras y más vistos de la semana.
  const loadSummary = useCallback(async () => {
    try {
      const s = await api.fetchSigningsSummary();
      setSummary(s);
      setWindows(s.windows ?? []);
      setWindowSel((cur) => cur ?? (s.currentWindow || "all"));
    } catch {
      setWindowSel((cur) => cur ?? "all");
      setError(true);
    }
    api.fetchSigningsTopWeek().then(setTop).catch(() => undefined);
  }, []);
  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  // Al cambiar de ventana: cifras, opciones de filtros y ranking.
  useEffect(() => {
    if (windowSel === null) return;
    let alive = true;
    api
      .fetchSigningsSummary(windowSel)
      .then((s) => alive && setSummary(s))
      .catch(() => undefined);
    api
      .fetchSigningsRanking(windowSel)
      .then((r) => alive && setRanking(r))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [windowSel]);

  const query = useMemo(() => ({ window: windowSel ?? undefined, country, league, position, q: qd, tab }), [windowSel, country, league, position, qd, tab]);
  const load = useCallback(async () => {
    if (windowSel === null) return;
    const id = ++reqId.current;
    setError(false);
    try {
      const r = await api.fetchSignings({ ...query, page: 1 });
      if (id !== reqId.current) return;
      setItems(r.items);
      setTotal(r.total);
      setPage(1);
    } catch {
      if (id === reqId.current) {
        setError(true);
        setItems((cur) => cur ?? []);
      }
    }
  }, [query, windowSel]);
  useEffect(() => {
    setItems(null);
    load();
  }, [load]);

  const more = async () => {
    setLoadingMore(true);
    try {
      const r = await api.fetchSignings({ ...query, page: page + 1 });
      setItems((cur) => [...(cur ?? []), ...r.items.filter((x) => !cur?.some((y) => y.id === x.id))]);
      setPage((p) => p + 1);
    } catch {}
    setLoadingMore(false);
  };
  const patch = (id: string, p: Partial<api.LiveSigning>) => {
    setItems((cur) => cur?.map((x) => (x.id === id ? { ...x, ...p } : x)) ?? cur);
    setTop((cur) => cur.map((x) => (x.id === id ? { ...x, ...p } : x)));
    setOpen((cur) => (cur?.id === id ? { ...cur, ...p } : cur));
  };
  const openSigning = (s: api.LiveSigning) => {
    haptic.tap();
    setOpen(s);
    api.viewSigning(s.id);
  };

  const filtersActive = !!(country || league || position || qd);
  const leagues = (summary?.leagues ?? []).filter((l) => !country || l.country === country);
  const pickerOptions: string[] =
    picker === "country" ? summary?.countries ?? [] : picker === "league" ? Array.from(new Set(leagues.map((l) => l.league))) : picker === "position" ? summary?.positions ?? [] : [];
  const pickerValue = picker === "country" ? country : picker === "league" ? league : position;
  const setPickerValue = (v: string) => {
    haptic.select();
    if (picker === "country") {
      setCountry(v);
      setLeague("");
    } else if (picker === "league") setLeague(v);
    else setPosition(v);
    setPicker(null);
  };

  const showTop = tab === "latest" && !filtersActive && top.length > 0;

  return (
    <View style={styles.flex}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await Promise.all([loadSummary(), load()]);
              setRefreshing(false);
            }}
          />
        }
      >
        <View style={styles.pad}>
          <Text style={styles.subtitle}>{f("subtitle")}</Text>

          {/* cifras */}
          {summary && (
            <View style={styles.stats}>
              {[
                { v: summary.week, l: f("statWeek") },
                { v: summary.windowCount, l: windowSel && windowSel !== "all" ? f("statWindow", { window: win(windowSel) }) : f("statTotal") },
                { v: summary.agencies, l: f("statAgencies") },
              ].map((x, i) => (
                <View key={i} style={[styles.stat, i > 0 && styles.statSep]}>
                  <Text style={styles.statValue}>{(x.v ?? 0).toLocaleString(lang)}</Text>
                  <Text style={styles.statLabel} numberOfLines={2}>
                    {x.l}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.search}>
            <Ionicons name="search" size={17} color={COLORS.subtle} />
            <TextInput value={q} onChangeText={setQ} placeholder={f("searchPlaceholder")} placeholderTextColor={COLORS.subtle} style={styles.searchInput} returnKeyType="search" />
            {!!q && (
              <Pressable onPress={() => setQ("")} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={COLORS.subtle} />
              </Pressable>
            )}
          </View>
        </View>

        {/* ventanas de mercado */}
        {windows.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
            {["all", ...windows].map((w) => {
              const on = windowSel === w;
              return (
                <Pressable key={w} onPress={() => (haptic.select(), setWindowSel(w))} style={[styles.chip, on && styles.chipOn]}>
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{w === "all" ? f("allWindows") : win(w)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* pestañas */}
        <View style={styles.pad}>
          <View style={styles.tabs}>
            {(["latest", "views", "loans", "free"] as Tab[]).map((k) => (
              <Pressable key={k} onPress={() => (haptic.select(), setTab(k))} style={styles.tabBtn}>
                <Text style={[styles.segText, tab === k && styles.segTextOn]} numberOfLines={1} adjustsFontSizeToFit>
                  {f(`short_${k}`)}
                </Text>
                <View style={[styles.tabBar, tab === k && styles.tabBarOn]} />
              </Pressable>
            ))}
          </View>
        </View>

        {/* filtros */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {(
            [
              ["country", f("country"), country ? tc(country) : ""],
              ["league", f("league"), league],
              ["position", f("position"), position ? tc(position) : ""],
            ] as [Picker, string, string][]
          ).map(([k, label, val]) => (
            <Pressable key={k} onPress={() => (haptic.tap(), setPicker(k))} style={[styles.filter, !!val && styles.filterOn]}>
              {k === "country" && !!country && <Flag country={country} size={12} />}
              <Text style={[styles.filterText, !!val && { color: COLORS.primaryDark }]} numberOfLines={1}>
                {val || label}
              </Text>
              <Ionicons name="chevron-down" size={14} color={val ? COLORS.primaryDark : COLORS.muted} />
            </Pressable>
          ))}
          {filtersActive && (
            <Pressable
              onPress={() => {
                haptic.tap();
                setCountry("");
                setLeague("");
                setPosition("");
                setQ("");
              }}
              style={styles.clear}
            >
              <Text style={styles.clearText}>{f("clearFilters")}</Text>
            </Pressable>
          )}
        </ScrollView>

        {/* más vistos de la semana */}
        {showTop && (
          <View style={{ marginTop: 6 }}>
            <View style={styles.pad}>
              <Text style={styles.section}>{f("topWeekTitle")}</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
              {top.map((s, i) => (
                <Pressable key={s.id} onPress={() => openSigning(s)} style={({ pressed }) => [styles.topCard, pressed && styles.pressed]}>
                  <Text style={styles.topRank}>#{i + 1}</Text>
                  <Avatar name={s.playerName} uri={s.playerImgUrl ?? undefined} size={52} />
                  <Text style={styles.topName} numberOfLines={1}>
                    {s.playerName}
                  </Text>
                  <MiniMove s={s} size={24} />
                  <View style={styles.rowC}>
                    <Ionicons name="eye-outline" size={13} color={COLORS.muted} />
                    <Text style={styles.topViews}>{((s as any).views ?? s.viewsCount ?? 0).toLocaleString(lang)}</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {/* lista */}
        <View style={[styles.pad, { marginTop: 14 }]}>
          {items === null && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />}
          {error && items?.length === 0 && <Text style={styles.empty}>{f("loadError")}</Text>}
          {items && items.length === 0 && !error && (
            <View style={styles.emptyBox}>
              <Ionicons name="swap-horizontal" size={36} color={COLORS.subtle} />
              <Text style={styles.emptyTitle}>{filtersActive ? f("emptyFiltered") : f("emptyAll")}</Text>
              <Text style={styles.empty}>{f("emptyHint")}</Text>
            </View>
          )}
          {items?.map((s, i) => (
            <Animated.View key={s.id} entering={FadeIn.duration(180)}>
              <SigningCard s={s} onOpen={() => openSigning(s)} onChange={(p) => patch(s.id, p)} />
            </Animated.View>
          ))}
          {items && items.length < total && (
            <Pressable onPress={more} disabled={loadingMore} style={styles.moreBtn}>
              {loadingMore ? <ActivityIndicator color={COLORS.primaryDark} /> : <Text style={styles.moreText}>{f("loadMore")}</Text>}
            </Pressable>
          )}
        </View>

        {/* ranking de agencias */}
        {ranking.length > 0 && (
          <View style={[styles.pad, { marginTop: 18 }]}>
            <Text style={styles.section}>{f("rankingTitle")}</Text>
            <Text style={[styles.sub, { marginTop: -4, marginBottom: 10 }]}>
              {windowSel && windowSel !== "all" ? f("rankingSub", { window: win(windowSel) }) : f("rankingSubAll")}
            </Text>
            <View style={styles.group}>
              {ranking.slice(0, 10).map((r, i, arr) => (
                <View key={`${r.name}-${i}`} style={[styles.rankRow, i < arr.length - 1 && styles.divider]}>
                  <Text style={[styles.rankPos, i < 3 && { color: COLORS.primaryDark }]}>{i + 1}</Text>
                  <Avatar name={r.name} uri={r.agencyImgUrl ?? undefined} size={34} />
                  <Text style={[styles.playerName, styles.flex, { fontSize: 15 }]} numberOfLines={1}>
                    {r.name}
                  </Text>
                  <Text style={styles.rankCount}>{r.count}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <Text style={[styles.sub, styles.pad, { marginTop: 20, textAlign: "center" }]}>{f("footerNote")}</Text>
      </ScrollView>

      {/* elegir país / liga / posición */}
      <Modal visible={!!picker} transparent animationType="fade" onRequestClose={() => setPicker(null)}>
        <Pressable style={styles.backdrop} onPress={() => setPicker(null)}>
          <Animated.View entering={SlideInDown.duration(240)} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.grab} />
            <Text style={styles.sheetTitle}>{picker ? f(picker) : ""}</Text>
            <ScrollView style={{ maxHeight: 440 }}>
              {["", ...pickerOptions].map((o) => {
                const on = pickerValue === o;
                return (
                  <Pressable key={o || "all"} onPress={() => setPickerValue(o)} style={[styles.opt, on && styles.optOn]}>
                    {picker === "country" && !!o && <Flag country={o} size={18} />}
                    <Text style={[styles.optText, on && { color: COLORS.primaryDark, fontWeight: "700" }]}>{o ? (picker === "league" ? o : tc(o)) : f("clearFilters")}</Text>
                    {on && <Ionicons name="checkmark" size={18} color={COLORS.primaryDark} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Animated.View>
        </Pressable>
      </Modal>

      {/* detalle */}
      <Modal visible={!!open} transparent animationType="fade" onRequestClose={() => setOpen(null)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(null)}>
          {open && (
            <Animated.View entering={SlideInDown.duration(240)} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
              <Pressable>
                <View style={styles.grab} />
                <View style={[styles.rowC, { justifyContent: "space-between", marginBottom: 14 }]}>
                  <TypeTag type={open.type} />
                  <Text style={styles.sub}>{date(open.signingDate)}</Text>
                </View>
                <Pressable
                  disabled={!open.playerId || !onOpenPlayer}
                  onPress={() => {
                    const id = open.playerId!;
                    setOpen(null);
                    onOpenPlayer?.(id);
                  }}
                >
                  <PlayerLine s={open} size={60} />
                </Pressable>
                <View style={styles.detailMove}>
                  <SigningMove s={open} big />
                </View>
                {open.type === "BAJA" && <Text style={[styles.sub, { textAlign: "center" }]}>{f("releasedDestination")}</Text>}
                <View style={styles.confirmed}>
                  <Ionicons name="checkmark-circle" size={16} color={COLORS.primaryDark} />
                  <Text style={styles.confirmedText}>{f("confirmedBoth")}</Text>
                </View>
                {!!open.agencyName && (
                  <View style={[styles.rowC, { marginTop: 12, gap: 8 }]}>
                    <Avatar name={open.agencyName} uri={open.agencyImgUrl ?? undefined} size={28} />
                    <Text style={styles.sub}>{f("viaAgency", { agency: open.agencyName })}</Text>
                  </View>
                )}
                <View style={[styles.cardFoot, { marginTop: 16 }]}>
                  <View style={styles.metaBtn}>
                    <Ionicons name="eye-outline" size={18} color={COLORS.muted} />
                    <Text style={styles.metaText}>{(open.viewsCount ?? 0).toLocaleString(lang)}</Text>
                  </View>
                  <Like s={open} onChange={(p) => patch(open.id, p)} />
                </View>
                {!!open.playerId && !!onOpenPlayer && (
                  <Pressable
                    onPress={() => {
                      const id = open.playerId!;
                      setOpen(null);
                      onOpenPlayer(id);
                    }}
                    style={styles.profileBtn}
                  >
                    <Text style={styles.profileBtnText}>{f("seeProfile", { defaultValue: "Ver perfil" })}</Text>
                  </Pressable>
                )}
              </Pressable>
            </Animated.View>
          )}
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pad: { paddingHorizontal: 16 },
  rowC: { flexDirection: "row", alignItems: "center", gap: 5 },
  pressed: { opacity: 0.88 },
  subtitle: { fontSize: 14, color: COLORS.muted, marginTop: 4, marginBottom: 12 },
  stats: { flexDirection: "row", marginBottom: 14, paddingVertical: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  statSep: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: COLORS.border },
  tabs: { flexDirection: "row", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  tabBtn: { flex: 1, alignItems: "center", paddingTop: 10, gap: 8 },
  tabBar: { height: 2, alignSelf: "stretch", marginHorizontal: 10, borderRadius: 1, backgroundColor: "transparent" },
  tabBarOn: { backgroundColor: COLORS.primary },
  moveWrap: { paddingHorizontal: 10, paddingTop: 16, paddingBottom: 14 },
  stat: { flex: 1, paddingHorizontal: 12 },
  statValue: { fontSize: 22, fontWeight: "800", color: COLORS.ink, letterSpacing: -0.4 },
  statLabel: { fontSize: 12, color: COLORS.muted, marginTop: 1 },
  search: { height: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface },
  searchInput: { flex: 1, minWidth: 0, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink, padding: 0 },
  chipsRow: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  chip: { height: 34, paddingHorizontal: 13, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, justifyContent: "center" },
  chipOn: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  chipText: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  chipTextOn: { color: COLORS.white },
  segText: { fontSize: 14, fontWeight: "600", color: COLORS.muted },
  segTextOn: { color: COLORS.ink, fontWeight: "700" },
  filter: { flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 12, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, maxWidth: 200 },
  filterOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  filterText: { fontSize: 13, fontWeight: "600", color: COLORS.ink, flexShrink: 1 },
  clear: { height: 34, justifyContent: "center", paddingHorizontal: 6 },
  clearText: { fontSize: 13, fontWeight: "700", color: COLORS.danger },
  section: { fontSize: 18, fontWeight: "800", color: COLORS.ink, marginBottom: 10, letterSpacing: -0.3 },
  topCard: { width: 148, paddingVertical: 16, paddingHorizontal: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, alignItems: "center", gap: 8 },
  topRank: { position: "absolute", top: 10, left: 12, fontSize: 12, fontWeight: "800", color: COLORS.subtle },
  topName: { fontSize: 14, fontWeight: "700", color: COLORS.ink, maxWidth: 124 },
  topViews: { fontSize: 12, fontWeight: "600", color: COLORS.muted },
  card: { marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingHorizontal: 14, paddingTop: 14 },
  playerRow: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minWidth: 0 },
  playerName: { fontSize: 16, fontWeight: "700", color: COLORS.ink, flexShrink: 1 },
  sub: { fontSize: 13, color: COLORS.muted, lineHeight: 18 },
  pill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: RADIUS.pill },
  pillText: { fontSize: 11, fontWeight: "800" },
  move: { flexDirection: "row", alignItems: "flex-start", marginTop: 14, padding: 12, borderRadius: 14, backgroundColor: COLORS.surface },
  side: { flex: 1, alignItems: "center", gap: 6, minWidth: 0 },
  sideName: { fontSize: 13, fontWeight: "700", color: COLORS.ink, textAlign: "center" },
  noClub: { backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: COLORS.border },
  leagueRow: { flexDirection: "row", alignItems: "center", gap: 4, maxWidth: "100%" },
  leagueText: { fontSize: 11, color: COLORS.muted, flexShrink: 1 },
  arrow: { paddingTop: 12, paddingHorizontal: 6 },
  cardFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  metaBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 6, paddingVertical: 2 },
  metaText: { fontSize: 13, fontWeight: "700", color: COLORS.muted },
  empty: { fontSize: 14, color: COLORS.muted, textAlign: "center", marginTop: 6 },
  emptyBox: { alignItems: "center", gap: 6, paddingVertical: 30 },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: COLORS.ink, textAlign: "center" },
  moreBtn: { height: 46, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center", marginTop: 4 },
  moreText: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  group: { borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, overflow: "hidden" },
  rankRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12 },
  rankPos: { width: 22, fontSize: 15, fontWeight: "800", color: COLORS.muted, textAlign: "center" },
  rankCount: { fontSize: 16, fontWeight: "800", color: COLORS.ink },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 10 },
  grab: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: COLORS.divider, marginBottom: 12 },
  sheetTitle: { fontSize: 20, fontWeight: "700", color: COLORS.ink, marginBottom: 8 },
  opt: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 13, paddingHorizontal: 8, borderRadius: RADIUS.sm },
  optOn: { backgroundColor: COLORS.primarySoft },
  optText: { flex: 1, fontSize: 16, color: COLORS.ink },
  detailMove: { marginTop: 18, marginBottom: 6, paddingVertical: 16, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.border },
  confirmed: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "center", marginTop: 14 },
  confirmedText: { fontSize: 13, fontWeight: "700", color: COLORS.primaryDark },
  profileBtn: { height: 48, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginTop: 14 },
  profileBtnText: { fontSize: 16, fontWeight: "700", color: COLORS.white },
});
