// Inicio del staff que recluta: "Mis puestos". Lo que el staff piensa es "me falta un central y un 9":
// cada búsqueda publicada es un puesto a cubrir, con sus postulantes nuevos y jugadores que encajan,
// todo junto. Sin puestos, la pantalla pregunta directamente qué puesto necesita cubrir y
// mientras tanto ya muestra jugadores destacados (que vea valor desde el primer segundo).
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import { OfferLogo } from "../components/OfferCard";
import NearbyLeague from "../components/NearbyLeague";
import ProposalFollowUp from "../components/ProposalFollowUp";
import Avatar from "../components/Avatar";
import { PlayerStrip, recruitStyles as rs, SectionHead, TodoItem, TodoList, ToolGrid, ToolItem } from "../components/RecruitBits";
import VerifiedBadge from "../components/VerifiedBadge";
import { MOCK_PLAYERS, MyOffer, Offer, Player } from "../data";
import { tc } from "../i18n";
import { timeAgo } from "../i18n/format";
import type { OfferDraft } from "../offerDraft";
import { fromDemo, fromMatch, puestoOf, ShowPlayer } from "../recruit";
import { COLORS, RADIUS } from "../theme";
import PressableScale from "../ui/PressableScale";

// Los puestos más pedidos, para arrancar con un toque (valores del catálogo de la plataforma).
const QUICK: { position: string; staff?: boolean }[] = [
  { position: "Portero" },
  { position: "Defensor Central Derecho" },
  { position: "Lateral Izquierdo" },
  { position: "Mediocampista Central" },
  { position: "Mediocampista Ofensivo" },
  { position: "Extremo Derecho" },
  { position: "Delantero Centro" },
  { position: "Entrenador", staff: true },
];

type Props = {
  firstName: string;
  verified: boolean;
  myOffers: MyOffer[];
  offers: Offer[];
  live: boolean;
  todo: TodoItem[];
  tools: ToolItem[];
  onOpenPuesto: (m: MyOffer) => void;
  onNewPuesto: (seed?: Partial<OfferDraft>) => void;
  onOpenPlayer: (p: ShowPlayer) => void;
  onMoreLike: (position: string, kind: "FOOTBALLER" | "STAFF") => void;
  onOpenMarket?: () => void; // staff que también se postula
  onUpgrade?: () => void; // ver la lista completa de la liga (plan con filtro de liga)
  onOpenProposals?: () => void; // "Tus propuestas": ver todas
  onOpenThread?: (threadId: string) => void;
};

// Demo: la liga del club y las de al lado, con jugadores inventados de la posición del puesto.
const DEMO_NAMES = ["Marco Bianchi", "Luca Esposito", "Giorgio Ferrara", "Davide Russo", "Nicola Greco", "Simone Marino", "Andrea Conte", "Paolo Gallo", "Fabio Costa"];
const DEMO_CLUBS = ["ASD Vibonese", "US Locri", "Città di Cosenza", "Rossanese", "Sambiase", "Reggiomediterranea", "Paolana", "Corigliano", "Bocale"];
function demoNearby(position: string, puesto: string): api.NearbyLeague {
  const base = MOCK_PLAYERS[0];
  let n = 0;
  const mk = (count: number, avail: number): (api.SearchUser & { available: boolean })[] =>
    Array.from({ length: count }, (_, i) => {
      const k = n++ % DEMO_NAMES.length;
      const p: Player = { ...base, id: `nb-${puesto}-${k}`, name: DEMO_NAMES[k], position, secondaryPosition: undefined, age: 19 + ((k * 3) % 12), country: "Italia", club: i < avail ? "" : DEMO_CLUBS[k], photo: undefined };
      return {
        id: p.id, name: p.name, imgUrl: null, role: "PLAYER", puesto: "", isPlayer: true, position, secondaryPosition: "", nationality: "Italia", age: p.age,
        height: "", foot: "", club: p.club, league: "", agencyName: "", verified: false, clubLogo: null, hasClub: !!p.club, raw: { demo: p }, available: i < avail,
      } as any;
    });
  return {
    club: null,
    league: { id: "lg-ecc", name: "Eccellenza Calabria", logoUrl: null, country: "Italia", level: 5 },
    limited: true,
    groups: [
      { level: 4, relation: "up", leagues: [{ id: "lg-d", name: "Serie D – Girone I", logoUrl: null }], total: 7, players: mk(3, 1) },
      { level: 5, relation: "same", leagues: [{ id: "lg-ecc", name: "Eccellenza Calabria", logoUrl: null }], total: 11, players: mk(3, 2) },
      { level: 6, relation: "down", leagues: [{ id: "lg-pro", name: "Promozione Calabria – Girone A", logoUrl: null }, { id: "lg-pro2", name: "Promozione Calabria – Girone B", logoUrl: null }], total: 9, players: mk(3, 2) },
    ],
  };
}

