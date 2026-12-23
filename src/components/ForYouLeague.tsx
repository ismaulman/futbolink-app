// "Tu liga" arriba de Explorar: lo que tiene que ver con el usuario. Su liga (la de su club
// actual), la de arriba y la de abajo del mismo país, las búsquedas abiertas en su liga y los
// últimos fichajes de su liga. Si todavía no cargó su club, se lo pide.
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { Offer } from "../data";
import { tc } from "../i18n";
import { LEAGUES } from "../orgs";
import { COLORS, RADIUS } from "../theme";
import PressableScale from "../ui/PressableScale";
import Crest from "./Crest";
import { OfferLogo } from "./OfferCard";
import { MiniMove } from "./SigningBits";
import Text from "./AppText";

type Lg = { id?: string; name: string; logo?: string | null; country?: string; division?: string | null };

const DIV = ["primera", "segunda", "tercera", "cuarta", "quinta", "sexta", "septima", "octava", "novena", "decima", "undecima", "duodecima"];
const divIdx = (d?: string | null) => {
  const k = String(d ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s*division\s*$/, "").trim();
  const i = DIV.indexOf(k);
  return i < 0 ? -1 : i;
};

export default function ForYouLeague({
  live,
  league,
  onOpenLeague,
  onOpenOffer,
  onOpenSignings,
  onAddClub,
}: {
  live: boolean;
  league: Lg | null;
  onOpenLeague: (l: { id: string; name: string }) => void;
  onOpenOffer: (o: Offer) => void;
  onOpenSignings: () => void;
  onAddClub?: () => void;
}) {
  const { t } = useTranslation();
  const [me, setMe] = useState<Lg | null>(league);
  const [up, setUp] = useState<Lg | null>(null);
  const [down, setDown] = useState<Lg | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [signings, setSignings] = useState<api.LiveSigning[]>([]);

  useEffect(() => {
    setMe(league);
    setUp(null);
    setDown(null);
    if (!league) return;
    let alive = true;
    if (!live || !league.id) {
      // Demo: las ligas de ejemplo del mismo país.
      const l = LEAGUES.find((x) => x.name === league.name);
      if (!l) return;
      setMe({ ...league, country: l.country, division: l.division });
      const same = LEAGUES.filter((x) => x.country === l.country);
      const i = divIdx(l.division);
      const at = (d: number) => same.find((x) => divIdx(x.division) === d);
      const u = at(i - 1);
      const dn = at(i + 1);
      setUp(u ? { id: u.id, name: u.name, division: u.division } : null);
      setDown(dn ? { id: dn.id, name: dn.name, division: dn.division } : null);
      return;
    }
    (async () => {
      try {
        const page = await api.fetchOrgPageFull(league.id!);
        if (!alive) return;
        setMe({ id: page.id, name: page.name, logo: page.logoUrl, country: page.country, division: page.division });
        const sib = await api.fetchSiblingLeagues(page);
        if (!alive) return;
        const i = divIdx(page.division);
        // Si hay varias en el mismo nivel (grupos regionales), la de la misma región primero.
        const pickAt = (d: number) =>
          sib.filter((x) => divIdx(x.division) === d && (!x.category || /primera/i.test(x.category))).sort((a, b) => Number(b.region === page.region) - Number(a.region === page.region))[0];
        const u = i > 0 ? pickAt(i - 1) : undefined;
        const dn = i >= 0 ? pickAt(i + 1) : undefined;
        setUp(u ? { id: u.id, name: u.name, logo: u.logoUrl, division: u.division } : null);
        setDown(dn ? { id: dn.id, name: dn.name, logo: dn.logoUrl, division: dn.division } : null);
      } catch {}
    })();
    api.fetchPageOffers("league", league.id, { salaryOpen: t("api.salaryOpen") }).then((o) => alive && setOffers(o.slice(0, 3))).catch(() => undefined);
    api
      .fetchSignings({ window: "all", league: league.name })
      .then((r) => alive && setSignings(r.items.slice(0, 3)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [league?.id, league?.name, live]);

  if (!league) {
    if (!onAddClub) return null;
    return (
      <PressableScale onPress={onAddClub} scaleTo={0.98} style={styles.ask}>
        <Ionicons name="shield-outline" size={22} color={COLORS.primaryDark} />
        <View style={styles.flex}>
          <Text style={styles.askTitle}>{t("fy.askTitle")}</Text>
          <Text style={styles.askSub}>{t("fy.askSub")}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={COLORS.primaryDark} />
      </PressableScale>
    );
  }

  const tile = (l: Lg, label: string) => (
    <PressableScale key={label} onPress={() => l.id && onOpenLeague({ id: l.id, name: l.name })} scaleTo={0.98} style={styles.side} accessibilityLabel={l.name}>
      <Text style={styles.sideLabel}>{label}</Text>
      <View style={styles.sideRow}>
        <Crest name={l.name} logo={l.logo} size={28} />
        <Text style={styles.sideName} numberOfLines={2}>
          {l.name}
        </Text>
      </View>
    </PressableScale>
  );

  const cur = me ?? league;
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{t("fy.title")}</Text>
      <PressableScale onPress={() => cur.id && onOpenLeague({ id: cur.id, name: cur.name })} scaleTo={0.98} style={styles.main} accessibilityLabel={cur.name}>
        <Crest name={cur.name} logo={cur.logo} size={48} />
        <View style={styles.flex}>
          <Text style={styles.mainName} numberOfLines={2}>
            {cur.name}
          </Text>
          <Text style={styles.mainSub} numberOfLines={1}>
            {[cur.division ? tc(cur.division) : "", cur.country ? tc(cur.country) : ""].filter(Boolean).join(" · ")}
          </Text>
        </View>
        <Text style={styles.link}>{t("fy.seeLeague")}</Text>
      </PressableScale>
      {(up || down) && (
        <View style={styles.sides}>
          {up && tile(up, t("fy.above"))}
          {down && tile(down, t("fy.below"))}
        </View>
      )}

      {offers.length > 0 && (
        <View style={styles.block}>
          <Text style={styles.sub}>{t("fy.offers")}</Text>
          {offers.map((o, i) => (
            <PressableScale key={o.id} onPress={() => onOpenOffer(o)} scaleTo={0.98} style={[styles.offer, i > 0 && styles.line]} accessibilityLabel={o.title}>
              <OfferLogo offer={o} size={36} />
              <View style={styles.flex}>
                <Text style={styles.offerTitle} numberOfLines={1}>
                  {o.title}
                </Text>
                <Text style={styles.offerSub} numberOfLines={1}>
                  {o.salary || t("api.salaryOpen")}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />
            </PressableScale>
          ))}
        </View>
      )}

      {signings.length > 0 && (
        <View style={styles.block}>
          <View style={styles.subRow}>
            <Text style={styles.sub}>{t("fy.signings")}</Text>
            <Text style={styles.link} onPress={onOpenSignings}>
              {t("hub.seeAll")}
            </Text>
          </View>
          {signings.map((s, i) => (
            <View key={s.id} style={[styles.signing, i > 0 && styles.line]}>
              <Text style={styles.offerTitle} numberOfLines={1}>
                {s.playerName}
              </Text>
              <MiniMove s={s} size={22} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  wrap: { marginTop: 18 },
  title: { fontSize: 20, fontWeight: "700", color: COLORS.ink, marginBottom: 10 },
  main: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  mainName: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  mainSub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  sides: { flexDirection: "row", gap: 10, marginTop: 10 },
  side: { flex: 1, padding: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  sideLabel: { fontSize: 12, fontWeight: "700", color: COLORS.muted, marginBottom: 6 },
  sideRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sideName: { flex: 1, fontSize: 14, fontWeight: "600", color: COLORS.ink },
  block: { marginTop: 14, padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  sub: { fontSize: 15, fontWeight: "700", color: COLORS.ink, marginBottom: 4 },
  subRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  offer: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  offerTitle: { fontSize: 14, fontWeight: "600", color: COLORS.ink, flexShrink: 1 },
  offerSub: { fontSize: 13, color: COLORS.primaryDark, marginTop: 1 },
  signing: { paddingVertical: 10, gap: 6 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  ask: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 18, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  askTitle: { fontSize: 15, fontWeight: "700", color: COLORS.primaryDark },
  askSub: { fontSize: 13, color: COLORS.ink, marginTop: 2, lineHeight: 18 },
});
