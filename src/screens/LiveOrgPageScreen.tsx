// Página de un club o una liga con cuenta real, con todo lo que tiene la web y ordenado para el
// teléfono:
// - Club: búsquedas abiertas, plantel por categoría, estadio, qué busca, info (fotos, web, redes),
//   fichajes, su liga y seguir la página.
// - Liga: escalera de divisiones del país (con las regionales aparte), clubes por grupo o región,
//   búsquedas, fichajes, números de la liga e info.
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { LinearGradient } from "expo-linear-gradient";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Linking, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Avatar from "../components/Avatar";
import Crest from "../components/Crest";
import Flag from "../components/Flag";
import OfferCard from "../components/OfferCard";
import Text from "../components/AppText";
import { Offer } from "../data";
import { loadLeagueStats } from "../liveData";
import { tc } from "../i18n";
import { COLORS, RADIUS } from "../theme";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

// Mismo orden de divisiones que la web (types/organizationPage.ts).
const DIVISIONS = [
  "primera", "segunda", "tercera", "cuarta", "quinta", "sexta", "septima", "octava", "novena",
  "decima", "undecima", "duodecima", "decimotercera", "decimocuarta", "decimoquinta",
];
const norm = (s?: string | null) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const divIndex = (d?: string | null) => {
  const k = norm(d).replace(/\s*division\s*$/, "");
  const i = DIVISIONS.indexOf(k);
  return i < 0 ? 99 : i;
};

type Tab = "offers" | "squad" | "stadium" | "about" | "signings" | "ladder" | "clubs";

type Props = {
  pageId: string;
  loggedIn: boolean;
  appliedIds: string[];
  savedIds: string[];
  onOpenOffer: (o: Offer) => void;
  onApply: (id: string) => void;
  onToggleSave: (id: string) => void;
  onOpenPage: (p: { id: string; name: string; type: "CLUB" | "LEAGUE" }) => void;
  onOpenPlayer: (u: api.SearchUser) => void;
  onOpenAgent: (ownerId: string) => void;
  onBack: () => void;
};

function Chip({ icon, text, onPress, children }: { icon?: keyof typeof Ionicons.glyphMap; text?: string; onPress?: () => void; children?: ReactNode }) {
  const body = (
    <>
      {icon && <Ionicons name={icon} size={14} color={COLORS.primaryDark} />}
      {children}
      {!!text && (
        <Text style={styles.chipText} numberOfLines={1}>
          {text}
        </Text>
      )}
      {onPress && <Ionicons name="chevron-forward" size={14} color={COLORS.subtle} />}
    </>
  );
  return onPress ? (
    <PressableScale onPress={onPress} style={styles.chip}>
      {body}
    </PressableScale>
  ) : (
    <View style={styles.chip}>{body}</View>
  );
}

