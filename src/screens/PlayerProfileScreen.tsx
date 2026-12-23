import { TourTarget } from "../components/GuidedTour";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import * as api from "../api";
import VerifiedBadge from "../components/VerifiedBadge";
import Flag from "../components/Flag";
import { Image, Linking, Modal, Pressable, ScrollView, Share, StyleSheet, View, useWindowDimensions } from "react-native";
import { shareLinks } from "../deepLinks";
import Animated, { Easing, FadeIn, SharedValue, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import Avatar from "../components/Avatar";
import Crest, { NoClubCrest } from "../components/Crest";
import { BookmarkIcon } from "../components/OfferCard";
import { abbrOf } from "../components/PositionField";
import PositionPitch from "../components/PositionPitch";
import FootIcons from "../components/FootIcons";
import PhotoViewer from "../components/PhotoViewer";
import ScreenHeader from "../components/ScreenHeader";
import SafetySheet from "../components/SafetySheet";
import VideoList from "../components/VideoList";
import { Folder, Player, Role } from "../data";
import { tc } from "../i18n";
import { flagOf } from "../playerProfile";
import { PlayerView, Season, viewOfPlayer } from "../playerView";
import { COLORS, RADIUS, SHADOW } from "../theme";
import PressableScale from "../ui/PressableScale";
import { haptic } from "../ui/feedback";

type Props = {
  player: Player;
  // Vista ya armada (perfil propio). Si no viene, se arma desde el jugador.
  view?: PlayerView;
  isOwn?: boolean;
  viewerRole: Role;
  saved: boolean;
  proposalSent: boolean;
  onToggleSave: () => void;
  onSendProposal: () => void;
  folders: Folder[];
  onToggleFolder: (folderId: string) => void;
  onBack: () => void;
  onEdit?: () => void;
  shareId?: string; // id real del perfil propio (para compartir el link de la web)
  // Herramientas de scouting (ofertantes): comparar y escribir un informe.
  inCompare?: boolean;
  onToggleCompare?: () => void;
  onWriteReport?: () => void;
  // Pestaña Perfil (tu propio perfil): sin "volver", con ajustes y un bloque propio
  // (completitud, editar, accesos) entre la cabecera y las pestañas.
  embedded?: boolean;
  onSettings?: () => void;
  ownBlock?: React.ReactNode;
  onChangePhoto?: () => void; // tu perfil: tocar la foto para cambiarla
  onOpenCurrentClub?: (name: string) => void;
  // Admin: en lugar de proponer, editar la trayectoria del jugador.
  onAdminEditCareer?: () => void;
  // Tu perfil: totales de visitas, "me interesa" y guardados (como la web).
  ownStats?: { visits: number; interested: number; saved: number } | null;
  // Tu perfil sin verificar: abrir "Verificar mi perfil".
  onRequestVerification?: () => void;
};

type Tab = "info" | "stats" | "career";

function Row({ label, value, last, flag, flags }: { label: string; value: string; last?: boolean; flag?: string; flags?: string[] }) {
  const list = flags ?? (flag ? [flag] : []);
  return (
    <View style={[styles.row, !last && styles.rowDivider]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.rowRight}>
        {list.map((c) => (
          <Flag key={c} country={c} size={15} />
        ))}
        <Text style={styles.rowValue}>{value}</Text>
      </View>
    </View>
  );
}

// Tarjeta "Trayectoria" de la pestaña Info, como la web: escudos de los últimos clubes en una
// línea (del más viejo al actual) con el año, que se desliza para el costado. Tocar un escudo
// muestra el club, los años y la liga.
const yearOf = (v?: string) => (v?.match(/(\d{4})/) ?? [])[1] ?? "";
function CareerStrip({ items, onMore }: { items: PlayerView["items"]; onMore: () => void }) {
  const { t } = useTranslation();
  const [sel, setSel] = useState<number | null>(null);
  const list = items.slice(0, 6).reverse();
  if (!list.length) return null;
  const years = (it: (typeof list)[number]) => {
    const [a, b] = it.period.split(/\s+[–-]\s+/);
    const y1 = yearOf(a);
    const y2 = it.current ? "" : yearOf(b);
    return y1 && y2 && y1 !== y2 ? `${y1}–${y2}` : y1 || y2;
  };
  const picked = sel !== null ? list[sel] : null;
  return (
    <Card
      title={t("pp.tabCareer")}
      action={
        <Pressable onPress={() => (haptic.tap(), onMore())} hitSlop={8}>
          <Text style={styles.stripMore}>{t("pp.seeMore")}</Text>
        </Pressable>
      }
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        <View style={styles.stripLine} />
        {list.map((it, i) => {
          const on = sel === i;
          return (
            <Pressable key={it.club + i} onPress={() => (haptic.select(), setSel(on ? null : i))} style={styles.stripItem}>
              <View style={[styles.stripCrest, on && styles.stripCrestOn, it.current && styles.stripCurrent]}>
                <Crest name={it.club} size={44} logo={it.logo} />
              </View>
              <View style={[styles.stripDot, it.current && { backgroundColor: COLORS.primary }]} />
              <Text style={[styles.stripYear, it.current && { color: COLORS.primaryDark, fontWeight: "800" }]}>{it.current ? t("career.present") : years(it)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {picked && (
        <Animated.View key={sel} entering={FadeIn.duration(180)} style={styles.stripTip}>
          <Text style={styles.stripTipTitle}>{picked.club}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            {!!picked.leagueLogo && !!picked.league && <Crest name={picked.league} size={14} logo={picked.leagueLogo} />}
            <Text style={styles.meta}>{[picked.period, picked.league].filter(Boolean).join(" · ")}</Text>
          </View>
        </Animated.View>
      )}
    </Card>
  );
}

// Cada club entra con una animación cuando aparece en pantalla al bajar (una sola vez):
// se desliza desde el costado y se hace visible. Los que ya se ven al abrir entran uno tras otro.
function Reveal({ scrollY, base, winH, index, children }: { scrollY: SharedValue<number>; base: number; winH: number; index: number; children: React.ReactNode }) {
  const y = useSharedValue(-1);
  const p = useSharedValue(0);
  const shown = useSharedValue(false);
  useAnimatedReaction(
    () => (y.value < 0 ? -1 : scrollY.value + winH - 60 - (base + y.value)),
    (seen) => {
      if (seen > 0 && !shown.value) {
        shown.value = true;
        p.value = withDelay(Math.min(index, 4) * 110, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }));
      }
    },
    [base, winH, index],
  );
  const st = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateX: (1 - p.value) * -36 }, { scale: 0.96 + p.value * 0.04 }] }));
  return (
    <Animated.View onLayout={(e) => (y.value = e.nativeEvent.layout.y)} style={st}>
      {children}
    </Animated.View>
  );
}