export default function MyPositionsScreen(props: Props) {
  const { t } = useTranslation();
  const { myOffers, offers, live } = props;
  const open = myOffers.filter((m) => m.status !== "CLOSED");
  const puestos = useMemo(() => open.map((m) => ({ m, ...puestoOf(m, offers) })), [open.map((m) => m.id).join(","), offers.length]);
  const [suggest, setSuggest] = useState<Record<string, ShowPlayer[] | null>>({});
  // Jugadores de la liga del club (y la de arriba y la de abajo). Sin club o sin servidor: Recruit Match.
  const [nearby, setNearby] = useState<Record<string, api.NearbyLeague | null>>({});
  // Solo un puesto muestra sus jugadores a la vez (el primero); los otros, al tocar.
  const [openIdState, setOpenId] = useState<string | null>(null);
  const openId = openIdState ?? puestos[0]?.m.id ?? null;
  const sel = puestos.find((p) => p.m.id === openId) ?? puestos[0];
  const [featured, setFeatured] = useState<ShowPlayer[] | null>(null);
  // Sin búsquedas todavía: jugadores de la liga de su club, la de arriba y la de abajo.
  const [myLeague, setMyLeague] = useState<api.NearbyLeague | null>(null);
  useEffect(() => {
    if (!live || puestos.length > 0) return;
    let alive = true;
    api.fetchNearbyLeague({}).then((r) => alive && setMyLeague(r && r.groups.some((g) => g.players.length > 0) ? r : null));
    return () => {
      alive = false;
    };
  }, [live, puestos.length]);

  // Jugadores que encajan con cada puesto (Recruit Match con cuenta real; en la demo, por posición).
  useEffect(() => {
    let alive = true;
    const pick = puestos.slice(0, 4);
    setSuggest(Object.fromEntries(pick.map((p) => [p.m.id, null])));
    setNearby({});
    pick.forEach((p) => {
      const already = new Set(p.m.candidates.map((c) => c.playerId));
      if (!live) {
        if (p.kind === "FOOTBALLER") setNearby((s) => ({ ...s, [p.m.id]: demoNearby(p.position, p.m.id) }));
        // Demo: solo los de la misma posición (nunca un arquero para un puesto de 9).
        const same = MOCK_PLAYERS.filter((x) => x.position === p.position || x.secondaryPosition === p.position);
        setSuggest((s) => ({ ...s, [p.m.id]: same.map(fromDemo) }));
        return;
      }
      const match = () =>
        api
          .matchSearch({ position: p.position, profileKind: p.kind, limit: 10 })
          .then((r) => alive && setSuggest((s) => ({ ...s, [p.m.id]: r.rows.map(fromMatch).filter((x) => !already.has(x.id)) })))
          .catch(() => alive && setSuggest((s) => ({ ...s, [p.m.id]: [] })));
      if (p.kind !== "FOOTBALLER") return void match();
      api.fetchNearbyLeague({ jobId: p.m.id, position: p.position }).then((r) => {
        if (!alive) return;
        if (r && r.groups.some((g) => g.total > 0)) {
          const clean = { ...r, groups: r.groups.map((g) => ({ ...g, players: g.players.filter((x) => !already.has(x.id)) })) };
          setNearby((s) => ({ ...s, [p.m.id]: clean }));
        } else match();
      });
    });
    return () => {
      alive = false;
    };
  }, [puestos, live]);

  // Sin puestos todavía: jugadores destacados para que vea qué hay en la plataforma.
  useEffect(() => {
    if (puestos.length > 0) return;
    let alive = true;
    if (!live) setFeatured(MOCK_PLAYERS.map(fromDemo));
    else
      api
        .matchFeatured("FOOTBALLER")
        .then((r) => alive && setFeatured(r.rows.map(fromMatch)))
        .catch(() => alive && setFeatured([]));
    return () => {
      alive = false;
    };
  }, [puestos.length, live]);

  // Los jugadores inventados de la demo abren el perfil de demo.
  const openTile = (x: ShowPlayer) => {
    const demo = (x.su?.raw as any)?.demo as Player | undefined;
    props.onOpenPlayer(demo ? { ...x, su: undefined, demo } : x);
  };

  // El aviso de postulantes nuevos ya está en cada búsqueda: no se repite en "Para hacer".
  const todoRest = props.todo.filter((x) => x.key !== "fresh");
  const nameOf = (c: MyOffer["candidates"][number]) => c.name || MOCK_PLAYERS.find((x) => x.id === c.playerId)?.name || "";
  const photoOf = (c: MyOffer["candidates"][number]) => c.photo ?? MOCK_PLAYERS.find((x) => x.id === c.playerId)?.photo ?? null;
  const newTotal = open.reduce((n, m) => n + m.candidates.filter((c) => !c.viewed && !c.interested).length, 0);

  return (
    <ScrollView contentContainerStyle={rs.screen} showsVerticalScrollIndicator={false}>
      <View style={styles.hello}>
        <Text style={rs.heading}>{t("home.hello", { name: props.firstName })}</Text>
        {props.verified && <VerifiedBadge size={19} />}
      </View>
      <Text style={rs.subtitle}>
        {puestos.length === 0 ? t("rh.staffSubEmpty") : newTotal > 0 ? t("rh.staffSubNew", { count: newTotal }) : t("rh.staffSub", { count: puestos.length })}
      </Text>


      {puestos.length === 0 ? (
        <Animated.View entering={FadeIn.duration(180)}>
          <View style={styles.ask}>
            <Text style={styles.askTitle}>{t("rh.askTitle")}</Text>
            <Text style={styles.askSub}>{t("rh.askSub")}</Text>
            <View style={styles.chips}>
              {QUICK.map((q) => (
                <PressableScale
                  key={q.position}
                  style={styles.chip}
                  onPress={() =>
                    props.onNewPuesto(
                      q.staff ? { type: "staff", position: q.position, positions: [] } : { type: "player", position: "", positions: [q.position] },
                    )
                  }
                >
                  <Text style={styles.chipText}>{tc(q.position)}</Text>
                </PressableScale>
              ))}
              <PressableScale style={[styles.chip, styles.chipOther]} onPress={() => props.onNewPuesto()}>
                <Ionicons name="add" size={16} color={COLORS.primaryDark} />
                <Text style={[styles.chipText, styles.chipOtherText]}>{t("rh.otherPuesto")}</Text>
              </PressableScale>
            </View>
          </View>
          {props.todo.length > 0 && (
            <View style={{ marginTop: 16 }}>
              <TodoList items={props.todo} />
            </View>
          )}
          {myLeague ? (
            <>
              <SectionHead title={t("rh.playersFor")} />
              <NearbyLeague data={myLeague} onOpenPlayer={openTile} onUpgrade={props.onUpgrade} />
            </>
          ) : (
            <>
              <SectionHead title={t("rh.featured")} />
              <Text style={styles.hint}>{t("rh.featuredHint")}</Text>
              <PlayerStrip players={featured} onOpen={props.onOpenPlayer} empty={t("rh.noneYet")} />
            </>
          )}
        </Animated.View>
      ) : (
        <>
          <SectionHead title={t("rh.myPuestos")} action={t("rh.newPuesto")} onAction={() => props.onNewPuesto()} />
          {puestos.map((p, i) => {
            const newOnes = p.m.candidates.filter((c) => !c.viewed && !c.interested).sort((a, b) => a.hoursAgo - b.hoursAgo);
            const fresh = newOnes.length;
            const total = p.m.candidates.length;
            return (
              <Animated.View key={p.m.id} entering={FadeIn.duration(180)} style={[rs.card, styles.puesto]}>
                <PressableScale onPress={() => props.onOpenPuesto(p.m)} style={styles.puestoHead} accessibilityLabel={p.m.title}>
                  <OfferLogo offer={{ logo: p.m.logo ?? p.offer?.logo ?? null, title: p.m.title }} size={44} />
                  <View style={styles.flex}>
                    <Text style={styles.puestoTitle} numberOfLines={2}>
                      {p.m.title}
                    </Text>
                    <View style={styles.metaRow}>
                      <View style={[styles.dot, p.m.status === "PENDING" && styles.dotPending]} />
                      <Text style={styles.meta}>
                        {t(`myStatus.${p.m.status}`)} · {timeAgo(t, p.m.postedHoursAgo)}
                      </Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
                </PressableScale>

                {fresh > 0 ? (
                  // Lo primero: los postulantes nuevos de esta búsqueda, con sus caras.
                  <PressableScale onPress={() => props.onOpenPuesto(p.m)} scaleTo={0.98} style={styles.freshBox} accessibilityLabel={t("rh.newApplicants", { count: fresh })}>
                    <View style={styles.faces}>
                      {newOnes.slice(0, 4).map((c, k) => (
                        <View key={c.playerId} style={[styles.face, k > 0 && { marginLeft: -12 }]}>
                          <Avatar name={nameOf(c) || "?"} uri={photoOf(c) ?? undefined} size={38} />
                        </View>
                      ))}
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.freshTitle}>{t("rh.newApplicants", { count: fresh })}</Text>
                      <Text style={styles.freshNames} numberOfLines={1}>
                        {newOnes.map(nameOf).filter(Boolean).join(", ") || t("rh.applicants", { count: total })}
                      </Text>
                    </View>
                    <View style={styles.reviewBtn}>
                      <Text style={styles.reviewText}>{t("rh.review")}</Text>
                    </View>
                  </PressableScale>
                ) : (
                  <PressableScale onPress={() => props.onOpenPuesto(p.m)} style={styles.applicants}>
                    <Text style={styles.applicantsText}>{total > 0 ? t("rh.applicants", { count: total }) : t("rh.noApplicants")}</Text>
                    <Text style={styles.link}>{total > 0 ? t("rh.seeApplicants") : t("rh.seePuesto")}</Text>
                  </PressableScale>
                )}

              </Animated.View>
            );
          })}

          {/* Jugadores para tus búsquedas: de tu liga, la de arriba y la de abajo (o los que encajan). */}
          {sel && (nearby[sel.m.id] || sel.m.id in suggest) && (
            <View style={styles.playersBlock}>
              <SectionHead title={t("rh.playersFor")} action={t("rh.seeMore")} onAction={() => props.onMoreLike(sel.position, sel.kind)} />
              {puestos.length > 1 && (
                <View style={styles.selRow}>
                  {puestos.map((p) => {
                    const on = p.m.id === sel.m.id;
                    return (
                      <PressableScale key={p.m.id} onPress={() => setOpenId(p.m.id)} style={[styles.selChip, on && styles.selChipOn]} accessibilityState={{ selected: on }}>
                        <Text style={[styles.selText, on && styles.selTextOn]} numberOfLines={1}>
                          {tc(p.position) || p.m.title}
                        </Text>
                      </PressableScale>
                    );
                  })}
                </View>
              )}
              {nearby[sel.m.id] ? (
                <NearbyLeague data={nearby[sel.m.id]!} onOpenPlayer={openTile} onUpgrade={props.onUpgrade} />
              ) : (
                <PlayerStrip players={suggest[sel.m.id]} onOpen={props.onOpenPlayer} empty={t("rh.noFit")} />
              )}
            </View>
          )}
          {todoRest.length > 0 && (
            <View style={{ marginTop: 16 }}>
              <TodoList items={todoRest} />
            </View>
          )}
        </>
      )}

      {props.onOpenProposals && <ProposalFollowUp live={live} onOpenAll={props.onOpenProposals} onOpenThread={props.onOpenThread} />}

      <SectionHead title={t("rh.tools")} />
      <ToolGrid items={props.tools} />

      {props.onOpenMarket && (
        <PressableScale onPress={props.onOpenMarket} style={styles.market}>
          <Ionicons name="briefcase-outline" size={20} color={COLORS.primaryDark} />
          <View style={styles.flex}>
            <Text style={styles.marketTitle}>{t("rh.marketTitle")}</Text>
            <Text style={styles.meta}>{t("rh.marketSub")}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
        </PressableScale>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  hello: { flexDirection: "row", alignItems: "center", gap: 6 },
  ask: { marginTop: 18, padding: 18, borderRadius: RADIUS.lg, backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.primaryBorder },
  askTitle: { fontSize: 21, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.3 },
  askSub: { fontSize: 14, color: COLORS.muted, marginTop: 4, lineHeight: 20 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  chip: { height: 38, paddingHorizontal: 14, borderRadius: RADIUS.pill, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.primaryBorder, flexDirection: "row", alignItems: "center", gap: 4 },
  chipText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  chipOther: { borderStyle: "dashed", borderColor: COLORS.primary },
  chipOtherText: { color: COLORS.primaryDark },
  hint: { fontSize: 14, color: COLORS.muted, marginTop: -4, marginBottom: 4 },
  puesto: { marginBottom: 12 },
  puestoHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  puestoTitle: { fontSize: 16, fontWeight: "700", color: COLORS.ink, lineHeight: 21 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.primary },
  dotPending: { backgroundColor: COLORS.warning },
  meta: { fontSize: 13, color: COLORS.muted },
  playersBlock: { marginTop: 4 },
  selRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 },
  selChip: { height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, justifyContent: "center", maxWidth: 220 },
  selChipOn: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  selText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  selTextOn: { color: COLORS.white },
  freshBox: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12, padding: 10, borderRadius: RADIUS.sm, backgroundColor: COLORS.primarySoft },
  faces: { flexDirection: "row" },
  face: { borderRadius: 21, borderWidth: 2, borderColor: COLORS.primarySoft },
  freshTitle: { fontSize: 14, fontWeight: "700", color: COLORS.primaryDark },
  freshNames: { fontSize: 12, color: COLORS.muted, marginTop: 1 },
  reviewBtn: { height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: COLORS.primary, justifyContent: "center" },
  reviewText: { fontSize: 13, fontWeight: "700", color: COLORS.white },
  applicants: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  newPill: { paddingHorizontal: 9, height: 24, borderRadius: 12, backgroundColor: COLORS.primary, justifyContent: "center" },
  newPillText: { fontSize: 12, fontWeight: "700", color: COLORS.white },
  applicantsText: { flex: 1, fontSize: 14, color: COLORS.ink },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  fitHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 },
  fitTitle: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  market: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 24, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  marketTitle: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
});
