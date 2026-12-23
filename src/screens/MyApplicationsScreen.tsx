import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import Animated, { FadeIn } from "react-native-reanimated";
import * as api from "../api";
import Flag from "../components/Flag";
import { OfferLogo } from "../components/OfferCard";
import PlayerProposalSheet from "../components/PlayerProposalSheet";
import { haptic } from "../ui/feedback";
import { tc } from "../i18n";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import { APPLICATION_STATUSES, ApplicationStatus, Offer } from "../data";
import { COLORS, RADIUS } from "../theme";

export const STATUS_LABEL_KEY: Record<ApplicationStatus, string> = {
  PENDING: "apps.filterPending",
  IN_REVIEW: "apps.filterInReview",
  PROFILE_VIEWED: "apps.filterProfileViewed",
  INTERESTED: "apps.filterInterested",
};

// Colores de la pastilla de estado (misma lógica que la web).
export const STATUS_COLOR: Record<ApplicationStatus, { bg: string; fg: string }> = {
  PENDING: { bg: "#eef2ff", fg: "#3730a3" },
  IN_REVIEW: { bg: "#fef3c7", fg: "#92400e" },
  PROFILE_VIEWED: { bg: "#dbeafe", fg: "#1e40af" },
  INTERESTED: { bg: COLORS.primarySoft, fg: COLORS.primaryDark },
};

export const STATUS_ICON: Record<ApplicationStatus, keyof typeof Ionicons.glyphMap> = {
  PENDING: "paper-plane",
  IN_REVIEW: "time",
  PROFILE_VIEWED: "eye",
  INTERESTED: "thumbs-up",
};

export function StatusPill({ status }: { status: ApplicationStatus }) {
  const { t } = useTranslation();
  const c = STATUS_COLOR[status];
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }]}>
      <Ionicons name={STATUS_ICON[status]} size={12} color={c.fg} />
      <Text style={[styles.pillText, { color: c.fg }]}>{t(`apps.st.${status}`)}</Text>
    </View>
  );
}

type Filter = "ALL" | ApplicationStatus;

type Props = {
  offers: Offer[]; // ofertas a las que se postuló
  statuses: Record<string, ApplicationStatus>;
  onOpenOffer: (offer: Offer) => void;
  onSearchOffers: () => void;
  onBack: () => void;
  live?: boolean; // cuenta real: se puede enviar propuesta cuando hay interés
};

