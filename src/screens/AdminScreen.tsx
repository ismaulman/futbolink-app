import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeOutLeft, FadeOutRight, LinearTransition } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import Avatar from "../components/Avatar";
import Flag from "../components/Flag";
import ScreenHeader from "../components/ScreenHeader";
import ScheduleSheet from "../components/ScheduleSheet";
import AdminRecruiterWizard from "./AdminRecruiterWizard";
import { AdminMetrics, AdminSupport, AdminVerifications } from "./AdminExtraScreens";
import { Offer } from "../data";
import { tc } from "../i18n";
import { COLORS, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

type Icon = ComponentProps<typeof Ionicons>["name"];
const WEB = "https://www.futbolink.net";
const ICON: Record<string, Icon> = {
  support: "chatbubbles-outline",
  unknown: "help-buoy-outline",
  offers: "briefcase-outline",
  verif: "shield-checkmark-outline",
  signings: "swap-horizontal-outline",
  communityReports: "flag-outline",
  communityRequests: "people-outline",
  pages: "business-outline",
  claims: "hand-left-outline",
  overdue: "alarm-outline",
  today: "today-outline",
};

type View_ = "home" | "offers" | "tasks" | "newRec" | "support" | "verifs" | "metrics";

type Props = {
  onOpenOffer: (o: Offer) => void;
  onOpenUser: (id: string) => void;
  onBack: () => void;
  onWizardChange?: (open: boolean) => void;
};

// Lo del panel de admin y del CRM que sirve tener en el celular: los pendientes del día (los mismos
// de la campanita de la web), aprobar o rechazar ofertas y las tareas de hoy del CRM. El resto, en la web.
export default function AdminScreen({ onOpenOffer, onOpenUser, onBack, onWizardChange }: Props) {
  const { t } = useTranslation();
  const a = (k: string, o?: Record<string, unknown>) => t(`adm.${k}`, o);
  const [view, setView] = useState<View_>("home");
  const [attention, setAttention] = useState<Awaited<ReturnType<typeof api.fetchAttention>> | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(false);
      setAttention(await api.fetchAttention());
    } catch {
      setError(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const wizardOpen = view !== "home";
  useEffect(() => {
    onWizardChange?.(wizardOpen);
  }, [wizardOpen]);
  useEffect(() => () => onWizardChange?.(false), []);

  if (view === "newRec") return <AdminRecruiterWizard onClose={() => setView("home")} />;
  if (view === "support") return <AdminSupport onOpenUser={onOpenUser} onBack={() => (setView("home"), load())} />;
  if (view === "verifs") return <AdminVerifications onOpenUser={onOpenUser} onBack={() => (setView("home"), load())} />;
  if (view === "metrics") return <AdminMetrics onBack={() => setView("home")} />;
  if (view === "offers") return <PendingOffers onOpenOffer={onOpenOffer} onOpenUser={onOpenUser} onBack={() => (setView("home"), load())} />;
  if (view === "tasks") return <TodayTasks onBack={() => (setView("home"), load())} />;

  const open = (i: api.AttentionItem) => {
    haptic.tap();
    if (i.key === "offers") return setView("offers");
    if (i.key === "today" || i.key === "overdue") return setView("tasks");
    if (i.key === "support") return setView("support");
    if (i.key === "verif") return setView("verifs");
    const url = i.panel === "crm" ? `${WEB}${(i as any).href ?? "/admin/crm"}` : `${WEB}/PanelAdmin#${i.section}`;
    Linking.openURL(url).catch(() => undefined);
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title={a("title")} onBack={onBack} />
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
        {/* accesos fijos */}
        <View style={styles.quick}>
          <QuickTile icon="briefcase" label={a("offersTitle")} count={countOf(attention, "offers")} onPress={() => (haptic.tap(), setView("offers"))} />
          <QuickTile
            icon="checkbox"
            label={a("tasksTitle")}
            count={countOf(attention, "today") + countOf(attention, "overdue")}
            alert={countOf(attention, "overdue") > 0}
            onPress={() => (haptic.tap(), setView("tasks"))}
          />
        </View>
        <PressableScale onPress={() => (haptic.tap(), setView("newRec"))} scaleTo={0.98} style={[styles.card, styles.row, { marginTop: -6, marginBottom: 18 }]}>
          <View style={styles.recIcon}>
            <Ionicons name="person-add" size={20} color={COLORS.primaryDark} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.recTitle}>{a("newRec")}</Text>
            <Text style={styles.small}>{a("newRecSub")}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
        </PressableScale>

        <View style={[styles.groupCard, { marginBottom: 18 }]}>
          {[
            { v: "support" as View_, icon: "chatbubbles-outline" as Icon, title: a("support"), sub: a("supportSub"), n: countOf(attention, "support") },
            { v: "verifs" as View_, icon: "shield-checkmark-outline" as Icon, title: a("verifs"), sub: a("verifsSub"), n: countOf(attention, "verif") },
            { v: "metrics" as View_, icon: "stats-chart-outline" as Icon, title: a("metrics"), sub: a("metricsSub"), n: 0 },
          ].map((x, i) => (
            <PressableScale key={x.v} scaleTo={0.99} onPress={() => (haptic.tap(), setView(x.v))} style={[styles.item, i < 2 && styles.divider]}>
              <View style={styles.itemIcon}>
                <Ionicons name={x.icon} size={18} color={COLORS.primaryDark} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.recTitle}>{x.title}</Text>
                <Text style={styles.small}>{x.sub}</Text>
              </View>
              {x.n > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{x.n}</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
            </PressableScale>
          ))}
        </View>

        <Text style={styles.section}>{a("pending")}</Text>
        {attention === null && !error && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 20 }} />}
        {error && (
          <View style={styles.center}>
            <Text style={styles.muted}>{a("loadError")}</Text>
            <Button title={a("retry")} variant="outline" size="md" onPress={load} style={{ marginTop: 10 }} />
          </View>
        )}
        {attention && attention.items.length === 0 && (
          <Animated.View entering={FadeIn} style={[styles.card, styles.row]}>
            <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />
            <Text style={[styles.body, styles.flex]}>{a("allClear")}</Text>
          </Animated.View>
        )}
        {attention && attention.items.length > 0 && (
          <View style={styles.groupCard}>
            {attention.items.map((i, n) => {
              const inApp = ["offers", "today", "overdue", "support", "verif"].includes(i.key);
              return (
                <Animated.View key={i.key} entering={FadeInDown.delay(n * 40)}>
                  <PressableScale scaleTo={0.99} onPress={() => open(i)} style={[styles.item, n < attention.items.length - 1 && styles.divider]}>
                    <View style={[styles.itemIcon, i.tone === "urgent" && styles.itemIconUrgent]}>
                      <Ionicons name={ICON[i.key] ?? "ellipse-outline"} size={18} color={i.tone === "urgent" ? "#B45309" : COLORS.primaryDark} />
                    </View>
                    <Text style={[styles.body, styles.flex]}>
                      <Text style={styles.count}>{i.count}</Text> {i.label}
                    </Text>
                    <Ionicons name={inApp ? "chevron-forward" : "open-outline"} size={18} color={COLORS.subtle} />
                  </PressableScale>
                </Animated.View>
              );
            })}
          </View>
        )}

        <Pressable onPress={() => Linking.openURL(`${WEB}/PanelAdmin`).catch(() => undefined)} style={[styles.card, styles.row, { marginTop: 18 }]}>
          <Ionicons name="desktop-outline" size={22} color={COLORS.muted} />
          <View style={styles.flex}>
            <Text style={styles.link}>{a("openWeb")}</Text>
            <Text style={styles.small}>{a("webHint")}</Text>
          </View>
          <Ionicons name="open-outline" size={18} color={COLORS.subtle} />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const countOf = (att: { items: api.AttentionItem[] } | null, key: string) => att?.items.find((i) => i.key === key)?.count ?? 0;

function QuickTile({ icon, label, count, alert, onPress }: { icon: Icon; label: string; count: number; alert?: boolean; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.97} style={styles.tile}>
      <View style={styles.tileTop}>
        <View style={styles.tileIcon}>
          <Ionicons name={icon} size={20} color={COLORS.white} />
        </View>
        {count > 0 && (
          <View style={[styles.badge, alert && { backgroundColor: COLORS.danger }]}>
            <Text style={styles.badgeText}>{count}</Text>
          </View>
        )}
      </View>
      <Text style={styles.tileLabel} numberOfLines={2}>
        {label}
      </Text>
    </PressableScale>
  );
}

