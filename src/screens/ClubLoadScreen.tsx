import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useEffect, useState } from "react";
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
import Animated, { FadeInDown, FadeOutLeft, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import Avatar from "../components/Avatar";
import Flag from "../components/Flag";
import ScreenHeader from "../components/ScreenHeader";
import { tc } from "../i18n";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

// Carga de clubes (PanelAdmin → Carga de clubes), en el celular:
// "Por jugador": quién espera que revisemos su trayectoria; se enlaza, se completa y se verifica.
// "Por club o liga": todos los clubes y ligas nuevos que escribieron los jugadores, para aprobar, unir o descartar.
// Mismas reglas y mismos pedidos al servidor que la web.

const TYPES = ["CLUB", "ACADEMY", "FORMATION_SCHOOL", "LEAGUE", "TOURNAMENT_ORGANIZER", "NATIONAL_TEAM", "FEDERATION"];
const NO_LEAGUE_TYPES = ["FEDERATION", "NATIONAL_TEAM", "TOURNAMENT_ORGANIZER"];
const DIVISIONS = [
  "Primera división",
  "Segunda división",
  "Tercera división",
  "Cuarta división",
  "Quinta división",
  "Sexta división",
  "Séptima división",
  "Octava división",
  "Novena división",
  "Décima división",
  "Undécima división",
  "Duodécima división",
  "Decimotercera división",
  "Decimocuarta división",
  "Decimoquinta división",
];
const CATEGORIES = ["Primera", "Reserva", "Juvenil"];
const TIERS = ["", "Profesional", "Semiprofesional", "Amateur"];

const useC = () => {
  const { t, i18n } = useTranslation();
  return { t, lang: i18n.language, c: (k: string, o?: Record<string, unknown>) => t(`cl.${k}`, o) };
};
const confirmAsk = (title: string, msg: string, ok: string, cancel: string, run: () => void) => {
  if (Platform.OS === "web") return globalThis.confirm?.(`${title}\n\n${msg}`) && run();
  Alert.alert(title, msg, [
    { text: cancel, style: "cancel" },
    { text: ok, style: "destructive", onPress: run },
  ]);
};

// ============================================================ pantalla principal
export default function ClubLoadScreen({ onOpenUser, onBack, onWizardChange }: { onOpenUser: (id: string) => void; onBack: () => void; onWizardChange?: (b: boolean) => void }) {
  const { c } = useC();
  const [tab, setTab] = useState<"players" | "pages">("players");
  const [player, setPlayer] = useState<api.QueuePlayer | null>(null);
  const [item, setItem] = useState<{ page: api.PendingPage; done: (id: string) => void } | null>(null);
  const [queueCount, setQueueCount] = useState<number | null>(null);
  const [pagesCount, setPagesCount] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    onWizardChange?.(!!item || !!player);
  }, [item, player]);
  useEffect(() => () => onWizardChange?.(false), []);

  if (item)
    return (
      <PageEditor
        page={item.page}
        onBack={() => setItem(null)}
        onDone={(id) => {
          item.done(id);
          setItem(null);
          setReloadKey((k) => k + 1);
        }}
      />
    );
  if (player)
    return (
      <PlayerLoad
        player={player}
        onBack={() => setPlayer(null)}
        onOpenUser={onOpenUser}
        onOpenPage={(page, done) => setItem({ page, done })}
        onVerified={() => {
          setPlayer(null);
          setReloadKey((k) => k + 1);
        }}
      />
    );

  return (
    <View style={styles.screen}>
      <ScreenHeader title={c("title")} onBack={onBack} />
      <View style={styles.segWrap}>
        <View style={styles.segment}>
          {(
            [
              ["players", c("byPlayer"), queueCount],
              ["pages", c("byPage"), pagesCount],
            ] as const
          ).map(([k, label, n]) => (
            <Pressable key={k} onPress={() => (haptic.select(), setTab(k))} style={[styles.segBtn, tab === k && styles.segBtnOn]}>
              <Text style={[styles.segText, tab === k && styles.segTextOn]} numberOfLines={1}>
                {label}
                {typeof n === "number" ? ` · ${n}` : ""}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      {tab === "players" ? (
        <QueueList key={`q${reloadKey}`} onOpen={setPlayer} onCount={setQueueCount} />
      ) : (
        <PagesList key={`p${reloadKey}`} onOpen={(page, done) => setItem({ page, done })} onCount={setPagesCount} />
      )}
    </View>
  );
}

// ============================================================ por jugador
function QueueList({ onOpen, onCount }: { onOpen: (p: api.QueuePlayer) => void; onCount: (n: number) => void }) {
  const { c, lang } = useC();
  const [rows, setRows] = useState<api.QueuePlayer[] | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addTo, setAddTo] = useState("");
  const [addMsg, setAddMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setError(false);
      const r = await api.fetchCareerQueue();
      setRows(r);
      onCount(r.length);
    } catch {
      setError(true);
      setRows((cur) => cur ?? []);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const add = async () => {
    if (!addTo.trim()) return;
    setAddMsg(null);
    try {
      await api.addToCareerQueue(addTo.trim());
      feedback.success();
      setAddTo("");
      setAddMsg({ ok: true, text: c("added") });
      load();
    } catch (e) {
      haptic.warning();
      setAddMsg({ ok: false, text: (e as Error)?.message || c("error") });
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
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
      <View style={[styles.rowBetween, { marginBottom: 10 }]}>
        <Text style={styles.small}>{c("queueHint")}</Text>
        <Pressable onPress={() => (haptic.tap(), setAdding(!adding))} hitSlop={8} style={styles.addBtn}>
          <Ionicons name={adding ? "close" : "person-add-outline"} size={16} color={COLORS.primaryDark} />
          <Text style={styles.link}>{adding ? c("cancel") : c("add")}</Text>
        </Pressable>
      </View>
      {adding && (
        <Animated.View entering={FadeInDown} style={[styles.card, { gap: 10 }]}>
          <Text style={styles.label}>{c("addLabel")}</Text>
          <TextInput
            value={addTo}
            onChangeText={setAddTo}
            placeholder={c("addPh")}
            placeholderTextColor={COLORS.subtle}
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
            onSubmitEditing={add}
          />
          <Button title={c("add")} icon="add" size="md" onPress={add} disabled={!addTo.trim()} />
          {!!addMsg && <Text style={[styles.small, { color: addMsg.ok ? "#166534" : COLORS.danger }]}>{addMsg.text}</Text>}
        </Animated.View>
      )}

      {rows === null && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />}
      {error && <Text style={styles.emptyText}>{c("loadError")}</Text>}
      {rows && rows.length === 0 && !error && (
        <View style={styles.empty}>
          <Ionicons name="checkmark-done-circle" size={44} color={COLORS.primary} />
          <Text style={styles.emptyTitle}>{c("queueEmpty")}</Text>
          <Text style={styles.emptyText}>{c("queueEmptyHint")}</Text>
        </View>
      )}
      {rows?.map((p, i) => {
        const missing = p.pendingPages + p.unlinked;
        const linked = p.entries.reduce((n, e) => n + (e.club?.state === "linked" ? 1 : 0) + (e.liga?.state === "linked" ? 1 : 0), 0);
        const parts = p.entries.reduce((n, e) => n + (e.club ? 1 : 0) + (e.liga ? 1 : 0), 0);
        return (
          <Animated.View key={p.id} entering={FadeInDown.delay(Math.min(i, 8) * 30)}>
            <PressableScale scaleTo={0.98} onPress={() => (haptic.tap(), onOpen(p))} style={styles.card}>
              <View style={styles.row}>
                <Avatar name={p.name} uri={p.photo ?? undefined} size={46} />
                <View style={styles.flex}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={styles.small} numberOfLines={1}>
                    {p.requested ? c("requestedOn", { date: new Date(p.requestedAt).toLocaleDateString(lang, { day: "numeric", month: "short" }) }) : c("paidNotRequested")}
                  </Text>
                </View>
                <View style={[styles.pill, { backgroundColor: p.source === "PRO" ? "#EDE9FE" : "#E0F2FE" }]}>
                  <Text style={[styles.pillText, { color: p.source === "PRO" ? "#5B21B6" : "#075985" }]}>{p.source === "PRO" ? c("srcPro") : "Career Verified"}</Text>
                </View>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${parts ? Math.round((linked / parts) * 100) : 0}%` }]} />
              </View>
              <View style={styles.rowBetween}>
                <Text style={styles.small}>{c("linkedOf", { n: linked, total: parts })}</Text>
                {missing > 0 ? (
                  <Text style={[styles.small, { color: "#B45309", fontWeight: "700" }]}>{c("missing", { n: missing })}</Text>
                ) : (
                  <Text style={[styles.small, { color: "#166534", fontWeight: "700" }]}>{c("readyToVerify")}</Text>
                )}
              </View>
            </PressableScale>
          </Animated.View>
        );
      })}
    </ScrollView>
  );
}

const STATE_UI: Record<string, { bg: string; fg: string; key: string }> = {
  linked: { bg: "#DCFCE7", fg: "#166534", key: "st_linked" },
  pending: { bg: "#FEF3C7", fg: "#92400E", key: "st_pending" },
  unlinked: { bg: "#FEE2E2", fg: "#991B1B", key: "st_unlinked" },
};
function PartRow({ label, part }: { label: string; part: api.QueuePart }) {
  const { c } = useC();
  if (!part) return null;
  const ui = STATE_UI[part.state];
  return (
    <View style={styles.partRow}>
      <Text style={styles.partLabel}>{label}</Text>
      <Text style={[styles.body, styles.flex]} numberOfLines={2}>
        {part.name}
      </Text>
      <View style={[styles.pill, { backgroundColor: ui.bg }]}>
        <Text style={[styles.pillText, { color: ui.fg }]}>{c(ui.key)}</Text>
      </View>
    </View>
  );
}

function PlayerLoad({
  player,
  onBack,
  onOpenUser,
  onOpenPage,
  onVerified,
}: {
  player: api.QueuePlayer;
  onBack: () => void;
  onOpenUser: (id: string) => void;
  onOpenPage: (p: api.PendingPage, done: (id: string) => void) => void;
  onVerified: () => void;
}) {
  const { c, t } = useC();
  const insets = useSafeAreaInsets();
  const [p, setP] = useState(player);
  const [pages, setPages] = useState<api.PendingPage[] | null>(null);
  const [busy, setBusy] = useState<"" | "process" | "verify">("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const reload = useCallback(async () => {
    const [q, pg] = await Promise.all([
      api.fetchCareerQueue().catch(() => null),
      api.fetchPendingPages({ userId: player.id, limit: 100 }).catch(() => null),
    ]);
    const me = q?.find((x) => x.id === player.id);
    if (me) setP(me);
    setPages(pg?.items ?? []);
  }, [player.id]);
  useEffect(() => {
    reload();
  }, [reload]);

  const process = async () => {
    setBusy("process");
    setMsg(null);
    try {
      const r = await api.processPlayerCareer(p.id);
      feedback.success();
      setMsg({ ok: true, text: c("processed", { linked: r.linked ?? 0, pending: r.pending ?? 0 }) });
      await reload();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error)?.message || c("error") });
    } finally {
      setBusy("");
    }
  };
  const missing = p.pendingPages + p.unlinked;
  const doVerify = async () => {
    setBusy("verify");
    setMsg(null);
    try {
      await api.verifyPlayerCareer(p.id);
      feedback.success();
      onVerified();
    } catch (e) {
      haptic.warning();
      setMsg({ ok: false, text: (e as Error)?.message || c("error") });
      setBusy("");
    }
  };
  const verify = () =>
    missing > 0 ? confirmAsk(c("verifyAnywayQ", { n: missing }), c("verifyAnywayHint"), c("verify"), t("common.cancel"), doVerify) : doVerify();

  return (
    <View style={styles.screen}>
      <ScreenHeader title={p.name} onBack={onBack} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 140 }]}>
        <Pressable onPress={() => onOpenUser(p.id)} style={[styles.card, styles.row]}>
          <Avatar name={p.name} uri={p.photo ?? undefined} size={52} />
          <View style={styles.flex}>
            <Text style={styles.rowTitle}>{p.name}</Text>
            <Text style={styles.small} numberOfLines={1}>
              {p.email}
            </Text>
          </View>
          <Text style={styles.link}>{c("seeProfile")}</Text>
        </Pressable>

        <Text style={styles.section}>{c("career")}</Text>
        <View style={styles.groupCard}>
          {p.entries.length === 0 && <Text style={[styles.small, { padding: 14 }]}>{c("noEntries")}</Text>}
          {p.entries.map((e, i) => (
            <View key={i} style={[styles.entry, i < p.entries.length - 1 && styles.divider]}>
              <PartRow label={c("club")} part={e.club} />
              <PartRow label={c("league")} part={e.liga} />
              <Text style={[styles.small, { marginLeft: 52 }]}>{[e.country ? tc(e.country) : "", [e.from, e.to].filter(Boolean).join(" – ")].filter(Boolean).join(" · ")}</Text>
            </View>
          ))}
        </View>

        {pages && pages.length > 0 && (
          <>
            <Text style={[styles.section, { color: "#B45309" }]}>{c("toLoad", { n: pages.length })}</Text>
            {pages.map((pg) => (
              <PageRow
                key={pg.id}
                page={pg}
                onPress={() =>
                  onOpenPage(pg, (id) => {
                    setPages((cur) => cur?.filter((x) => x.id !== id) ?? cur);
                    reload();
                  })
                }
              />
            ))}
          </>
        )}
        {pages === null && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 16 }} />}

        {!!msg && (
          <Animated.View entering={FadeInDown} style={[styles.notice, !msg.ok && styles.noticeErr]}>
            <Ionicons name={msg.ok ? "checkmark-circle" : "alert-circle"} size={18} color={msg.ok ? "#166534" : "#991B1B"} />
            <Text style={[styles.noticeText, !msg.ok && { color: "#991B1B" }]}>{msg.text}</Text>
          </Animated.View>
        )}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Button title={c("process")} icon="sync" variant="outline" size="md" loading={busy === "process"} disabled={!!busy} onPress={process} />
        <Button
          title={c("verify")}
          icon="shield-checkmark"
          variant={missing > 0 ? "dark" : "primary"}
          loading={busy === "verify"}
          disabled={!!busy}
          onPress={verify}
        />
        {missing > 0 && <Text style={[styles.small, { textAlign: "center" }]}>{c("missing", { n: missing })}</Text>}
      </View>
    </View>
  );
}

// ============================================================ por club o liga
const FILTERS = ["", "CLUB", "LEAGUE"];
function PagesList({ onOpen, onCount }: { onOpen: (p: api.PendingPage, done: (id: string) => void) => void; onCount: (n: number) => void }) {
  const { c } = useC();
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [qd, setQd] = useState("");
  const [rows, setRows] = useState<api.PendingPage[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setQd(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);
  const load = useCallback(
    async (pg = 1) => {
      try {
        setError(false);
        const r = await api.fetchPendingPages({ page: pg, limit: 30, type, q: qd });
        setRows((cur) => (pg === 1 ? r.items : [...(cur ?? []), ...r.items.filter((x) => !cur?.some((y) => y.id === x.id))]));
        setTotal(r.total);
        setPage(pg);
        if (!type && !qd) onCount(r.total);
      } catch {
        setError(true);
        setRows((cur) => cur ?? []);
      }
    },
    [type, qd],
  );
  useEffect(() => {
    setRows(null);
    load(1);
  }, [load]);
  const done = (id: string) => {
    setRows((cur) => cur?.filter((x) => x.id !== id) ?? cur);
    setTotal((n) => Math.max(0, n - 1));
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load(1);
            setRefreshing(false);
          }}
        />
      }
    >
      <View style={styles.searchBox}>
        <Ionicons name="search" size={17} color={COLORS.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder={c("searchPh")} placeholderTextColor={COLORS.subtle} style={styles.searchInput} />
      </View>
      <View style={[styles.row, { marginVertical: 12, gap: 8 }]}>
        {FILTERS.map((f) => {
          const on = type === f;
          return (
            <PressableScale key={f || "all"} scaleTo={0.95} onPress={() => (haptic.select(), setType(f))} style={[styles.filter, on && styles.filterOn]}>
              <Text style={[styles.filterText, on && styles.filterTextOn]}>{c(`f_${f || "ALL"}`)}</Text>
            </PressableScale>
          );
        })}
        <Text style={[styles.small, { marginLeft: "auto" }]}>{c("pendingCount", { n: total })}</Text>
      </View>
      {rows === null && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />}
      {error && <Text style={styles.emptyText}>{c("loadError")}</Text>}
      {rows && rows.length === 0 && !error && (
        <View style={styles.empty}>
          <Ionicons name="business-outline" size={40} color={COLORS.subtle} />
          <Text style={styles.emptyTitle}>{c("pagesEmpty")}</Text>
        </View>
      )}
      {rows?.map((p, i) => (
        <Animated.View key={p.id} entering={FadeInDown.delay(Math.min(i, 8) * 25)} exiting={FadeOutLeft} layout={LinearTransition}>
          <PageRow page={p} onPress={() => onOpen(p, done)} />
        </Animated.View>
      ))}
      {rows && rows.length < total && (
        <Button
          title={c("loadMore")}
          variant="soft"
          size="md"
          loading={more}
          onPress={async () => {
            setMore(true);
            await load(page + 1);
            setMore(false);
          }}
        />
      )}
    </ScrollView>
  );
}

function statusOf(p: api.PendingPage) {
  if (NO_LEAGUE_TYPES.includes(p.type)) return { ok: true, key: "ready" };
  if (p.type === "LEAGUE") return p.category && p.category !== "Primera" ? { ok: true, key: "ready" } : p.division ? { ok: true, key: "ready" } : { ok: false, key: "needDivision" };
  return p.leagueId ? { ok: true, key: "ready" } : { ok: false, key: "needLeague" };
}

function PageRow({ page, onPress }: { page: api.PendingPage; onPress: () => void }) {
  const { c } = useC();
  const st = statusOf(page);
  return (
    <PressableScale scaleTo={0.98} onPress={() => (haptic.tap(), onPress())} style={styles.card}>
      <View style={styles.row}>
        <View style={styles.logoBox}>
          {page.logoUrl ? <Image source={{ uri: page.logoUrl }} style={styles.logoImg} resizeMode="contain" /> : <Ionicons name={page.type === "LEAGUE" ? "trophy-outline" : "shield-outline"} size={22} color={COLORS.subtle} />}
        </View>
        <View style={styles.flex}>
          <Text style={styles.rowTitle} numberOfLines={2}>
            {page.name}
          </Text>
          <View style={[styles.row, { gap: 6, marginTop: 2 }]}>
            {!!page.country && <Flag country={page.country} size={12} />}
            <Text style={styles.small} numberOfLines={1}>
              {[c(`t_${page.type}`), page.country ? tc(page.country) : c("noCountry")].join(" · ")}
            </Text>
          </View>
        </View>
        <View style={{ alignItems: "flex-end", gap: 6 }}>
          <View style={[styles.pill, { backgroundColor: COLORS.primarySoft }]}>
            <Text style={[styles.pillText, { color: COLORS.primaryDark }]}>{c("players", { count: page.players })}</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />
        </View>
      </View>
      <View style={[styles.rowWrap, { marginTop: 10 }]}>
        <View style={[styles.pill, { backgroundColor: st.ok ? "#DCFCE7" : "#FEF3C7" }]}>
          <Text style={[styles.pillText, { color: st.ok ? "#166534" : "#92400E" }]}>{st.ok ? `✓ ${c(st.key)}` : c(st.key)}</Text>
        </View>
        {page.suggestions.length > 0 && (
          <View style={[styles.pill, { backgroundColor: "#FFF7ED" }]}>
            <Text style={[styles.pillText, { color: "#C2410C" }]}>{c("maybeSame", { n: page.suggestions.length })}</Text>
          </View>
        )}
      </View>
    </PressableScale>
  );
}

// ============================================================ completar y aprobar una
function PageEditor({ page, onBack, onDone }: { page: api.PendingPage; onBack: () => void; onDone: (id: string) => void }) {
  const { c, t } = useC();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(page.name);
  const [type, setType] = useState(page.type);
  const [logoUrl, setLogoUrl] = useState<string | null>(page.logoUrl);
  const [leagueId, setLeagueId] = useState<string | null>(page.leagueId);
  const [leagueName, setLeagueName] = useState<string | null>(page.leagueName);
  const [division, setDivision] = useState(page.division ?? "");
  const [category, setCategory] = useState(page.category ?? "Primera");
  const [tier, setTier] = useState(page.leagueTier ?? "");
  const [genre, setGenre] = useState<string | null>(page.genre ?? null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState<"" | "approve" | "merge" | "discard">("");
  const [err, setErr] = useState("");
  const [picker, setPicker] = useState<null | "league" | "merge">(null);
  const [divOpen, setDivOpen] = useState(false);
  const [researching, setResearching] = useState(false);
  const [research, setResearch] = useState<api.PageResearch | null>(null);

  const isLeague = type === "LEAGUE";
  const noLeague = NO_LEAGUE_TYPES.includes(type);
  const leagueReady = category !== "Primera" || !!division;
  const ready = noLeague || (isLeague ? leagueReady : !!leagueId);

  const pickLogo = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9, allowsEditing: true, aspect: [1, 1] });
    if (res.canceled || !res.assets?.[0]) return;
    setUploading(true);
    setErr("");
    try {
      setLogoUrl(await api.uploadImage(res.assets[0].uri));
      haptic.success();
    } catch {
      setErr(c("uploadError"));
    } finally {
      setUploading(false);
    }
  };
  const run = async (kind: "approve" | "merge" | "discard", fn: () => Promise<unknown>) => {
    setBusy(kind);
    setErr("");
    try {
      await fn();
      feedback.success();
      onDone(page.id);
    } catch (e) {
      haptic.warning();
      setErr((e as Error)?.message || c("error"));
      setBusy("");
    }
  };
  const approve = () =>
    run("approve", () =>
      api.approvePendingPage(page.id, {
        name,
        type,
        logoUrl,
        ...(isLeague
          ? {
              division: category === "Primera" ? division.trim() || null : null,
              category,
              leagueTier: category === "Primera" ? tier || null : null,
              ...(genre ? { genre } : {}),
            }
          : { leagueId: noLeague ? null : leagueId }),
      }),
    );
  const merge = (targetId: string, targetName: string) =>
    confirmAsk(c("mergeQ", { name: targetName }), c("mergeHint"), c("merge"), t("common.cancel"), () => run("merge", () => api.mergePendingPage(page.id, targetId)));
  const discard = () => confirmAsk(c("discardQ", { name: page.name }), c("discardHint"), c("discard"), t("common.cancel"), () => run("discard", () => api.discardPendingPage(page.id)));
  const runResearch = async () => {
    setResearching(true);
    setErr("");
    try {
      const d = await api.researchPendingPage(page.id);
      setResearch(d);
      if (d?.category) setCategory(d.category);
      if (d?.division) setDivision(d.division);
      if (d?.genre) setGenre(d.genre);
      haptic.success();
    } catch (e) {
      setErr((e as Error)?.message || c("error"));
    } finally {
      setResearching(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScreenHeader title={c(`t_${page.type}`)} onBack={onBack} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 30 }]} keyboardShouldPersistTaps="handled">
        {/* logo + nombre */}
        <View style={styles.hero}>
          <Pressable onPress={pickLogo} style={styles.bigLogo}>
            {uploading ? (
              <ActivityIndicator color={COLORS.primary} />
            ) : logoUrl ? (
              <Image source={{ uri: logoUrl }} style={styles.bigLogoImg} resizeMode="contain" />
            ) : (
              <>
                <Ionicons name="image-outline" size={26} color={COLORS.subtle} />
                <Text style={styles.tiny}>{c("addLogo")}</Text>
              </>
            )}
            {!!logoUrl && !uploading && (
              <View style={styles.logoEdit}>
                <Ionicons name="camera" size={13} color={COLORS.white} />
              </View>
            )}
          </Pressable>
          <View style={styles.flex}>
            <TextInput value={name} onChangeText={setName} style={styles.nameInput} multiline />
            <View style={[styles.row, { gap: 6, marginTop: 4 }]}>
              {!!page.country && <Flag country={page.country} size={13} />}
              <Text style={styles.small}>
                {page.country ? tc(page.country) : c("noCountry")} · {c("players", { count: page.players })}
              </Text>
            </View>
          </View>
        </View>

        {!!page.variants.length && (
          <Text style={[styles.small, { marginTop: 10 }]}>
            {c("theyWrote")} <Text style={{ color: COLORS.ink }}>{page.variants.join(" · ")}</Text>
          </Text>
        )}
        {!!page.autoNote && (
          <View style={[styles.aiBox, { marginTop: 10 }]}>
            <Text style={styles.aiText}>{page.autoNote}</Text>
          </View>
        )}

        {/* ¿es la misma? */}
        {page.suggestions.length > 0 && (
          <View style={styles.sameBox}>
            <Text style={styles.sameTitle}>{c("sameQ")}</Text>
            {page.suggestions.map((s) => (
              <PressableScale key={s.id} scaleTo={0.98} onPress={() => merge(s.id, s.name)} style={styles.sameRow}>
                <View style={styles.logoBoxSm}>{s.logoUrl ? <Image source={{ uri: s.logoUrl }} style={styles.logoImg} resizeMode="contain" /> : <Ionicons name="shield-outline" size={16} color={COLORS.subtle} />}</View>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {s.name}
                  </Text>
                  <Text style={styles.small}>
                    {s.score}% {c("similar")}
                    {s.pending ? ` · ${c("pendingToo")}` : ""}
                  </Text>
                </View>
                <View style={styles.mergeChip}>
                  <Ionicons name="git-merge-outline" size={14} color="#C2410C" />
                  <Text style={styles.mergeChipText}>{c("merge")}</Text>
                </View>
              </PressableScale>
            ))}
          </View>
        )}

        {/* tipo */}
        <Text style={styles.section}>{c("type")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -16, paddingHorizontal: 16 }}>
          {TYPES.map((tp) => {
            const on = type === tp;
            return (
              <PressableScale key={tp} scaleTo={0.95} onPress={() => (haptic.select(), setType(tp))} style={[styles.filter, on && styles.filterOn]}>
                <Text style={[styles.filterText, on && styles.filterTextOn]}>{c(`t_${tp}`)}</Text>
              </PressableScale>
            );
          })}
          <View style={{ width: 16 }} />
        </ScrollView>

        {/* liga / división */}
        {isLeague ? (
          <>
            <Text style={styles.section}>{c("category")}</Text>
            <View style={styles.segment}>
              {CATEGORIES.map((ct) => (
                <Pressable key={ct} onPress={() => (haptic.select(), setCategory(ct))} style={[styles.segBtn, category === ct && styles.segBtnOn]}>
                  <Text style={[styles.segText, category === ct && styles.segTextOn]}>{c(`cat_${ct}`)}</Text>
                </Pressable>
              ))}
            </View>
            {category === "Primera" ? (
              <>
                <Text style={styles.section}>{c("division")}</Text>
                <Pressable onPress={() => (haptic.tap(), setDivOpen(true))} style={[styles.selectRow, !division && styles.selectWarn]}>
                  <Text style={[styles.body, styles.flex, !division && { color: "#92400E" }]}>{division || c("pickDivision")}</Text>
                  <Ionicons name="chevron-down" size={18} color={COLORS.muted} />
                </Pressable>
                <Text style={styles.section}>{c("tier")}</Text>
                <View style={styles.rowWrap}>
                  {TIERS.map((tr) => {
                    const on = tier === tr;
                    return (
                      <PressableScale key={tr || "auto"} scaleTo={0.95} onPress={() => (haptic.select(), setTier(tr))} style={[styles.filter, on && styles.filterOn]}>
                        <Text style={[styles.filterText, on && styles.filterTextOn]}>{tr ? tc(tr) : c("tierAuto")}</Text>
                      </PressableScale>
                    );
                  })}
                </View>
              </>
            ) : (
              <Text style={[styles.small, { marginTop: 10 }]}>{page.parentName ? c("tierOfParent", { name: page.parentName }) : c("noParent")}</Text>
            )}
            {!!genre && (
              <View style={[styles.rowWrap, { marginTop: 10 }]}>
                <View style={[styles.pill, { backgroundColor: "#FCE7F3" }]}>
                  <Text style={[styles.pillText, { color: "#9D174D" }]}>{genre}</Text>
                </View>
              </View>
            )}

            {/* ayuda para saber la división */}
            <View style={[styles.rowWrap, { marginTop: 14 }]}>
              <Pressable
                onPress={() => Linking.openURL(`https://www.google.com/search?q=${encodeURIComponent(`${name} ${page.country ?? ""} liga fútbol división`)}`)}
                style={styles.helpBtn}
              >
                <Ionicons name="logo-google" size={14} color={COLORS.ink} />
                <Text style={styles.helpText}>{c("google")}</Text>
              </Pressable>
              {!research && (
                <Pressable onPress={runResearch} disabled={researching || !!busy} style={[styles.helpBtn, styles.aiBtn]}>
                  {researching ? <ActivityIndicator size="small" color="#5B21B6" /> : <Ionicons name="sparkles" size={14} color="#5B21B6" />}
                  <Text style={[styles.helpText, { color: "#5B21B6" }]}>{researching ? c("researching") : c("research")}</Text>
                </Pressable>
              )}
            </View>
            {research && (
              <Animated.View entering={FadeInDown} style={[styles.aiBox, { marginTop: 10 }]}>
                <Text style={[styles.aiText, { fontWeight: "700" }]}>
                  {research.category
                    ? c("suggestion", {
                        what:
                          research.category === "Primera"
                            ? (research.division ?? c("adultLeague"))
                            : research.category === "Juvenil"
                              ? c("cat_Juvenil")
                              : c("cat_Reserva"),
                      })
                    : c("noData")}{" "}
                  · {c(`conf_${research.confidence}`)}
                </Text>
                {!!research.summary && <Text style={[styles.aiText, { marginTop: 4 }]}>{research.summary}</Text>}
                {!!research.sourceUrl && (
                  <Text style={[styles.aiText, { marginTop: 4, textDecorationLine: "underline", fontWeight: "700" }]} onPress={() => Linking.openURL(research.sourceUrl!)}>
                    {c("source")}
                  </Text>
                )}
                <Text style={[styles.aiText, { marginTop: 4 }]}>{c("filledIn")}</Text>
              </Animated.View>
            )}
          </>
        ) : noLeague ? (
          <View style={[styles.infoBox, { marginTop: 14 }]}>
            <Ionicons name="information-circle-outline" size={18} color={COLORS.muted} />
            <Text style={[styles.small, styles.flex]}>{c("noLeagueHint", { type: c(`t_${type}`) })}</Text>
          </View>
        ) : (
          <>
            <Text style={styles.section}>{c("league")}</Text>
            <Pressable onPress={() => (haptic.tap(), setPicker("league"))} style={[styles.selectRow, !leagueId && styles.selectWarn]}>
              <Ionicons name="trophy-outline" size={18} color={leagueId ? COLORS.primaryDark : "#92400E"} />
              <View style={styles.flex}>
                <Text style={[styles.body, !leagueId && { color: "#92400E" }]} numberOfLines={2}>
                  {leagueName || c("pickLeague")}
                </Text>
                {!!leagueId && page.leagueAuto && leagueId === page.leagueId && <Text style={[styles.small, { color: "#0369A1" }]}>{c("leagueNewApart")}</Text>}
              </View>
              {leagueId ? (
                <Pressable onPress={() => (setLeagueId(null), setLeagueName(null))} hitSlop={8}>
                  <Ionicons name="close-circle" size={20} color={COLORS.subtle} />
                </Pressable>
              ) : (
                <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
              )}
            </Pressable>
          </>
        )}

        {!!err && <Text style={[styles.small, { color: COLORS.danger, marginTop: 14 }]}>{err}</Text>}

        <View style={[styles.rowWrap, { marginTop: 24, justifyContent: "center", gap: 22 }]}>
          <Pressable onPress={() => (haptic.tap(), setPicker("merge"))} disabled={!!busy} hitSlop={8} style={styles.row}>
            <Ionicons name="git-merge-outline" size={18} color={COLORS.ink} />
            <Text style={styles.link2}>{c("mergeOther")}</Text>
          </Pressable>
          <Pressable onPress={discard} disabled={!!busy} hitSlop={8} style={styles.row}>
            {busy === "discard" ? <ActivityIndicator size="small" color={COLORS.danger} /> : <Ionicons name="trash-outline" size={18} color={COLORS.danger} />}
            <Text style={[styles.link2, { color: COLORS.danger }]}>{c("discard")}</Text>
          </Pressable>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {!ready && <Text style={[styles.small, { textAlign: "center", color: "#92400E" }]}>{isLeague ? c("needDivision") : c("needLeague")}</Text>}
        <Button title={c("approve")} icon="checkmark" loading={busy === "approve"} disabled={!!busy || uploading || !name.trim()} onPress={approve} />
      </View>

      <SearchPicker
        visible={!!picker}
        title={picker === "merge" ? c("mergeTitle") : c("pickLeague")}
        type={picker === "league" ? "LEAGUE" : isLeague ? "LEAGUE" : "CLUB"}
        country={page.country}
        excludeId={page.id}
        onClose={() => setPicker(null)}
        onPick={(f) => {
          if (picker === "league") {
            haptic.select();
            setLeagueId(f.id);
            setLeagueName(f.name + (f.division ? ` · ${f.division}` : ""));
            setPicker(null);
          } else {
            setPicker(null);
            merge(f.id, f.name);
          }
        }}
      />

      <Modal visible={divOpen} transparent animationType="fade" onRequestClose={() => setDivOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setDivOpen(false)}>
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.grab} />
            <Text style={styles.sheetTitle}>{c("division")}</Text>
            <ScrollView style={{ maxHeight: 420 }}>
              {DIVISIONS.map((d) => (
                <Pressable key={d} onPress={() => (haptic.select(), setDivision(d), setDivOpen(false))} style={[styles.optRow, division === d && styles.optRowOn]}>
                  <Text style={[styles.body, division === d && { fontWeight: "700", color: COLORS.primaryDark }]}>{d}</Text>
                  {division === d && <Ionicons name="checkmark" size={18} color={COLORS.primaryDark} />}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function SearchPicker({
  visible,
  title,
  type,
  country,
  excludeId,
  onClose,
  onPick,
}: {
  visible: boolean;
  title: string;
  type: string;
  country: string | null;
  excludeId: string;
  onClose: () => void;
  onPick: (f: api.FoundPage) => void;
}) {
  const { c } = useC();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<api.FoundPage[] | null>(null);
  useEffect(() => {
    if (!visible) return setQ("");
  }, [visible]);
  useEffect(() => {
    if (q.trim().length < 2) return setFound(null);
    let alive = true;
    const id = setTimeout(() => {
      api
        .searchPagesForLoad(q.trim(), type, country)
        .then((r) => alive && setFound(r.filter((f) => f.id !== excludeId)))
        .catch(() => alive && setFound([]));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [q, type, country, excludeId]);
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.screen, { paddingBottom: insets.bottom }]}>
        <View style={styles.draftHead}>
          <Text style={styles.rowTitle}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={24} color={COLORS.ink} />
          </Pressable>
        </View>
        <View style={{ padding: 16 }}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={17} color={COLORS.muted} />
            <TextInput autoFocus value={q} onChangeText={setQ} placeholder={c("searchPh")} placeholderTextColor={COLORS.subtle} style={styles.searchInput} />
          </View>
          {!!country && <Text style={[styles.small, { marginTop: 8 }]}>{c("searchIn", { country: tc(country) })}</Text>}
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
          {found === null && q.trim().length >= 2 && <ActivityIndicator color={COLORS.primary} />}
          {found && found.length === 0 && <Text style={styles.emptyText}>{c("noResults")}</Text>}
          {found?.map((f) => (
            <PressableScale key={f.id} scaleTo={0.98} onPress={() => onPick(f)} style={[styles.item, styles.divider]}>
              <View style={styles.logoBoxSm}>{f.logoUrl ? <Image source={{ uri: f.logoUrl }} style={styles.logoImg} resizeMode="contain" /> : <Ionicons name="shield-outline" size={16} color={COLORS.subtle} />}</View>
              <View style={styles.flex}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {f.name}
                </Text>
                <Text style={styles.small} numberOfLines={1}>
                  {[c(`t_${f.type}`), f.country ? tc(f.country) : "", f.division ?? "", f.pending ? c("pendingToo") : ""].filter(Boolean).join(" · ")}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />
            </PressableScale>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  rowWrap: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  content: { padding: 16, paddingBottom: 40 },
  segWrap: { paddingHorizontal: 16, paddingTop: 8 },
  segment: { flexDirection: "row", padding: 4, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  segBtn: { flex: 1, height: 36, borderRadius: RADIUS.sm, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  segBtnOn: { backgroundColor: COLORS.white, ...SHADOW.card },
  segText: { fontSize: 13, fontWeight: "600", color: COLORS.muted },
  segTextOn: { color: COLORS.ink },
  card: { padding: 14, marginBottom: 10, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  groupCard: { borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  item: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  entry: { padding: 12, gap: 6 },
  partRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  partLabel: { width: 44, fontSize: 12, color: COLORS.subtle },
  body: { fontSize: 15, color: COLORS.ink, lineHeight: 20 },
  small: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  tiny: { fontSize: 10, color: COLORS.subtle, marginTop: 2 },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  link2: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.muted },
  rowTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  section: { fontSize: 13, fontWeight: "700", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 8, marginTop: 20 },
  pill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: RADIUS.pill },
  pillText: { fontSize: 11, fontWeight: "700" },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: COLORS.surface, marginTop: 12, marginBottom: 8, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  input: { fontFamily: FONT.regular, height: 46, paddingHorizontal: 14, fontSize: 15, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  empty: { alignItems: "center", gap: 6, paddingVertical: 40, paddingHorizontal: 20 },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: COLORS.ink, textAlign: "center" },
  emptyText: { fontSize: 14, color: COLORS.muted, textAlign: "center", marginTop: 10 },
  notice: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, marginTop: 14, borderRadius: RADIUS.md, backgroundColor: "#DCFCE7" },
  noticeErr: { backgroundColor: "#FEE2E2" },
  noticeText: { flex: 1, fontSize: 14, color: "#166534" },
  footer: { gap: 8, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, backgroundColor: COLORS.white },
  searchBox: { height: 46, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 },
  searchInput: { flex: 1, minWidth: 0, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink, padding: 0 },
  filter: { paddingHorizontal: 14, height: 36, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, justifyContent: "center" },
  filterOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterText: { fontSize: 13, fontWeight: "600", color: COLORS.muted },
  filterTextOn: { color: COLORS.white },
  logoBox: { width: 46, height: 46, borderRadius: 12, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  logoBoxSm: { width: 34, height: 34, borderRadius: 9, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  logoImg: { width: "85%", height: "85%" },
  hero: { flexDirection: "row", alignItems: "center", gap: 14 },
  bigLogo: { width: 84, height: 84, borderRadius: 20, borderWidth: 1.5, borderStyle: "dashed", borderColor: COLORS.border, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center" },
  bigLogoImg: { width: 70, height: 70 },
  logoEdit: { position: "absolute", right: -4, bottom: -4, width: 26, height: 26, borderRadius: 13, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: COLORS.white },
  nameInput: { fontFamily: FONT.regular, fontSize: 20, fontWeight: "800", color: COLORS.ink, paddingVertical: 4, borderBottomWidth: 1.5, borderBottomColor: COLORS.border },
  sameBox: { marginTop: 16, padding: 12, borderRadius: RADIUS.md, backgroundColor: "#FFF7ED", borderWidth: 1, borderColor: "#FED7AA" },
  sameTitle: { fontSize: 14, fontWeight: "800", color: "#C2410C", marginBottom: 6 },
  sameRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  mergeChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, height: 30, borderRadius: RADIUS.pill, backgroundColor: COLORS.white, borderWidth: 1, borderColor: "#FDBA74" },
  mergeChipText: { fontSize: 12, fontWeight: "800", color: "#C2410C" },
  selectRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 50, paddingHorizontal: 14, paddingVertical: 10, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  selectWarn: { borderColor: "#FBBF24", backgroundColor: "#FFFBEB" },
  helpBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, height: 36, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  aiBtn: { borderColor: "#C4B5FD", backgroundColor: "#F5F3FF" },
  helpText: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  aiBox: { padding: 12, borderRadius: RADIUS.md, backgroundColor: "#F5F3FF", borderWidth: 1, borderColor: "#DDD6FE" },
  aiText: { fontSize: 13, lineHeight: 18, color: "#4C1D95" },
  infoBox: { flexDirection: "row", gap: 8, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 10 },
  grab: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: COLORS.divider, marginBottom: 12 },
  sheetTitle: { fontSize: 20, fontWeight: "700", color: COLORS.ink, marginBottom: 8, paddingHorizontal: 4 },
  optRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 13, paddingHorizontal: 8, borderRadius: RADIUS.sm },
  optRowOn: { backgroundColor: COLORS.primarySoft },
  draftHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
});