// Mis postulaciones: todas las ofertas a las que se postuló, con su estado.
// Nunca se muestra quién publicó la búsqueda: solo su logo, título, país y nivel.
export default function MyApplicationsScreen({ offers, statuses, onOpenOffer, onSearchOffers, onBack, live }: Props) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>("ALL");
  const statusOf = (o: Offer): ApplicationStatus => statuses[o.id] ?? "PENDING";
  const count = (s: ApplicationStatus) => offers.filter((o) => statusOf(o) === s).length;
  const visible = offers.filter((o) => filter === "ALL" || statusOf(o) === filter);

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("myApps.title")} onBack={onBack} />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {(["ALL", ...APPLICATION_STATUSES] as Filter[]).map((key) => {
            const active = filter === key;
            const label = key === "ALL" ? t("apps.filterAll") : t(`apps.st.${key}`);
            const n = key === "ALL" ? offers.length : count(key);
            const c = key === "ALL" ? null : STATUS_COLOR[key];
            return (
              <Pressable
                key={key}
                onPress={() => (haptic.select(), setFilter(key))}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [styles.filter, active && styles.filterActive, pressed && { opacity: 0.7 }]}
              >
                {key !== "ALL" && <Ionicons name={STATUS_ICON[key]} size={13} color={active ? COLORS.white : c!.fg} />}
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{label}</Text>
                <View style={[styles.count, active && styles.countActive]}>
                  <Text style={[styles.countText, active && { color: COLORS.primaryDark }]}>{n}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {offers.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="paper-plane-outline" size={40} color={COLORS.subtle} />
            <Text style={styles.emptyTitle}>{t("myApps.emptyTitle")}</Text>
            <Text style={styles.emptyText}>{t("myApps.emptyText")}</Text>
            <Pressable onPress={onSearchOffers} style={styles.cta}>
              <Text style={styles.ctaText}>{t("home.searchOffers")}</Text>
            </Pressable>
          </View>
        ) : visible.length === 0 ? (
          <Text style={styles.emptyText}>{t("myApps.noneInFilter")}</Text>
        ) : (
          visible.map((offer, i) => {
            const st = statusOf(offer);
            return (
              <Animated.View key={offer.id} entering={FadeIn.duration(180)}>
                <Pressable onPress={() => onOpenOffer(offer)} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
                  <View style={styles.cardTop}>
                    <OfferLogo offer={offer} size={60} />
                    <View style={styles.rowBody}>
                      <Text style={styles.rowTitle} numberOfLines={2}>
                        {offer.title}
                      </Text>
                      <View style={styles.metaRow}>
                        {!!offer.country && <Flag country={offer.country} size={14} />}
                        <Text style={styles.rowMeta} numberOfLines={1}>
                          {[tc(offer.country), tc(offer.category)].filter(Boolean).join(" · ")}
                        </Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
                  </View>
                  <StatusTrack status={st} />
                  {st === "INTERESTED" && live && !!offer.ownerId && <ProposalAction offer={offer} />}
                </Pressable>
              </Animated.View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

// Estado en 4 pasos (Postulado → En revisión → Vieron tu perfil → Interesados en vos), bien visible.
function StatusTrack({ status }: { status: ApplicationStatus }) {
  const { t } = useTranslation();
  const idx = APPLICATION_STATUSES.indexOf(status);
  const c = STATUS_COLOR[status];
  return (
    <View style={styles.track}>
      <View style={styles.trackHead}>
        <StatusPill status={status} />
        <Text style={styles.stepText}>{t("pp2.step", { n: idx + 1 })}</Text>
      </View>
      <View style={styles.bars}>
        {APPLICATION_STATUSES.map((s, i) => (
          <View key={s} style={[styles.bar, { backgroundColor: i <= idx ? c.fg : COLORS.divider }]} />
        ))}
      </View>
    </View>
  );
}

// Le interesás a quien publicó. Si es staff de un club, el jugador puede enviarle su propuesta.
// Si es una agencia, no tiene que hacer nada: FutboLink le avisa a la agencia y, si avanza, lo contacta.
export function ProposalAction({ offer }: { offer: Offer }) {
  const { t } = useTranslation();
  const [info, setInfo] = useState<api.PlayerProposalInfo | null>(null);
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const justSent = useRef(false); // se muestra "¡Propuesta enviada!" hasta que cierre la ventana
  const [agency, setAgency] = useState(false);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const kind = offer.ownerKind ?? (await api.fetchPublisherKind(offer.ownerId!));
        if (kind !== "club") return alive && setAgency(true);
        const r = await api.fetchPlayerProposalInfo(offer.ownerId!, offer.id);
        if (alive) setInfo(r);
      } catch {}
    })();
    return () => {
      alive = false;
    };
  }, [offer.id]);
  if (agency)
    return (
      <View style={styles.negotiate}>
        <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
          <Ionicons name="star" size={16} color={COLORS.primaryDark} style={{ marginTop: 1 }} />
          <Text style={[styles.negotiateText, { flex: 1 }]}>{t("pp2.agencyInterested")}</Text>
        </View>
        <Text style={styles.agencyHint}>{t("pp2.agencyNothing")}</Text>
      </View>
    );
  if (!info) return null;
  if (sent || info.reason === "ALREADY_SENT")
    return (
      <View style={styles.sentRow}>
        <Ionicons name="checkmark-circle" size={16} color={COLORS.primaryDark} />
        <Text style={styles.sentText}>{t("pp2.sentAlready")}</Text>
      </View>
    );
  if (!info.eligible) return null;
  return (
    <View style={styles.negotiate}>
      <Text style={styles.negotiateText}>{t("pp2.canNegotiate")}</Text>
      <Pressable onPress={() => (haptic.press(), setOpen(true))} style={({ pressed }) => [styles.proposalBtn, pressed && { opacity: 0.8 }]}>
        <Ionicons name="paper-plane" size={15} color={COLORS.white} />
        <Text style={styles.proposalBtnText}>{t("pp.btn")}</Text>
      </Pressable>
      <PlayerProposalSheet
        open={open}
        onClose={() => {
          setOpen(false);
          if (justSent.current) setSent(true);
        }}
        onSent={() => (justSent.current = true)}
        recruiterId={offer.ownerId!}
        info={info}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  filters: { paddingHorizontal: 16, paddingVertical: 10, gap: 8, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  filter: { flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingLeft: 12, paddingRight: 6, borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  filterActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterText: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  filterTextActive: { color: COLORS.white },
  count: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.divider },
  countActive: { backgroundColor: COLORS.white },
  countText: { fontSize: 12, fontWeight: "700", color: COLORS.muted },
  card: { padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: 16, fontWeight: "700", color: COLORS.ink, lineHeight: 21 },
  rowMeta: { fontSize: 13, color: COLORS.muted, flexShrink: 1 },
  track: { marginTop: 14 },
  trackHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  stepText: { fontSize: 12, color: COLORS.subtle },
  bars: { flexDirection: "row", gap: 4, marginTop: 10 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  negotiate: { marginTop: 14, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft, gap: 10 },
  agencyHint: { fontSize: 13, color: COLORS.ink, lineHeight: 19 },
  negotiateText: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  proposalBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 42, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary },
  proposalBtnText: { fontSize: 14, fontWeight: "700", color: COLORS.white },
  sentRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 },
  sentText: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  pill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.pill },
  pillText: { fontSize: 12, fontWeight: "700" },
  empty: { alignItems: "center", padding: 32, gap: 6 },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: COLORS.ink, marginTop: 8 },
  emptyText: { fontSize: 14, color: COLORS.muted, textAlign: "center", padding: 8 },
  cta: { marginTop: 12, backgroundColor: COLORS.primary, borderRadius: RADIUS.pill, paddingHorizontal: 22, paddingVertical: 12 },
  ctaText: { color: COLORS.white, fontWeight: "700", fontSize: 14 },
});
