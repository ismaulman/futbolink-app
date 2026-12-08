import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import Flag from "../components/Flag";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import Avatar from "../components/Avatar";
import Crest from "../components/Crest";
import { abbrOf } from "../components/PositionField";
import { AGENCY_PUESTOS, MOCK_PLAYERS, Player, POSITIONS, STAFF_PUESTOS } from "../data";
import { tc } from "../i18n";
import { CLUBS, Club, LEAGUES, League, clubByName, leagueById } from "../orgs";
import { MOCK_PROS, Pro } from "../people";
import { SearchUser, requestRepresentation, searchPages, searchUsers } from "../api";
import { clubFrom, leagueFrom } from "../liveData";
import Avatar2 from "../components/Avatar";
import { Alert } from "react-native";
import { MOCK_AGENTS, RepRequest } from "../representation";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import { haptic } from "../ui/feedback";

// Buscador de personas y páginas, como la barra de búsqueda de la web.
// - "player": jugador puro → Personas, Páginas y Representación; filtros reducidos
//   (posición, puesto, nacionalidad y liga), sin datos de contacto.
// - "pro": staff que busca trabajo → Personas y Páginas con los mismos filtros.
// - "recruit": quien recluta → búsqueda rápida; los filtros completos están en Buscar.
export type SearchMode = "player" | "pro" | "recruit";

type Props = {
  mode: SearchMode;
  live?: boolean;
  userId?: string;
  onOpenUser?: (u: SearchUser) => void;
  initialTab?: "people" | "pages" | "rep";
  repAgentId: string | null;
  repRequests: RepRequest[];
  onBack: () => void;
  onOpenPlayer: (p: Player) => void;
  onOpenClub: (c: Club) => void;
  onOpenLeague: (l: League) => void;
  onOpenRepresentation: () => void;
  onAdvanced?: (query: string) => void;
};

type Tab = "people" | "pages" | "rep";
type PageKind = "all" | "club" | "league" | "agency";
const ANY = "";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

const leagueOfPlayer = (p: Player) => {
  const c = clubByName(p.club);
  return c ? leagueById(c.leagueId) : undefined;
};

type Sheet = { key: "position" | "puesto" | "country" | "league"; title: string; options: { value: string; label: string }[] } | null;