export default function LiveOrgPageScreen(props: Props) {
  const { pageId, loggedIn } = props;
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState<api.OrgPageFull | null>(null);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<Tab | null>(null);
  const [eng, setEng] = useState<{ followers: number; following: boolean } | null>(null);
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [squad, setSquad] = useState<(api.SearchUser & { category: string })[] | null>(null);
  const [needs, setNeeds] = useState<api.ClubNeeds | null>(null);
  const [signings, setSignings] = useState<api.LiveSigning[] | null>(null);
  const [siblings, setSiblings] = useState<api.OrgPageFull[] | null>(null);
  const [clubs, setClubs] = useState<api.OrgPageFull[] | null>(null);
  const [stats, setStats] = useState<{ players: number; averageAge: number | null; openOffers: number } | null>(null);
  const [region, setRegion] = useState<string | null>(null);
  const [showRegional, setShowRegional] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .fetchOrgPageFull(pageId)
      .then((p) => {
        if (!alive) return;
        setPage(p);
        const isLeague = p.type === "LEAGUE";
        api.fetchOrgEngagement(p.id).then((e) => alive && setEng(e));
        api.fetchPageOffers(isLeague ? "league" : "club", p.id, { salaryOpen: t("api.salaryOpen") }).then((o) => alive && setOffers(o));
        api
          .fetchSignings(isLeague ? { window: "all", league: p.name } : { window: "all", q: p.name })
          .then((r) => alive && setSignings(isLeague ? r.items : r.items.filter((x) => x.toClubName === p.name || x.fromClubName === p.name)))
          .catch(() => alive && setSignings([]));
        if (isLeague) {
          api.fetchSiblingLeagues(p).then((s) => alive && setSiblings(s));
          api.fetchLeagueClubs(p.id).then((c) => alive && setClubs(c));
          loadLeagueStats(p.id)
            .then((s) => alive && setStats(s))
            .catch(() => undefined);
        } else {
          api.fetchClubSquad(p.id).then((s) => alive && setSquad(s));
          api.fetchPublicClubNeeds(p.id).then((n) => alive && setNeeds(n));
        }
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [pageId]);

  const isLeague = page?.type === "LEAGUE";
  const tabs: { key: Tab; label: string }[] = useMemo(() => {
    if (!page) return [];
    if (isLeague)
      return [
        { key: "clubs" as Tab, label: clubs ? t("op.clubsN", { count: clubs.length }) : t("op.clubs") },
        { key: "ladder" as Tab, label: t("op.ladder") },
        ...(offers?.length ? [{ key: "offers" as Tab, label: t("op.offersN", { count: offers.length }) }] : []),
        ...(signings?.length ? [{ key: "signings" as Tab, label: t("op.signings") }] : []),
        { key: "about" as Tab, label: t("op.about") },
      ];
    return [
      ...(offers?.length ? [{ key: "offers" as Tab, label: t("op.offersN", { count: offers.length }) }] : []),
      { key: "squad" as Tab, label: squad ? t("op.squadN", { count: squad.length }) : t("op.squad") },
      ...(page.stadium ? [{ key: "stadium" as Tab, label: t("op.stadium") }] : []),
      { key: "about" as Tab, label: t("op.club") },
      ...(signings?.length ? [{ key: "signings" as Tab, label: t("op.signings") }] : []),
    ];
  }, [page, offers, squad, signings, clubs, isLeague]);
  const active = tab && tabs.some((x) => x.key === tab) ? tab : tabs[0]?.key;

  const header = (
    <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
      <PressableScale onPress={props.onBack} style={styles.round} accessibilityLabel={t("ag.back")}>
        <Ionicons name="chevron-back" size={22} color={COLORS.ink} />
      </PressableScale>
    </View>
  );
  if (error)
    return (
      <View style={styles.screen}>
        {header}
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={30} color={COLORS.subtle} />
          <Text style={styles.muted}>{t("op.error")}</Text>
        </View>
      </View>
    );
  if (!page)
    return (
      <View style={styles.screen}>
        {header}
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 80 }} />
      </View>
    );

  const place = [page.province, page.region].filter(Boolean).join(", ");
  const typeLabel = isLeague ? t("op.typeLeague") : page.type === "CLUB" ? t("op.typeClub") : tc(page.type);
  const follow = async () => {
    if (!eng) return;
    const on = !eng.following;
    haptic.select();
    if (on) feedback.toggled();
    setEng({ following: on, followers: Math.max(0, eng.followers + (on ? 1 : -1)) });
    api.setOrgFollow(page.id, on).catch(() => setEng(eng));
  };
  const openUrl = (u: string) => {
    const url = /^https?:\/\//i.test(u) ? u : `https://${u}`;
    WebBrowser.openBrowserAsync(url).catch(() => Linking.openURL(url));
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false} stickyHeaderIndices={[1]}>
        <View>
          {page.bannerUrl ? (
            <Image source={{ uri: page.bannerUrl }} style={styles.banner} />
          ) : (
            <LinearGradient colors={isLeague ? ["#0f3d2e", COLORS.primary] : [COLORS.brand, "#1f2937"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner} />
          )}
          <View style={styles.body}>
            <Animated.View entering={FadeInDown.duration(380)} style={styles.logoWrap}>
              {page.logoUrl || !isLeague ? (
                <Crest name={page.name} logo={page.logoUrl} size={88} />
              ) : (
                <View style={styles.leagueLogo}>
                  <Ionicons name="trophy" size={36} color={COLORS.primaryDark} />
                </View>
              )}
            </Animated.View>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{page.name}</Text>
              {page.isVerified && <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />}
            </View>
            <View style={styles.metaRow}>
              {!!page.country && <Flag country={page.country} size={14} />}
              <Text style={styles.meta} numberOfLines={2}>
                {[typeLabel, tc(page.country), place].filter(Boolean).join(" · ")}
              </Text>
            </View>

            <View style={styles.followRow}>
              <Text style={styles.followers}>
                {eng ? t("op.followers", { count: eng.followers }) : " "}
                {page.views > 0 ? `  ·  ${t("op.views", { count: page.views })}` : ""}
              </Text>
              {loggedIn && eng && (
                <PressableScale onPress={follow} style={[styles.followBtn, eng.following && styles.followingBtn]} accessibilityState={{ selected: eng.following }}>
                  <Ionicons name={eng.following ? "checkmark" : "add"} size={16} color={eng.following ? COLORS.primaryDark : COLORS.white} />
                  <Text style={[styles.followText, eng.following && { color: COLORS.primaryDark }]}>{eng.following ? t("hub.following") : t("hub.follow")}</Text>
                </PressableScale>
              )}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipsWrap}>
              {!isLeague && page.league && (
                <Chip onPress={() => props.onOpenPage({ id: page.league!.id, name: page.league!.name, type: "LEAGUE" })} text={page.league.name}>
                  {page.league.logoUrl ? <Crest name={page.league.name} logo={page.league.logoUrl} size={18} /> : <Ionicons name="trophy" size={14} color={COLORS.primaryDark} />}
                </Chip>
              )}
              {!isLeague && !!page.groupName && <Chip icon="grid-outline" text={page.groupName} />}
              {isLeague && !!page.division && <Chip icon="podium-outline" text={page.division} />}
              {isLeague && !!page.leagueTier && <Chip icon="ribbon-outline" text={tc(page.leagueTier)} />}
              {!!page.foundationYear && <Chip icon="calendar-outline" text={t("op.founded", { y: page.foundationYear })} />}
              {!isLeague && page.stadium && <Chip icon="business-outline" text={page.stadium.name} onPress={() => setTab("stadium")} />}
              {isLeague && stats && <Chip icon="people-outline" text={t("op.playersN", { count: stats.players })} />}
              {isLeague && stats?.averageAge ? <Chip icon="time-outline" text={t("op.avgAge", { n: Math.round(stats.averageAge) })} /> : null}
            </ScrollView>
          </View>
        </View>

        <View style={styles.tabsWrap}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {tabs.map((x) => {
              const on = x.key === active;
              return (
                <PressableScale key={x.key} onPress={() => (haptic.select(), setTab(x.key))} style={[styles.tab, on && styles.tabOn]} accessibilityState={{ selected: on }}>
                  <Text style={[styles.tabText, on && styles.tabTextOn]}>{x.label}</Text>
                </PressableScale>
              );
            })}
          </ScrollView>
        </View>

        <Animated.View key={active} entering={FadeIn.duration(220)} style={styles.body}>
          {active === "offers" &&
            (offers ?? []).map((o) => (
              <OfferCard
                key={o.id}
                offer={o}
                applied={props.appliedIds.includes(o.id)}
                saved={props.savedIds.includes(o.id)}
                onOpen={() => props.onOpenOffer(o)}
                onApply={() => props.onApply(o.id)}
                onToggleSave={() => props.onToggleSave(o.id)}
              />
            ))}

          {active === "squad" && <Squad squad={squad} onOpen={props.onOpenPlayer} />}

          {active === "stadium" && page.stadium && (
            <View>
              {page.stadium.photoUrl ? <Image source={{ uri: page.stadium.photoUrl }} style={styles.stadiumPhoto} /> : null}
              <Text style={styles.stadiumName}>{page.stadium.name}</Text>
              <View style={styles.factsGrid}>
                {page.stadium.capacity ? <Fact icon="people" label={t("op.capacity")} value={page.stadium.capacity.toLocaleString("es-AR")} /> : null}
                {page.stadium.year ? <Fact icon="calendar" label={t("op.opened")} value={page.stadium.year} /> : null}
                {page.stadium.surface ? <Fact icon="leaf" label={t("op.surface")} value={tc(page.stadium.surface)} /> : null}
                {place ? <Fact icon="location" label={t("op.place")} value={place} /> : null}
              </View>
            </View>
          )}

          {active === "ladder" && isLeague && (
            <Ladder
              page={page}
              siblings={siblings}
              showRegional={showRegional}
              onToggleRegional={() => setShowRegional((v) => !v)}
              onOpen={(l) => props.onOpenPage({ id: l.id, name: l.name, type: "LEAGUE" })}
            />
          )}

          {active === "clubs" && isLeague && (
            <ClubsOfLeague
              page={page}
              clubs={clubs}
              region={region}
              onRegion={setRegion}
              onOpen={(c) => props.onOpenPage({ id: c.id, name: c.name, type: "CLUB" })}
            />
          )}

          {active === "signings" &&
            (signings ?? []).map((s, i) => (
              <View key={s.id} style={[styles.signing, i > 0 && styles.line]}>
                <Avatar name={s.playerName} uri={s.playerImgUrl ?? undefined} size={44} />
                <View style={styles.flex}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {s.playerName}
                  </Text>
                  <Text style={styles.rowSub} numberOfLines={1}>
                    {[s.fromClubName || t("op.free"), s.toClubName].join("  →  ")}
                  </Text>
                </View>
                {!!s.playerAge && <Text style={styles.rowSub}>{t("rh.age", { n: s.playerAge })}</Text>}
              </View>
            ))}

          {active === "about" && (
            <View>
              {!isLeague && needs && needs.positions.length > 0 && (
                <View style={styles.needs}>
                  <View style={styles.needsHead}>
                    <Ionicons name="search" size={16} color={COLORS.white} />
                    <Text style={styles.needsTitle}>{t("op.needsTitle")}</Text>
                  </View>
                  <View style={styles.needsChips}>
                    {needs.positions.map((p) => (
                      <View key={p} style={styles.needChip}>
                        <Text style={styles.needChipText}>{tc(p)}</Text>
                      </View>
                    ))}
                  </View>
                  {(needs.minAge || needs.maxAge) && (
                    <Text style={styles.needsMeta}>{t("op.needsAge", { from: needs.minAge ?? "—", to: needs.maxAge ?? "—" })}</Text>
                  )}
                  {!!needs.notes && <Text style={styles.needsMeta}>{needs.notes}</Text>}
                </View>
              )}
              {isLeague && stats && (
                <View style={styles.factsGrid}>
                  <Fact icon="people" label={t("op.statPlayers")} value={String(stats.players)} />
                  {stats.averageAge ? <Fact icon="time" label={t("op.statAge")} value={String(Math.round(stats.averageAge))} /> : null}
                  <Fact icon="briefcase" label={t("op.statOffers")} value={String(stats.openOffers)} />
                  {clubs ? <Fact icon="shield" label={t("op.clubs")} value={String(clubs.length)} /> : null}
                </View>
              )}
              {page.description ? <Text style={styles.para}>{page.description}</Text> : <Text style={styles.muted}>{t("op.noDescription")}</Text>}
              {page.photoUrls.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos} style={styles.photosWrap}>
                  {page.photoUrls.map((u) => (
                    <Image key={u} source={{ uri: u }} style={styles.photo} />
                  ))}
                </ScrollView>
              )}
              {(!!page.website || Object.keys(page.socialMedia).length > 0) && (
                <View style={{ marginTop: 18 }}>
                  {!!page.website && (
                    <PressableScale onPress={() => openUrl(page.website)} style={styles.linkRow}>
                      <Ionicons name="globe-outline" size={18} color={COLORS.primaryDark} />
                      <Text style={styles.linkText} numberOfLines={1}>
                        {page.website.replace(/^https?:\/\//, "")}
                      </Text>
                      <Ionicons name="open-outline" size={16} color={COLORS.subtle} />
                    </PressableScale>
                  )}
                  {Object.entries(page.socialMedia)
                    .filter(([, v]) => typeof v === "string" && v.trim())
                    .map(([k, v]) => (
                      <PressableScale key={k} onPress={() => openUrl(/^https?:/.test(v) ? v : k === "instagram" ? `instagram.com/${v.replace(/^@/, "")}` : v)} style={styles.linkRow}>
                        <Ionicons name={(k === "x" ? "logo-twitter" : `logo-${k}`) as any} size={18} color={COLORS.primaryDark} />
                        <Text style={styles.linkText} numberOfLines={1}>
                          {v}
                        </Text>
                        <Ionicons name="open-outline" size={16} color={COLORS.subtle} />
                      </PressableScale>
                    ))}
                </View>
              )}
            </View>
          )}
        </Animated.View>
      </ScrollView>
      {header}
    </View>
  );
}