// ============================================================ ofertas por aprobar
export function PendingOffers({ onOpenOffer, onOpenUser, onBack, onChanged, embedded }: { onOpenOffer: (o: Offer) => void; onOpenUser: (id: string) => void; onBack?: () => void; onChanged?: () => void; embedded?: boolean }) {
  const { t, i18n } = useTranslation();
  const a = (k: string, o?: Record<string, unknown>) => t(`adm.${k}`, o);
  const [jobs, setJobs] = useState<api.PendingJob[] | null>(null);
  const [error, setError] = useState(false);
  const [tiers, setTiers] = useState<Record<string, "BASIC" | "PREMIUM">>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [exitDir, setExitDir] = useState<Record<string, "approve" | "reject">>({});
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(false);
      setJobs(await api.fetchPendingJobs(t("api.salaryOpen")));
    } catch {
      setError(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(id);
  }, [notice]);

  const [scheduling, setScheduling] = useState<api.PendingJob | null>(null);
  const [schedErr, setSchedErr] = useState("");
  const schedule = async (iso: string) => {
    if (!scheduling) return;
    const j = scheduling;
    setBusy(j.offer.id);
    setSchedErr("");
    try {
      await api.scheduleJob(j.offer.id, iso, tiers[j.offer.id] ?? j.tier);
      feedback.success();
      setExitDir((d) => ({ ...d, [j.offer.id]: "approve" }));
      setJobs((cur) => cur?.filter((x) => x.offer.id !== j.offer.id) ?? cur);
      setScheduling(null);
      setNotice(a("scheduledFor", { when: new Date(iso).toLocaleString(i18n.language, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) }));
      onChanged?.();
    } catch (e) {
      haptic.warning();
      setSchedErr((e as Error)?.message || a("error"));
    } finally {
      setBusy(null);
    }
  };

  const act = async (j: api.PendingJob, kind: "approve" | "reject") => {
    setBusy(j.offer.id);
    try {
      if (kind === "approve") await api.approveJob(j.offer.id, tiers[j.offer.id] ?? j.tier);
      else await api.rejectJob(j.offer.id);
      kind === "approve" ? feedback.success() : haptic.tap();
      setExitDir((d) => ({ ...d, [j.offer.id]: kind }));
      setJobs((cur) => cur?.filter((x) => x.offer.id !== j.offer.id) ?? cur);
      setNotice(kind === "approve" ? a("approved") : a("rejected"));
      onChanged?.();
    } catch {
      haptic.warning();
      setNotice(a("error"));
    } finally {
      setBusy(null);
    }
  };
  const reject = (j: api.PendingJob) => {
    if (Platform.OS === "web") {
      if (globalThis.confirm?.(a("confirmReject"))) act(j, "reject");
      return;
    }
    Alert.alert(a("confirmReject"), undefined, [
      { text: t("common.cancel"), style: "cancel" },
      { text: a("reject"), style: "destructive", onPress: () => act(j, "reject") },
    ]);
  };

  return (
    <View style={styles.screen}>
      {!embedded && <ScreenHeader title={a("offersTitle")} onBack={onBack} />}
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
        {!!notice && (
          <Animated.View entering={FadeInDown} style={styles.notice}>
            <Ionicons name="checkmark-circle" size={18} color="#166534" />
            <Text style={styles.noticeText}>{notice}</Text>
          </Animated.View>
        )}
        {jobs === null && !error && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />}
        {error && (
          <View style={styles.center}>
            <Text style={styles.muted}>{a("loadError")}</Text>
            <Button title={a("retry")} variant="outline" size="md" onPress={load} style={{ marginTop: 10 }} />
          </View>
        )}
        {jobs && jobs.length === 0 && (
          <Animated.View entering={FadeIn} style={[styles.card, styles.center, { paddingVertical: 28 }]}>
            <Ionicons name="checkmark-done-circle" size={40} color={COLORS.primary} />
            <Text style={[styles.muted, { marginTop: 8 }]}>{a("offersEmpty")}</Text>
          </Animated.View>
        )}
        {jobs?.map((j, n) => {
          const o = j.offer;
          const tier = tiers[o.id] ?? j.tier;
          const dir = exitDir[o.id];
          return (
            <Animated.View
              key={o.id}
              entering={FadeInDown.delay(Math.min(n, 6) * 50)}
              exiting={dir === "reject" ? FadeOutLeft : FadeOutRight}
              layout={LinearTransition}
              style={[styles.card, busy === o.id && { opacity: 0.5 }]}
            >
              <Pressable onPress={() => onOpenOffer(o)} style={styles.offerTop}>
                {o.logo ? <Image source={{ uri: o.logo }} style={styles.logo} resizeMode="contain" /> : <View style={[styles.logo, styles.logoEmpty]}><Ionicons name="briefcase-outline" size={22} color={COLORS.subtle} /></View>}
                <View style={styles.flex}>
                  <Text style={styles.offerTitle} numberOfLines={2}>
                    {o.title}
                  </Text>
                  <View style={styles.metaRow}>
                    {!!o.country && <Flag country={o.country} size={13} />}
                    <Text style={styles.small} numberOfLines={1}>
                      {[o.region, o.league || o.club].filter(Boolean).join(" · ")}
                    </Text>
                  </View>
                </View>
              </Pressable>
              <View style={styles.tags}>
                {o.positions.slice(0, 3).map((p) => (
                  <View key={p} style={styles.tag}>
                    <Text style={styles.tagText}>{tc(p)}</Text>
                  </View>
                ))}
                {!!o.salary && (
                  <View style={styles.tag}>
                    <Text style={styles.tagText}>{o.salary}</Text>
                  </View>
                )}
                {(o.minAge || o.maxAge) && (
                  <View style={styles.tag}>
                    <Text style={styles.tagText}>{[o.minAge, o.maxAge].filter(Boolean).join("–")}</Text>
                  </View>
                )}
              </View>
              {!!o.description && (
                <Text style={styles.desc} numberOfLines={4}>
                  {o.description}
                </Text>
              )}
              <Pressable onPress={() => onOpenOffer(o)} hitSlop={6}>
                <Text style={[styles.link, { marginTop: 6 }]}>{a("seeOffer")} →</Text>
              </Pressable>

              {j.recruiter && (
                <View style={styles.recruiter}>
                  <Pressable onPress={() => j.recruiter?.id && onOpenUser(j.recruiter.id)} style={[styles.row, styles.flex]}>
                    <Avatar name={j.recruiter.name || "?"} uri={j.recruiter.img ?? undefined} size={34} />
                    <View style={styles.flex}>
                      <Text style={styles.small}>{a("by")}</Text>
                      <Text style={styles.recName} numberOfLines={1}>
                        {j.recruiter.name || "—"}
                      </Text>
                    </View>
                  </Pressable>
                  {!!j.recruiter.phone && (
                    <PressableScale onPress={() => Linking.openURL(`tel:${j.recruiter!.phone}`).catch(() => undefined)} style={styles.contactBtn}>
                      <Ionicons name="call-outline" size={17} color={COLORS.primaryDark} />
                    </PressableScale>
                  )}
                  {!!j.recruiter.email && (
                    <PressableScale onPress={() => Linking.openURL(`mailto:${j.recruiter!.email}`).catch(() => undefined)} style={styles.contactBtn}>
                      <Ionicons name="mail-outline" size={17} color={COLORS.primaryDark} />
                    </PressableScale>
                  )}
                </View>
              )}
              {!!j.createdAt && (
                <Text style={[styles.small, { marginTop: 8 }]}>{new Date(j.createdAt).toLocaleString(i18n.language, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</Text>
              )}

              <View style={styles.segment}>
                {(["BASIC", "PREMIUM"] as const).map((x) => (
                  <Pressable key={x} onPress={() => (haptic.select(), setTiers((cur) => ({ ...cur, [o.id]: x })))} style={[styles.segBtn, tier === x && styles.segBtnOn]}>
                    {x === "PREMIUM" && <Ionicons name="star" size={13} color={tier === x ? "#F59E0B" : COLORS.subtle} />}
                    <Text style={[styles.segText, tier === x && styles.segTextOn]}>{a(x === "BASIC" ? "basic" : "premium")}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={[styles.small, { textAlign: "center", marginTop: 4 }]}>{a("tierHint")}</Text>
              <View style={styles.actions}>
                <Button title={a("reject")} icon="close" variant="outline" size="md" disabled={busy === o.id} onPress={() => reject(j)} style={styles.flex} />
                <Button title={a("schedule")} icon="time-outline" variant="soft" size="md" disabled={busy === o.id} onPress={() => (haptic.tap(), setSchedErr(""), setScheduling(j))} style={styles.flex} />
              </View>
              <Button title={a("approveNow")} icon="checkmark" size="md" loading={busy === o.id} onPress={() => act(j, "approve")} style={{ marginTop: 8 }} />
            </Animated.View>
          );
        })}
      </ScrollView>
      <ScheduleSheet
        visible={!!scheduling}
        title={scheduling?.offer.title ?? ""}
        busy={!!scheduling && busy === scheduling.offer.id}
        error={schedErr}
        onClose={() => setScheduling(null)}
        onConfirm={schedule}
      />
    </View>
  );
}

// ============================================================ tareas de hoy del CRM
export function TodayTasks({ onBack }: { onBack?: () => void }) {
  const { t, i18n } = useTranslation();
  const a = (k: string, o?: Record<string, unknown>) => t(`adm.${k}`, o);
  const [data, setData] = useState<{ today: string; tasks: api.CrmTask[] } | null>(null);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(false);
      setData(await api.fetchCrmToday());
    } catch {
      setError(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 2500);
    return () => clearTimeout(id);
  }, [notice]);

  const patchLocal = (id: string, p: Partial<api.CrmTask>) =>
    setData((d) => (d ? { ...d, tasks: d.tasks.map((x) => (x.id === id ? { ...x, ...p } : x)) } : d));

  const toggle = async (task: api.CrmTask) => {
    task.done ? haptic.tap() : feedback.success();
    patchLocal(task.id, { done: !task.done });
    try {
      await api.updateCrmTask(task.id, { done: !task.done });
    } catch {
      patchLocal(task.id, { done: task.done });
      setNotice(a("error"));
    }
  };
  const tomorrow = async (task: api.CrmTask) => {
    if (!data) return;
    const d = new Date(`${data.today}T12:00:00`);
    d.setDate(d.getDate() + 1);
    const iso = d.toISOString().slice(0, 10);
    haptic.tap();
    setData((cur) => (cur ? { ...cur, tasks: cur.tasks.filter((x) => x.id !== task.id) } : cur));
    try {
      await api.updateCrmTask(task.id, { dueDate: iso });
      setNotice(a("movedTomorrow"));
    } catch {
      setNotice(a("error"));
      load();
    }
  };

  const today = data?.today ?? "";
  const overdue = (data?.tasks ?? []).filter((x) => !x.done && x.dueDate && x.dueDate < today);
  const todays = (data?.tasks ?? []).filter((x) => !x.done && x.dueDate === today);
  const done = (data?.tasks ?? []).filter((x) => x.done);
  const groups = [
    { key: "overdue", title: a("overdue"), list: overdue, danger: true },
    { key: "today", title: a("today"), list: todays, danger: false },
    { key: "done", title: a("doneToday"), list: done, danger: false },
  ].filter((g) => g.list.length);

  return (
    <View style={styles.screen}>
      <ScreenHeader title={a("tasksTitle")} onBack={onBack} />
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
        {!!notice && (
          <Animated.View entering={FadeInDown} style={styles.notice}>
            <Ionicons name="information-circle" size={18} color="#166534" />
            <Text style={styles.noticeText}>{notice}</Text>
          </Animated.View>
        )}
        {data === null && !error && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />}
        {error && (
          <View style={styles.center}>
            <Text style={styles.muted}>{a("loadError")}</Text>
            <Button title={a("retry")} variant="outline" size="md" onPress={load} style={{ marginTop: 10 }} />
          </View>
        )}
        {data && groups.length === 0 && (
          <Animated.View entering={FadeIn} style={[styles.card, styles.center, { paddingVertical: 28 }]}>
            <Ionicons name="sunny-outline" size={40} color={COLORS.primary} />
            <Text style={[styles.muted, { marginTop: 8 }]}>{a("tasksEmpty")}</Text>
          </Animated.View>
        )}
        {groups.map((g) => (
          <View key={g.key} style={{ marginBottom: 16 }}>
            <Text style={[styles.section, g.danger && { color: COLORS.danger }]}>
              {g.title} · {g.list.length}
            </Text>
            <View style={styles.groupCard}>
              {g.list.map((task, n) => (
                <Animated.View key={task.id} layout={LinearTransition} exiting={FadeOutRight} style={[styles.task, n < g.list.length - 1 && styles.divider]}>
                  <Pressable onPress={() => toggle(task)} hitSlop={8}>
                    <Ionicons name={task.done ? "checkmark-circle" : "ellipse-outline"} size={26} color={task.done ? COLORS.primary : COLORS.subtle} />
                  </Pressable>
                  <View style={styles.flex}>
                    <View style={styles.row}>
                      {task.priority === "HIGH" && <View style={styles.prio} />}
                      <Text style={[styles.taskTitle, task.done && styles.taskDone]}>{task.title}</Text>
                    </View>
                    {(task.pageName || task.recruiterName || task.dueTime || (g.danger && task.dueDate)) && (
                      <Text style={styles.small} numberOfLines={1}>
                        {[g.danger && task.dueDate ? new Date(`${task.dueDate}T12:00:00`).toLocaleDateString(i18n.language, { day: "numeric", month: "short" }) : "", task.dueTime?.slice(0, 5), task.recruiterName || task.pageName].filter(Boolean).join(" · ")}
                      </Text>
                    )}
                    {!!task.notes && (
                      <Text style={[styles.small, { marginTop: 2 }]} numberOfLines={2}>
                        {task.notes}
                      </Text>
                    )}
                    {!task.done && (
                      <Pressable onPress={() => tomorrow(task)} hitSlop={6} style={{ marginTop: 6 }}>
                        <Text style={styles.linkSm}>{a("tomorrow")} →</Text>
                      </Pressable>
                    )}
                  </View>
                </Animated.View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  center: { alignItems: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  content: { padding: 16, paddingBottom: 40 },
  section: { fontSize: 13, fontWeight: "700", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 8, marginTop: 4 },
  muted: { fontSize: 14, color: COLORS.muted, textAlign: "center" },
  small: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  body: { fontSize: 15, color: COLORS.ink, lineHeight: 20 },
  count: { fontSize: 15, fontWeight: "800", color: COLORS.ink },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  linkSm: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  card: { padding: 14, marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  groupCard: { borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  item: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 13, paddingHorizontal: 14, backgroundColor: COLORS.white },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  itemIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  itemIconUrgent: { backgroundColor: "#FEF3C7" },
  quick: { flexDirection: "row", gap: 10, marginBottom: 18 },
  tile: { flex: 1, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.brand, minHeight: 110, justifyContent: "space-between" },
  tileTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  tileIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  badge: { minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 7, backgroundColor: "#F59E0B", alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: 13, fontWeight: "800", color: COLORS.white },
  tileLabel: { fontSize: 15, fontWeight: "700", color: COLORS.white, marginTop: 12 },
  notice: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, marginBottom: 12, borderRadius: RADIUS.md, backgroundColor: "#DCFCE7" },
  noticeText: { flex: 1, fontSize: 14, color: "#166534" },
  offerTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  logo: { width: 50, height: 50 },
  logoEmpty: { borderRadius: 12, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  offerTitle: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 },
  tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface },
  tagText: { fontSize: 12, fontWeight: "600", color: COLORS.ink },
  desc: { fontSize: 14, color: COLORS.ink, lineHeight: 20, marginTop: 10 },
  recruiter: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12, padding: 10, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface },
  recName: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  contactBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center" },
  segment: { flexDirection: "row", padding: 4, marginTop: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  segBtn: { flex: 1, height: 36, borderRadius: RADIUS.sm, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  segBtnOn: { backgroundColor: COLORS.white, ...SHADOW.card },
  segText: { fontSize: 14, fontWeight: "600", color: COLORS.muted },
  segTextOn: { color: COLORS.ink },
  actions: { flexDirection: "row", gap: 10, marginTop: 12 },
  task: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: COLORS.white },
  taskTitle: { flex: 1, fontSize: 15, fontWeight: "500", color: COLORS.ink, lineHeight: 20 },
  taskDone: { color: COLORS.subtle, textDecorationLine: "line-through" },
  recIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  recTitle: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  prio: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.danger },
});
