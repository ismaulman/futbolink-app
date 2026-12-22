// Buscar representante: secciones distintas (recomendados, de tu país, con más jugadores,
// activos esta semana, nuevos), cada agente con lo que importa para elegir: cuántos jugadores
// tiene, si está activo, si está verificado, si puede postularte y si responde.
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { demoDiscover } from "../agentsDemo";
import { tc } from "../i18n";
import { COLORS, RADIUS } from "../theme";
import PressableScale from "../ui/PressableScale";
import Avatar from "./Avatar";
import Crest from "./Crest";
import Flag from "./Flag";
import Text from "./AppText";

type Card = api.AgentCardLive;

// "Activo hoy", "Activo esta semana"... (null si no se sabe o hace mucho).
export function activityLabel(t: (k: string, o?: any) => string, iso: string | null): { text: string; hot: boolean } | null {
  if (!iso) return null;
  const days = (Date.now() - Date.parse(iso)) / 86400_000;
  if (isNaN(days)) return null;
  if (days < 1) return { text: t("ag.activeToday"), hot: true };
  if (days < 7) return { text: t("ag.activeDays", { count: Math.max(1, Math.round(days)) }), hot: true };
  if (days < 30) return { text: t("ag.activeMonth"), hot: false };
  return null;
}

function Logo({ a, size }: { a: Card; size: number }) {
  return a.pageSlug ? <Crest name={a.name} logo={a.imgUrl} size={size} /> : <Avatar name={a.name} uri={a.imgUrl ?? undefined} size={size} />;
}

function Facts({ a }: { a: Card }) {
  const { t } = useTranslation();
  const act = activityLabel(t, a.lastActiveAt);
  return (
    <View style={styles.facts}>
      {a.players > 0 && (
        <View style={styles.fact}>
          <Ionicons name="people" size={12} color={COLORS.primaryDark} />
          <Text style={styles.factText}>{t("ag.players", { count: a.players })}</Text>
        </View>
      )}
      {act && (
        <View style={[styles.fact, act.hot && styles.factHot]}>
          <View style={[styles.dot, act.hot && styles.dotHot]} />
          <Text style={[styles.factText, act.hot && styles.factTextHot]}>{act.text}</Text>
        </View>
      )}
      {a.canApply && (
        <View style={styles.fact}>
          <Ionicons name="paper-plane" size={11} color={COLORS.primaryDark} />
          <Text style={styles.factText}>{t("ag.canApply")}</Text>
        </View>
      )}
      {a.responseRate !== null && a.responseRate >= 60 && (
        <View style={styles.fact}>
          <Ionicons name="chatbubble-ellipses" size={11} color={COLORS.primaryDark} />
          <Text style={styles.factText}>{t("ag.responds", { n: a.responseRate })}</Text>
        </View>
      )}
    </View>
  );
}

// Tarjeta grande (carrusel de recomendados).
function BigCard({ a, onPress, mine }: { a: Card; onPress: () => void; mine?: boolean }) {
  const { t } = useTranslation();
  return (
    <PressableScale onPress={onPress} style={styles.big} accessibilityLabel={a.name}>
      <View style={styles.bigTop}>
        <Logo a={a} size={52} />
        {a.verified && (
          <View style={styles.bigVerified}>
            <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
          </View>
        )}
      </View>
      <Text style={styles.bigName} numberOfLines={2}>
        {a.name}
      </Text>
      <View style={styles.countryRow}>
        {!!a.country && <Flag country={a.country} size={12} />}
        <Text style={styles.meta} numberOfLines={1}>
          {tc(a.country ?? "")}
        </Text>
      </View>
      <Facts a={a} />
      <View style={styles.bigBtn}>
        <Text style={styles.bigBtnText}>{mine ? t("ag.yourAgent") : t("ag.seeProfile")}</Text>
      </View>
    </PressableScale>
  );
}

// Fila (listas).
function Row({ a, onPress, rank, first }: { a: Card; onPress: () => void; rank?: number; first?: boolean }) {
  return (
    <PressableScale onPress={onPress} style={[styles.row, !first && styles.rowLine]} accessibilityLabel={a.name}>
      {rank !== undefined && <Text style={styles.rank}>{rank}</Text>}
      <Logo a={a} size={46} />
      <View style={styles.flex}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {a.name}
          </Text>
          {a.verified && <Ionicons name="checkmark-circle" size={15} color={COLORS.primary} />}
        </View>
        <View style={styles.countryRow}>
          {!!a.country && <Flag country={a.country} size={12} />}
          <Text style={styles.meta} numberOfLines={1}>
            {tc(a.country ?? "")}
          </Text>
        </View>
        <Facts a={a} />
      </View>
      <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
    </PressableScale>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.duration(380)} style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {!!sub && <Text style={styles.sectionSub}>{sub}</Text>}
      {children}
    </Animated.View>
  );
}

type Props = {
  query: string;
  live: boolean;
  myAgentId?: string | null;
  onOpenAgent: (id: string) => void;
};

