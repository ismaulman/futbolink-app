import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  ScrollViewInstance,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown, FadeInUp, FadeOutLeft, FadeOutRight, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import Avatar from "../components/Avatar";
import ScreenHeader from "../components/ScreenHeader";
import { tc } from "../i18n";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

const useA = () => {
  const { t, i18n } = useTranslation();
  return { t, lang: i18n.language, a: (k: string, o?: Record<string, unknown>) => t(`adm.${k}`, o) };
};
const hoursSince = (iso?: string | null) => (iso ? Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 3_600_000)) : 0);

function Notice({ text }: { text: string }) {
  if (!text) return null;
  return (
    <Animated.View entering={FadeInDown} style={styles.notice}>
      <Ionicons name="checkmark-circle" size={18} color="#166534" />
      <Text style={styles.noticeText}>{text}</Text>
    </Animated.View>
  );
}
function useNotice() {
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(id);
  }, [notice]);
  return [notice, setNotice] as const;
}
function LoadError({ onRetry }: { onRetry: () => void }) {
  const { a } = useA();
  return (
    <View style={styles.center}>
      <Text style={styles.muted}>{a("loadError")}</Text>
      <Button title={a("retry")} variant="outline" size="md" onPress={onRetry} style={{ marginTop: 10 }} />
    </View>
  );
}
function Empty({ icon, text }: { icon: any; text: string }) {
  return (
    <Animated.View entering={FadeIn} style={[styles.card, styles.center, { paddingVertical: 28 }]}>
      <Ionicons name={icon} size={40} color={COLORS.primary} />
      <Text style={[styles.muted, { marginTop: 8 }]}>{text}</Text>
    </Animated.View>
  );
}

// ============================================================ Soporte
const STATUS_COLOR: Record<string, { bg: string; fg: string }> = {
  ESCALATED: { bg: "#FEF3C7", fg: "#92400E" },
  AI: { bg: COLORS.surface, fg: COLORS.muted },
  ANSWERED: { bg: "#DBEAFE", fg: "#1E40AF" },
  RESOLVED: { bg: "#DCFCE7", fg: "#166534" },
};