// Un club de la trayectoria: línea de tiempo a la izquierda (punto verde en el actual) y, suelto
// al lado, el escudo solo con el período chico, el club, la liga con su logo y el país.
function TimelineItem({ item, last, onOpenClub }: { item: PlayerView["items"][number]; last?: boolean; onOpenClub?: (name: string) => void }) {
  const { t } = useTranslation();
  const [a, b] = item.period.split(/\s+[–-]\s+/);
  const from = yearOf(a) || a || "";
  const to = item.current ? t("career.present") : yearOf(b) || b || "";
  const period = to && to !== from ? `${from} – ${to}` : from;
  const open = () => item.club && onOpenClub && (haptic.tap(), onOpenClub(item.club));
  return (
    <View style={styles.tlRow}>
      <View style={styles.tlRail}>
        <View style={[styles.tlDot, item.current && styles.tlDotNow]} />
        {!last && <View style={styles.tlLine} />}
      </View>
      <Pressable onPress={open} disabled={!onOpenClub} style={({ pressed }) => [styles.tlBody, pressed && styles.pressed]}>
        <Crest name={item.club} size={46} logo={item.logo} />
        <View style={styles.flex}>
          <Text style={[styles.tlPeriod, item.current && styles.tlPeriodNow]}>{period}</Text>
          <Text style={styles.tlClub} numberOfLines={2}>
            {item.club}
          </Text>
          {(!!item.league || !!item.category) && (
            <View style={styles.leagueRow}>
              {!!item.league && !!item.leagueLogo && <Crest name={item.league} size={16} logo={item.leagueLogo} />}
              <Text style={styles.tlMeta} numberOfLines={1}>
                {[item.league, item.category ? tc(item.category) : ""].filter(Boolean).join(" · ")}
              </Text>
            </View>
          )}
          {!!item.country && (
            <View style={styles.leagueRow}>
              <Flag country={item.country} size={13} />
              <Text style={styles.tlMeta}>{tc(item.country)}</Text>
            </View>
          )}
        </View>
        {!!onOpenClub && <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />}
      </Pressable>
    </View>
  );
}

function Card({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Animated.View entering={FadeIn.duration(180)} style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>{title}</Text>
        {action}
      </View>
      {children}
    </Animated.View>
  );
}

const VERIFIED_SEAL = require("../../assets/verified.png");
// Nombre normal y apellido en negrita (como la web). Si no viene el apellido aparte, la última palabra.
function splitName(full: string, last?: string) {
  const name = (full || "").trim();
  const l = (last || "").trim();
  if (l && name.toLowerCase().endsWith(l.toLowerCase()) && name.length > l.length) return { first: name.slice(0, name.length - l.length).trim(), last: l };
  const parts = name.split(/\s+/);
  return parts.length > 1 ? { first: parts.slice(0, -1).join(" "), last: parts[parts.length - 1] } : { first: "", last: name };
}

const sum = (rows: Season[], k: keyof Season) => rows.reduce((a, r) => a + (Number(r[k]) || 0), 0);

