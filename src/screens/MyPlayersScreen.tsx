// Inicio de la agencia: "Mis jugadores". El trabajo de una agencia es ubicar a sus jugadores:
// cada uno aparece con cuántas búsquedas abiertas le sirven, si está libre y si se le termina
// el contrato. Abajo, las búsquedas que encajan con la cartera. Sin jugadores, invita a sumar
// el primero y ya muestra cuántas búsquedas abiertas hay (el valor se ve antes de cargar nada).
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useMemo } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import Avatar from "../components/Avatar";
import Text from "../components/AppText";
import Flag from "../components/Flag";
import { recruitStyles as rs, SectionHead, TodoItem, TodoList, ToolGrid, ToolItem } from "../components/RecruitBits";
import VerifiedBadge from "../components/VerifiedBadge";
import { Offer } from "../data";
import { tc } from "../i18n";
import { fitsOffer, monthsLeft, ShowPlayer } from "../recruit";
import { COLORS, RADIUS } from "../theme";
import PressableScale from "../ui/PressableScale";
import { OfferFitRow } from "./OpportunitiesScreen";

type Props = {
  firstName: string;
  verified: boolean;
  roster: ShowPlayer[] | null; // null = cargando
  offers: Offer[];
  myId?: string;
  todo: TodoItem[];
  tools: ToolItem[];
  onOpenPlayer: (p: ShowPlayer) => void;
  onOpportunities: (playerId: string | null) => void;
  onOpenOffer: (o: Offer) => void;
  onAddPlayer: () => void;
  onQuickAdd: () => void; // sumar con una captura de su perfil (la IA copia los datos)
};

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function MyPlayersScreen(props: Props) {
  const { t } = useTranslation();
  const { roster, myId } = props;
  const players = roster ?? [];
  const offers = useMemo(() => props.offers.filter((o) => !myId || o.ownerId !== myId), [props.offers, myId]);
  const fitsBy = useMemo(() => Object.fromEntries(players.map((p) => [p.id, offers.filter((o) => fitsOffer(p, o))])), [players, offers]);
  const fitOffers = useMemo(
    () =>
      offers
        .map((o) => ({ o, fits: players.filter((p) => fitsOffer(p, o)) }))
        .filter((x) => x.fits.length > 0)
        .sort((a, b) => a.o.postedHoursAgo - b.o.postedHoursAgo),
    [players, offers],
  );
  const free = players.filter((p) => !p.club).length;
  // Posiciones más buscadas ahora (para la agencia que todavía no cargó jugadores).
  const hot = useMemo(() => {
    const c: Record<string, number> = {};
    offers.filter((o) => o.type === "player").forEach((o) => o.positions.forEach((p) => (c[p] = (c[p] ?? 0) + 1)));
    return Object.entries(c)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [offers]);

  return (
    <ScrollView contentContainerStyle={rs.screen} showsVerticalScrollIndicator={false}>
      <View style={styles.hello}>
        <Text style={rs.heading}>{t("home.hello", { name: props.firstName })}</Text>
        {props.verified && <VerifiedBadge size={19} />}
      </View>
      <Text style={rs.subtitle}>{players.length ? t("rh.agencySub", { count: fitOffers.length }) : t("rh.agencySubEmpty")}</Text>

      {players.length > 0 && (
        <Animated.View entering={FadeInDown.delay(60).duration(420)}>
          <LinearGradient colors={[COLORS.primary, COLORS.brand]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.stats}>
            <Stat value={players.length} label={t("rh.statPlayers")} />
            <Stat value={free} label={t("rh.statFree")} />
            <Stat value={fitOffers.length} label={t("rh.statFits")} />
          </LinearGradient>
        </Animated.View>
      )}

      {props.todo.length > 0 && players.length > 0 && (
        <View style={{ marginTop: 16 }}>
          <TodoList items={props.todo} />
        </View>
      )}

      {roster === null ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
      ) : players.length === 0 ? (
        <Animated.View entering={FadeInDown.delay(100).duration(450)}>
          <View style={styles.ask}>
            <View style={styles.askIcon}>
              <Ionicons name="person-add" size={24} color={COLORS.white} />
            </View>
            <Text style={styles.askTitle}>{t("rh.addFirstTitle")}</Text>
            <Text style={styles.askSub}>{t("rh.addFirstSub")}</Text>
            <PressableScale onPress={props.onQuickAdd} style={styles.askBtn}>
              <Ionicons name="sparkles" size={16} color={COLORS.white} />
              <Text style={styles.askBtnText}>{t("quick.cta")}</Text>
            </PressableScale>
            <PressableScale onPress={props.onAddPlayer} style={styles.askLink}>
              <Text style={styles.askLinkText}>{t("quick.ctaManual")}</Text>
            </PressableScale>
          </View>
          {props.todo.length > 0 && (
            <View style={{ marginTop: 16 }}>
              <TodoList items={props.todo} />
            </View>
          )}
          <SectionHead title={t("rh.openNow", { count: offers.length })} action={t("rh.seeAll")} onAction={() => props.onOpportunities(null)} />
          <View style={styles.hot}>
            {hot.map(([pos, n]) => (
              <PressableScale key={pos} onPress={() => props.onOpportunities(null)} style={styles.hotChip}>
                <Text style={styles.hotText}>{tc(pos)}</Text>
                <Text style={styles.hotCount}>{n}</Text>
              </PressableScale>
            ))}
          </View>
        </Animated.View>
      ) : (
        <>
          <SectionHead title={t("rh.myPlayers")} action={t("rh.addPlayerShort")} onAction={props.onQuickAdd} />
          <Animated.View entering={FadeInDown.delay(100).duration(420)} style={[rs.card, styles.list]}>
            {players.map((p, i) => {
              const fits = fitsBy[p.id]?.length ?? 0;
              const left = monthsLeft(p.contractUntil);
              const ending = left !== null && left <= 6;
              const [first, ...rest] = p.name.split(" ");
              return (
                <View key={p.id} style={[styles.player, i > 0 && styles.line]}>
                  <PressableScale onPress={() => props.onOpenPlayer(p)} style={styles.playerMain} accessibilityLabel={p.name}>
                    <Avatar name={p.name} uri={p.photo ?? undefined} size={52} />
                    <View style={styles.flex}>
                      <Text style={styles.name} numberOfLines={1}>
                        {first} <Text style={styles.bold}>{rest.join(" ")}</Text>
                      </Text>
                      <View style={styles.metaRow}>
                        {!!p.country && <Flag country={p.country} size={12} />}
                        <Text style={styles.meta} numberOfLines={1}>
                          {[tc(p.position), p.age ? t("rh.age", { n: p.age }) : ""].filter(Boolean).join(" · ")}
                        </Text>
                      </View>
                      <View style={styles.metaRow}>
                        {p.club ? (
                          <Text style={styles.club} numberOfLines={1}>
                            {p.club}
                          </Text>
                        ) : (
                          <View style={styles.freePill}>
                            <Text style={styles.freeText}>{t("rh.free")}</Text>
                          </View>
                        )}
                        {ending && (
                          <View style={styles.endPill}>
                            <Text style={styles.endText}>{left === 0 ? t("rh.endsSoon") : t("rh.endsIn", { count: left })}</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </PressableScale>
                  <PressableScale
                    onPress={() => props.onOpportunities(p.id)}
                    style={[styles.fitBtn, fits === 0 && styles.fitBtnOff]}
                    accessibilityLabel={t("rh.fitsCount", { count: fits })}
                  >
                    <Text style={[styles.fitNum, fits === 0 && styles.fitNumOff]}>{fits}</Text>
                    <Text style={[styles.fitLabel, fits === 0 && styles.fitNumOff]}>{t("rh.fitsShort", { count: fits })}</Text>
                  </PressableScale>
                </View>
              );
            })}
          </Animated.View>

          {fitOffers.length > 0 && (
            <>
              <SectionHead title={t("rh.fitOffers")} action={t("rh.seeAll")} onAction={() => props.onOpportunities(null)} />
              <View style={[rs.card, styles.list]}>
                {fitOffers.slice(0, 3).map((x, i) => (
                  <OfferFitRow key={x.o.id} offer={x.o} fits={x.fits} first={i === 0} onPress={() => props.onOpenOffer(x.o)} />
                ))}
              </View>
            </>
          )}
        </>
      )}

      <SectionHead title={t("rh.tools")} />
      <ToolGrid items={props.tools} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  bold: { fontWeight: "700" },
  hello: { flexDirection: "row", alignItems: "center", gap: 6 },
  stats: { flexDirection: "row", borderRadius: RADIUS.md, paddingVertical: 16, marginTop: 16 },
  stat: { flex: 1, alignItems: "center" },
  statValue: { fontSize: 26, fontWeight: "700", color: COLORS.white },
  statLabel: { fontSize: 12, color: "rgba(255,255,255,0.85)", marginTop: 2, textAlign: "center" },
  ask: { marginTop: 18, padding: 20, borderRadius: RADIUS.lg, backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.primaryBorder, alignItems: "center" },
  askIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  askTitle: { fontSize: 21, fontWeight: "700", color: COLORS.ink, marginTop: 12, textAlign: "center" },
  askSub: { fontSize: 14, color: COLORS.muted, marginTop: 6, lineHeight: 20, textAlign: "center" },
  askBtn: { marginTop: 16, height: 46, paddingHorizontal: 22, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary, flexDirection: "row", alignItems: "center", gap: 8 },
  askLink: { marginTop: 10, paddingVertical: 6 },
  askLinkText: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  askBtnText: { fontSize: 15, fontWeight: "700", color: COLORS.white },
  hot: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hotChip: { flexDirection: "row", alignItems: "center", gap: 8, height: 38, paddingHorizontal: 14, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface },
  hotText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  hotCount: { fontSize: 13, fontWeight: "700", color: COLORS.primaryDark },
  list: { paddingVertical: 4 },
  player: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  playerMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  name: { fontSize: 16, color: COLORS.ink },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  meta: { flex: 1, fontSize: 13, color: COLORS.muted },
  club: { fontSize: 13, color: COLORS.primaryDark, fontWeight: "600", flexShrink: 1 },
  freePill: { paddingHorizontal: 8, height: 20, borderRadius: 10, backgroundColor: COLORS.primarySoft, justifyContent: "center" },
  freeText: { fontSize: 11, fontWeight: "700", color: COLORS.primaryDark },
  endPill: { paddingHorizontal: 8, height: 20, borderRadius: 10, backgroundColor: COLORS.amberSoft, justifyContent: "center" },
  endText: { fontSize: 11, fontWeight: "700", color: COLORS.amber },
  fitBtn: { width: 64, paddingVertical: 8, borderRadius: 14, backgroundColor: COLORS.primarySoft, alignItems: "center" },
  fitBtnOff: { backgroundColor: COLORS.surface },
  fitNum: { fontSize: 20, fontWeight: "700", color: COLORS.primaryDark },
  fitNumOff: { color: COLORS.subtle },
  fitLabel: { fontSize: 10, fontWeight: "600", color: COLORS.primaryDark, textAlign: "center" },
});