function Fact({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={18} color={COLORS.primaryDark} />
      <Text style={styles.factValue} numberOfLines={2}>
        {value}
      </Text>
      <Text style={styles.factLabel}>{label}</Text>
    </View>
  );
}

// Plantel: agrupado por categoría (Primera, Reserva, Juveniles…), jugadores en grilla.
function Squad({ squad, onOpen }: { squad: (api.SearchUser & { category: string })[] | null; onOpen: (u: api.SearchUser) => void }) {
  const { t } = useTranslation();
  if (squad === null) return <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />;
  if (!squad.length) return <Text style={styles.muted}>{t("op.squadEmpty")}</Text>;
  const groups = Array.from(
    squad.reduce((m, p) => m.set(p.category || t("op.firstTeam"), [...(m.get(p.category || t("op.firstTeam")) ?? []), p]), new Map<string, typeof squad>()),
  );
  return (
    <View>
      {groups.map(([cat, list]) => (
        <View key={cat} style={{ marginBottom: 18 }}>
          {groups.length > 1 && <Text style={styles.groupTitle}>{tc(cat)}</Text>}
          <View style={styles.grid}>
            {list.map((p) => (
              <PressableScale key={p.id} onPress={() => onOpen(p)} style={styles.gridItem} accessibilityLabel={p.name}>
                <Avatar name={p.name} uri={p.imgUrl ?? undefined} size={60} />
                <Text style={styles.gridName} numberOfLines={1}>
                  {p.name}
                </Text>
                <Text style={styles.gridMeta} numberOfLines={1}>
                  {tc(p.position)}
                </Text>
              </PressableScale>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

// Escalera de divisiones del país: escalón por escalón mientras cada división tenga 1 o 2 ligas;
// desde la primera división con 3 o más, todo va a "Ligas regionales" (mismo criterio que la web).
function Ladder({
  page,
  siblings,
  showRegional,
  onToggleRegional,
  onOpen,
}: {
  page: api.OrgPageFull;
  siblings: api.OrgPageFull[] | null;
  showRegional: boolean;
  onToggleRegional: () => void;
  onOpen: (l: api.OrgPageFull) => void;
}) {
  const { t } = useTranslation();
  if (siblings === null) return <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />;
  const all = [...siblings.filter((l) => !l.category || norm(l.category) === "primera")];
  if (!all.some((l) => l.id === page.id) && page.division) all.push(page);
  const byDiv = new Map<number, api.OrgPageFull[]>();
  for (const l of all) {
    const i = divIndex(l.division);
    if (i === 99) continue;
    byDiv.set(i, [...(byDiv.get(i) ?? []), l]);
  }
  const steps: { i: number; leagues: api.OrgPageFull[] }[] = [];
  const regional: { i: number; leagues: api.OrgPageFull[] }[] = [];
  let inRegional = false;
  for (const i of [...byDiv.keys()].sort((a, b) => a - b)) {
    const leagues = byDiv.get(i)!.sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }));
    if (!inRegional && leagues.length <= 2) steps.push({ i, leagues });
    else {
      inRegional = true;
      regional.push({ i, leagues });
    }
  }
  if (!steps.length && !regional.length) return <Text style={styles.muted}>{t("op.ladderEmpty")}</Text>;
  const currentInRegional = regional.some((r) => r.leagues.some((l) => l.id === page.id));
  const open = showRegional || currentInRegional;
  const leagueRow = (l: api.OrgPageFull) => {
    const me = l.id === page.id;
    return (
      <PressableScale key={l.id} disabled={me} onPress={() => onOpen(l)} style={[styles.ladderLeague, me && styles.ladderMe]} accessibilityLabel={l.name}>
        {l.logoUrl ? <Crest name={l.name} logo={l.logoUrl} size={30} /> : <Ionicons name="trophy-outline" size={20} color={me ? COLORS.white : COLORS.primaryDark} />}
        <Text style={[styles.ladderName, me && { color: COLORS.white }]} numberOfLines={1}>
          {l.name}
        </Text>
        {me ? <Text style={styles.ladderHere}>{t("op.here")}</Text> : <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />}
      </PressableScale>
    );
  };
  return (
    <View>
      <Text style={styles.ladderIntro}>{t("op.ladderIntro", { country: tc(page.country) })}</Text>
      {steps.map((s, k) => (
        <View key={s.i} style={styles.step}>
          <View style={styles.stepRail}>
            <View style={[styles.stepNum, s.leagues.some((l) => l.id === page.id) && styles.stepNumMe]}>
              <Text style={[styles.stepNumText, s.leagues.some((l) => l.id === page.id) && { color: COLORS.white }]}>{s.i + 1}</Text>
            </View>
            {(k < steps.length - 1 || regional.length > 0) && <View style={styles.stepLine} />}
          </View>
          <View style={styles.flex}>
            <Text style={styles.stepDiv}>{t("op.divisionN", { n: s.i + 1 })}</Text>
            {s.leagues.map(leagueRow)}
          </View>
        </View>
      ))}
      {regional.length > 0 && (
        <View style={styles.step}>
          <View style={styles.stepRail}>
            <View style={[styles.stepNum, currentInRegional && styles.stepNumMe]}>
              <Ionicons name="map" size={14} color={currentInRegional ? COLORS.white : COLORS.primaryDark} />
            </View>
          </View>
          <View style={styles.flex}>
            <PressableScale onPress={onToggleRegional} style={styles.regionalHead}>
              <Text style={styles.stepDiv}>{t("op.regional", { count: regional.reduce((n, r) => n + r.leagues.length, 0) })}</Text>
              <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={COLORS.primaryDark} />
            </PressableScale>
            {open &&
              regional.map((r) => (
                <View key={r.i} style={{ marginTop: 6 }}>
                  <Text style={styles.regionalDiv}>{t("op.divisionN", { n: r.i + 1 })}</Text>
                  {r.leagues.map(leagueRow)}
                </View>
              ))}
          </View>
        </View>
      )}
    </View>
  );
}

// Clubes de la liga: por región (ligas regionales) y por grupo (Girone A, B…), como la web.
function ClubsOfLeague({
  page,
  clubs,
  region,
  onRegion,
  onOpen,
}: {
  page: api.OrgPageFull;
  clubs: api.OrgPageFull[] | null;
  region: string | null;
  onRegion: (r: string) => void;
  onOpen: (c: api.OrgPageFull) => void;
}) {
  const { t } = useTranslation();
  if (clubs === null) return <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />;
  if (!clubs.length) return <Text style={styles.muted}>{t("op.clubsEmpty")}</Text>;
  const regions = [...new Set(clubs.map((c) => c.region.trim()))].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)));
  const hasRegions = page.leagueScope === "REGIONAL" && regions.some((r) => r !== "");
  const activeRegion = hasRegions ? (region !== null && regions.includes(region) ? region : regions[0]) : null;
  const visible = hasRegions ? clubs.filter((c) => c.region.trim() === activeRegion) : clubs;
  const groups = Array.from(
    visible.reduce((m, c) => m.set(c.groupName.trim(), [...(m.get(c.groupName.trim()) ?? []), c]), new Map<string, api.OrgPageFull[]>()),
  ).sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b, undefined, { numeric: true })));
  const hasGroups = groups.some(([g]) => g !== "");
  return (
    <View>
      {hasRegions && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={[styles.chipsWrap, { marginBottom: 12 }]}>
          {regions.map((r) => {
            const on = r === activeRegion;
            return (
              <PressableScale key={r || "-"} onPress={() => onRegion(r)} style={[styles.regionChip, on && styles.regionChipOn]}>
                <Text style={[styles.regionText, on && { color: COLORS.white }]}>{r || t("op.noRegion")}</Text>
              </PressableScale>
            );
          })}
        </ScrollView>
      )}
      {groups.map(([g, list]) => (
        <View key={g || "-"} style={{ marginBottom: 16 }}>
          {hasGroups && <Text style={styles.groupTitle}>{g || t("op.noGroup")}</Text>}
          <View style={styles.clubList}>
            {list
              .sort((a, b) => a.name.localeCompare(b.name, "es"))
              .map((c, i) => (
                <PressableScale key={c.id} onPress={() => onOpen(c)} style={[styles.clubRow, i > 0 && styles.line]} accessibilityLabel={c.name}>
                  <Crest name={c.name} logo={c.logoUrl} size={36} />
                  <View style={styles.flex}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {c.name}
                    </Text>
                    {!!(c.province || c.region) && (
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {[c.province, c.region].filter(Boolean).join(", ")}
                      </Text>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />
                </PressableScale>
              ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1, minWidth: 0 },
  topBar: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 12 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  banner: { height: 150, width: "100%" },
  body: { paddingHorizontal: 16 },
  logoWrap: { marginTop: -46, alignSelf: "flex-start", borderRadius: 50, borderWidth: 4, borderColor: COLORS.white, backgroundColor: COLORS.white },
  leagueLogo: { width: 88, height: 88, borderRadius: 44, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  name: { fontSize: 24, fontWeight: "700", color: COLORS.ink, flexShrink: 1, letterSpacing: -0.3 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  meta: { flex: 1, fontSize: 14, color: COLORS.muted },
  followRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 },
  followers: { flex: 1, fontSize: 13, color: COLORS.muted },
  followBtn: { flexDirection: "row", alignItems: "center", gap: 4, height: 36, paddingHorizontal: 16, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary },
  followingBtn: { backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.primaryBorder },
  followText: { fontSize: 14, fontWeight: "700", color: COLORS.white },
  chipsWrap: { marginHorizontal: -16, marginTop: 12 },
  chips: { gap: 8, paddingHorizontal: 16 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, maxWidth: 260 },
  chipText: { fontSize: 13, fontWeight: "600", color: COLORS.ink, flexShrink: 1 },
  tabsWrap: { backgroundColor: COLORS.background, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border, marginTop: 16, marginBottom: 14 },
  tabs: { paddingHorizontal: 12, gap: 4 },
  tab: { paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabOn: { borderBottomColor: COLORS.primary },
  tabText: { fontSize: 15, fontWeight: "600", color: COLORS.muted },
  tabTextOn: { color: COLORS.ink },
  muted: { fontSize: 14, color: COLORS.muted, paddingVertical: 10 },
  para: { fontSize: 15, color: COLORS.ink, lineHeight: 22, marginTop: 6 },
  rowTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  rowSub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  signing: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  stadiumPhoto: { width: "100%", height: 190, borderRadius: RADIUS.md, marginBottom: 12 },
  stadiumName: { fontSize: 20, fontWeight: "700", color: COLORS.ink },
  factsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12, marginBottom: 8 },
  fact: { width: "48%", padding: 12, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface, gap: 4 },
  factValue: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  factLabel: { fontSize: 12, color: COLORS.muted },
  needs: { padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.primary, marginBottom: 16 },
  needsHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  needsTitle: { fontSize: 16, fontWeight: "700", color: COLORS.white },
  needsChips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  needChip: { paddingHorizontal: 10, height: 28, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.18)", justifyContent: "center" },
  needChipText: { fontSize: 13, fontWeight: "600", color: COLORS.white },
  needsMeta: { fontSize: 13, color: "rgba(255,255,255,0.9)", marginTop: 8 },
  photosWrap: { marginHorizontal: -16, marginTop: 14 },
  photos: { gap: 8, paddingHorizontal: 16 },
  photo: { width: 220, height: 140, borderRadius: RADIUS.sm },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  linkText: { flex: 1, fontSize: 15, color: COLORS.ink },
  groupTitle: { fontSize: 13, fontWeight: "700", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 14 },
  gridItem: { width: "25%", alignItems: "center", paddingHorizontal: 2 },
  gridName: { fontSize: 12, fontWeight: "700", color: COLORS.ink, marginTop: 6, textAlign: "center" },
  gridMeta: { fontSize: 11, color: COLORS.muted, textAlign: "center" },
  ladderIntro: { fontSize: 14, color: COLORS.muted, marginBottom: 14 },
  step: { flexDirection: "row", gap: 12 },
  stepRail: { alignItems: "center", width: 30 },
  stepNum: { width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  stepNumMe: { backgroundColor: COLORS.primary },
  stepNumText: { fontSize: 13, fontWeight: "800", color: COLORS.primaryDark },
  stepLine: { flex: 1, width: 2, backgroundColor: COLORS.primaryBorder, marginVertical: 2, minHeight: 14 },
  stepDiv: { fontSize: 13, fontWeight: "700", color: COLORS.muted, marginTop: 5, marginBottom: 6 },
  ladderLeague: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 50, paddingHorizontal: 12, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, marginBottom: 8 },
  ladderMe: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  ladderName: { flex: 1, fontSize: 15, fontWeight: "700", color: COLORS.ink },
  ladderHere: { fontSize: 12, fontWeight: "700", color: COLORS.white },
  regionalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingRight: 4 },
  regionalDiv: { fontSize: 12, fontWeight: "700", color: COLORS.subtle, marginBottom: 6 },
  regionChip: { height: 34, paddingHorizontal: 14, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, justifyContent: "center" },
  regionChipOn: { backgroundColor: COLORS.primary },
  regionText: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  clubList: { borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12 },
  clubRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
});
