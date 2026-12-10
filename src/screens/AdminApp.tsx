import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown, FadeOutUp, LinearTransition, SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { CareerEntry } from "../career";
import Text from "../components/AppText";
import Avatar from "../components/Avatar";
import CareerEditor from "../components/CareerEditor";
import Flag from "../components/Flag";
import ScheduleSheet from "../components/ScheduleSheet";
import ScreenHeader from "../components/ScreenHeader";
import TabBar, { TabItem } from "../components/TabBar";
import { Offer } from "../data";
import { tc } from "../i18n";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";
import AdminRecruiterWizard from "./AdminRecruiterWizard";
import { AdminMetrics, AdminSupport, AdminVerifications } from "./AdminExtraScreens";
import { PendingOffers, TodayTasks } from "./AdminScreen";
import NoticiasScreen from "./NoticiasScreen";
import ClubLoadScreen from "./ClubLoadScreen";
import { screen as trackScreen } from "../analytics";

type Icon = ComponentProps<typeof Ionicons>["name"];
type Tab = "hoy" | "ofertas" | "soporte" | "mas";
type Sub = "feed" | "sales" | "verifs" | "metrics" | "tasks" | "newRec" | "career" | "news" | "clubs" | null;

const WEB = "https://www.futbolink.net";
const ITEMS: TabItem[] = [
  { key: "hoy", label: "adm.tabToday", icon: "sunny-outline", iconActive: "sunny" },
  { key: "ofertas", label: "adm.tabOffers", icon: "briefcase-outline", iconActive: "briefcase" },
  { key: "publicar", label: "adm.tabNew", icon: "add", iconActive: "add" },
  { key: "soporte", label: "adm.support", icon: "chatbubbles-outline", iconActive: "chatbubbles" },
  { key: "mas", label: "adm.tabMore", icon: "menu-outline", iconActive: "menu" },
];