export default function PlayerProfileScreen({
  player,
  view,
  isOwn,
  viewerRole,
  saved,
  proposalSent,
  onToggleSave,
  onSendProposal,
  folders,
  onToggleFolder,
  onBack,
  onEdit,
  shareId,
  inCompare,
  onToggleCompare,
  onWriteReport,
  onAdminEditCareer,
  embedded,
  onSettings,
  ownBlock,
  onChangePhoto,
  onOpenCurrentClub,
  ownStats,
  onRequestVerification,
}: Props) {
  const [viewer, setViewer] = useState<number | null>(null);
  const { t } = useTranslation();
  const v = useMemo(() => view ?? viewOfPlayer(player), [view, player]);
  // Compartir el perfil con el link de la web (se abre en cualquier lado; con la app, en la app).
  const linkId = isOwn ? shareId : /^[0-9a-f-]{36}$/i.test(String(v.id)) ? String(v.id) : undefined;
  const share = () => {
    if (!linkId) return;
    haptic.tap();
    const url = shareLinks.user(linkId);
    Share.share({ message: `${v.name} · FutboLink\n${url}`, url }).catch(() => undefined);
  };
  const shareBtn = linkId ? (
    <Pressable onPress={share} hitSlop={10} accessibilityLabel={t("common.share")}>
      <Ionicons name="share-outline" size={22} color={COLORS.ink} />
    </Pressable>
  ) : null;
  const [safety, setSafety] = useState(false);
  const [folderSheet, setFolderSheet] = useState(false);
  const [personalOpen, setPersonalOpen] = useState(false);
  const hasMedia = (v.videoUrls?.length ?? 0) > 0 || v.photos.length > 0;
  const [tab, setTab] = useState<Tab>("info");
  // Trayectoria: cada club aparece suave a medida que se baja.
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const { height: winH } = useWindowDimensions();
  const [careerY, setCareerY] = useState(0);
  const [sel, setSel] = useState<number | "ALL">("ALL");
  // El Futbolista no recluta: solo los ofertantes envían propuestas.
  const canPropose = !isOwn && viewerRole !== "player";
  const dash = "—";

  const nationality = [v.country && tc(v.country), v.secondNationality && tc(v.secondNationality)].filter(Boolean).join(" · ");
  const currentItem = v.items.find((i) => i.current);
  const nameParts = splitName(v.name, v.lastName);
  // Visitas / me interesa / guardados: los tuyos (ownStats) o, con cuenta real, los del perfil que mirás.
  const [otherStats, setOtherStats] = useState<{ visits: number; interested: number; saved: number } | null>(null);
  useEffect(() => {
    if (isOwn || !/^[0-9a-f-]{36}$/i.test(String(v.id)) || !api.hasSession()) return;
    let alive = true;
    api.fetchEngagement(String(v.id)).then((e) => alive && e && setOtherStats(e));
    return () => {
      alive = false;
    };
  }, [isOwn, v.id]);
  const demoStats = !api.hasSession() && !isOwn ? { visits: player.views ?? 0, interested: Math.round((player.views ?? 0) / 14), saved: Math.round((player.views ?? 0) / 22) } : null;
  const stats = isOwn ? ownStats ?? null : otherStats ?? demoStats;
  const nationalityFlags = [v.country, v.secondNationality].filter(Boolean) as string[];

  const rows = sel === "ALL" ? v.seasons : v.seasons[sel] ? [v.seasons[sel]] : v.seasons;
  const M = sum(rows, "matches");
  const MIN = sum(rows, "minutes");
  const G = sum(rows, "goals");
  const A = sum(rows, "assists");
  const ST = sum(rows, "starts");
  const CS = sum(rows, "cleanSheets");
  const GC = sum(rows, "goalsConceded");
  const per90 = (x: number) => (MIN ? ((x / MIN) * 90).toFixed(2).replace(".", ",") : dash);
  const kpis = v.isGoalkeeper
    ? [
        [t("pp.matches"), M],
        [t("pp.cleanSheets"), CS],
        [t("pp.conceded"), GC],
        [t("pp.minutes"), MIN],
      ]
    : [
        [t("pp.matches"), M],
        [t("pp.goals"), G],
        [t("pp.assists"), A],
        [t("pp.minutes"), MIN],
      ];
  const metrics: [string, string, number][] = v.isGoalkeeper
    ? [
        [t("pp.csPct"), M ? `${Math.round((CS / M) * 100)}%` : dash, M ? CS / M : 0],
        [t("pp.conceded90"), per90(GC), MIN ? Math.max(0, 1 - ((GC / MIN) * 90) / 3) : 0],
        [t("pp.startsPct"), M ? `${Math.round((ST / M) * 100)}%` : dash, M ? ST / M : 0],
        [t("pp.minMatch"), M ? `${Math.round(MIN / M)}'` : dash, M ? MIN / M / 90 : 0],
      ]
    : [
        [t("pp.goals90"), per90(G), MIN ? Math.min(1, (G / MIN) * 90) : 0],
        [t("pp.ga90"), per90(G + A), MIN ? Math.min(1, ((G + A) / MIN) * 90 / 1.2) : 0],
        [t("pp.startsPct"), M ? `${Math.round((ST / M) * 100)}%` : dash, M ? ST / M : 0],
        [t("pp.minMatch"), M ? `${Math.round(MIN / M)}'` : dash, M ? MIN / M / 90 : 0],
      ];

  const competed = {
    clubs: new Set(v.items.map((i) => i.club)).size,
    leagues: new Set(v.items.map((i) => i.league).filter(Boolean)).size,
    countries: new Set(v.items.map((i) => i.country).filter(Boolean)).size,
  };

  // El staff no tiene estadísticas ni posición en cancha (como la web).
  const isStaff = !!v.staffRole;
  const TABS: [Tab, string][] = isStaff
    ? [
        ["info", t("pp.tabInfo")],
        ["career", t("pp.tabCareer")],
      ]
    : [
        ["info", t("pp.tabInfo")],
        ["stats", t("pp.tabStats")],
        ["career", t("pp.tabCareer")],
      ];

  return (
    <View style={styles.screen}>
      {embedded ? (
        <View style={styles.embedTop}>
          <Text style={styles.embedTitle} numberOfLines={1}>
            {t("pp.myProfile")}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            {shareBtn}
            {onSettings && (
              <TourTarget id="profile-settings">
<Pressable onPress={onSettings} hitSlop={10} accessibilityLabel={t("profile.settings")}>
                <Ionicons name="settings-outline" size={24} color={COLORS.ink} />
              </Pressable>
</TourTarget>
            )}
          </View>
        </View>
      ) : (
        <ScreenHeader
        title={isOwn ? t("pp.publicTitle") : t("player.profile")}
        onBack={onBack}
        right={
          isOwn ? (
            onEdit || shareBtn ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                {shareBtn}
                {onEdit && (
                  <Pressable onPress={onEdit} hitSlop={10}>
                    <Text style={styles.editLink}>{t("profile.edit")}</Text>
                  </Pressable>
                )}
              </View>
            ) : undefined
          ) : (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              {shareBtn}
              <Pressable
                onPress={() => {
                  // Un solo "guardar": se guarda y, si tenés carpetas, elegís en cuál sumarlo.
                  if (!saved && canPropose && folders.length > 0) setFolderSheet(true);
                  onToggleSave();
                }}
                hitSlop={10}
                accessibilityLabel={saved ? t("player.unsave") : t("player.save")}
              >
                <BookmarkIcon filled={saved} size={23} />
              </Pressable>
              <Pressable onPress={() => (haptic.tap(), setSafety(true))} hitSlop={10} accessibilityLabel={t("safety.more")}>
                <Ionicons name="ellipsis-horizontal" size={22} color={COLORS.ink} />
              </Pressable>
            </View>
          )
        }
      />
      )}

      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} stickyHeaderIndices={[ownBlock ? 2 : 1]}>
        {/* Cabecera */}
        <View>
          {isOwn && !embedded && (
            <View style={styles.ownNote}>
              <Ionicons name="eye-outline" size={16} color={COLORS.primaryDark} />
              <Text style={styles.ownNoteText}>{t("pp.ownNote")}</Text>
            </View>
          )}
          {/* Cabecera como el perfil de la web: foto, banderas + nombre, apellido en negrita,
              posición y edad. Sin portada. */}
          <View style={styles.head}>
            <Pressable onPress={onChangePhoto} disabled={!onChangePhoto} style={styles.avatarWrap}>
              <Avatar name={v.name} uri={v.photoUri || undefined} size={86} />
              {!!onChangePhoto && (
                <View style={styles.camera}>
                  <Ionicons name="camera" size={14} color={COLORS.white} />
                </View>
              )}
            </Pressable>
            <View style={styles.flex}>
              <View style={styles.firstRow}>
                {nationalityFlags.map((c) => (
                  <Flag key={c} country={c} size={18} />
                ))}
                <Text style={styles.firstName} numberOfLines={1}>
                  {nameParts.first}
                </Text>
              </View>
              <View style={styles.lastRow}>
                <Text style={styles.lastName} numberOfLines={2}>
                  {nameParts.last}
                </Text>
                <VerifiedBadge size={22} userId={isOwn ? null : String(v.id)} show={v.verified} />
              </View>
              <View style={styles.posLine}>
                <View style={styles.posDot} />
                <Text style={styles.posText} numberOfLines={2}>
                  {[v.staffRole ? tc(v.staffRole) : [v.position, v.secondaryPosition].filter(Boolean).map((x) => tc(x as string)).join(" / "), v.age ? t("player.age", { count: v.age }) : ""].filter(Boolean).join(" · ")}
                </Text>
              </View>
            </View>
          </View>

          {/* Tu perfil sin verificar: pedir la verificación desde acá */}
          {isOwn && !v.verified && !!onRequestVerification && (
            <Pressable onPress={() => (haptic.tap(), onRequestVerification())} style={({ pressed }) => [styles.verifyCta, pressed && styles.pressed]}>
              <Image source={VERIFIED_SEAL} style={{ width: 18, height: 18, opacity: 0.55 }} />
              <Text style={[styles.flex, styles.verifyText]}>{t("pp2.verifyCta")}</Text>
              <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />
            </Pressable>
          )}

          {/* Visitas, me interesa y guardados: como en las redes (número y texto, sin cajas) */}
          {!!stats && (
            <View style={styles.socialStats}>
              {(
                [
                  ["eye-outline", stats.visits, t("pp.statVisits")],
                  ["thumbs-up-outline", stats.interested, t("pp.statInterest")],
                  ["bookmark-outline", stats.saved, t("pp.statSaved")],
                ] as [keyof typeof Ionicons.glyphMap, number, string][]
              ).map(([icon, n, label]) => (
                <View key={label} style={styles.socialStat}>
                  <View style={styles.socialNumRow}>
                    <Ionicons name={icon} size={16} color={COLORS.ink} />
                    <Text style={styles.socialNum}>{n.toLocaleString()}</Text>
                  </View>
                  <Text style={styles.socialLabel}>{label}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Club actual: escudo solo (sin recuadro), nombre, país y liga con su logo */}
          <Pressable
            onPress={() => (v.club && onOpenCurrentClub ? (haptic.tap(), onOpenCurrentClub(v.club)) : setTab("career"))}
            style={({ pressed }) => [styles.clubRow, pressed && styles.pressed]}
          >
            {v.club ? <Crest name={v.club} size={52} logo={currentItem?.logo} /> : <NoClubCrest size={52} />}
            <View style={styles.flex}>
              <Text style={[styles.clubTitle, !v.club && { color: COLORS.ink }]} numberOfLines={2}>
                {v.club || t("pp.noClubShort")}
              </Text>
              {!!v.club && (!!currentItem?.country || !!v.league) && (
                <View style={styles.leagueRow}>
                  {!!currentItem?.country && <Flag country={currentItem.country} size={14} />}
                  <Text style={styles.clubSub} numberOfLines={1}>
                    {[currentItem?.country ? tc(currentItem.country) : "", v.league, v.category ? tc(v.category) : ""].filter(Boolean).join(" · ")}
                  </Text>
                </View>
              )}
              {!!v.club && !!currentItem?.period && <Text style={styles.clubPeriod}>{currentItem.period}</Text>}
            </View>
            {!!v.club && !!currentItem?.leagueLogo && <Crest name={v.league || "league"} size={34} logo={currentItem.leagueLogo} />}
          </Pressable>

          {/* Representación (como la web): agente o Free Agent */}
          <Pressable
            disabled={!v.agentUrl}
            onPress={() => v.agentUrl && Linking.openURL(v.agentUrl)}
            style={({ pressed }) => [styles.repBox, pressed && styles.pressed]}
          >
            <View style={styles.repIconWrap}>
              {v.agent ? (
                v.agentImg ? <Avatar name={v.agent} uri={v.agentImg} size={40} /> : <Ionicons name="person-outline" size={20} color={COLORS.primaryDark} />
              ) : (
                <Ionicons name="person-remove-outline" size={20} color={COLORS.primaryDark} />
              )}
            </View>
            <View style={styles.flex}>
              <Text style={styles.repTitle}>{t("pp2.representation")}</Text>
              <Text style={styles.repName} numberOfLines={2}>
                {v.agent || "Free Agent"}
              </Text>
            </View>
            {!!v.agent && (
              <View style={styles.repPill}>
                <Text style={styles.repPillText}>{t("pp.officialAgent")}</Text>
              </View>
            )}
          </Pressable>

        </View>

        {ownBlock}

        {/* Pestañas (quedan fijas arriba al bajar) */}
        <View style={styles.tabsWrap}>
          <View style={styles.tabs}>
            {TABS.map(([key, label]) => {
              const on = tab === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => {
                    haptic.select();
                    setTab(key);
                  }}
                  style={styles.tab}
                >
                  <Text style={[styles.tabText, on && styles.tabTextOn]}>{label}</Text>
                  {on && <Animated.View entering={FadeIn.duration(150)} style={styles.tabBar} />}
                </Pressable>
              );
            })}
          </View>
        </View>

        {tab === "info" && (
          <View key="info">
            {isStaff && (
              <Card title={t("pp.staffRole")}>
                <View style={styles.staffRow}>
                  <View style={styles.staffIcon}>
                    <Ionicons name="clipboard-outline" size={22} color={COLORS.primaryDark} />
                  </View>
                  <Text style={styles.posBig}>{tc(v.staffRole as string)}</Text>
                </View>
              </Card>
            )}

            {/* Posición con el físico adentro (como la web): cancha, posiciones y abajo pie, altura y peso */}
            {!isStaff && (
              <Pressable onPress={onEdit} disabled={!isOwn || !onEdit} accessibilityLabel={isOwn ? t("profile.edit") : undefined}>
              <Card title={t("profile.position")}>
                <View style={styles.pitchRow}>
                  <View style={styles.pitchBox}>
                    <PositionPitch position={v.position} secondary={v.secondaryPosition} width={140} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.rowLabel}>{t("pp.primary")}</Text>
                    <Text style={styles.posBig}>{v.position ? tc(v.position) : dash}</Text>
                    {!!v.secondaryPosition && (
                      <>
                        <Text style={[styles.rowLabel, styles.mt12]}>{t("pp.secondary")}</Text>
                        <Text style={styles.posSmall}>{tc(v.secondaryPosition)}</Text>
                      </>
                    )}
                  </View>
                </View>
                <View style={styles.physRow}>
                  <View style={styles.physItem}>
                    <FootIcons foot={v.foot} size={30} />
                    <Text style={styles.physValue}>{v.foot ? tc(v.foot) : dash}</Text>
                    <Text style={styles.physLabel}>{t("profile.foot")}</Text>
                  </View>
                  <View style={[styles.physItem, styles.physSep]}>
                    <Text style={styles.physBig}>{v.height ? v.height.replace(/\s*m$/, "") : dash}<Text style={styles.physUnit}>{v.height ? " m" : ""}</Text></Text>
                    <Text style={styles.physLabel}>{t("profile.height")}</Text>
                  </View>
                  <View style={[styles.physItem, styles.physSep]}>
                    <Text style={styles.physBig}>{v.weightKg || dash}<Text style={styles.physUnit}>{v.weightKg ? " kg" : ""}</Text></Text>
                    <Text style={styles.physLabel}>{t("profile.weight")}</Text>
                  </View>
                </View>
                {isOwn && !!onEdit && (
                  <View style={styles.editHint}>
                    <Ionicons name="create-outline" size={15} color={COLORS.primaryDark} />
                    <Text style={styles.editHintText}>{t("pp2.editPosition")}</Text>
                  </View>
                )}
              </Card>
              </Pressable>
            )}

          {/* Multimedia: debajo de la posición y el pie hábil */}
            {(hasMedia || isOwn) && (
              <View style={styles.hl}>
                <View style={styles.hlHead}>
                  <Text style={styles.hlTitle}>Highlights</Text>
                  {hasMedia && <Text style={styles.hlCount}>{(v.videoUrls?.length ?? 0) + v.photos.length}</Text>}
                </View>
                {!!v.videoUrls?.length && <VideoList urls={v.videoUrls} horizontal big />}
                {v.photos.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hlPhotos}>
                    {v.photos.map((uri, i) => (
                      <Pressable key={uri} onPress={() => setViewer(i)} style={({ pressed }) => [styles.hlPhoto, pressed && styles.pressed]}>
                        <Image source={{ uri }} style={styles.photoImg} resizeMode="cover" />
                      </Pressable>
                    ))}
                  </ScrollView>
                )}
                {!hasMedia && isOwn && (
                  <Pressable onPress={onEdit} disabled={!onEdit} style={styles.hlEmpty}>
                    <Ionicons name="videocam-outline" size={22} color={COLORS.muted} />
                    <Text style={[styles.flex, styles.hlEmptyText]}>{t("pp2.addHighlights")}</Text>
                    {!!onEdit && <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />}
                  </Pressable>
                )}
              </View>
            )}
            <CareerStrip items={v.items} onMore={() => setTab("career")} />
            {/* Información personal y idiomas: en un botón aparte, para no ocupar lugar */}
            <Pressable onPress={() => (haptic.tap(), setPersonalOpen(true))} style={({ pressed }) => [styles.personalBtn, pressed && styles.pressed]}>
              <Ionicons name="person-circle-outline" size={22} color={COLORS.ink} />
              <View style={styles.flex}>
                <Text style={styles.personalTitle}>{t("pp.personal")}</Text>
                <View style={styles.personalSub}>
                  {nationalityFlags.map((c) => (
                    <Flag key={c} country={c} size={13} />
                  ))}
                  <Text style={styles.meta} numberOfLines={1}>
                    {[nationality, v.residence ? `${t("pp.residence")}: ${tc(v.residence)}` : "", v.languages.length ? t("pp2.langCount", { count: v.languages.length }) : ""].filter(Boolean).join(" · ")}
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
            </Pressable>

          </View>
        )}

        {tab === "stats" && (
          <View key="stats">
            {v.seasons.length === 0 ? (
              <Card title={t("pp.tabStats")}>
                <View style={styles.emptyBox}>
                  <Ionicons name="stats-chart-outline" size={26} color={COLORS.subtle} />
                  <Text style={styles.emptyTitle}>{isOwn ? t("pp.statsEmptyOwn") : t("pp.statsEmpty")}</Text>
                  {isOwn && <Text style={styles.empty}>{t("pp.statsEmptyOwnSub")}</Text>}
                </View>
              </Card>
            ) : (
              <>
                {v.seasons.length > 1 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.seasonChips}>
                    {(["ALL", ...v.seasons.map((_, i) => i)] as ("ALL" | number)[]).map((k) => {
                      const on = sel === k;
                      return (
                        <Pressable
                          key={String(k)}
                          onPress={() => {
                            haptic.select();
                            setSel(k);
                          }}
                          style={[styles.seasonChip, on && styles.seasonChipOn]}
                        >
                          <Text style={[styles.seasonChipText, on && styles.seasonChipTextOn]}>{k === "ALL" ? t("pp.total") : v.seasons[k].season}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                )}
                <View style={styles.kpis}>
                  {kpis.map(([k, val]) => (
                    <View key={String(k)} style={styles.kpi}>
                      <Text style={styles.kpiValue}>{Number(val).toLocaleString()}</Text>
                      <Text style={styles.kpiLabel}>{k}</Text>
                    </View>
                  ))}
                </View>

                <Card title={t("pp.performance")}>
                  {metrics.map(([k, val, pct]) => (
                    <View key={k} style={styles.metric}>
                      <View style={styles.metricHead}>
                        <Text style={styles.metricLabel}>{k}</Text>
                        <Text style={styles.metricValue}>{val}</Text>
                      </View>
                      <View style={styles.track}>
                        <View style={[styles.fill, { width: `${Math.round(Math.min(1, Math.max(0, pct)) * 100)}%` }]} />
                      </View>
                    </View>
                  ))}
                </Card>

                <Card title={t("pp.seasons")}>
                  {v.seasons.map((s, i) => (
                    <View key={s.season + s.club} style={[styles.seasonRow, i < v.seasons.length - 1 && styles.rowDivider]}>
                      <Crest name={s.club} size={34} />
                      <View style={styles.flex}>
                        <Text style={styles.clubName}>{s.club}</Text>
                        <Text style={styles.meta}>{[s.season, s.league].filter(Boolean).join(" · ")}</Text>
                      </View>
                      <View style={styles.seasonNums}>
                        <Num v={s.matches} l={t("pp.pj")} />
                        {v.isGoalkeeper ? <Num v={s.cleanSheets} l={t("pp.vi")} /> : <Num v={s.goals} l={t("pp.g")} />}
                        {v.isGoalkeeper ? <Num v={s.goalsConceded} l={t("pp.gc")} /> : <Num v={s.assists} l={t("pp.a")} />}
                      </View>
                    </View>
                  ))}
                  <Text style={styles.note}>{t("pp.declared")}</Text>
                </Card>
              </>
            )}
          </View>
        )}

        {tab === "career" && (
          <View key="career" onLayout={(e) => setCareerY(e.nativeEvent.layout.y)}>
            {v.items.length > 0 && (
              <View style={styles.competed}>
                <View style={styles.kpisInner}>
                  {[
                    [competed.clubs, t("pp.clubs", { count: competed.clubs })],
                    [competed.leagues, t("pp.leagues", { count: competed.leagues })],
                    [competed.countries, t("pp.countries", { count: competed.countries })],
                  ].map(([n, l]) => (
                    <View key={String(l)} style={styles.kpiInner}>
                      <Text style={styles.kpiValue}>{n}</Text>
                      <Text style={styles.kpiLabel}>{l}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
            <Text style={styles.tlTitle}>{t("pp.professionalCareer")}</Text>
            {v.items.length === 0 ? (
              <Text style={[styles.empty, { marginHorizontal: 16 }]}>{isOwn ? t("pp.careerEmptyOwn") : t("pp.careerEmpty")}</Text>
            ) : (
              v.items.map((it, i) => (
                <Reveal key={it.club + it.period} scrollY={scrollY} base={careerY} winH={winH} index={i}>
                  <TimelineItem item={it} last={i === v.items.length - 1} onOpenClub={onOpenCurrentClub} />
                </Reveal>
              ))
            )}
          </View>
        )}
      </Animated.ScrollView>

      <PhotoViewer photos={v.photos} index={viewer} onClose={() => setViewer(null)} />
      <Modal visible={personalOpen} transparent animationType="fade" onRequestClose={() => setPersonalOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setPersonalOpen(false)}>
          <Pressable style={styles.sheet}>
            <View style={styles.grab} />
            <Text style={styles.sheetTitle}>{t("pp.personal")}</Text>
            <Row label={t("pp.birthdate")} value={v.birthday ? `${v.birthday}${v.age ? ` (${t("player.age", { count: v.age })})` : ""}` : dash} />
            <Row label={t("profile.nationality")} value={nationality || dash} flags={nationalityFlags} />
            <Row label={t("profile.euPassport")} value={v.euPassport === null ? dash : v.euPassport ? t("pp.yes") : t("pp.no")} />
            <Row label={t("pp.residence")} value={v.residence ? [tc(v.residence), v.residenceRegion].filter(Boolean).join(" · ") : dash} flag={v.residence} last={!v.bodyStructure} />
            {!!v.bodyStructure && <Row label={t("pp.body")} value={tc(v.bodyStructure)} last />}
            <Text style={[styles.sheetTitle, { fontSize: 16, marginTop: 18 }]}>{t("pp.languages")}</Text>
            {v.languages.length === 0 ? (
              <Text style={styles.empty}>{t("pp.notSpecified")}</Text>
            ) : (
              v.languages.map((l, i) => <Row key={l.language} label={tc(l.language)} value={tc(l.level)} last={i === v.languages.length - 1} />)
            )}
          </Pressable>
        </Pressable>
      </Modal>
      {!!onAdminEditCareer && !isOwn && (
        <View style={styles.footer}>
          <Pressable onPress={onAdminEditCareer} style={({ pressed }) => [styles.button, styles.adminBtn, pressed && styles.pressed]}>
            <Ionicons name="git-branch-outline" size={18} color={COLORS.white} />
            <Text style={styles.buttonText}>{t("adm.editCareer")}</Text>
          </Pressable>
        </View>
      )}
      {canPropose && !onAdminEditCareer && (
        <View style={styles.footer}>
          <View style={styles.footRow}>
            {onToggleCompare && (
              <Pressable onPress={onToggleCompare} style={({ pressed }) => [styles.iconBtn, inCompare && styles.scoutBtnOn, pressed && styles.pressed]} accessibilityLabel={inCompare ? t("scout.inCompare") : t("scout.compare")}>
                <Ionicons name={inCompare ? "checkmark" : "git-compare-outline"} size={20} color={inCompare ? COLORS.primaryDark : COLORS.ink} />
              </Pressable>
            )}
            {onWriteReport && (
              <Pressable onPress={onWriteReport} style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]} accessibilityLabel={t("scout.writeReport")}>
                <Ionicons name="create-outline" size={20} color={COLORS.ink} />
              </Pressable>
            )}
          <Pressable onPress={onSendProposal} disabled={proposalSent} style={({ pressed }) => [styles.button, { flex: 1 }, proposalSent && styles.buttonDone, pressed && styles.pressed]}>
            <Text style={[styles.buttonText, proposalSent && styles.buttonTextDone]}>{proposalSent ? t("player.proposalSent") : t("player.sendProposal")}</Text>
          </Pressable>
          </View>
        </View>
      )}
      {/* Guardado: elegir carpeta (opcional) */}
      <Modal visible={folderSheet} transparent animationType="fade" onRequestClose={() => setFolderSheet(false)}>
        <Pressable style={styles.fsBackdrop} onPress={() => setFolderSheet(false)} />
        <View style={styles.fsSheet}>
          <View style={styles.fsHead}>
            <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />
            <Text style={styles.fsTitle}>{t("pp.savedTitle")}</Text>
          </View>
          <Text style={styles.fsSub}>{t("pp.savedFolders")}</Text>
          <View style={styles.folderChips}>
            {folders.map((folder) => {
              const active = folder.playerIds.includes(player.id);
              return (
                <Pressable key={folder.id} onPress={() => onToggleFolder(folder.id)} style={[styles.folderChip, active && styles.folderChipActive]}>
                  <Ionicons name={active ? "folder" : "folder-outline"} size={15} color={active ? COLORS.primaryDark : COLORS.muted} />
                  <Text style={[styles.folderText, active && styles.folderTextActive]}>{folder.name}</Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable onPress={() => setFolderSheet(false)} style={[styles.button, { marginTop: 18 }]}>
            <Text style={styles.buttonText}>{t("wiz.done")}</Text>
          </Pressable>
        </View>
      </Modal>
      {!isOwn && <SafetySheet open={safety} onClose={() => setSafety(false)} name={v.name} userId={linkId} />}
    </View>
  );
}

function Num({ v, l }: { v: number; l: string }) {
  return (
    <View style={styles.num}>
      <Text style={styles.numV}>{v}</Text>
      <Text style={styles.numL}>{l}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hl: { marginTop: 22 },
  hlHead: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 16, marginBottom: 10 },
  hlTitle: { fontSize: 19, fontWeight: "800", color: COLORS.ink, letterSpacing: -0.3 },
  hlCount: { fontSize: 13, fontWeight: "700", color: COLORS.muted, backgroundColor: COLORS.surface, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: "hidden" },
  hlPhotos: { gap: 8, paddingHorizontal: 16, marginTop: 10 },
  hlPhoto: { width: 96, height: 96, borderRadius: RADIUS.sm, overflow: "hidden", backgroundColor: COLORS.surface },
  hlEmpty: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 16, padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderStyle: "dashed", borderColor: COLORS.border },
  hlEmptyText: { fontSize: 14, color: COLORS.muted },
  personalBtn: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 16, marginTop: 14, padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  personalTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  personalSub: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 1 },
  physRow: { flexDirection: "row", marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  physItem: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 2 },
  physSep: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: COLORS.border },
  physValue: { fontSize: 14, fontWeight: "700", color: COLORS.ink, marginTop: 4 },
  physBig: { fontSize: 24, fontWeight: "800", color: COLORS.primaryDark },
  physUnit: { fontSize: 13, fontWeight: "600", color: COLORS.muted },
  physLabel: { fontSize: 12, color: COLORS.muted },
  backdrop: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: "flex-end" },
  sheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 34 },
  grab: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: COLORS.divider, marginBottom: 12 },
  sheetTitle: { fontSize: 19, fontWeight: "800", color: COLORS.ink, marginBottom: 4 },
  head: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 16, paddingTop: 18 },
  firstRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  firstName: { fontSize: 18, fontWeight: "400", color: COLORS.ink, flexShrink: 1 },
  lastRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 1 },
  lastName: { fontSize: 26, fontWeight: "800", color: COLORS.ink, letterSpacing: -0.5, flexShrink: 1 },
  posLine: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 6 },
  posDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  posText: { fontSize: 14, color: COLORS.muted, flexShrink: 1 },
  verifyCta: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 16, marginTop: 14, paddingVertical: 10, paddingHorizontal: 12, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface },
  verifyText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  socialStats: { flexDirection: "row", marginHorizontal: 16, marginTop: 16, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.border },
  socialStat: { flex: 1, alignItems: "center" },
  socialNumRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  socialNum: { fontSize: 17, fontWeight: "800", color: COLORS.ink },
  socialLabel: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  clubRow: { flexDirection: "row", alignItems: "center", gap: 14, marginHorizontal: 16, marginTop: 16 },
  clubTitle: { fontSize: 17, fontWeight: "800", color: COLORS.primaryDark },
  clubSub: { fontSize: 13, color: COLORS.muted, flexShrink: 1 },
  clubPeriod: { fontSize: 12, color: COLORS.subtle, marginTop: 2 },
  repBox: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 16, marginTop: 16, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  repIconWrap: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: COLORS.primaryBorder, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  repTitle: { fontSize: 15, fontWeight: "800", color: COLORS.ink },
  repName: { fontSize: 15, fontWeight: "600", color: COLORS.primaryDark, marginTop: 1 },
  repPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, backgroundColor: COLORS.white },
  repPillText: { fontSize: 12, fontWeight: "600", color: COLORS.primaryDark },
  stripMore: { fontSize: 13, fontWeight: "700", color: COLORS.primaryDark },
  strip: { alignItems: "flex-start", gap: 14, paddingHorizontal: 4, paddingTop: 4, paddingBottom: 2, minWidth: "100%", justifyContent: "space-around" },
  stripLine: { position: "absolute", left: 24, right: 24, top: 63, height: 2, backgroundColor: COLORS.border },
  stripItem: { alignItems: "center", width: 64 },
  stripCrest: { width: 56, height: 56, alignItems: "center", justifyContent: "center" },
  stripCrestOn: { transform: [{ scale: 1.08 }] },
  stripCurrent: {},
  stripDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.subtle, marginTop: 4 },
  stripYear: { fontSize: 11, color: COLORS.muted, marginTop: 4, textAlign: "center" },
  stripTip: { marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: COLORS.surface },
  stripTipTitle: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  leagueRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  mt8: { marginTop: 8 },
  avatarWrap: { position: "relative" },
  camera: { position: "absolute", right: 0, bottom: 0, width: 26, height: 26, borderRadius: 13, backgroundColor: COLORS.primary, borderWidth: 2, borderColor: COLORS.white, alignItems: "center", justifyContent: "center" },
  clubCard: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 16, marginTop: 16, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.white, ...SHADOW.card },
  freeAgent: { color: COLORS.primaryDark },
  photoBox: { width: "31.5%", aspectRatio: 1, borderRadius: RADIUS.sm, overflow: "hidden", backgroundColor: COLORS.surface },
  photoImg: { width: "100%", height: "100%" },
  embedTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, height: 52, backgroundColor: COLORS.white },
  embedTitle: { flex: 1, fontSize: 20, fontWeight: "700", color: COLORS.ink },
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1, minWidth: 0 },
  mt12: { marginTop: 12 },
  pressed: { opacity: 0.85 },
  content: { paddingBottom: 32 },
  editLink: { fontSize: 15, fontWeight: "600", color: COLORS.primaryDark },
  ownNote: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 16, marginTop: 12, padding: 10, borderRadius: RADIUS.sm, backgroundColor: COLORS.primarySoft },
  ownNoteText: { flex: 1, fontSize: 13, color: COLORS.primaryDark },
  cover: { height: 112, overflow: "hidden" },
  hero: { paddingHorizontal: 16, marginTop: -52 },
  heroTop: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 10 },
  avatarRing: { padding: 4, borderRadius: 56, backgroundColor: COLORS.white },
  heroClub: { width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  metaLine: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
  metaStrong: { fontSize: 14, color: COLORS.muted, fontWeight: "500" },
  metaDot: { fontSize: 14, color: COLORS.subtle },
  duo: { flexDirection: "row", marginHorizontal: 16, marginTop: 16, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  duoItem: { flex: 1, paddingVertical: 12, paddingHorizontal: 14, minWidth: 0 },
  duoDivider: { width: 1, backgroundColor: COLORS.border, marginVertical: 10 },
  duoLabel: { fontSize: 12, color: COLORS.muted },
  duoValue: { fontSize: 15, fontWeight: "700", color: COLORS.ink, marginTop: 3, flexShrink: 1 },
  duoSub: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  agentRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  statsRow: { flexDirection: "row", gap: 8, marginHorizontal: 16, marginTop: 10 },
  statBox: { flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft, gap: 2 },
  statNum: { fontSize: 20, fontWeight: "800", color: COLORS.ink, marginTop: 2 },
  statLabel: { fontSize: 12, color: COLORS.primaryDark, fontWeight: "600" },
  heroBody: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  name: { fontSize: 24, fontWeight: "800", color: COLORS.ink, flexShrink: 1, letterSpacing: -0.3 },
  posRow: { flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap" },
  posPill: { flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 4, paddingRight: 10, height: 26, borderRadius: RADIUS.pill, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  posPill2: { paddingRight: 4 },
  posAbbr: { fontSize: 11, fontWeight: "700", color: COLORS.white, backgroundColor: COLORS.primary, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 9, overflow: "hidden" },
  posAbbr2: { fontSize: 11, fontWeight: "700", color: COLORS.primaryDark, backgroundColor: COLORS.primarySoft, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 9, overflow: "hidden" },
  posName: { fontSize: 13, fontWeight: "500", color: COLORS.ink },
  meta: { fontSize: 13, color: COLORS.muted, marginTop: 3 },
  summary: { marginHorizontal: 16, marginTop: 16, borderRadius: RADIUS.md, backgroundColor: COLORS.white, ...SHADOW.card, overflow: "hidden" },
  summaryClub: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  summaryClubName: { fontSize: 16, fontWeight: "700", color: COLORS.ink, marginTop: 1 },
  metaTight: { fontSize: 13, color: COLORS.muted, marginTop: 1 },
  noClub: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  summaryNums: { flexDirection: "row", paddingVertical: 12 },
  summaryNum: { flex: 1, alignItems: "center", paddingHorizontal: 4 },
  photos: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  photo: { width: "31.5%", aspectRatio: 1, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface },
  clubName: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  factDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: COLORS.border },
  factValue: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  factLabel: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  repRow: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 16, marginTop: 12 },
  repIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  repText: { fontSize: 14, fontWeight: "500", color: COLORS.ink, marginTop: 1 },
  staffRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6 },
  staffIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  cvBtn: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  cvText: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  tabsWrap: { backgroundColor: COLORS.white, paddingTop: 10 },
  tabs: { flexDirection: "row", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border, marginHorizontal: 16 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 12 },
  tabText: { fontSize: 14, fontWeight: "500", color: COLORS.muted },
  tabTextOn: { color: COLORS.ink, fontWeight: "700" },
  tabBar: { position: "absolute", bottom: -1, left: "18%", right: "18%", height: 2.5, borderRadius: 2, backgroundColor: COLORS.primary },
  card: { marginHorizontal: 16, marginTop: 14, padding: 16, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 16, paddingVertical: 11 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  rowLabel: { fontSize: 13, color: COLORS.muted },
  rowRight: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 6 },
  rowValue: { flexShrink: 1, fontSize: 14, fontWeight: "500", color: COLORS.ink, textAlign: "right" },
  pitchRow: { flexDirection: "row", gap: 16, alignItems: "center", marginTop: 6 },
  pitchBox: { width: 130 },
  posBig: { fontSize: 16, fontWeight: "700", color: COLORS.primaryDark, marginTop: 2 },
  posSmall: { fontSize: 14, fontWeight: "500", color: COLORS.ink, marginTop: 2 },
  empty: { fontSize: 14, color: COLORS.muted, marginTop: 4 },
  emptyBox: { alignItems: "center", paddingVertical: 18, gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: "600", color: COLORS.ink, textAlign: "center" },
  seasonChips: { gap: 8, paddingHorizontal: 16, paddingTop: 14 },
  seasonChip: { height: 34, paddingHorizontal: 14, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, justifyContent: "center" },
  seasonChipOn: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  seasonChipText: { fontSize: 13, fontWeight: "500", color: COLORS.ink },
  seasonChipTextOn: { color: COLORS.white, fontWeight: "600" },
  kpis: { flexDirection: "row", gap: 8, marginHorizontal: 16, marginTop: 14 },
  kpi: { flex: 1, alignItems: "center", paddingVertical: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  kpisInner: { flexDirection: "row", marginTop: 6 },
  kpiInner: { flex: 1, alignItems: "center" },
  kpiValue: { fontSize: 22, fontWeight: "700", color: COLORS.ink },
  kpiLabel: { fontSize: 12, color: COLORS.muted, marginTop: 2, textAlign: "center" },
  metric: { marginTop: 12 },
  metricHead: { flexDirection: "row", justifyContent: "space-between" },
  metricLabel: { fontSize: 13, color: COLORS.muted },
  metricValue: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  track: { height: 6, borderRadius: 3, backgroundColor: COLORS.surface, marginTop: 6, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  seasonRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  seasonNums: { flexDirection: "row", gap: 10 },
  num: { alignItems: "center", minWidth: 26 },
  numV: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  numL: { fontSize: 10, color: COLORS.muted, marginTop: 1 },
  note: { fontSize: 12, color: COLORS.subtle, marginTop: 10 },
  tlTitle: { fontSize: 17, fontWeight: "800", color: COLORS.ink, marginHorizontal: 16, marginTop: 18, marginBottom: 4 },
  tlRow: { flexDirection: "row", paddingHorizontal: 16 },
  tlBody: { flex: 1, flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, paddingLeft: 6 },
  tlYears: { width: 56, paddingTop: 14, alignItems: "flex-end" },
  tlYear: { fontSize: 18, fontWeight: "800", color: COLORS.ink, letterSpacing: -0.3 },
  tlTo: { fontSize: 12, color: COLORS.muted, marginTop: 1 },
  tlToNow: { color: COLORS.primaryDark, fontWeight: "700" },
  tlRail: { alignItems: "center", width: 18 },
  tlDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: COLORS.white, borderWidth: 2.5, borderColor: COLORS.subtle, marginTop: 30 },
  tlDotNow: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  tlLine: { flex: 1, width: 2, backgroundColor: COLORS.border, marginTop: 4, marginBottom: -30 },
  tlCard: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, marginBottom: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  tlCardNow: { borderColor: COLORS.primaryBorder, backgroundColor: COLORS.primarySoft },
  tlPeriod: { fontSize: 12, fontWeight: "600", color: COLORS.muted },
  tlPeriodNow: { color: COLORS.primaryDark },
  competed: { marginHorizontal: 16, marginTop: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  tlClub: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  tlMeta: { fontSize: 13, color: COLORS.muted, flexShrink: 1 },
  mediaLabel: { fontSize: 13, fontWeight: "700", color: COLORS.muted, marginTop: 6, marginBottom: 8 },
  currentPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.pill, backgroundColor: COLORS.primarySoft },
  currentText: { fontSize: 11, fontWeight: "600", color: COLORS.primaryDark },
  editHint: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  editHintText: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  footRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBtn: { width: 48, height: 48, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center" },
  fsBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  fsSheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 34 },
  fsHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  fsTitle: { fontSize: 18, fontWeight: "700", color: COLORS.ink },
  fsSub: { fontSize: 14, color: COLORS.muted, marginTop: 6, marginBottom: 8 },
  folderChips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 },
  folderChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  folderChipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  folderText: { fontSize: 13, color: COLORS.muted },
  folderTextActive: { color: COLORS.primaryDark },
  scoutRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  scoutBtn: { flex: 1, height: 40, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  scoutBtnOn: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  scoutText: { fontSize: 13, fontWeight: "500", color: COLORS.ink },
  scoutTextOn: { color: COLORS.primaryDark },
  footer: { padding: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, backgroundColor: COLORS.white },
  adminBtn: { flexDirection: "row", gap: 8 },
  button: { height: 48, borderRadius: RADIUS.sm, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  buttonDone: { backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.primary },
  buttonText: { fontSize: 15, fontWeight: "600", color: COLORS.white },
  buttonTextDone: { color: COLORS.primaryDark },
});