export default function SearchScreen({ mode, live, userId, onOpenUser, initialTab, repAgentId, repRequests, onBack, onOpenPlayer, onOpenClub, onOpenLeague, onOpenRepresentation, onAdvanced }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Tab>(initialTab ?? "people");
  const [pageKind, setPageKind] = useState<PageKind>("all");
  const [f, setF] = useState({ position: ANY, puesto: ANY, country: ANY, league: ANY });
  const [sheet, setSheet] = useState<Sheet>(null);
  const showFilters = mode !== "recruit";
  const q = norm(query.trim());
  const { i18n } = useTranslation();

  // Con sesión: personas, páginas y agencias del servidor, como el buscador de la web.
  const [livePeople, setLivePeople] = useState<SearchUser[] | null>(null);
  const [livePages, setLivePages] = useState<any[] | null>(null);
  const [liveAgencies, setLiveAgencies] = useState<any[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string[]>([]);
  useEffect(() => {
    if (!live) return;
    const id = setTimeout(() => {
      setBusy(true);
      const puesto = f.puesto && f.puesto !== "player" ? String(i18n.t(`puesto.${f.puesto}`, { lng: "es" })) : undefined;
      searchUsers({
        name: query.trim() || undefined,
        primaryPosition: f.position || undefined,
        nationality: f.country || undefined,
        puesto,
        role: f.puesto === "player" ? "PLAYER" : undefined,
        currentLeagueId: LEAGUES.find((l) => l.name === f.league)?.id,
        limit: 30,
        offset: 0,
      })
        .then((r) => setLivePeople(r.users))
        .catch(() => setLivePeople([]))
        .finally(() => setBusy(false));
      const type = pageKind === "club" ? "CLUB" : pageKind === "league" ? "LEAGUE" : pageKind === "agency" ? "AGENCY" : undefined;
      searchPages({ q: query.trim() || undefined, type, limit: 30 })
        .then((r) => setLivePages(r.data))
        .catch(() => setLivePages([]));
      if (mode === "player")
        searchPages({ q: query.trim() || undefined, type: "AGENCY", limit: 30 })
          .then((r) => setLiveAgencies(r.data))
          .catch(() => setLiveAgencies([]));
    }, 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, query, f, pageKind]);

  const askRep = (page: any) => {
    if (!userId || !page.ownerId) return Alert.alert(t("gs.noOwner"));
    requestRepresentation(userId, page.ownerId)
      .then(() => {
        setSent((c) => [...c, page.id]);
        haptic.success();
      })
      .catch((e: Error) => Alert.alert(t("rep.sendError"), e.message));
  };

  const tabs: [Tab, string][] = [
    ["people", t("gs.people")],
    ["pages", t("gs.pages")],
    ...(mode === "player" ? ([["rep", t("gs.rep")]] as [Tab, string][]) : []),
  ];

  // ---------- personas
  const people = useMemo(() => {
    const playerRows = MOCK_PLAYERS.filter((p) => {
      if (f.puesto && f.puesto !== "player") return false;
      if (f.position && p.position !== f.position && p.secondaryPosition !== f.position) return false;
      if (f.country && p.country !== f.country) return false;
      if (f.league && leagueOfPlayer(p)?.name !== f.league) return false;
      if (!q) return true;
      return [p.name, p.club, p.country, p.position].some((x) => norm(x).includes(q));
    }).map((p) => ({ kind: "player" as const, p }));
    const proRows = MOCK_PROS.filter((r) => {
      if (f.position || f.league) return false;
      if (f.puesto && (f.puesto === "player" || r.puesto !== f.puesto)) return false;
      if (f.country && r.country !== f.country) return false;
      if (!q) return true;
      return [r.name, r.org, r.country, t(`puesto.${r.puesto}`)].some((x) => norm(x).includes(q));
    }).map((r) => ({ kind: "pro" as const, r }));
    return [...playerRows, ...proRows];
  }, [q, f, t]);

  // ---------- páginas
  const pages = useMemo(() => {
    const clubs = CLUBS.filter((c) => !q || norm(c.name).includes(q) || norm(c.city).includes(q)).map((c) => ({ kind: "club" as const, c }));
    const leagues = LEAGUES.filter((l) => !q || norm(l.name).includes(q) || norm(l.country).includes(q)).map((l) => ({ kind: "league" as const, l }));
    const agencies = MOCK_AGENTS.filter((a) => a.kind === "agency" && (!q || norm(a.name).includes(q) || norm(a.country).includes(q))).map((a) => ({ kind: "agency" as const, a }));
    const all = [...clubs, ...leagues, ...agencies];
    return pageKind === "all" ? all : all.filter((x) => x.kind === pageKind);
  }, [q, pageKind]);

  const countries = useMemo(() => [...new Set([...MOCK_PLAYERS.map((p) => p.country), ...MOCK_PROS.map((r) => r.country)])].sort(), []);
  const activeFilters = Object.values(f).filter(Boolean).length;

  const openSheet = (key: NonNullable<Sheet>["key"]) => {
    haptic.select();
    if (key === "position")
      setSheet({ key, title: t("search.position"), options: POSITIONS.filter((p) => p !== "Todas").map((p) => ({ value: p, label: tc(p) })) });
    if (key === "puesto")
      setSheet({
        key,
        title: t("gs.puesto"),
        options: [{ value: "player", label: t("gs.player") }, ...[...STAFF_PUESTOS, ...AGENCY_PUESTOS].map((p) => ({ value: p, label: t(`puesto.${p}`) }))],
      });
    if (key === "country") setSheet({ key, title: t("gs.nationality"), options: countries.map((c) => ({ value: c, label: tc(c) })) });
    if (key === "league") setSheet({ key, title: t("gs.league"), options: LEAGUES.map((l) => ({ value: l.name, label: l.name })) });
  };

  const labelOf = (key: keyof typeof f) => {
    const v = f[key];
    if (!v) return null;
    if (key === "puesto") return v === "player" ? t("gs.player") : t(`puesto.${v}`);
    return tc(v);
  };

  const repStatus = (agentId: string) => {
    if (repAgentId === agentId) return "mine";
    const r = repRequests.find((x) => x.agentId === agentId && x.byPlayer && x.status === "PENDING");
    return r ? "pending" : null;
  };

  const Pill = ({ k, label }: { k: keyof typeof f; label: string }) => {
    const value = labelOf(k);
    return (
      <Pressable onPress={() => openSheet(k)} style={[styles.pill, value && styles.pillOn]}>
        <Text style={[styles.pillText, value && styles.pillTextOn]} numberOfLines={1}>
          {value ?? label}
        </Text>
        <Ionicons name="chevron-down" size={14} color={value ? COLORS.white : COLORS.muted} />
      </Pressable>
    );
  };

  return (
    <View style={styles.screen}>
      {/* Barra de búsqueda */}
      <View style={styles.bar}>
        <Pressable onPress={onBack} hitSlop={10} style={styles.back} accessibilityLabel={t("auth.back")}>
          <Ionicons name="chevron-back" size={24} color={COLORS.ink} />
        </Pressable>
        <View style={styles.input}>
          <Ionicons name="search" size={17} color={COLORS.subtle} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t("gs.placeholder")}
            placeholderTextColor={COLORS.subtle}
            style={styles.inputText}
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
          />
          {!!query && (
            <Pressable onPress={() => setQuery("")} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={COLORS.subtle} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Pestañas */}
      <View style={styles.tabs}>
        {tabs.map(([key, label]) => {
          const on = tab === key;
          const count = key === "people" ? people.length : key === "pages" ? pages.length : 0;
          return (
            <Pressable
              key={key}
              onPress={() => {
                haptic.select();
                setTab(key);
              }}
              style={styles.tab}
            >
              <Text style={[styles.tabText, on && styles.tabTextOn]}>
                {label}
                {count > 0 && key !== "rep" ? ` ${count}` : ""}
              </Text>
              {on && <View style={styles.tabBar} />}
            </Pressable>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 30 }]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {tab === "people" && (
          <>
            {showFilters && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills} style={styles.bleed}>
                <Pill k="position" label={t("search.position")} />
                <Pill k="puesto" label={t("gs.puesto")} />
                <Pill k="country" label={t("gs.nationality")} />
                <Pill k="league" label={t("gs.league")} />
                {activeFilters > 0 && (
                  <Pressable onPress={() => setF({ position: ANY, puesto: ANY, country: ANY, league: ANY })} style={styles.clear}>
                    <Text style={styles.clearText}>{t("search.clear")}</Text>
                  </Pressable>
                )}
              </ScrollView>
            )}

            {mode === "recruit" && onAdvanced && (
              <Pressable onPress={() => onAdvanced(query)} style={({ pressed }) => [styles.advanced, pressed && styles.pressed]}>
                <View style={styles.advancedIcon}>
                  <Ionicons name="options-outline" size={18} color={COLORS.primaryDark} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle}>{t("gs.advanced")}</Text>
                  <Text style={styles.rowSub}>{t("gs.advancedSub")}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
              </Pressable>
            )}

            <Text style={styles.section}>{q || activeFilters ? t("gs.results") : t("gs.suggestions")}</Text>
            {live ? (
              <>
                {busy && !livePeople && <ActivityIndicator color={COLORS.primary} style={styles.loader} />}
                {livePeople?.length === 0 && <Text style={styles.empty}>{t("gs.noResults")}</Text>}
                {livePeople?.map((u, i) => (
                  <Pressable key={u.id} onPress={() => onOpenUser?.(u)} style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && styles.pressed]}>
                    <Avatar2 name={u.name} uri={u.imgUrl ?? undefined} size={46} />
                    <View style={styles.flex}>
                      <View style={styles.nameRow}>
                        <Text style={styles.rowTitle} numberOfLines={1}>{u.name}</Text>
                        {u.verified && <Ionicons name="checkmark-circle" size={15} color={COLORS.primary} />}
                      </View>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {u.isPlayer ? [u.position && `${abbrOf(u.position)} · ${tc(u.position)}`, u.age].filter(Boolean).join(" · ") : u.puesto || u.agencyName}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {!!u.nationality && <Flag country={u.nationality} size={12} />} {[tc(u.nationality), u.club].filter(Boolean).join(" · ")}
                      </Text>
                    </View>
                    <Text style={styles.tag}>{u.isPlayer ? t("gs.player") : u.role === "RECRUITER" ? t("gs.agent") : t("gs.staff")}</Text>
                  </Pressable>
                ))}
              </>
            ) : (
              <>
            {people.length === 0 && <Text style={styles.empty}>{t("gs.noResults")}</Text>}
            <View style={styles.list}>
              {people.map((row, i) =>
                row.kind === "player" ? (
                  <Animated.View key={row.p.id} entering={FadeInDown.delay(Math.min(i, 8) * 25).duration(220)}>
                    <Pressable onPress={() => onOpenPlayer(row.p)} style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && styles.pressed]}>
                      <Avatar name={row.p.name} size={46} />
                      <View style={styles.flex}>
                        <View style={styles.nameRow}>
                          <Text style={styles.rowTitle} numberOfLines={1}>
                            {row.p.name}
                          </Text>
                          {row.p.verified && <Ionicons name="checkmark-circle" size={15} color={COLORS.primary} />}
                        </View>
                        <Text style={styles.rowSub} numberOfLines={1}>
                          {abbrOf(row.p.position)} · {tc(row.p.position)} · {row.p.age}
                        </Text>
                        <Text style={styles.rowSub} numberOfLines={1}>
                          <Flag country={row.p.country} size={12} /> {row.p.club}
                        </Text>
                      </View>
                      <Text style={styles.tag}>{t("gs.player")}</Text>
                    </Pressable>
                  </Animated.View>
                ) : (
                  <Animated.View key={row.r.id} entering={FadeInDown.delay(Math.min(i, 8) * 25).duration(220)}>
                    <ProRow pro={row.r} first={i === 0} />
                  </Animated.View>
                ),
              )}
            </View>
              </>
            )}
            {mode !== "recruit" && <Text style={styles.note}>{t("gs.privacyNote")}</Text>}
          </>
        )}

        {tab === "pages" && (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills} style={styles.bleed}>
              {(["all", "club", "league", "agency"] as PageKind[]).map((k) => {
                const on = pageKind === k;
                return (
                  <Pressable
                    key={k}
                    onPress={() => {
                      haptic.select();
                      setPageKind(k);
                    }}
                    style={[styles.pill, on && styles.pillOn]}
                  >
                    <Text style={[styles.pillText, on && styles.pillTextOn]}>{t(`gs.kind_${k}`)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {live ? (
              <View style={styles.mt}>
                {livePages?.length === 0 && <Text style={styles.empty}>{t("gs.noResults")}</Text>}
                {livePages?.map((p, i) => {
                  const kind = p.type === "CLUB" ? "club" : p.type === "LEAGUE" ? "league" : "agency";
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => (p.type === "CLUB" ? onOpenClub(clubFrom(p)) : p.type === "LEAGUE" ? onOpenLeague(leagueFrom(p)) : undefined)}
                      style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && styles.pressed]}
                    >
                      <Crest name={p.name} logo={p.logoUrl} size={44} />
                      <View style={styles.flex}>
                        <Text style={styles.rowTitle} numberOfLines={1}>{p.name}</Text>
                        <Text style={styles.rowSub} numberOfLines={1}>
                          {!!p.country && <Flag country={p.country} size={12} />} {[tc(p.country ?? ""), p.region].filter(Boolean).join(" · ")}
                        </Text>
                      </View>
                      <Text style={styles.tag}>{t(`gs.kind_${kind}`)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <>
            {pages.length === 0 && <Text style={styles.empty}>{t("gs.noResults")}</Text>}
            <View style={[styles.list, styles.mt]}>
              {pages.map((row, i) => {
                const key = row.kind === "club" ? row.c.id : row.kind === "league" ? row.l.id : row.a.id;
                const name = row.kind === "club" ? row.c.name : row.kind === "league" ? row.l.name : row.a.name;
                const sub =
                  row.kind === "club"
                    ? `${row.c.city} · ${leagueById(row.c.leagueId)?.name ?? ""}`
                    : row.kind === "league"
                      ? `${tc(row.l.country)} · ${row.l.division}`
                      : tc(row.a.country);
                const onPress = () => {
                  if (row.kind === "club") onOpenClub(row.c);
                  else if (row.kind === "league") onOpenLeague(row.l);
                  else if (mode === "player") onOpenRepresentation();
                };
                return (
                  <Pressable key={key} onPress={onPress} style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && styles.pressed]}>
                    <Crest name={name} size={44} />
                    <View style={styles.flex}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {name}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {sub}
                      </Text>
                    </View>
                    <Text style={styles.tag}>{t(`gs.kind_${row.kind}`)}</Text>
                  </Pressable>
                );
              })}
            </View>
              </>
            )}
          </>
        )}

        {tab === "rep" && (
          <Animated.View entering={FadeIn.duration(200)}>
            <View style={styles.repIntro}>
              <Text style={styles.repTitle}>{t("gs.repTitle")}</Text>
              <Text style={styles.rowSub}>{t("gs.repBody")}</Text>
            </View>
            {live ? (
              <View>
                {liveAgencies?.length === 0 && <Text style={styles.empty}>{t("gs.noResults")}</Text>}
                {liveAgencies?.map((p, i) => (
                  <View key={p.id} style={[styles.row, i > 0 && styles.divider]}>
                    <Crest name={p.name} logo={p.logoUrl} size={44} />
                    <View style={styles.flex}>
                      <Text style={styles.rowTitle} numberOfLines={1}>{p.name}</Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {!!p.country && <Flag country={p.country} size={12} />} {tc(p.country ?? "")}
                      </Text>
                    </View>
                    {sent.includes(p.id) ? (
                      <Text style={styles.statusPending}>{t("gs.sent")}</Text>
                    ) : p.ownerId ? (
                      <Pressable onPress={() => askRep(p)} style={({ pressed }) => [styles.reqBtn, pressed && styles.pressed]}>
                        <Text style={styles.reqText}>{t("gs.request")}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : (
            <View style={styles.list}>
              {MOCK_AGENTS.filter((a) => !q || norm(a.name).includes(q) || norm(a.country).includes(q)).map((a, i) => {
                const st = repStatus(a.id);
                return (
                  <View key={a.id} style={[styles.row, i > 0 && styles.divider]}>
                    {a.kind === "agency" ? <Crest name={a.name} size={44} /> : <Avatar name={a.name} size={44} />}
                    <View style={styles.flex}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {a.name}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {a.kind === "agency" ? t("gs.kind_agency") : t("gs.agent")} · <Flag country={a.country} size={12} /> {tc(a.country)}
                      </Text>
                    </View>
                    {st === "mine" ? (
                      <Text style={styles.statusOk}>{t("gs.yourAgent")}</Text>
                    ) : st === "pending" ? (
                      <Text style={styles.statusPending}>{t("gs.sent")}</Text>
                    ) : (
                      <Pressable onPress={onOpenRepresentation} style={({ pressed }) => [styles.reqBtn, pressed && styles.pressed]}>
                        <Text style={styles.reqText}>{t("gs.request")}</Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </View>
            )}
          </Animated.View>
        )}
      </ScrollView>

      {/* Hoja de opciones de un filtro */}
      <Modal visible={!!sheet} transparent animationType="fade" onRequestClose={() => setSheet(null)}>
        <Pressable style={styles.backdrop} onPress={() => setSheet(null)} />
        {sheet && (
          <Animated.View entering={FadeInDown.duration(220)} style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
            <View style={styles.grabber} />
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>{sheet.title}</Text>
              {!!f[sheet.key] && (
                <Pressable
                  onPress={() => {
                    setF((c) => ({ ...c, [sheet.key]: ANY }));
                    setSheet(null);
                  }}
                  hitSlop={8}
                >
                  <Text style={styles.clearText}>{t("search.clear")}</Text>
                </Pressable>
              )}
            </View>
            <ScrollView style={styles.sheetList}>
              {sheet.options.map((o) => {
                const on = f[sheet.key] === o.value;
                return (
                  <Pressable
                    key={o.value}
                    onPress={() => {
                      haptic.select();
                      setF((c) => ({ ...c, [sheet.key]: on ? ANY : o.value }));
                      setSheet(null);
                    }}
                    style={({ pressed }) => [styles.option, pressed && styles.pressed]}
                  >
                    <Text style={[styles.optionText, on && styles.optionOn]}>{o.label}</Text>
                    {on && <Ionicons name="checkmark" size={18} color={COLORS.primaryDark} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Animated.View>
        )}
      </Modal>
    </View>
  );
}

function ProRow({ pro, first }: { pro: Pro; first: boolean }) {
  const { t } = useTranslation();
  const isOrg = pro.kind === "agency" && pro.org === pro.name;
  return (
    <View style={[styles.row, !first && styles.divider]}>
      {isOrg ? <Crest name={pro.name} size={46} /> : <Avatar name={pro.name} size={46} />}
      <View style={styles.flex}>
        <View style={styles.nameRow}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {pro.name}
          </Text>
          {pro.verified && <Ionicons name="checkmark-circle" size={15} color={COLORS.primary} />}
        </View>
        <Text style={styles.rowSub} numberOfLines={1}>
          {t(`puesto.${pro.puesto}`)}
          {!isOrg && pro.org !== "Independiente" ? ` · ${pro.org}` : ""}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          <Flag country={pro.country} size={12} /> {tc(pro.country)}
        </Text>
      </View>
      <Text style={styles.tag}>{pro.kind === "agency" ? t("gs.agent") : t("gs.staff")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: 20 },
  screen: { flex: 1, backgroundColor: COLORS.white },
  flex: { flex: 1, minWidth: 0 },
  mt: { marginTop: 4 },
  pressed: { opacity: 0.7 },
  bar: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
  back: { width: 36, height: 40, alignItems: "center", justifyContent: "center" },
  input: { flex: 1, height: 42, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14 },
  inputText: { flex: 1, fontSize: 16, color: COLORS.ink, fontFamily: FONT.regular },
  tabs: { flexDirection: "row", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border, paddingHorizontal: 8 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 12 },
  tabText: { fontSize: 14, fontWeight: "500", color: COLORS.muted },
  tabTextOn: { color: COLORS.ink, fontWeight: "700" },
  tabBar: { position: "absolute", bottom: -1, left: "20%", right: "20%", height: 2.5, borderRadius: 2, backgroundColor: COLORS.primary },
  content: { padding: 16 },
  bleed: { marginHorizontal: -16 },
  pills: { gap: 8, paddingHorizontal: 16, paddingBottom: 4 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, height: 34, paddingHorizontal: 14, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, maxWidth: 200 },
  pillOn: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  pillText: { fontSize: 13, fontWeight: "500", color: COLORS.ink },
  pillTextOn: { color: COLORS.white, fontWeight: "600" },
  clear: { height: 34, justifyContent: "center", paddingHorizontal: 6 },
  clearText: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  advanced: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  advancedIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center" },
  section: { fontSize: 13, fontWeight: "600", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 18, marginBottom: 4 },
  empty: { fontSize: 15, color: COLORS.muted, marginTop: 16, textAlign: "center" },
  list: {},
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  rowTitle: { fontSize: 15, fontWeight: "600", color: COLORS.ink, flexShrink: 1 },
  rowSub: { fontSize: 13, color: COLORS.muted, marginTop: 1 },
  tag: { fontSize: 11, fontWeight: "600", color: COLORS.muted, backgroundColor: COLORS.surface, paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.pill, overflow: "hidden" },
  note: { fontSize: 12, color: COLORS.subtle, marginTop: 14, textAlign: "center" },
  repIntro: { padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, marginBottom: 6 },
  repTitle: { fontSize: 16, fontWeight: "700", color: COLORS.ink, marginBottom: 2 },
  reqBtn: { height: 32, paddingHorizontal: 12, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.primary, justifyContent: "center" },
  reqText: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  statusOk: { fontSize: 12, fontWeight: "600", color: COLORS.primaryDark },
  statusPending: { fontSize: 12, fontWeight: "600", color: COLORS.muted },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.35)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "70%", backgroundColor: COLORS.white, borderTopLeftRadius: RADIUS.lg, borderTopRightRadius: RADIUS.lg, paddingTop: 8, ...SHADOW.float },
  grabber: { alignSelf: "center", width: 36, height: 4, borderRadius: 2, backgroundColor: COLORS.border, marginBottom: 8 },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 8 },
  sheetTitle: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  sheetList: { paddingHorizontal: 20 },
  option: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  optionText: { fontSize: 16, color: COLORS.ink },
  optionOn: { fontWeight: "700", color: COLORS.primaryDark },
});
