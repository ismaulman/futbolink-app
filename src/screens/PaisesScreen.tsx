import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import Crest from "../components/Crest";
import Flag from "../components/Flag";
import { API_URL } from "../api";
import { Offer } from "../data";
import { tc } from "../i18n";
import { loadOrgPage } from "../liveData";
import { League } from "../orgs";
import { COLORS, RADIUS, SHADOW } from "../theme";

type Salary = { n: number; avg: number; median: number; min: number; max: number };
type CountryRow = { country: string; offers: number; newThisWeek: number; leagues: number };
type CountryInfo = {
  country: string;
  offers: number;
  newThisWeek: number;
  activeClubs: number;
  salary: Salary | null;
  leagues: { id: string; name: string; logo: string | null; division: string | null; offers: number; salary: Salary | null }[];
  positions: { position: string; offers: number; salary: Salary | null }[];
};

type Props = {
  offers: Offer[];
  onOpenOffer: (offer: Offer) => void;
  onOpenLeague?: (league: League) => void;
  initialCountry?: string | null;
};

const get = async <T,>(path: string): Promise<T> => {
  const r = await fetch(`${API_URL}${path}`);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};
const eur = (n: number) => `€${Math.round(n).toLocaleString("es")}`;

// Mercado por país, igual que /mercado/paises de la web: ofertas, ligas con logo,
// salarios (mediana, mínimo, promedio y máximo) y posiciones más buscadas.
export default function PaisesScreen({ offers, onOpenOffer, onOpenLeague, initialCountry }: Props) {
  const { t } = useTranslation();
  const [list, setList] = useState<CountryRow[] | null>(null);
  const [country, setCountry] = useState<string | null>(initialCountry ?? null);
  const [info, setInfo] = useState<CountryInfo | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    get<{ countries: CountryRow[] }>("/market-info/countries")
      .then((r) => setList([...(r.countries ?? [])].sort((a, b) => b.offers - a.offers)))
      .catch(() => setError(true));
  }, []);
  useEffect(() => {
    if (!country) return setInfo(null);
    setInfo(null);
    get<CountryInfo>(`/market-info/country/${encodeURIComponent(country)}`)
      .then(setInfo)
      .catch(() => setError(true));
  }, [country]);

  if (country) {
    const countryOffers = offers.filter((o) => o.country === country);
    return (
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => setCountry(null)} style={styles.backRow} hitSlop={8}>
          <Ionicons name="chevron-back" size={18} color={COLORS.primaryDark} />
          <Text style={styles.backText}>{t("countries.all")}</Text>
        </Pressable>
        <View style={styles.headRow}>
          <Flag country={country} size={40} />
          <View style={styles.flex}>
            <Text style={styles.kicker}>{t("countries.marketOf")}</Text>
            <Text style={styles.h1}>{tc(country)}</Text>
          </View>
        </View>
        {!info ? (
          <ActivityIndicator style={styles.loader} color={COLORS.primary} />
        ) : (
          <>
            <View style={styles.kpis}>
              {[
                [t("countries.kpiOffers"), String(info.offers)],
                [t("countries.kpiNew"), String(info.newThisWeek)],
                [t("countries.kpiClubs"), String(info.activeClubs)],
                [t("countries.kpiMedian"), info.salary ? eur(info.salary.median) : "—"],
              ].map(([l, v]) => (
                <View key={l} style={styles.kpi}>
                  <Text style={styles.kpiValue}>{v}</Text>
                  <Text style={styles.kpiLabel}>{l}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.section}>{t("countries.leagues")}</Text>
            {info.leagues.length === 0 && <Text style={styles.muted}>{t("countries.noLeagues")}</Text>}
            {info.leagues.map((l, i) => (
              <Animated.View key={l.id} entering={FadeInDown.delay(i * 30).duration(220)}>
                <Pressable
                  onPress={() => loadOrgPage(l.id).then((r) => r.league && onOpenLeague?.(r.league)).catch(() => {})}
                  style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                >
                  <View style={styles.leagueTop}>
                    {l.logo ? <Crest name={l.name} logo={l.logo} size={46} /> : <Flag country={country} size={34} />}
                    <View style={styles.flex}>
                      <Text style={styles.leagueName} numberOfLines={1}>{l.name}</Text>
                      {!!l.division && <Text style={styles.muted} numberOfLines={1}>{l.division}</Text>}
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
                  </View>
                  <View style={styles.leagueNums}>
                    <View>
                      <Text style={styles.bigGreen}>{l.offers}</Text>
                      <Text style={styles.small}>{t("countries.offersWord")}</Text>
                    </View>
                    <View style={styles.right}>
                      <Text style={styles.bold}>{l.salary ? eur(l.salary.median) : "—"}</Text>
                      <Text style={styles.small}>{t("countries.medianMonth")}</Text>
                    </View>
                  </View>
                </Pressable>
              </Animated.View>
            ))}

            {info.salary && (
              <>
                <Text style={styles.section}>{t("countries.salariesIn", { country: tc(country) })}</Text>
                <View style={styles.card}>
                  <Text style={styles.median}>{eur(info.salary.median)}</Text>
                  <Text style={styles.small}>{t("countries.median")}</Text>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.dot,
                        { left: `${info.salary.max > info.salary.min ? ((info.salary.median - info.salary.min) / (info.salary.max - info.salary.min)) * 100 : 50}%` },
                      ]}
                    />
                  </View>
                  <View style={styles.salRow}>
                    {[
                      [eur(info.salary.min), t("countries.min")],
                      [eur(info.salary.avg), t("countries.avg")],
                      [eur(info.salary.max), t("countries.max")],
                    ].map(([v, l]) => (
                      <View key={l}>
                        <Text style={styles.bold}>{v}</Text>
                        <Text style={styles.small}>{l}</Text>
                      </View>
                    ))}
                  </View>
                  <Text style={styles.note}>{t("countries.salaryBasis", { n: info.salary.n })}</Text>
                </View>
              </>
            )}

            {info.positions.length > 0 && (
              <>
                <Text style={styles.section}>{t("countries.topPositions")}</Text>
                <View style={styles.card}>
                  {info.positions.slice(0, 8).map((p, i) => (
                    <View key={p.position} style={[styles.posRow, i > 0 && styles.divider]}>
                      <Text style={styles.posName} numberOfLines={1}>{tc(p.position)}</Text>
                      <Text style={styles.muted}>
                        {t("countries.nOffers", { n: p.offers })}
                        {p.salary ? ` · ${eur(p.salary.median)}` : ""}
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            )}

            {countryOffers.length > 0 && (
              <>
                <Text style={styles.section}>{t("countries.offers")}</Text>
                {countryOffers.slice(0, 10).map((o) => (
                  <Pressable key={o.id} onPress={() => onOpenOffer(o)} style={({ pressed }) => [styles.offerRow, pressed && styles.pressed]}>
                    <Crest name={o.club} logo={o.logo} size={38} />
                    <View style={styles.flex}>
                      <Text style={styles.bold} numberOfLines={1}>{o.title}</Text>
                      <Text style={styles.muted} numberOfLines={1}>{[o.region, o.salary].filter(Boolean).join(" · ")}</Text>
                    </View>
                  </Pressable>
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.h1}>{t("countries.title")}</Text>
      {error && <Text style={styles.muted}>{t("api.errServer")}</Text>}
      {!list && !error && <ActivityIndicator style={styles.loader} color={COLORS.primary} />}
      {list?.length === 0 && <Text style={styles.muted}>{t("countries.empty")}</Text>}
      {list?.map((c, i) => (
        <Animated.View key={c.country} entering={FadeInDown.delay(Math.min(i, 10) * 25).duration(220)}>
          <Pressable onPress={() => setCountry(c.country)} style={({ pressed }) => [styles.countryRow, pressed && styles.pressed]}>
            <Flag country={c.country} size={34} />
            <View style={styles.flex}>
              <Text style={styles.bold}>{tc(c.country)}</Text>
              <Text style={styles.muted}>
                {t("countries.nOffers", { n: c.offers })} · {t("countries.nLeagues", { n: c.leagues })}
                {c.newThisWeek > 0 ? ` · +${c.newThisWeek} ${t("countries.thisWeek")}` : ""}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
          </Pressable>
        </Animated.View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.75 },
  content: { padding: 16, paddingBottom: 40 },
  loader: { marginTop: 30 },
  backRow: { flexDirection: "row", alignItems: "center", gap: 2, marginBottom: 12 },
  backText: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  headRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  kicker: { fontSize: 11, fontWeight: "700", letterSpacing: 1.4, color: COLORS.primaryDark, textTransform: "uppercase" },
  h1: { fontSize: 24, fontWeight: "700", color: COLORS.ink, marginBottom: 4 },
  kpis: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 },
  kpi: { width: "48.5%", padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.white, ...SHADOW.card },
  kpiValue: { fontSize: 20, fontWeight: "800", color: COLORS.ink },
  kpiLabel: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  section: { fontSize: 17, fontWeight: "700", color: COLORS.ink, marginTop: 24, marginBottom: 10 },
  card: { padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.white, marginBottom: 10, ...SHADOW.card },
  leagueTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  leagueName: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  leagueNums: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: 12 },
  right: { alignItems: "flex-end" },
  bigGreen: { fontSize: 20, fontWeight: "800", color: COLORS.primaryDark },
  bold: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  small: { fontSize: 11, color: COLORS.muted },
  muted: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  median: { fontSize: 28, fontWeight: "800", color: COLORS.primaryDark },
  track: { height: 6, borderRadius: 3, backgroundColor: COLORS.surface, marginTop: 14, marginBottom: 12 },
  dot: { position: "absolute", top: -4, width: 14, height: 14, marginLeft: -7, borderRadius: 7, backgroundColor: COLORS.primary, borderWidth: 2, borderColor: COLORS.white },
  salRow: { flexDirection: "row", justifyContent: "space-between" },
  note: { fontSize: 11, color: COLORS.subtle, marginTop: 10 },
  posRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingVertical: 10 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  posName: { flex: 1, fontSize: 14, fontWeight: "600", color: COLORS.ink },
  offerRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.white, marginBottom: 8, ...SHADOW.card },
  countryRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.white, marginTop: 8, ...SHADOW.card },
});