const useA = () => {
  const { t, i18n } = useTranslation();
  return { t, lang: i18n.language, a: (k: string, o?: Record<string, unknown>) => t(`adm.${k}`, o) };
};
const fmtWhen = (iso: string, lang: string) =>
  iso ? new Date(iso).toLocaleString(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

// ============================================================ novedades (se revisan solas cada minuto)
export type FeedItem = { id: string; kind: "offer" | "published" | "verif" | "cart" | "subscribed" | "paidInactive" | "career"; title: string; sub: string; at: string; ref?: any };
const FEED_ICON: Record<FeedItem["kind"], { icon: Icon; color: string; bg: string }> = {
  offer: { icon: "briefcase", color: "#B45309", bg: "#FEF3C7" },
  published: { icon: "megaphone", color: COLORS.primaryDark, bg: COLORS.primarySoft },
  verif: { icon: "shield-checkmark", color: "#1D4ED8", bg: "#DBEAFE" },
  career: { icon: "git-branch", color: "#6D28D9", bg: "#EDE9FE" },
  cart: { icon: "cart", color: "#B45309", bg: "#FEF3C7" },
  subscribed: { icon: "card", color: "#166534", bg: "#DCFCE7" },
  paidInactive: { icon: "alert-circle", color: "#991B1B", bg: "#FEE2E2" },
};

function useAdminFeed(a: (k: string, o?: Record<string, unknown>) => string, salaryOpen: string) {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [attention, setAttention] = useState<{ total: number; items: api.AttentionItem[] } | null>(null);
  const [unseen, setUnseen] = useState<Set<string>>(new Set());
  const [banner, setBanner] = useState<FeedItem | null>(null);
  const known = useRef<Set<string> | null>(null);

  const poll = useCallback(async () => {
    const [att, pend, open, verifs, leads, queue] = await Promise.all([
      api.fetchAttention().catch(() => null),
      api.fetchPendingJobs(salaryOpen).catch(() => [] as api.PendingJob[]),
      api.fetchAdminOffers("OPEN").catch(() => ({ rows: [] as api.AdminOfferRow[], total: 0 })),
      api.fetchPendingVerifications().catch(() => [] as api.VerificationRow[]),
      api.fetchCheckoutLeads(3, "").catch(() => ({ rows: [] as api.CheckoutLead[], total: 0 })),
      api.fetchCareerQueue().catch(() => [] as api.QueuePlayer[]),
    ]);
    // Trayectorias por revisar: la web las muestra en "Carga de clubes"; acá también cuentan como pendientes.
    if (att)
      setAttention(
        queue.length
          ? { total: att.total + queue.length, items: [...att.items, { key: "careerQueue", section: "autoPending", panel: "admin", label: a("careerQueueLabel"), count: queue.length, tone: "urgent" }] }
          : att,
      );
    const list: FeedItem[] = [
      ...pend.map((j) => ({ id: `o:${j.offer.id}`, kind: "offer" as const, title: a("f_offer"), sub: j.offer.title, at: j.createdAt, ref: j })),
      ...open.rows
        .filter((r) => Date.now() - new Date(r.createdAt).getTime() < 3 * 864e5)
        .map((r) => ({ id: `p:${r.id}`, kind: "published" as const, title: a("f_published"), sub: [r.title, r.recruiterName].filter(Boolean).join(" · "), at: r.createdAt, ref: r })),
      ...verifs.map((v) => ({ id: `v:${v.id}`, kind: "verif" as const, title: a("f_verif"), sub: v.playerName, at: v.createdAt, ref: v })),
      ...queue.filter((q) => q.requested).map((q) => ({ id: `t:${q.id}:${q.requestedAt}`, kind: "career" as const, title: a("f_career"), sub: q.name, at: q.requestedAt, ref: q })),
      ...leads.rows.map((l) => ({
        id: `c:${l.email}:${l.state}:${l.lastAt}`,
        kind: (l.state === "SUBSCRIBED" ? "subscribed" : l.state === "PAID_INACTIVE" ? "paidInactive" : "cart") as FeedItem["kind"],
        title: l.state === "SUBSCRIBED" ? a("f_subscribed", { plan: l.planLabel }) : l.state === "PAID_INACTIVE" ? a("f_paidInactive") : a("f_cart", { plan: l.planLabel }),
        sub: l.name || l.email,
        at: l.lastAt,
        ref: l,
      })),
    ].sort((x, y) => String(y.at).localeCompare(String(x.at)));
    setItems(list);
    if (known.current === null) {
      // Primera vez: lo de las últimas 24 h cuenta como nuevo, lo anterior no.
      known.current = new Set(list.map((i) => i.id));
      setUnseen(new Set(list.filter((i) => Date.now() - new Date(i.at).getTime() < 864e5).map((i) => i.id)));
    } else {
      const fresh = list.filter((i) => !known.current!.has(i.id));
      fresh.forEach((i) => known.current!.add(i.id));
      if (fresh.length) {
        setUnseen((cur) => new Set([...cur, ...fresh.map((i) => i.id)]));
        setBanner(fresh[0]);
        feedback.sent();
      }
    }
  }, [salaryOpen]);

  useEffect(() => {
    poll();
    const id = setInterval(poll, 60_000);
    return () => clearInterval(id);
  }, [poll]);
  useEffect(() => {
    if (!banner) return;
    const id = setTimeout(() => setBanner(null), 5000);
    return () => clearTimeout(id);
  }, [banner]);

  return { items, attention, unseen, markSeen: () => setUnseen(new Set()), banner, closeBanner: () => setBanner(null), refresh: poll };
}

// ============================================================ app del admin
type Props = {
  userName: string;
  onOpenOffer: (o: Offer) => void;
  onOpenUser: (id: string) => void;
  onPublish: () => void;
  onLogout: () => void;
};

export default function AdminApp({ userName, onOpenOffer, onOpenUser, onPublish, onLogout }: Props) {
  const { a, t, lang } = useA();
  const insets = useSafeAreaInsets();
  // Al abrir un perfil u oferta la app del admin se desmonta: al volver, sigue donde estaba.
  const [tab, setTabState] = useState<Tab>(lastPlace.tab);
  const [sub, setSubState] = useState<Sub>(lastPlace.sub);
  const setTab = (v: Tab) => ((lastPlace.tab = v), setTabState(v));
  const setSub = (v: Sub) => ((lastPlace.sub = v), setSubState(v));
  useEffect(() => trackScreen(`admin_${sub ?? tab}`), [sub, tab]);
  const [plus, setPlus] = useState(false);
  const [hideBar, setHideBar] = useState(false);
  const feed = useAdminFeed(a, t("api.salaryOpen"));

  const openFeedItem = (i: FeedItem) => {
    haptic.tap();
    feed.closeBanner();
    if (i.kind === "offer") return setSub(null), setTab("ofertas");
    if (i.kind === "published") return api.fetchJobById(i.ref.id, t("api.salaryOpen")).then(onOpenOffer).catch(() => undefined);
    if (i.kind === "verif") return setSub("verifs");
    if (i.kind === "career") return setSub("clubs");
    return setSub("sales");
  };

  const badges = {
    ofertas: countOf(feed.attention, "offers"),
    soporte: countOf(feed.attention, "support"),
  };

  let body: ReactNode;
  if (sub === "feed")
    body = (
      <FeedScreen
        items={feed.items}
        unseen={feed.unseen}
        onOpen={openFeedItem}
        onBack={() => {
          feed.markSeen();
          setSub(null);
        }}
      />
    );
  else if (sub === "sales") body = <SalesScreen onOpenUser={onOpenUser} onBack={() => setSub(null)} />;
  else if (sub === "verifs") body = <AdminVerifications onOpenUser={onOpenUser} onBack={() => (setSub(null), feed.refresh())} />;
  else if (sub === "metrics") body = <AdminMetrics onBack={() => setSub(null)} />;
  else if (sub === "tasks") body = <TodayTasks onBack={() => (setSub(null), feed.refresh())} />;
  else if (sub === "newRec") body = <AdminRecruiterWizard onClose={() => setSub(null)} />;
  else if (sub === "clubs") body = <ClubLoadScreen onOpenUser={onOpenUser} onBack={() => (setSub(null), feed.refresh())} />;
  else if (sub === "news")
    body = (
      <NoticiasScreen isAdmin onBack={() => setSub(null)} />
    );
  else if (sub === "career") body = <CareerAdmin onOpenUser={onOpenUser} onBack={() => setSub(null)} />;
  else if (tab === "hoy")
    body = (
      <HoyTab
        userName={userName}
        feed={feed}
        onBell={() => setSub("feed")}
        onOpenFeedItem={openFeedItem}
        onGo={(where) => {
          haptic.tap();
          if (where === "offers") return setTab("ofertas");
          if (where === "support") return setTab("soporte");
          if (where === "tasks" || where === "verifs" || where === "metrics" || where === "sales" || where === "clubs") return setSub(where);
        }}
      />
    );
  else if (tab === "ofertas") body = <OffersTab onOpenOffer={onOpenOffer} onOpenUser={onOpenUser} onPublish={onPublish} onChanged={feed.refresh} />;
  else if (tab === "soporte") body = <AdminSupport onOpenUser={onOpenUser} onWizardChange={setHideBar} />;
  else
    body = (
      <MoreTab
        onGo={(s) => (haptic.tap(), setSub(s))}
        onLogout={() =>
          Platform.OS === "web"
            ? onLogout()
            : Alert.alert(a("logoutQ"), undefined, [
                { text: t("common.cancel"), style: "cancel" },
                { text: a("logout"), style: "destructive", onPress: () => ((lastPlace.tab = "hoy"), (lastPlace.sub = null), onLogout()) },
              ])
        }
      />
    );

  const showBar = !hideBar && (sub === null || sub === "feed");
  return (
    <View style={styles.screen}>
      <View style={styles.flex}>{body}</View>

      {feed.banner && (
        <Animated.View entering={FadeInDown.springify()} exiting={FadeOutUp} style={[styles.banner, { top: 8 }]}>
          <Pressable onPress={() => openFeedItem(feed.banner!)} style={styles.bannerInner}>
            <View style={[styles.feedIcon, { backgroundColor: FEED_ICON[feed.banner.kind].bg }]}>
              <Ionicons name={FEED_ICON[feed.banner.kind].icon} size={18} color={FEED_ICON[feed.banner.kind].color} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.bannerTitle} numberOfLines={1}>
                {feed.banner.title}
              </Text>
              <Text style={styles.small} numberOfLines={1}>
                {feed.banner.sub}
              </Text>
            </View>
            <Pressable onPress={feed.closeBanner} hitSlop={10}>
              <Ionicons name="close" size={18} color={COLORS.muted} />
            </Pressable>
          </Pressable>
        </Animated.View>
      )}

      {showBar && (
        <TabBar
          items={ITEMS}
          active={sub === "feed" ? "hoy" : tab}
          showPanel
          badges={badges}
          onChange={(k: string) => {
            if (k === "publicar") return setPlus(true);
            setSub(null);
            setTab(k as Tab);
          }}
        />
      )}

      <Modal visible={plus} transparent animationType="none" onRequestClose={() => setPlus(false)}>
        <Animated.View entering={FadeIn.duration(150)} style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPlus(false)} />
          <Animated.View entering={SlideInDown.springify().damping(18)} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.grab} />
            <Text style={styles.sheetTitle}>{a("plusTitle")}</Text>
            {(
              [
                { icon: "megaphone-outline", title: a("plusOffer"), sub: a("plusOfferSub"), go: () => onPublish() },
                { icon: "person-add-outline", title: a("newRec"), sub: a("newRecSub"), go: () => setSub("newRec") },
                { icon: "git-branch-outline", title: a("plusCareer"), sub: a("plusCareerSub"), go: () => setSub("career") },
              ] as { icon: Icon; title: string; sub: string; go: () => void }[]
            ).map((x) => (
              <PressableScale
                key={x.title}
                scaleTo={0.98}
                onPress={() => {
                  haptic.tap();
                  setPlus(false);
                  x.go();
                }}
                style={styles.plusRow}
              >
                <View style={styles.plusIcon}>
                  <Ionicons name={x.icon} size={22} color={COLORS.primaryDark} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle}>{x.title}</Text>
                  <Text style={styles.small}>{x.sub}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
              </PressableScale>
            ))}
          </Animated.View>
        </Animated.View>
      </Modal>
    </View>
  );
}