export default function AgentFinder({ query, live, myAgentId, onOpenAgent }: Props) {
  const { t } = useTranslation();
  const [data, setData] = useState<api.AgentDiscover | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    setError(false);
    const id = setTimeout(
      () => {
        if (!live) return setData(demoDiscover(query));
        api
          .fetchAgentsDiscover(query)
          .then((d) => alive && setData(d))
          .catch(() => alive && setError(true));
      },
      query ? 300 : 0,
    );
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [query, live]);

  if (error)
    return (
      <View style={styles.empty}>
        <Ionicons name="cloud-offline-outline" size={28} color={COLORS.subtle} />
        <Text style={styles.emptyText}>{t("ag.error")}</Text>
      </View>
    );
  if (!data) return <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />;

  if (data.results) {
    if (!data.results.length)
      return (
        <View style={styles.empty}>
          <Ionicons name="search-outline" size={28} color={COLORS.subtle} />
          <Text style={styles.emptyText}>{t("ag.none")}</Text>
        </View>
      );
    return (
      <Animated.View entering={FadeIn.duration(200)} style={styles.listCard}>
        {data.results.map((a, i) => (
          <Row key={a.id} a={a} first={i === 0} onPress={() => onOpenAgent(a.id)} />
        ))}
      </Animated.View>
    );
  }

  const list = (items: Card[] | undefined, ranked = false) =>
    items && items.length ? (
      <View style={styles.listCard}>
        {items.map((a, i) => (
          <Row key={a.id} a={a} first={i === 0} rank={ranked ? i + 1 : undefined} onPress={() => onOpenAgent(a.id)} />
        ))}
      </View>
    ) : null;

  return (
    <View>
      <View style={styles.tip}>
        <Ionicons name="bulb-outline" size={18} color={COLORS.primaryDark} />
        <Text style={styles.tipText}>{t("ag.tip")}</Text>
      </View>

      {!!data.recommended?.length && (
        <Section title={t("ag.recommended")} sub={t("ag.recommendedSub")}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel} style={styles.carouselWrap}>
            {data.recommended.map((a) => (
              <BigCard key={a.id} a={a} mine={a.id === myAgentId} onPress={() => onOpenAgent(a.id)} />
            ))}
          </ScrollView>
        </Section>
      )}
      {!!data.nearYou?.length && <Section title={t("ag.nearYou", { country: tc(data.country ?? "") })}>{list(data.nearYou)}</Section>}
      {!!data.mostPlayers?.length && (
        <Section title={t("ag.mostPlayers")} sub={t("ag.mostPlayersSub")}>
          {list(data.mostPlayers, true)}
        </Section>
      )}
      {!!data.activeWeek?.length && <Section title={t("ag.activeWeek")}>{list(data.activeWeek)}</Section>}
      {!!data.newcomers?.length && (
        <Section title={t("ag.newcomers")} sub={t("ag.newcomersSub")}>
          {list(data.newcomers)}
        </Section>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  tip: { flexDirection: "row", gap: 10, alignItems: "flex-start", padding: 12, borderRadius: RADIUS.sm, backgroundColor: COLORS.primarySoft, marginBottom: 4 },
  tipText: { flex: 1, fontSize: 13, color: COLORS.primaryDark, lineHeight: 19 },
  section: { marginTop: 22 },
  sectionTitle: { fontSize: 19, fontWeight: "700", color: COLORS.ink },
  sectionSub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  carouselWrap: { marginHorizontal: -16, marginTop: 12 },
  carousel: { gap: 10, paddingHorizontal: 16 },
  big: { width: 220, padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  bigTop: { flexDirection: "row", alignItems: "flex-start" },
  bigVerified: { marginLeft: -10, marginTop: -4, backgroundColor: COLORS.white, borderRadius: 10 },
  bigName: { fontSize: 16, fontWeight: "700", color: COLORS.ink, marginTop: 10, minHeight: 40, lineHeight: 20 },
  bigBtn: { marginTop: 12, height: 38, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  bigBtnText: { fontSize: 14, fontWeight: "700", color: COLORS.white },
  listCard: { marginTop: 10, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, paddingHorizontal: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  rank: { width: 18, fontSize: 15, fontWeight: "800", color: COLORS.subtle, textAlign: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  name: { fontSize: 16, fontWeight: "700", color: COLORS.ink, flexShrink: 1 },
  countryRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  meta: { fontSize: 13, color: COLORS.muted, flexShrink: 1 },
  facts: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 7 },
  fact: { flexDirection: "row", alignItems: "center", gap: 4, height: 22, paddingHorizontal: 7, borderRadius: 11, backgroundColor: COLORS.surface },
  factHot: { backgroundColor: COLORS.primarySoft },
  factText: { fontSize: 11, fontWeight: "600", color: COLORS.muted },
  factTextHot: { color: COLORS.primaryDark },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.subtle },
  dotHot: { backgroundColor: COLORS.primary },
  empty: { alignItems: "center", gap: 10, paddingVertical: 40 },
  emptyText: { fontSize: 15, color: COLORS.muted, textAlign: "center", paddingHorizontal: 20 },
});