export function AdminSupport({ onOpenUser, onBack, onWizardChange }: { onOpenUser: (id: string) => void; onBack?: () => void; onWizardChange?: (b: boolean) => void }) {
  const { a, lang } = useA();
  const [tab, setTab] = useState<api.SupportStatus | null>("ESCALATED");
  const [rows, setRows] = useState<api.SupportCaseRow[] | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useNotice();

  const load = useCallback(async () => {
    try {
      setError(false);
      setRows(await api.fetchSupportCases(tab));
    } catch {
      setError(true);
    }
  }, [tab]);
  useEffect(() => {
    setRows(null);
    load();
  }, [load]);
  useEffect(() => {
    onWizardChange?.(!!openId);
  }, [openId]);

  if (openId)
    return (
      <SupportCase
        id={openId}
        onOpenUser={onOpenUser}
        onBack={(msg) => {
          setOpenId(null);
          if (msg) setNotice(msg);
          load();
        }}
      />
    );

  return (
    <View style={styles.screen}>
      <ScreenHeader title={a("support")} onBack={onBack} />
      <View style={styles.segmentWrap}>
        <View style={styles.segment}>
          {([
            ["ESCALATED", a("tabWaiting")],
            ["ANSWERED", a("tabAnswered")],
            [null, a("tabAll")],
          ] as const).map(([v, label]) => (
            <Pressable key={label} onPress={() => (haptic.select(), setTab(v))} style={[styles.segBtn, tab === v && styles.segBtnOn]}>
              <Text style={[styles.segText, tab === v && styles.segTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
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
        <Notice text={notice} />
        {rows === null && !error && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />}
        {error && <LoadError onRetry={load} />}
        {rows && rows.length === 0 && <Empty icon="chatbubbles-outline" text={a("supportEmpty")} />}
        {rows && rows.length > 0 && (
          <View style={styles.groupCard}>
            {rows.map((c, i) => {
              const sc = STATUS_COLOR[c.status] ?? STATUS_COLOR.AI;
              const h = c.status === "ESCALATED" ? hoursSince(c.escalatedAt || c.updatedAt) : 0;
              return (
                <Animated.View key={c.id} entering={FadeInDown.delay(Math.min(i, 8) * 35)}>
                  <PressableScale scaleTo={0.99} onPress={() => (haptic.tap(), setOpenId(c.id))} style={[styles.caseRow, i < rows.length - 1 && styles.divider]}>
                    <Avatar name={c.userName} uri={c.img ?? undefined} size={42} />
                    <View style={styles.flex}>
                      <View style={styles.rowBetween}>
                        <Text style={[styles.caseName, c.adminUnread && { fontWeight: "800" }]} numberOfLines={1}>
                          {c.userName}
                        </Text>
                        {c.adminUnread && <View style={styles.dot} />}
                      </View>
                      <Text style={styles.casePreview} numberOfLines={2}>
                        {c.lastUserMessage || c.summary || c.reason}
                      </Text>
                      <View style={[styles.rowWrap, { marginTop: 6 }]}>
                        <View style={[styles.pill, { backgroundColor: sc.bg }]}>
                          <Text style={[styles.pillText, { color: sc.fg }]}>{a(`st_${c.status}`)}</Text>
                        </View>
                        {h > 0 && <Text style={[styles.small, h >= 24 && { color: COLORS.danger, fontWeight: "700" }]}>{a("waiting", { h })}</Text>}
                        {!h && !!c.updatedAt && (
                          <Text style={styles.small}>{new Date(c.updatedAt).toLocaleDateString(lang, { day: "numeric", month: "short" })}</Text>
                        )}
                      </View>
                    </View>
                  </PressableScale>
                </Animated.View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function SupportCase({ id, onOpenUser, onBack }: { id: string; onOpenUser: (id: string) => void; onBack: (notice?: string) => void }) {
  const { a, t, lang } = useA();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<Awaited<ReturnType<typeof api.fetchSupportCase>> | null>(null);
  const [error, setError] = useState(false);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [err, setErr] = useState("");
  const scroll = useRef<ScrollViewInstance>(null);

  const load = useCallback(async () => {
    try {
      setError(false);
      setData(await api.fetchSupportCase(id));
    } catch {
      setError(true);
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  const send = async () => {
    if (!reply.trim()) return;
    setSending(true);
    setErr("");
    try {
      await api.replySupportCase(id, reply.trim());
      feedback.sent();
      setReply("");
      await load();
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      haptic.warning();
      setErr((e as Error)?.message || a("error"));
    } finally {
      setSending(false);
    }
  };
  const draft = async () => {
    if (!reply.trim()) return setErr(a("draftHint"));
    setDrafting(true);
    setErr("");
    try {
      const text = await api.draftSupportReply(id, reply.trim());
      if (text) (haptic.success(), setReply(text));
    } catch (e) {
      setErr((e as Error)?.message || a("error"));
    } finally {
      setDrafting(false);
    }
  };
  const resolve = async () => {
    try {
      await api.resolveSupportCase(id);
      feedback.success();
      onBack(a("resolved"));
    } catch {
      setErr(a("error"));
    }
  };

  const row = data?.row;
  return (
    <View style={styles.screen}>
      <ScreenHeader title={row?.userName || a("support")} onBack={() => onBack()} />
      {error && <LoadError onRetry={load} />}
      {!data && !error && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />}
      {data && (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={Platform.OS === "ios" ? 60 : 0}>
          <ScrollView ref={scroll} contentContainerStyle={styles.content} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
            <Pressable onPress={() => row?.userId && onOpenUser(row.userId)} style={[styles.card, styles.row]}>
              <Avatar name={row?.userName ?? ""} uri={row?.img ?? undefined} size={40} />
              <View style={styles.flex}>
                <Text style={styles.caseName}>{row?.userName}</Text>
                <Text style={styles.small} numberOfLines={1}>
                  {row?.email}
                </Text>
              </View>
              <Text style={styles.link}>{a("seeProfile")}</Text>
            </Pressable>
            {!!(row?.summary || row?.reason) && <Text style={[styles.small, { marginBottom: 10 }]}>{row?.summary || row?.reason}</Text>}
            {data.messages.map((m) => {
              const mine = m.role === "ADMIN";
              const ai = m.role === "AI";
              return (
                <Animated.View key={m.id} entering={FadeInUp.duration(200)} style={[styles.bubbleWrap, mine ? { alignItems: "flex-end" } : { alignItems: "flex-start" }]}>
                  {(ai || mine) && <Text style={styles.bubbleWho}>{ai ? a("coach") : a("team")}</Text>}
                  <View style={[styles.bubble, mine ? styles.bubbleMine : ai ? styles.bubbleAi : styles.bubbleUser]}>
                    {!!m.imageUrl && <Image source={{ uri: m.imageUrl }} style={styles.bubbleImg} resizeMode="cover" />}
                    <Text style={[styles.bubbleText, mine && { color: COLORS.white }]}>{m.body}</Text>
                  </View>
                  {!!m.createdAt && (
                    <Text style={styles.bubbleTime}>{new Date(m.createdAt).toLocaleString(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</Text>
                  )}
                </Animated.View>
              );
            })}
            {data.row.status !== "RESOLVED" && (
              <Button title={a("resolve")} icon="checkmark-done" variant="ghost" size="md" onPress={resolve} style={{ alignSelf: "center", marginTop: 6 }} />
            )}
          </ScrollView>
          <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            {!!err && <Text style={styles.err}>{err}</Text>}
            <TextInput
              value={reply}
              onChangeText={(v) => (setReply(v), setErr(""))}
              placeholder={a("replyPh")}
              placeholderTextColor={COLORS.subtle}
              multiline
              style={styles.composerInput}
            />
            <View style={styles.row}>
              <Button title={a("draftAi")} icon="sparkles-outline" variant="outline" size="md" loading={drafting} onPress={draft} style={styles.flex} />
              <Button title={a("send")} icon="paper-plane" size="md" disabled={!reply.trim()} loading={sending} onPress={send} style={styles.flex} />
            </View>
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

// ============================================================ Verificaciones
export function AdminVerifications({ onOpenUser, onBack }: { onOpenUser: (id: string) => void; onBack?: () => void }) {
  const { a, t, lang } = useA();
  const [all, setAll] = useState<api.VerificationFull[] | null>(null);
  const [tab, setTab] = useState<"PENDING" | "APPROVED" | "REJECTED">("PENDING");
  const rows = all
    ? all
        .filter((v) => v.status === tab)
        .sort((x, y) =>
          tab === "PENDING"
            ? Number(y.isPriority) - Number(x.isPriority) || x.createdAt.localeCompare(y.createdAt)
            : y.updatedAt.localeCompare(x.updatedAt),
        )
    : null;
  const count = (st: string) => all?.filter((v) => v.status === st).length ?? 0;
  const setRows = (fn: (cur: api.VerificationFull[] | null) => api.VerificationFull[] | null) => setAll(fn);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [exit, setExit] = useState<Record<string, "ok" | "no">>({});
  const [notice, setNotice] = useNotice();
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(false);
      setAll(await api.fetchAllVerifications());
    } catch {
      setError(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const act = async (v: api.VerificationFull, status: "APPROVED" | "REJECTED") => {
    if (status === "REJECTED" && !reason.trim()) return setNotice(a("rejectNeedReason"));
    setBusy(v.id);
    try {
      await api.processVerification(v.id, status, status === "REJECTED" ? reason.trim() : undefined);
      status === "APPROVED" ? feedback.success() : haptic.tap();
      setExit((e) => ({ ...e, [v.id]: status === "APPROVED" ? "ok" : "no" }));
      setRows((cur) => cur?.map((x) => (x.id === v.id ? { ...x, status, adminComments: status === "REJECTED" ? reason.trim() : x.adminComments, updatedAt: new Date().toISOString() } : x)) ?? cur);
      setRejecting(null);
      setReason("");
      setNotice(status === "APPROVED" ? a("verified") : a("rejected"));
    } catch {
      haptic.warning();
      setNotice(a("error"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title={a("verifs")} onBack={onBack} />
      <View style={styles.segmentWrap}>
        <View style={styles.segment}>
          {(["PENDING", "APPROVED", "REJECTED"] as const).map((st) => (
            <Pressable key={st} onPress={() => (haptic.select(), setTab(st))} style={[styles.segBtn, tab === st && styles.segBtnOn]}>
              <Text style={[styles.segText, tab === st && styles.segTextOn]} numberOfLines={1}>
                {a(`v_${st}`)} {all ? `· ${count(st)}` : ""}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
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
        <Notice text={notice} />
        {rows === null && !error && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />}
        {error && <LoadError onRetry={load} />}
        {rows && rows.length === 0 && <Empty icon="shield-checkmark-outline" text={tab === "PENDING" ? a("verifsEmpty") : a("listEmpty")} />}
        {rows?.map((v, n) => (
          <Animated.View
            key={v.id}
            entering={FadeInDown.delay(Math.min(n, 6) * 50)}
            exiting={exit[v.id] === "no" ? FadeOutLeft : FadeOutRight}
            layout={LinearTransition}
            style={[styles.card, busy === v.id && { opacity: 0.5 }]}
          >
            <Pressable onPress={() => onOpenUser(v.playerId)} style={styles.row}>
              <Avatar name={v.playerName} size={44} />
              <View style={styles.flex}>
                <Text style={styles.caseName}>{v.playerName}</Text>
                <Text style={styles.small} numberOfLines={1}>
                  {[v.puesto ? tc(v.puesto) : "", v.email].filter(Boolean).join(" · ")}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
            </Pressable>
            <View style={[styles.rowWrap, { marginTop: 10 }]}>
              {v.isPriority && (
                <View style={[styles.pill, { backgroundColor: "#FEF3C7" }]}>
                  <Ionicons name="flash" size={11} color="#92400E" />
                  <Text style={[styles.pillText, { color: "#92400E" }]}>{a("priority")}</Text>
                </View>
              )}
              {!!v.createdAt && <Text style={styles.small}>{new Date(v.createdAt).toLocaleDateString(lang, { day: "numeric", month: "short" })}</Text>}
            </View>
            {!!v.message && <Text style={styles.body}>{v.message}</Text>}
            {!!v.attachmentUrl && (
              <Pressable onPress={() => Linking.openURL(v.attachmentUrl).catch(() => undefined)} style={[styles.row, { marginTop: 10 }]}>
                <Ionicons name="document-attach-outline" size={18} color={COLORS.primaryDark} />
                <Text style={styles.link}>{a("seeDoc")}</Text>
              </Pressable>
            )}
            {rejecting === v.id && (
              <Animated.View entering={FadeIn} style={{ marginTop: 12 }}>
                <Text style={styles.label}>{a("rejectReason")}</Text>
                <TextInput value={reason} onChangeText={setReason} multiline placeholderTextColor={COLORS.subtle} style={styles.reasonInput} autoFocus />
              </Animated.View>
            )}
            {v.status !== "PENDING" && (
              <View style={[styles.processed, v.status === "APPROVED" ? { backgroundColor: "#DCFCE7" } : { backgroundColor: "#FEF2F2" }]}>
                <Ionicons name={v.status === "APPROVED" ? "checkmark-circle" : "close-circle"} size={16} color={v.status === "APPROVED" ? "#166534" : "#991B1B"} />
                <Text style={[styles.small, styles.flex, { color: COLORS.ink }]}>
                  {a(v.status === "APPROVED" ? "approvedOn" : "rejectedOn", { date: new Date(v.updatedAt).toLocaleDateString(lang, { day: "numeric", month: "short" }) })}
                  {v.adminName ? ` · ${v.adminName}` : ""}
                  {v.adminComments ? `\n“${v.adminComments}”` : ""}
                </Text>
              </View>
            )}
            {v.status === "PENDING" && (
            <View style={[styles.row, { marginTop: 14 }]}>
              {rejecting === v.id ? (
                <>
                  <Button title={t("common.cancel")} variant="ghost" size="md" onPress={() => (setRejecting(null), setReason(""))} style={styles.flex} />
                  <Button title={a("confirmRejectV")} size="md" variant="dark" disabled={!reason.trim()} loading={busy === v.id} onPress={() => act(v, "REJECTED")} style={styles.flex} />
                </>
              ) : (
                <>
                  <Button title={a("reject")} icon="close" variant="outline" size="md" onPress={() => (haptic.tap(), setRejecting(v.id), setReason(""))} style={styles.flex} />
                  <Button title={a("approve")} icon="checkmark" size="md" loading={busy === v.id} onPress={() => act(v, "APPROVED")} style={styles.flex} />
                </>
              )}
            </View>
            )}
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

// ============================================================ Métricas rápidas
export function AdminMetrics({ onBack }: { onBack?: () => void }) {
  const { a, lang } = useA();
  const [days, setDays] = useState<7 | 30 | 90>(7);
  const [g, setG] = useState<api.Growth | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(false);
      setG(await api.fetchGrowth(days));
    } catch {
      setError(true);
    }
  }, [days]);
  useEffect(() => {
    setG(null);
    load();
  }, [load]);

  const lastOf = (k: keyof NonNullable<api.Growth["series"]>) => {
    const s = g?.series?.[k]?.cur ?? [];
    return s.length ? s[s.length - 1].n : 0;
  };
  const money = (n: number) => `€${n.toLocaleString(lang, { maximumFractionDigits: 2 })}`;
  const today = g
    ? [
        { k: "m_registrations", v: String(lastOf("registrations")) },
        { k: "m_applications", v: String(lastOf("applications")) },
        { k: "m_offers", v: String(lastOf("offers")) },
        { k: "m_newPayers", v: String(lastOf("newPayers")) },
        { k: "m_revenue", v: money(lastOf("revenue")) },
      ]
    : [];
  const sum = (k: keyof NonNullable<api.Growth["series"]>) => (g?.series?.[k]?.cur ?? []).reduce((s, x) => s + (Number(x.n) || 0), 0);
  const sumPrev = (k: keyof NonNullable<api.Growth["series"]>) => (g?.series?.[k]?.prev ?? []).reduce((s, x) => s + (Number(x) || 0), 0);
  const period = g
    ? [
        { k: "m_registrations", cur: g.people.registrations.cur, prev: g.people.registrations.prev },
        { k: "m_applications", cur: g.marketplace.applications.cur, prev: g.marketplace.applications.prev },
        { k: "m_offers", cur: g.marketplace.offers.cur, prev: g.marketplace.offers.prev },
        { k: "m_proposals", cur: g.marketplace.proposals.cur, prev: g.marketplace.proposals.prev },
        { k: "m_signings", cur: g.marketplace.signings.cur, prev: g.marketplace.signings.prev },
        { k: "m_newPayers", cur: g.money.newPayers.cur, prev: g.money.newPayers.prev },
        ...(g.series ? [{ k: "m_revenue", cur: sum("revenue"), prev: sumPrev("revenue"), money: true }] : []),
      ]
    : [];

  return (
    <View style={styles.screen}>
      <ScreenHeader title={a("metrics")} onBack={onBack} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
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
        {g === null && !error && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />}
        {error && <LoadError onRetry={load} />}
        {g && (
          <Animated.View entering={FadeIn}>
            {g.series && (
              <>
                <Text style={styles.section}>{a("today2")}</Text>
                <View style={styles.todayGrid}>
                  {today.map((x, i) => (
                    <Animated.View key={x.k} entering={FadeInDown.delay(i * 40)} style={styles.todayTile}>
                      <Text style={styles.todayValue}>{x.v}</Text>
                      <Text style={styles.todayLabel} numberOfLines={2}>
                        {a(x.k)}
                      </Text>
                    </Animated.View>
                  ))}
                </View>
              </>
            )}

            <View style={[styles.segment, { marginTop: 18 }]}>
              {([7, 30, 90] as const).map((d) => (
                <Pressable key={d} onPress={() => (haptic.select(), setDays(d))} style={[styles.segBtn, days === d && styles.segBtnOn]}>
                  <Text style={[styles.segText, days === d && styles.segTextOn]}>{a("last", { n: d })}</Text>
                </Pressable>
              ))}
            </View>
            <View style={[styles.groupCard, { marginTop: 12 }]}>
              {period.map((x, i) => {
                const diff = x.prev ? Math.round(((x.cur - x.prev) / x.prev) * 100) : x.cur ? 100 : 0;
                const up = x.cur >= x.prev;
                return (
                  <View key={x.k} style={[styles.metricRow, i < period.length - 1 && styles.divider]}>
                    <Text style={[styles.body, styles.flex, { marginTop: 0 }]}>{a(x.k)}</Text>
                    <Text style={styles.metricValue}>{(x as any).money ? money(x.cur) : x.cur.toLocaleString(lang)}</Text>
                    <View style={[styles.delta, { backgroundColor: up ? "#DCFCE7" : "#FEE2E2" }]}>
                      <Ionicons name={up ? "arrow-up" : "arrow-down"} size={11} color={up ? "#166534" : "#991B1B"} />
                      <Text style={[styles.deltaText, { color: up ? "#166534" : "#991B1B" }]}>{Math.abs(diff)}%</Text>
                    </View>
                  </View>
                );
              })}
            </View>
            <Text style={[styles.small, { marginTop: 6, textAlign: "right" }]}>{a("vsPrev")}</Text>

            <View style={[styles.statsGrid, { marginTop: 16 }]}>
              {[
                { v: g.people.total, k: "totalUsers" },
                { v: g.people.active7, k: "active7" },
                { v: g.people.active30, k: "active30" },
                { v: g.money.paidNow, k: "paidNow" },
              ].map((x) => (
                <View key={x.k} style={styles.stat}>
                  <Text style={styles.statValue}>{x.v.toLocaleString(lang)}</Text>
                  <Text style={styles.statLabel}>{a(x.k)}</Text>
                </View>
              ))}
            </View>
            <View style={[styles.card, styles.row, { marginTop: 10 }]}>
              <Ionicons name="briefcase-outline" size={20} color={COLORS.primaryDark} />
              <Text style={[styles.body, styles.flex, { marginTop: 0 }]}>
                <Text style={{ fontWeight: "800" }}>{g.marketplace.open}</Text> {a("openOffers").toLowerCase()}
                {g.marketplace.openNoCandidates ? ` · ${g.marketplace.openNoCandidates} ${a("openNoCand")}` : ""}
              </Text>
            </View>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  center: { alignItems: "center", paddingTop: 20 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  rowWrap: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  rowBetween: { flexDirection: "row", alignItems: "center", gap: 8 },
  content: { padding: 16, paddingBottom: 40 },
  section: { fontSize: 13, fontWeight: "700", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 8 },
  muted: { fontSize: 14, color: COLORS.muted, textAlign: "center" },
  small: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  body: { fontSize: 14, color: COLORS.ink, lineHeight: 20, marginTop: 10 },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.muted, marginBottom: 6 },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  card: { padding: 14, marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  groupCard: { borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  notice: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: "#DCFCE7" },
  noticeText: { flex: 1, fontSize: 14, color: "#166534" },
  segmentWrap: { paddingHorizontal: 16, paddingTop: 10 },
  segment: { flexDirection: "row", padding: 4, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  segBtn: { flex: 1, height: 36, borderRadius: RADIUS.sm, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  segBtnOn: { backgroundColor: COLORS.white, ...SHADOW.card },
  segText: { fontSize: 13, fontWeight: "600", color: COLORS.muted },
  segTextOn: { color: COLORS.ink },
  caseRow: { flexDirection: "row", gap: 12, padding: 14, backgroundColor: COLORS.white },
  caseName: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.ink },
  casePreview: { fontSize: 13, color: COLORS.muted, marginTop: 2, lineHeight: 18 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: COLORS.primary },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 9, paddingVertical: 3, borderRadius: RADIUS.pill },
  pillText: { fontSize: 11, fontWeight: "700" },
  bubbleWrap: { marginBottom: 10 },
  bubbleWho: { fontSize: 11, fontWeight: "700", color: COLORS.muted, marginBottom: 3 },
  bubble: { maxWidth: "86%", paddingHorizontal: 13, paddingVertical: 9, borderRadius: 16 },
  bubbleUser: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, borderBottomLeftRadius: 4 },
  bubbleAi: { backgroundColor: COLORS.surface, borderBottomLeftRadius: 4 },
  bubbleMine: { backgroundColor: COLORS.primary, borderBottomRightRadius: 4 },
  bubbleText: { fontSize: 14, color: COLORS.ink, lineHeight: 20 },
  bubbleImg: { width: 200, height: 150, borderRadius: 10, marginBottom: 6 },
  bubbleTime: { fontSize: 10, color: COLORS.subtle, marginTop: 3 },
  composer: { paddingHorizontal: 12, paddingTop: 10, gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, backgroundColor: COLORS.white },
  composerInput: { fontFamily: FONT.regular, minHeight: 46, maxHeight: 140, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, fontSize: 15, color: COLORS.ink, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  err: { fontSize: 13, color: COLORS.danger },
  processed: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 12, padding: 10, borderRadius: RADIUS.sm },
  reasonInput: { fontFamily: FONT.regular, minHeight: 80, padding: 12, fontSize: 15, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, textAlignVertical: "top" },
  todayGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  todayTile: { width: "31%", flexGrow: 1, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.brand },
  todayValue: { fontSize: 24, fontWeight: "800", color: COLORS.white },
  todayLabel: { fontSize: 12, color: "rgba(255,255,255,0.85)", marginTop: 2 },
  metricRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
  metricValue: { fontSize: 16, fontWeight: "800", color: COLORS.ink },
  delta: { flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 7, paddingVertical: 3, borderRadius: RADIUS.pill, minWidth: 52, justifyContent: "center" },
  deltaText: { fontSize: 11, fontWeight: "700" },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stat: { width: "48%", flexGrow: 1, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  statValue: { fontSize: 22, fontWeight: "800", color: COLORS.ink },
  statLabel: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
});