const lastPlace: { tab: Tab; sub: Sub } = { tab: "hoy", sub: null };
const countOf = (att: { items: api.AttentionItem[] } | null, key: string) => att?.items.find((i) => i.key === key)?.count ?? 0;

// ============================================================ Hoy
function HoyTab({
  userName,
  feed,
  onBell,
  onOpenFeedItem,
  onGo,
}: {
  userName: string;
  feed: ReturnType<typeof useAdminFeed>;
  onBell: () => void;
  onOpenFeedItem: (i: FeedItem) => void;
  onGo: (where: string) => void;
}) {
  const { a, lang } = useA();
  const [growth, setGrowth] = useState<api.Growth | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const loadGrowth = useCallback(() => api.fetchGrowth(7).then(setGrowth).catch(() => undefined), []);
  useEffect(() => {
    loadGrowth();
  }, [loadGrowth]);
  const last = (k: keyof NonNullable<api.Growth["series"]>) => {
    const s = growth?.series?.[k]?.cur ?? [];
    return s.length ? s[s.length - 1].n : 0;
  };
  const first = userName.split(" ")[0] || userName;
  const att = feed.attention;
  const urgent = (att?.items ?? []).filter((i) => i.key !== "today");
  const todayTasks = countOf(att, "today");
  const overdue = countOf(att, "overdue");

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await Promise.all([feed.refresh(), loadGrowth()]);
            setRefreshing(false);
          }}
        />
      }
    >
      <View style={styles.hello}>
        <View style={styles.flex}>
          <Text style={styles.date}>{new Date().toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" })}</Text>
          <Text style={styles.h1}>{a("hello", { name: first })}</Text>
        </View>
        <PressableScale onPress={onBell} style={styles.bell} scaleTo={0.9}>
          <Ionicons name="notifications-outline" size={22} color={COLORS.ink} />
          {feed.unseen.size > 0 && (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>{feed.unseen.size > 99 ? "99+" : feed.unseen.size}</Text>
            </View>
          )}
        </PressableScale>
      </View>

      {/* números de hoy */}
      <View style={styles.todayRow}>
        {[
          { k: "m_registrations", v: last("registrations") },
          { k: "m_applications", v: last("applications") },
          { k: "m_newPayers", v: last("newPayers") },
          { k: "m_revenue", v: `€${last("revenue").toLocaleString(lang, { maximumFractionDigits: 0 })}` },
        ].map((x) => (
          <Pressable key={x.k} onPress={() => onGo("metrics")} style={styles.todayTile}>
            <Text style={styles.todayValue}>{growth ? x.v : "–"}</Text>
            <Text style={styles.todayLabel} numberOfLines={1}>
              {a(x.k)}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* para atender */}
      <Text style={styles.section}>{a("pending")}</Text>
      {att === null ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 12 }} />
      ) : urgent.length === 0 ? (
        <View style={[styles.card, styles.row]}>
          <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />
          <Text style={[styles.body, styles.flex]}>{a("allClear")}</Text>
        </View>
      ) : (
        <View style={styles.groupCard}>
          {urgent.map((i, n) => {
            const where =
              i.key === "offers" ? "offers" : i.key === "support" || i.key === "unknown" ? "support" : i.key === "verif" ? "verifs" : i.key === "overdue" ? "tasks" : i.key === "careerQueue" ? "clubs" : "";
            return (
              <PressableScale
                key={i.key}
                scaleTo={0.99}
                onPress={() =>
                  where
                    ? onGo(where)
                    : Linking.openURL(i.panel === "crm" ? `${WEB}${(i as any).href ?? "/admin/crm"}` : `${WEB}/PanelAdmin#${i.section}`).catch(() => undefined)
                }
                style={[styles.item, n < urgent.length - 1 && styles.divider]}
              >
                <View style={[styles.count, i.tone === "urgent" && styles.countUrgent]}>
                  <Text style={[styles.countText, i.tone === "urgent" && { color: "#92400E" }]}>{i.count}</Text>
                </View>
                <Text style={[styles.body, styles.flex]}>{i.label}</Text>
                <Ionicons name={where ? "chevron-forward" : "open-outline"} size={18} color={COLORS.subtle} />
              </PressableScale>
            );
          })}
        </View>
      )}

      {/* tareas */}
      <PressableScale onPress={() => onGo("tasks")} scaleTo={0.98} style={[styles.card, styles.row, { marginTop: 14 }]}>
        <View style={styles.plusIcon}>
          <Ionicons name="checkbox-outline" size={20} color={COLORS.primaryDark} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.rowTitle}>{a("tasksTitle")}</Text>
          <Text style={[styles.small, overdue > 0 && { color: COLORS.danger, fontWeight: "600" }]}>
            {a("tasksLine", { today: todayTasks, overdue })}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
      </PressableScale>

      {/* novedades */}
      <View style={[styles.rowBetween, { marginTop: 10 }]}>
        <Text style={styles.section}>{a("news")}</Text>
        <Pressable onPress={onBell} hitSlop={8}>
          <Text style={styles.link}>{a("seeAll")}</Text>
        </Pressable>
      </View>
      {feed.items.length === 0 ? (
        <Text style={styles.small}>{a("newsEmpty")}</Text>
      ) : (
        <View style={styles.groupCard}>
          {feed.items.slice(0, 6).map((i, n, arr) => (
            <FeedRow key={i.id} item={i} unseen={feed.unseen.has(i.id)} onPress={() => onOpenFeedItem(i)} last={n === arr.length - 1} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function FeedRow({ item, unseen, onPress, last }: { item: FeedItem; unseen: boolean; onPress: () => void; last?: boolean }) {
  const { lang } = useA();
  const ic = FEED_ICON[item.kind];
  return (
    <PressableScale scaleTo={0.99} onPress={onPress} style={[styles.item, !last && styles.divider, unseen && { backgroundColor: "#F7FBF5" }]}>
      <View style={[styles.feedIcon, { backgroundColor: ic.bg }]}>
        <Ionicons name={ic.icon} size={17} color={ic.color} />
      </View>
      <View style={styles.flex}>
        <Text style={[styles.rowTitle, { fontSize: 14 }]} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.small} numberOfLines={1}>
          {item.sub}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 4 }}>
        <Text style={styles.time}>{fmtWhen(item.at, lang)}</Text>
        {unseen && <View style={styles.newDot} />}
      </View>
    </PressableScale>
  );
}

function FeedScreen({ items, unseen, onOpen, onBack }: { items: FeedItem[]; unseen: Set<string>; onOpen: (i: FeedItem) => void; onBack: () => void }) {
  const { a } = useA();
  return (
    <View style={styles.screen}>
      <ScreenHeader title={a("news")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.infoBox, { marginBottom: 12 }]}>
          <Ionicons name="information-circle-outline" size={18} color={COLORS.muted} />
          <Text style={[styles.small, styles.flex]}>{a("newsHint")}</Text>
        </View>
        {items.length === 0 ? (
          <Text style={styles.small}>{a("newsEmpty")}</Text>
        ) : (
          <View style={styles.groupCard}>
            {items.map((i, n) => (
              <FeedRow key={i.id} item={i} unseen={unseen.has(i.id)} onPress={() => onOpen(i)} last={n === items.length - 1} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// ============================================================ Ofertas
function OffersTab({ onOpenOffer, onOpenUser, onPublish, onChanged }: { onOpenOffer: (o: Offer) => void; onOpenUser: (id: string) => void; onPublish: () => void; onChanged: () => void }) {
  const { a, t, lang } = useA();
  const [seg, setSeg] = useState<"pending" | "scheduled" | "open">("pending");
  const [rows, setRows] = useState<api.AdminOfferRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [resched, setResched] = useState<api.AdminOfferRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (seg === "pending") return;
    try {
      setError(false);
      if (seg === "scheduled") {
        const r = await api.fetchScheduledOffers();
        setRows(r);
        setTotal(r.length);
      } else {
        const r = await api.fetchAdminOffers("OPEN");
        setRows(r.rows);
        setTotal(r.total);
      }
    } catch {
      setError(true);
    }
  }, [seg]);
  useEffect(() => {
    setRows(null);
    load();
  }, [load]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(id);
  }, [notice]);

  const open = (r: api.AdminOfferRow) => {
    haptic.tap();
    api
      .fetchJobById(r.id, t("api.salaryOpen"))
      .then(onOpenOffer)
      .catch(() => undefined);
  };
  const unschedule = (r: api.AdminOfferRow) => {
    const run = async () => {
      try {
        await api.unscheduleJob(r.id);
        haptic.tap();
        setRows((c) => c?.filter((x) => x.id !== r.id) ?? c);
        setNotice(a("unscheduled"));
        onChanged();
      } catch {
        setNotice(a("error"));
      }
    };
    if (Platform.OS === "web") return globalThis.confirm?.(a("unscheduleQ")) && run();
    Alert.alert(a("unscheduleQ"), a("unscheduleHint"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: a("unschedule"), style: "destructive", onPress: run },
    ]);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.tabHeader}>
        <Text style={styles.tabTitle}>{a("tabOffers")}</Text>
        <PressableScale onPress={() => (haptic.press(), onPublish())} style={styles.publishBtn} scaleTo={0.95}>
          <Ionicons name="add" size={18} color={COLORS.white} />
          <Text style={styles.publishText}>{a("plusOffer")}</Text>
        </PressableScale>
      </View>
      <View style={styles.segWrap}>
        <View style={styles.segment}>
          {(["pending", "scheduled", "open"] as const).map((s) => (
            <Pressable key={s} onPress={() => (haptic.select(), setSeg(s))} style={[styles.segBtn, seg === s && styles.segBtnOn]}>
              <Text style={[styles.segText, seg === s && styles.segTextOn]} numberOfLines={1}>
                {a(`seg_${s}`)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      {seg === "pending" ? (
        <PendingOffers onOpenOffer={onOpenOffer} onOpenUser={onOpenUser} onChanged={onChanged} embedded />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
            />
          }
        >
          {!!notice && (
            <Animated.View entering={FadeInDown} style={styles.notice}>
              <Ionicons name="checkmark-circle" size={18} color="#166534" />
              <Text style={styles.noticeText}>{notice}</Text>
            </Animated.View>
          )}
          {rows === null && !error && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />}
          {error && <Text style={[styles.small, { textAlign: "center", marginTop: 20 }]}>{a("loadError")}</Text>}
          {rows && rows.length === 0 && <Text style={[styles.small, { textAlign: "center", marginTop: 20 }]}>{a("listEmpty")}</Text>}
          {rows && rows.length > 0 && (
            <Text style={[styles.small, { marginBottom: 8 }]}>{a(seg === "scheduled" ? "scheduledCount" : "openCount", { n: total })}</Text>
          )}
          {rows?.map((r, i) => (
            <Animated.View key={r.id} entering={FadeInDown.delay(Math.min(i, 8) * 30)} layout={LinearTransition} style={styles.card}>
              <Pressable onPress={() => open(r)} style={styles.row}>
                {r.img ? <Image source={{ uri: r.img }} style={styles.logo} resizeMode="contain" /> : <View style={[styles.logo, styles.logoEmpty]}><Ionicons name="briefcase-outline" size={20} color={COLORS.subtle} /></View>}
                <View style={styles.flex}>
                  <Text style={styles.rowTitle} numberOfLines={2}>
                    {r.title}
                  </Text>
                  <View style={styles.metaRow}>
                    {!!r.country && <Flag country={r.country} size={12} />}
                    <Text style={styles.small} numberOfLines={1}>
                      {[r.location, r.recruiterName].filter(Boolean).join(" · ")}
                    </Text>
                  </View>
                </View>
                {r.tier === "PREMIUM" && <Ionicons name="star" size={16} color="#F59E0B" />}
              </Pressable>
              {seg === "scheduled" ? (
                <View style={[styles.rowBetween, { marginTop: 12 }]}>
                  <View style={styles.whenPill}>
                    <Ionicons name="time-outline" size={14} color={COLORS.primaryDark} />
                    <Text style={styles.whenText}>{r.scheduledAt ? new Date(r.scheduledAt).toLocaleString(lang, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}</Text>
                  </View>
                  <View style={styles.row}>
                    <Pressable onPress={() => (haptic.tap(), setErr(""), setResched(r))} hitSlop={6}>
                      <Text style={styles.link}>{a("change")}</Text>
                    </Pressable>
                    <Pressable onPress={() => unschedule(r)} hitSlop={6}>
                      <Text style={[styles.link, { color: COLORS.danger }]}>{a("unschedule")}</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View style={[styles.rowBetween, { marginTop: 10 }]}>
                  <Text style={styles.small}>{fmtWhen(r.createdAt, lang)}</Text>
                  <Text style={styles.small}>
                    <Text style={{ fontWeight: "800", color: COLORS.ink }}>{r.applicants}</Text> {a("applicants")}
                    {r.fresh ? ` · ${r.fresh} ${a("fresh")}` : ""}
                  </Text>
                </View>
              )}
            </Animated.View>
          ))}
        </ScrollView>
      )}
      <ScheduleSheet
        visible={!!resched}
        title={resched?.title ?? ""}
        busy={busy}
        error={err}
        onClose={() => setResched(null)}
        onConfirm={async (iso) => {
          if (!resched) return;
          setBusy(true);
          setErr("");
          try {
            await api.scheduleJob(resched.id, iso, (resched.tier as any) === "PREMIUM" ? "PREMIUM" : "BASIC");
            feedback.success();
            setRows((c) => c?.map((x) => (x.id === resched.id ? { ...x, scheduledAt: iso } : x)).sort((p, q) => String(p.scheduledAt).localeCompare(String(q.scheduledAt))) ?? c);
            setResched(null);
          } catch (e) {
            setErr((e as Error)?.message || a("error"));
          } finally {
            setBusy(false);
          }
        }}
      />
    </View>
  );
}

// ============================================================ Más
function MoreTab({ onGo, onLogout }: { onGo: (s: Sub) => void; onLogout: () => void }) {
  const { a } = useA();
  const groups: { title: string; rows: { icon: Icon; title: string; sub?: string; go: () => void; ext?: boolean }[] }[] = [
    {
      title: a("g_work"),
      rows: [
        { icon: "cash-outline", title: a("sales"), sub: a("salesSub"), go: () => onGo("sales") },
        { icon: "shield-checkmark-outline", title: a("verifs"), sub: a("verifsSub"), go: () => onGo("verifs") },
        { icon: "stats-chart-outline", title: a("metrics"), sub: a("metricsSub"), go: () => onGo("metrics") },
        { icon: "phone-portrait-outline", title: a("appMetrics"), sub: a("appMetricsSub"), go: () => Linking.openURL("https://eu.posthog.com"), ext: true },
        { icon: "newspaper-outline", title: a("newsPage"), sub: a("newsPageSub"), go: () => onGo("news") },
      ],
    },
    {
      title: "CRM",
      rows: [
        { icon: "checkbox-outline", title: a("tasksTitle"), go: () => onGo("tasks") },
        { icon: "person-add-outline", title: a("newRec"), sub: a("newRecSub"), go: () => onGo("newRec") },
        { icon: "git-branch-outline", title: a("plusCareer"), sub: a("plusCareerSub"), go: () => onGo("career") },
        { icon: "business-outline", title: a("clubLoad"), sub: a("clubLoadSub"), go: () => onGo("clubs") },
      ],
    },
    {
      title: a("g_web"),
      rows: [
        { icon: "desktop-outline", title: a("webPanel"), go: () => Linking.openURL(`${WEB}/PanelAdmin`), ext: true },
        { icon: "people-outline", title: a("webCrm"), go: () => Linking.openURL(`${WEB}/admin/crm`), ext: true },
      ],
    },
  ];
  return (
    <View style={styles.screen}>
      <View style={styles.tabHeader}>
        <Text style={styles.tabTitle}>{a("tabMore")}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {groups.map((g) => (
          <View key={g.title} style={{ marginBottom: 18 }}>
            <Text style={styles.section}>{g.title}</Text>
            <View style={styles.groupCard}>
              {g.rows.map((r, i) => (
                <PressableScale key={r.title} scaleTo={0.99} onPress={() => (haptic.tap(), r.go())} style={[styles.item, i < g.rows.length - 1 && styles.divider]}>
                  <View style={styles.rowIcon}>
                    <Ionicons name={r.icon} size={18} color={COLORS.primaryDark} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.rowTitle}>{r.title}</Text>
                    {!!r.sub && <Text style={styles.small}>{r.sub}</Text>}
                  </View>
                  <Ionicons name={r.ext ? "open-outline" : "chevron-forward"} size={18} color={COLORS.subtle} />
                </PressableScale>
              ))}
            </View>
          </View>
        ))}
        <Button title={a("logout")} icon="log-out-outline" variant="outline" onPress={onLogout} />
      </ScrollView>
    </View>
  );
}

// ============================================================ Ventas
const COMMERCIAL: Record<string, string> = { Semiprofesional: "Amateur", Profesional: "Semi", Elite: "Pro" };
const TEMPLATES: Record<"help" | "thanks", Record<string, { subject: string; body: (n: string, p: string) => string }>> = {
  help: {
    es: { subject: "¿Pudimos ayudarte con tu suscripción a FutboLink?", body: (n, p) => `Hola${n ? ` ${n}` : ""},\n\nVimos que empezaste a contratar el plan ${p} en FutboLink pero no llegaste a completar el pago.\n\n¿Tuviste algún problema (con el pago, la tarjeta o alguna duda sobre el plan)? Contanos y lo resolvemos juntos.\n\nUn saludo,\nEquipo FutboLink` },
    en: { subject: "Can we help with your FutboLink subscription?", body: (n, p) => `Hi${n ? ` ${n}` : ""},\n\nWe saw you started subscribing to the ${p} plan on FutboLink but didn't complete the payment.\n\nDid you run into any problem (with the payment, the card or any question about the plan)? Let us know and we'll sort it out together.\n\nBest regards,\nThe FutboLink team` },
    it: { subject: "Possiamo aiutarti con il tuo abbonamento a FutboLink?", body: (n, p) => `Ciao${n ? ` ${n}` : ""},\n\nAbbiamo visto che hai iniziato ad attivare il piano ${p} su FutboLink ma non hai completato il pagamento.\n\nHai avuto qualche problema (con il pagamento, la carta o dubbi sul piano)? Scrivici e lo risolviamo insieme.\n\nUn saluto,\nIl team di FutboLink` },
    pt: { subject: "Podemos ajudar com a sua assinatura do FutboLink?", body: (n, p) => `Olá${n ? ` ${n}` : ""},\n\nVimos que você começou a contratar o plano ${p} no FutboLink, mas não concluiu o pagamento.\n\nTeve algum problema (com o pagamento, o cartão ou alguma dúvida sobre o plano)? Conte para nós e resolvemos juntos.\n\nUm abraço,\nEquipe FutboLink` },
  },
  thanks: {
    es: { subject: "¡Gracias por sumarte a FutboLink!", body: (n, p) => `Hola${n ? ` ${n}` : ""},\n\nGracias por suscribirte al plan ${p}. Si necesitás ayuda para sacarle el máximo provecho o tenés alguna sugerencia, respondé este mail.\n\nUn saludo,\nEquipo FutboLink` },
    en: { subject: "Thanks for joining FutboLink!", body: (n, p) => `Hi${n ? ` ${n}` : ""},\n\nThanks for subscribing to the ${p} plan. If you need help getting the most out of it, or have any suggestion, just reply to this email.\n\nBest regards,\nThe FutboLink team` },
    it: { subject: "Grazie per esserti unito a FutboLink!", body: (n, p) => `Ciao${n ? ` ${n}` : ""},\n\nGrazie per esserti abbonato al piano ${p}. Se hai bisogno di aiuto per sfruttarlo al meglio o hai un suggerimento, rispondi a questa email.\n\nUn saluto,\nIl team di FutboLink` },
    pt: { subject: "Obrigado por se juntar ao FutboLink!", body: (n, p) => `Olá${n ? ` ${n}` : ""},\n\nObrigado por assinar o plano ${p}. Se precisar de ajuda para aproveitar ao máximo ou tiver alguma sugestão, responda este e-mail.\n\nUm abraço,\nEquipe FutboLink` },
  },
};
const STATE_STYLE: Record<api.CheckoutState, { bg: string; fg: string }> = {
  NOT_SUBSCRIBED: { bg: "#FEF3C7", fg: "#92400E" },
  SUBSCRIBED: { bg: "#DCFCE7", fg: "#166534" },
  PAID_INACTIVE: { bg: "#FEE2E2", fg: "#991B1B" },
  NO_ACCOUNT: { bg: COLORS.surface, fg: COLORS.muted },
};

function SalesScreen({ onOpenUser, onBack }: { onOpenUser: (id: string) => void; onBack: () => void }) {
  const { a, lang } = useA();
  const insets = useSafeAreaInsets();
  const [days, setDays] = useState(7);
  const [state, setState] = useState<api.CheckoutState | "">("");
  const [rows, setRows] = useState<api.CheckoutLead[] | null>(null);
  const [funnel, setFunnel] = useState<Awaited<ReturnType<typeof api.fetchCheckoutFunnel>> | null>(null);
  const [error, setError] = useState(false);
  const [draft, setDraft] = useState<{ lead: api.CheckoutLead; subject: string; body: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(false);
      const [l, f] = await Promise.all([api.fetchCheckoutLeads(days, state), api.fetchCheckoutFunnel(days).catch(() => null)]);
      setRows(l.rows);
      setFunnel(f);
    } catch {
      setError(true);
    }
  }, [days, state]);
  useEffect(() => {
    setRows(null);
    load();
  }, [load]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(id);
  }, [notice]);

  const openDraft = (l: api.CheckoutLead) => {
    haptic.tap();
    const first = (l.name || "").split(/\s+/)[0] || "";
    const subscribed = l.state === "SUBSCRIBED";
    const plan = subscribed && l.currentPlan ? (COMMERCIAL[l.currentPlan] ?? l.currentPlan) : l.planLabel;
    const tpl = TEMPLATES[subscribed ? "thanks" : "help"][l.lang] ?? TEMPLATES[subscribed ? "thanks" : "help"].es;
    setSendErr("");
    setDraft({ lead: l, subject: tpl.subject, body: tpl.body(first, plan) });
  };
  const send = async () => {
    if (!draft) return;
    setSending(true);
    setSendErr("");
    try {
      await api.sendCheckoutMail(draft.lead.email, draft.subject, draft.body, draft.lead.lang);
      feedback.sent();
      const email = draft.lead.email;
      setRows((c) => c?.map((x) => (x.email === email ? { ...x, contactedAt: new Date().toISOString() } : x)) ?? c);
      setDraft(null);
      setNotice(a("mailSent"));
    } catch (e) {
      setSendErr((e as Error)?.message || a("error"));
    } finally {
      setSending(false);
    }
  };
  const toggleContacted = async (l: api.CheckoutLead) => {
    haptic.select();
    const undo = !!l.contactedAt;
    setRows((c) => c?.map((x) => (x.email === l.email ? { ...x, contactedAt: undo ? null : new Date().toISOString() } : x)) ?? c);
    try {
      await api.markCheckoutContacted(l.email, undo);
    } catch {
      setRows((c) => c?.map((x) => (x.email === l.email ? { ...x, contactedAt: l.contactedAt } : x)) ?? c);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title={a("sales")} onBack={onBack} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        {!!notice && (
          <Animated.View entering={FadeInDown} style={styles.notice}>
            <Ionicons name="checkmark-circle" size={18} color="#166534" />
            <Text style={styles.noticeText}>{notice}</Text>
          </Animated.View>
        )}
        <View style={styles.segment}>
          {[7, 30, 90].map((d) => (
            <Pressable key={d} onPress={() => (haptic.select(), setDays(d))} style={[styles.segBtn, days === d && styles.segBtnOn]}>
              <Text style={[styles.segText, days === d && styles.segTextOn]}>{a("last", { n: d })}</Text>
            </Pressable>
          ))}
        </View>
        {funnel && (
          <View style={[styles.todayRow, { marginTop: 12 }]}>
            {[
              { k: "s_people", v: funnel.people },
              { k: "s_paid", v: funnel.paidPeople },
              { k: "s_abandoned", v: funnel.abandoned },
            ].map((x) => (
              <View key={x.k} style={[styles.todayTile, { width: "31%" }]}>
                <Text style={styles.todayValue}>{x.v}</Text>
                <Text style={styles.todayLabel} numberOfLines={2}>
                  {a(x.k)}
                </Text>
              </View>
            ))}
          </View>
        )}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} style={{ marginHorizontal: -16 }}>
          {(["", "NOT_SUBSCRIBED", "SUBSCRIBED", "PAID_INACTIVE", "NO_ACCOUNT"] as const).map((s) => {
            const on = state === s;
            return (
              <PressableScale key={s || "all"} scaleTo={0.95} onPress={() => (haptic.select(), setState(s))} style={[styles.filter, on && styles.filterOn]}>
                <Text style={[styles.filterText, on && styles.filterTextOn]}>{s ? a(`st2_${s}`) : a("tabAll")}</Text>
              </PressableScale>
            );
          })}
        </ScrollView>

        {rows === null && !error && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 20 }} />}
        {error && <Text style={[styles.small, { textAlign: "center", marginTop: 20 }]}>{a("loadError")}</Text>}
        {rows && rows.length === 0 && <Text style={[styles.small, { textAlign: "center", marginTop: 20 }]}>{a("listEmpty")}</Text>}
        {rows?.map((l, i) => {
          const st = STATE_STYLE[l.state] ?? STATE_STYLE.NO_ACCOUNT;
          return (
            <Animated.View key={l.email} entering={FadeInDown.delay(Math.min(i, 8) * 30)} style={styles.card}>
              <Pressable onPress={() => l.userId && onOpenUser(l.userId)} style={styles.row}>
                <Avatar name={l.name || l.email} size={40} />
                <View style={styles.flex}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {l.name || l.email}
                  </Text>
                  <Text style={styles.small} numberOfLines={1}>
                    {[l.name ? l.email : "", l.role ? a(`role_${l.role}`, { defaultValue: l.role }) : ""].filter(Boolean).join(" · ")}
                  </Text>
                </View>
              </Pressable>
              <View style={[styles.rowWrap, { marginTop: 10 }]}>
                <View style={[styles.pill, { backgroundColor: st.bg }]}>
                  <Text style={[styles.pillText, { color: st.fg }]}>{a(`st2_${l.state}`)}</Text>
                </View>
                {!!l.planLabel && <Text style={styles.small}>{l.planLabel}</Text>}
                <Text style={styles.small}>
                  · {fmtWhen(l.lastAt, lang)}
                  {l.attempts > 1 ? ` · ${a("attempts", { n: l.attempts })}` : ""}
                </Text>
              </View>
              {l.state === "PAID_INACTIVE" && <Text style={[styles.small, { color: "#991B1B", marginTop: 8 }]}>{a("paidInactiveHint")}</Text>}
              <View style={[styles.rowBetween, { marginTop: 12 }]}>
                <Pressable onPress={() => toggleContacted(l)} style={styles.row} hitSlop={6}>
                  <Ionicons name={l.contactedAt ? "checkbox" : "square-outline"} size={20} color={l.contactedAt ? COLORS.primary : COLORS.muted} />
                  <Text style={styles.small}>{l.contactedAt ? a("contactedOn", { date: fmtWhen(l.contactedAt, lang) }) : a("markContacted")}</Text>
                </Pressable>
                {l.state !== "PAID_INACTIVE" && l.state !== "NO_ACCOUNT" && (
                  <Button title={a("writeMail")} icon="mail-outline" size="md" variant="soft" onPress={() => openDraft(l)} />
                )}
              </View>
            </Animated.View>
          );
        })}
      </ScrollView>

      <Modal visible={!!draft} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setDraft(null)}>
        <KeyboardAvoidingView style={[styles.screen, { paddingBottom: Math.max(insets.bottom, 12) }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.draftHead}>
            <Pressable onPress={() => setDraft(null)} hitSlop={8}>
              <Text style={styles.link}>{useTranslation().t("common.cancel")}</Text>
            </Pressable>
            <Text style={styles.rowTitle}>{a("writeMail")}</Text>
            <View style={{ width: 60 }} />
          </View>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>{a("to")}</Text>
            <Text style={[styles.body, { marginTop: 0, marginBottom: 14 }]}>{draft?.lead.email}</Text>
            <Text style={styles.label}>{a("subject")}</Text>
            <TextInput value={draft?.subject ?? ""} onChangeText={(v) => setDraft((d) => (d ? { ...d, subject: v } : d))} style={styles.input} />
            <Text style={[styles.label, { marginTop: 14 }]}>{a("message")}</Text>
            <TextInput
              value={draft?.body ?? ""}
              onChangeText={(v) => setDraft((d) => (d ? { ...d, body: v } : d))}
              multiline
              style={[styles.input, { minHeight: 240, paddingTop: 12, textAlignVertical: "top" }]}
            />
            <Text style={[styles.small, { marginTop: 8 }]}>{a("mailHint")}</Text>
            {!!sendErr && <Text style={[styles.small, { color: COLORS.danger, marginTop: 8 }]}>{sendErr}</Text>}
          </ScrollView>
          <View style={{ paddingHorizontal: 16 }}>
            <Button title={a("send")} icon="paper-plane" loading={sending} disabled={!draft?.subject.trim() || !draft?.body.trim()} onPress={send} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

// ============================================================ Trayectorias (editar la de un jugador)
export function CareerAdmin({ onOpenUser, onBack, initial }: { onOpenUser: (id: string) => void; onBack: () => void; initial?: { id: string; name: string; imgUrl?: string | null } }) {
  const { a } = useA();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<api.SearchUser[] | null>(null);
  const [picked, setPicked] = useState<api.SearchUser | null>(null);
  const [raw, setRaw] = useState<any>(null);
  const [career, setCareer] = useState<CareerEntry[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(false);

  // Abierto desde el perfil de un jugador: va directo a su trayectoria.
  useEffect(() => {
    if (initial) pick({ id: initial.id, name: initial.name, imgUrl: initial.imgUrl ?? null, isPlayer: true, position: "", puesto: "", nationality: "" } as api.SearchUser);
  }, [initial?.id]);

  useEffect(() => {
    if (q.trim().length < 2) return setHits(null);
    let alive = true;
    const id = setTimeout(() => {
      api
        .searchUsers({ name: q.trim(), limit: 12 } as any)
        .then((r) => alive && setHits(r.users))
        .catch(() => alive && setHits([]));
    }, 350);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [q]);

  const pick = async (u: api.SearchUser) => {
    haptic.select();
    setPicked(u);
    setCareer(null);
    setSaved(false);
    try {
      const r = await api.fetchUserCareerRaw(u.id);
      setRaw(r.raw);
      setCareer(r.career);
    } catch {
      setErr(a("loadError"));
    }
  };
  const save = async () => {
    if (!picked || !career) return;
    setSaving(true);
    setErr("");
    try {
      await api.saveUserCareer(picked.id, raw, career);
      feedback.success();
      setSaved(true);
    } catch (e) {
      haptic.warning();
      setErr((e as Error)?.message || a("error"));
    } finally {
      setSaving(false);
    }
  };

  if (picked) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title={a("plusCareer")} onBack={() => (initial ? onBack() : (setPicked(null), setCareer(null)))} />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => onOpenUser(picked.id)} style={[styles.card, styles.row]}>
            <Avatar name={picked.name} uri={picked.imgUrl ?? undefined} size={44} />
            <View style={styles.flex}>
              <Text style={styles.rowTitle}>{picked.name}</Text>
              <Text style={styles.small}>{[picked.position ? tc(picked.position) : picked.puesto ? tc(picked.puesto) : "", picked.nationality ? tc(picked.nationality) : ""].filter(Boolean).join(" · ")}</Text>
            </View>
            <Text style={styles.link}>{a("seeProfile")}</Text>
          </Pressable>
          <View style={[styles.infoBox, { marginBottom: 12 }]}>
            <Ionicons name="information-circle-outline" size={18} color={COLORS.muted} />
            <Text style={[styles.small, styles.flex]}>{a("careerHint")}</Text>
          </View>
          {career === null ? (
            <ActivityIndicator color={COLORS.primary} style={{ marginTop: 20 }} />
          ) : (
            <CareerEditor value={career} onChange={(c) => (setCareer(c), setSaved(false))} staff={!picked.isPlayer && !!picked.puesto} />
          )}
          {!!err && <Text style={[styles.small, { color: COLORS.danger, marginTop: 10 }]}>{err}</Text>}
          {saved && (
            <Animated.View entering={FadeInDown} style={[styles.notice, { marginTop: 12 }]}>
              <Ionicons name="checkmark-circle" size={18} color="#166534" />
              <Text style={styles.noticeText}>{a("careerSaved")}</Text>
            </Animated.View>
          )}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Button title={a("saveCareer")} icon="checkmark" loading={saving} disabled={!career} onPress={save} style={styles.flex} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title={a("plusCareer")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.h1, { fontSize: 24, marginBottom: 6 }]}>{a("careerQ")}</Text>
        <Text style={[styles.small, { marginBottom: 14 }]}>{a("careerSearchHint")}</Text>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={COLORS.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder={a("searchUser")} placeholderTextColor={COLORS.subtle} autoFocus style={styles.searchInput} />
        </View>
        {hits === null && q.trim().length >= 2 && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 14 }} />}
        {hits && hits.length === 0 && <Text style={[styles.small, { marginTop: 14 }]}>{a("listEmpty")}</Text>}
        {hits && hits.length > 0 && (
          <View style={[styles.groupCard, { marginTop: 12 }]}>
            {hits.map((u, i) => (
              <PressableScale key={u.id} scaleTo={0.99} onPress={() => pick(u)} style={[styles.item, i < hits.length - 1 && styles.divider]}>
                <Avatar name={u.name} uri={u.imgUrl ?? undefined} size={38} />
                <View style={styles.flex}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {u.name}
                  </Text>
                  <Text style={styles.small} numberOfLines={1}>
                    {[u.position ? tc(u.position) : u.puesto ? tc(u.puesto) : "", u.club].filter(Boolean).join(" · ")}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
              </PressableScale>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  rowWrap: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  content: { padding: 16, paddingBottom: 40 },
  tabHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 8, paddingBottom: 6 },
  tabTitle: { fontSize: 30, fontWeight: "800", color: COLORS.ink, letterSpacing: -0.6 },
  publishBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 14, height: 36, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary },
  publishText: { fontSize: 14, fontWeight: "700", color: COLORS.white },
  hello: { flexDirection: "row", alignItems: "center", marginBottom: 14, marginTop: 4 },
  date: { fontSize: 13, color: COLORS.muted, textTransform: "capitalize" },
  h1: { fontSize: 28, fontWeight: "800", color: COLORS.ink, letterSpacing: -0.6 },
  bell: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  bellBadge: { position: "absolute", top: 4, right: 4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: COLORS.danger, alignItems: "center", justifyContent: "center" },
  bellBadgeText: { fontSize: 10, fontWeight: "800", color: COLORS.white },
  todayRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  todayTile: { flex: 1, minWidth: "22%", padding: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.brand },
  todayValue: { fontSize: 20, fontWeight: "800", color: COLORS.white },
  todayLabel: { fontSize: 11, color: "rgba(255,255,255,0.85)", marginTop: 2 },
  section: { fontSize: 13, fontWeight: "700", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 8, marginTop: 18 },
  card: { padding: 14, marginBottom: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  groupCard: { borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  item: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: COLORS.white },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  body: { fontSize: 15, color: COLORS.ink, lineHeight: 20 },
  small: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.muted, marginBottom: 6 },
  rowTitle: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  rowIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  count: { minWidth: 34, height: 28, borderRadius: 14, paddingHorizontal: 8, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  countUrgent: { backgroundColor: "#FEF3C7" },
  countText: { fontSize: 14, fontWeight: "800", color: COLORS.primaryDark },
  feedIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  time: { fontSize: 11, color: COLORS.subtle },
  newDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  infoBox: { flexDirection: "row", gap: 8, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  notice: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: "#DCFCE7" },
  noticeText: { flex: 1, fontSize: 14, color: "#166534" },
  segWrap: { paddingHorizontal: 16, paddingBottom: 4 },
  segment: { flexDirection: "row", padding: 4, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  segBtn: { flex: 1, height: 36, borderRadius: RADIUS.sm, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  segBtnOn: { backgroundColor: COLORS.white, ...SHADOW.card },
  segText: { fontSize: 13, fontWeight: "600", color: COLORS.muted },
  segTextOn: { color: COLORS.ink },
  logo: { width: 44, height: 44 },
  logoEmpty: { borderRadius: 12, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  whenPill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.pill, backgroundColor: COLORS.primarySoft },
  whenText: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark, textTransform: "capitalize" },
  pill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: RADIUS.pill },
  pillText: { fontSize: 11, fontWeight: "700" },
  filters: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  filter: { paddingHorizontal: 14, height: 36, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, justifyContent: "center" },
  filterOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterText: { fontSize: 13, fontWeight: "600", color: COLORS.muted },
  filterTextOn: { color: COLORS.white },
  banner: { position: "absolute", left: 12, right: 12, zIndex: 50 },
  bannerInner: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 16, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card, shadowOpacity: 0.18, elevation: 6 },
  bannerTitle: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 10 },
  grab: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: COLORS.divider, marginBottom: 12 },
  sheetTitle: { fontSize: 20, fontWeight: "700", color: COLORS.ink, marginBottom: 10, paddingHorizontal: 4 },
  plusRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 4 },
  plusIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  draftHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  input: { fontFamily: FONT.regular, minHeight: 48, paddingHorizontal: 14, fontSize: 15, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  searchBox: { height: 48, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 },
  searchInput: { flex: 1, minWidth: 0, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink, padding: 0 },
  footer: { flexDirection: "row", paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, backgroundColor: COLORS.white },
});
