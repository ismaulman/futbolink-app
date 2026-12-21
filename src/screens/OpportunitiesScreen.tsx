// Agencia: "Oportunidades". Las búsquedas abiertas de los clubes cruzadas con su cartera:
// arriba elige un jugador (o todos) y ve qué búsquedas le sirven. Tocar una abre la búsqueda,
// donde puede postular a sus jugadores.
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import Avatar from "../components/Avatar";
import Text from "../components/AppText";
import Flag from "../components/Flag";
import { OfferLogo } from "../components/OfferCard";
import { recruitStyles as rs } from "../components/RecruitBits";
import { Offer } from "../data";
import { tc } from "../i18n";
import { timeAgo } from "../i18n/format";
import { fitsOffer, ShowPlayer } from "../recruit";
import { COLORS, RADIUS } from "../theme";
import PressableScale from "../ui/PressableScale";

// Una búsqueda en una lista, con los jugadores de la cartera que le sirven.
export function OfferFitRow({ offer, fits, onPress, first }: { offer: Offer; fits: ShowPlayer[]; onPress: () => void; first?: boolean }) {
  const { t } = useTranslation();
  return (
    <PressableScale onPress={onPress} style={[styles.row, !first && styles.rowLine]} accessibilityLabel={offer.title}>
      <OfferLogo offer={offer} size={46} />
      <View style={styles.flex}>
        <Text style={styles.title} numberOfLines={2}>
          {offer.title}
        </Text>
        <View style={styles.metaRow}>
          {!!offer.country && <Flag country={offer.country} size={12} />}
          <Text style={styles.meta} numberOfLines={1}>
            {[offer.club, offer.league || tc(offer.country)].filter(Boolean).join(" · ")}
          </Text>
        </View>
        {fits.length > 0 && (
          <View style={styles.fitRow}>
            <View style={styles.faces}>
              {fits.slice(0, 3).map((p, i) => (
                <Avatar key={p.id} name={p.name} uri={p.photo ?? undefined} size={22} style={[styles.face, i > 0 && { marginLeft: -7 }]} />
              ))}
            </View>
            <Text style={styles.fitText} numberOfLines={1}>
              {t("opp.fitsWith", { names: fits.map((p) => p.name.split(" ")[0]).join(", ") })}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.right}>
        <Text style={styles.time}>{timeAgo(t, offer.postedHoursAgo)}</Text>
        <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
      </View>
    </PressableScale>
  );
}

type Props = {
  roster: ShowPlayer[] | null;
  offers: Offer[];
  initialPlayer: string | null;
  myId?: string;
  onOpenOffer: (o: Offer) => void;
  onAddPlayer: () => void;
};

export default function OpportunitiesScreen({ roster, offers, initialPlayer, myId, onOpenOffer, onAddPlayer }: Props) {
  const { t } = useTranslation();
  const [sel, setSel] = useState<string | null>(initialPlayer);
  const [showAll, setShowAll] = useState(false);
  useEffect(() => setSel(initialPlayer), [initialPlayer]);

  const players = roster ?? [];
  const open = useMemo(() => offers.filter((o) => !myId || o.ownerId !== myId), [offers, myId]);
  const chosen = players.filter((p) => !sel || p.id === sel);
  const withFits = useMemo(
    () => open.map((o) => ({ o, fits: chosen.filter((p) => fitsOffer(p, o)) })).sort((a, b) => b.fits.length - a.fits.length || a.o.postedHoursAgo - b.o.postedHoursAgo),
    [open, chosen.map((p) => p.id).join(",")],
  );
  const matching = withFits.filter((x) => x.fits.length > 0);
  const list = showAll || players.length === 0 ? withFits : matching;
  const selName = sel ? players.find((p) => p.id === sel)?.name.split(" ")[0] ?? "" : "";

  return (
    <ScrollView contentContainerStyle={rs.screen} showsVerticalScrollIndicator={false}>
      <Text style={rs.heading}>{t("opp.title")}</Text>
      <Text style={rs.subtitle}>
        {players.length === 0
          ? t("opp.subNoPlayers", { count: open.length })
          : sel
            ? t("opp.subPlayer", { count: matching.length, name: selName })
            : t("opp.sub", { count: matching.length })}
      </Text>

      {players.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipsWrap}>
          <PressableScale onPress={() => setSel(null)} style={[styles.chip, !sel && styles.chipOn]}>
            <Ionicons name="people" size={16} color={!sel ? COLORS.white : COLORS.primaryDark} />
            <Text style={[styles.chipText, !sel && styles.chipTextOn]}>{t("opp.allPlayers")}</Text>
          </PressableScale>
          {players.map((p) => {
            const on = sel === p.id;
            return (
              <PressableScale key={p.id} onPress={() => setSel(on ? null : p.id)} style={[styles.chip, styles.chipPlayer, on && styles.chipOn]}>
                <Avatar name={p.name} uri={p.photo ?? undefined} size={26} />
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{p.name.split(" ")[0]}</Text>
              </PressableScale>
            );
          })}
        </ScrollView>
      )}

      {players.length === 0 && (
        <PressableScale onPress={onAddPlayer} style={styles.addBox}>
          <Ionicons name="person-add-outline" size={20} color={COLORS.primaryDark} />
          <Text style={styles.addText}>{t("opp.addToMatch")}</Text>
          <Ionicons name="chevron-forward" size={18} color={COLORS.primaryDark} />
        </PressableScale>
      )}

      {list.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="search-outline" size={28} color={COLORS.subtle} />
          <Text style={styles.emptyText}>{sel ? t("opp.noneForPlayer", { name: selName }) : t("opp.none")}</Text>
        </View>
      ) : (
        <Animated.View entering={FadeInDown.duration(380)} style={[rs.card, styles.list]}>
          {list.map((x, i) => (
            <OfferFitRow key={x.o.id} offer={x.o} fits={x.fits} first={i === 0} onPress={() => onOpenOffer(x.o)} />
          ))}
        </Animated.View>
      )}

      {players.length > 0 && withFits.length > matching.length && (
        <PressableScale onPress={() => setShowAll((v) => !v)} style={styles.toggle}>
          <Text style={styles.toggleText}>{showAll ? t("opp.onlyFits") : t("opp.seeAll", { count: open.length })}</Text>
        </PressableScale>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  chipsWrap: { marginTop: 16, marginHorizontal: -16 },
  chips: { gap: 8, paddingHorizontal: 16 },
  chip: { height: 38, paddingHorizontal: 14, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, flexDirection: "row", alignItems: "center", gap: 6 },
  chipPlayer: { paddingLeft: 6 },
  chipOn: { backgroundColor: COLORS.primary },
  chipText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  chipTextOn: { color: COLORS.white },
  list: { marginTop: 16, paddingVertical: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  title: { fontSize: 15, fontWeight: "700", color: COLORS.ink, lineHeight: 20 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  meta: { flex: 1, fontSize: 13, color: COLORS.muted },
  fitRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 7 },
  faces: { flexDirection: "row" },
  face: { borderWidth: 1.5, borderColor: COLORS.white },
  fitText: { flex: 1, fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  right: { alignItems: "flex-end", gap: 6 },
  time: { fontSize: 11, color: COLORS.subtle },
  addBox: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 16, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.primaryBorder },
  addText: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.primaryDark },
  empty: { alignItems: "center", gap: 10, paddingVertical: 40 },
  emptyText: { fontSize: 15, color: COLORS.muted, textAlign: "center", paddingHorizontal: 20 },
  toggle: { alignSelf: "center", marginTop: 16, paddingVertical: 8 },
  toggleText: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
});
