import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import { feedback, haptic } from "../ui/feedback";
import Text from "./AppText";

// Partes de Configuración que solo existen con cuenta real (como futbolink.net/configuracion):
// Mi plan, gestionar el pago, cancelar o reactivar, qué busco, Google, alertas de talento y borrar cuenta.

const PLAYER_NAMES: Record<string, Record<string, string>> = {
  es: { Amateur: "Gratis", Semiprofesional: "Amateur", Profesional: "Semiprofesional", Elite: "Profesional" },
  en: { Amateur: "Free", Semiprofesional: "Amateur", Profesional: "Semi-professional", Elite: "Professional" },
  it: { Amateur: "Gratuito", Semiprofesional: "Amatoriale", Profesional: "Semiprofessionale", Elite: "Professionale" },
  pt: { Amateur: "Grátis", Semiprofesional: "Amador", Profesional: "Semiprofissional", Elite: "Profissional" },
};
const RECRUIT_NAMES: Record<string, string> = { BASIC: "Recruit Basic", PRO: "Recruit Pro", MATCH: "Recruit Match", FREE: "Free" };
const normTier = (v?: string | null) => {
  const x = String(v ?? "").trim().toLowerCase().replace(/[\s_-]+/g, "");
  return x === "semiprofesional" || x === "semiprofessional" ? "Semiprofesional" : x === "profesional" || x === "professional" ? "Profesional" : x === "elite" ? "Elite" : "Amateur";
};
const useC = () => {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language || "es").slice(0, 2);
  return {
    t,
    lang,
    c: (k: string, o?: Record<string, unknown>) => t(`cfg.${k}`, o),
    p: (k: string, o?: Record<string, unknown>) => t(`pst.${k}`, o),
    date: (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" }) : ""),
    playerName: (tier?: string | null) => (PLAYER_NAMES[lang] ?? PLAYER_NAMES.es)[normTier(tier)],
  };
};
const subName = (s: api.MySub, playerName: (t: string) => string) => (s.family === "recruit" ? RECRUIT_NAMES[s.plan] ?? s.plan : playerName(s.plan));

// ------------------------------------------------------------ Mi plan
type PlanStatus = "active" | "expiring" | "expired" | "free";
const BADGE: Record<PlanStatus, { bg: string; fg: string }> = {
  active: { bg: "#DCFCE7", fg: "#166534" },
  expiring: { bg: "#FEF3C7", fg: "#92400E" },
  expired: { bg: "#FEE2E2", fg: "#991B1B" },
  free: { bg: COLORS.surface, fg: COLORS.muted },
};
const statusOf = (paid: boolean, expiresAt: string | null): PlanStatus => {
  if (!paid) return "free";
  if (!expiresAt) return "active";
  const t = new Date(expiresAt).getTime();
  if (t <= Date.now()) return "expired";
  if (t <= Date.now() + 3 * 864e5) return "expiring";
  return "active";
};

export function MyPlanSection({ userId, role, onOpenPlans }: { userId: string; role: "player" | "staff" | "agency"; onOpenPlans: () => void }) {
  const { c, p, date, playerName } = useC();
  const [player, setPlayer] = useState<Awaited<ReturnType<typeof api.fetchPlayerSubscription>>>(null);
  const [recruit, setRecruit] = useState<Awaited<ReturnType<typeof api.fetchRecruitCredits>>>(null);
  const [subs, setSubs] = useState<{ enabled: boolean; subs: api.MySub[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const showPlayer = role !== "agency";
  const showRecruit = role !== "player";

  const load = useCallback(async () => {
    const [pl, rc, sb] = await Promise.all([
      showPlayer ? api.fetchPlayerSubscription(userId) : Promise.resolve(null),
      showRecruit ? api.fetchRecruitCredits().catch(() => null) : Promise.resolve(null),
      api.fetchMySubscriptions(),
    ]);
    setPlayer(pl);
    setRecruit(rc);
    setSubs(sb);
    setLoading(false);
  }, [userId, showPlayer, showRecruit]);
  useEffect(() => {
    load();
  }, [load]);

  const renewalOf = (family: "visibility" | "recruit") => subs?.subs.find((s) => s.family === family) ?? null;
  const dateLine = (status: PlanStatus, expiresAt: string | null, family: "visibility" | "recruit") => {
    const r = renewalOf(family);
    if ((status === "active" || status === "expiring") && r?.currentPeriodEnd) {
      if (r.cancelAtPeriodEnd) return p("endsOn", { date: date(r.currentPeriodEnd) });
      const every = r.interval === "year" ? p("billingYearly") : r.interval === "month" ? p("billingMonthly") : "";
      return [every, p("renewsOn", { date: date(r.currentPeriodEnd) })].filter(Boolean).join(" · ");
    }
    if (status === "expired" && expiresAt) return p("expiredOn", { date: date(expiresAt) });
    if (status === "active" || status === "expiring") return expiresAt ? p("validUntil", { date: date(expiresAt) }) : p("validNoDate");
    return p("noPaidPlan");
  };

  const cards: { title: string; name: string; status: PlanStatus; line: string; credits?: string }[] = [];
  if (showPlayer && player) {
    const tier = normTier(player.type);
    const st = statusOf(tier !== "Amateur", player.expiresAt);
    cards.push({ title: p("visibilityPlan"), name: playerName(tier), status: st, line: dateLine(st, player.expiresAt, "visibility") });
  }
  if (showRecruit && recruit) {
    const paid = !recruit.free;
    const r = renewalOf("recruit");
    const st = statusOf(paid, r?.currentPeriodEnd ?? null);
    cards.push({
      title: p("recruitPlan"),
      name: RECRUIT_NAMES[recruit.tier.toUpperCase()] ?? recruit.tier,
      status: st,
      line: dateLine(st, r?.currentPeriodEnd ?? null, "recruit"),
      credits: recruit.remaining != null ? p("credits", { n: recruit.monthly ? `${recruit.remaining}/${recruit.monthly}` : recruit.remaining }) : undefined,
    });
  }
  const anyPaid = cards.some((x) => x.status !== "free");

  return (
    <View>
      <Text style={styles.section}>{c("subscriptionSectionTitle")}</Text>
      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 14 }} />
      ) : (
        <View style={{ gap: 10 }}>
          {cards.map((x) => (
            <Animated.View key={x.title} entering={FadeInDown.duration(220)} style={styles.planCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.planKicker}>{x.title}</Text>
                <View style={[styles.badge, { backgroundColor: BADGE[x.status].bg }]}>
                  <Text style={[styles.badgeText, { color: BADGE[x.status].fg }]}>{p(x.status)}</Text>
                </View>
              </View>
              <Text style={styles.planName}>{x.name}</Text>
              <Text style={styles.small}>{x.line}</Text>
              {!!x.credits && <Text style={[styles.small, { marginTop: 4 }]}>{x.credits}</Text>}
            </Animated.View>
          ))}
          <View style={styles.planActions}>
            <Pressable onPress={() => (haptic.tap(), onOpenPlans())} style={[styles.planBtn, styles.planBtnOutline]}>
              <Text style={[styles.planBtnText, { color: COLORS.primaryDark }]}>{anyPaid ? c("seeOtherPlans") : c("seePlans")}</Text>
            </Pressable>
            {anyPaid && (
              <Pressable
                disabled={opening}
                onPress={async () => {
                  haptic.tap();
                  setOpening(true);
                  const url = await api.billingPortalUrl();
                  setOpening(false);
                  Linking.openURL(url).catch(() => undefined);
                }}
                style={[styles.planBtn, styles.planBtnSolid]}
              >
                {opening ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.planBtnText}>{c("manageSubscriptionTitle")}</Text>}
              </Pressable>
            )}
          </View>
          {anyPaid && <Text style={[styles.small, { textAlign: "center" }]}>{c("manageSubscriptionDesc")}</Text>}
          {subs?.enabled && subs.subs.length > 0 && <CancelBox subs={subs.subs} onChange={(s) => setSubs({ enabled: true, subs: s })} />}
        </View>
      )}
    </View>
  );
}

// Cancelar (no corta nada: sigue hasta que vence lo pagado) o reactivar.
const REASONS = ["NO_RESPONSES", "NO_FIT", "FOUND", "EXPENSIVE", "OTHER"] as const;
const REASON_KEY: Record<string, string> = { NO_RESPONSES: "cancelReasonNoResponses", NO_FIT: "cancelReasonNoFit", FOUND: "cancelReasonFound", EXPENSIVE: "cancelReasonExpensive", OTHER: "cancelReasonOther" };
function CancelBox({ subs, onChange }: { subs: api.MySub[]; onChange: (s: api.MySub[]) => void }) {
  const { c, date, playerName } = useC();
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const canceling = subs.every((s) => s.cancelAtPeriodEnd);
  const lastEnd = subs.map((s) => s.currentPeriodEnd).filter(Boolean).sort().pop() ?? null;
  const act = async (path: "cancel-at-period-end" | "resume") => {
    setBusy(true);
    setMsg(null);
    try {
      const next = await api.subscriptionAction(path);
      onChange(next);
      setConfirming(false);
      if (path === "cancel-at-period-end" && reason) api.sendCancellationReason(reason, detail);
      feedback.success();
      setMsg({ ok: true, text: path === "resume" ? c("cancelResumed") : c("cancelDone") });
    } catch (e) {
      haptic.warning();
      setMsg({ ok: false, text: (e as Error)?.message || c("deleteError") });
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.cancelBox}>
      <Text style={styles.rowTitle}>{c("cancelTitle")}</Text>
      <Text style={styles.small}>{subs.map((s) => subName(s, playerName)).join(" · ")}</Text>
      {canceling ? (
        <>
          <Text style={[styles.body, { marginTop: 8 }]}>
            {c("cancelEndsOn")} <Text style={{ fontWeight: "700" }}>{date(lastEnd)}</Text>. {c("cancelUntilThen")}
          </Text>
          <Pressable onPress={() => act("resume")} disabled={busy} style={{ marginTop: 10 }}>
            <Text style={styles.link}>{busy ? c("processing") : c("cancelResume")}</Text>
          </Pressable>
        </>
      ) : !confirming ? (
        <Pressable onPress={() => (haptic.tap(), setConfirming(true))} style={{ marginTop: 10 }}>
          <Text style={[styles.link, { color: COLORS.danger }]}>{c("cancelTitle")}</Text>
        </Pressable>
      ) : (
        <Animated.View entering={FadeIn} style={{ marginTop: 10, gap: 10 }}>
          <Text style={styles.body}>
            {c("cancelKeepUntil")} <Text style={{ fontWeight: "700" }}>{date(lastEnd)}</Text> {c("cancelNoRefund")}
          </Text>
          <Text style={styles.small}>{c("cancelReasonTitle")}</Text>
          <View style={styles.wrap}>
            {REASONS.map((r) => (
              <Pressable key={r} onPress={() => (haptic.select(), setReason(reason === r ? null : r))} style={[styles.chip, reason === r && styles.chipOn]}>
                <Text style={[styles.chipText, reason === r && { color: COLORS.white }]}>{c(REASON_KEY[r])}</Text>
              </Pressable>
            ))}
          </View>
          {reason === "OTHER" && (
            <TextInput value={detail} onChangeText={setDetail} placeholder={c("cancelReasonOtherPlaceholder")} placeholderTextColor={COLORS.subtle} style={styles.input} multiline />
          )}
          <View style={styles.rowBetween}>
            <Pressable onPress={() => setConfirming(false)} style={[styles.planBtn, styles.planBtnOutline]}>
              <Text style={[styles.planBtnText, { color: COLORS.ink }]}>{c("cancelBack")}</Text>
            </Pressable>
            <Pressable onPress={() => act("cancel-at-period-end")} disabled={busy} style={[styles.planBtn, { backgroundColor: COLORS.danger }]}>
              {busy ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.planBtnText}>{c("cancelConfirm")}</Text>}
            </Pressable>
          </View>
        </Animated.View>
      )}
      {!!msg && <Text style={[styles.small, { marginTop: 8, color: msg.ok ? "#166534" : COLORS.danger }]}>{msg.text}</Text>}
    </View>
  );
}

// ------------------------------------------------------------ qué busco (staff)
const INTENTS = [
  { v: "JOB", title: "intentJob", text: "intentJobText", icon: "briefcase-outline" },
  { v: "RECRUIT", title: "intentRecruit", text: "intentRecruitText", icon: "people-outline" },
  { v: "BOTH", title: "intentBoth", text: "intentBothText", icon: "swap-horizontal" },
] as const;
export function IntentSection({ onChanged }: { onChanged?: (intent: "JOB" | "RECRUIT" | "BOTH") => void }) {
  const { c } = useC();
  const [state, setState] = useState<{ isStaff: boolean; intent: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api.fetchIntent().then(setState);
  }, []);
  if (!state?.isStaff) return null;
  const choose = async (v: string) => {
    if (busy || v === state.intent) return;
    haptic.select();
    const prev = state.intent;
    setState({ ...state, intent: v });
    setBusy(true);
    try {
      await api.saveIntent(v);
      feedback.success();
      onChanged?.(v as any);
    } catch {
      setState({ ...state, intent: prev });
    } finally {
      setBusy(false);
    }
  };
  return (
    <View>
      <Text style={styles.section}>{c("intentTitle")}</Text>
      <Text style={[styles.small, { marginBottom: 10, marginTop: -4 }]}>{c("intentText")}</Text>
      <View style={{ gap: 8 }}>
        {INTENTS.map((o) => {
          const on = state.intent === o.v;
          return (
            <Pressable key={o.v} onPress={() => choose(o.v)} style={[styles.option, on && styles.optionOn]}>
              <Ionicons name={o.icon} size={20} color={on ? COLORS.primaryDark : COLORS.muted} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, on && { color: COLORS.primaryDark }]}>{c(o.title)}</Text>
                <Text style={styles.small}>{c(o.text)}</Text>
              </View>
              <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={20} color={on ? COLORS.primary : COLORS.subtle} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ------------------------------------------------------------ aparecer en Google
export function SearchVisibilityRow({ userId }: { userId: string }) {
  const { t } = useC();
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    api.fetchSearchVisibility(userId).then(setOn);
  }, [userId]);
  if (on === null) return null;
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{t("settings.googleTitle")}</Text>
        <Text style={styles.small}>{t("settings.googleDesc")}</Text>
      </View>
      <Switch
        value={on}
        onValueChange={async (v) => {
          haptic.select();
          setOn(v);
          try {
            await api.saveSearchVisibility(userId, v);
          } catch {
            setOn(!v);
          }
        }}
        trackColor={{ true: COLORS.primary, false: COLORS.border }}
        thumbColor={COLORS.white}
      />
    </View>
  );
}

// ------------------------------------------------------------ alertas de talento (quien recluta)
export function TalentAlertsList() {
  const { c } = useC();
  const [rows, setRows] = useState<api.TalentAlertRow[] | null>(null);
  useEffect(() => {
    api.fetchTalentAlerts().then(setRows);
  }, []);
  if (!rows) return null;
  return (
    <View style={{ marginTop: 6 }}>
      <Text style={[styles.rowTitle, { marginBottom: 2 }]}>{c("talentAlertsTitle")}</Text>
      <Text style={[styles.small, { marginBottom: 8 }]}>{c("talentAlertsDesc")}</Text>
      {rows.length === 0 ? (
        <Text style={styles.small}>{c("noAlertsText")}</Text>
      ) : (
        rows.map((a) => (
          <Animated.View key={a.id} entering={FadeIn} style={styles.alertRow}>
            <Ionicons name={a.source === "JOB" ? "briefcase-outline" : "sparkles-outline"} size={18} color={COLORS.primaryDark} />
            <View style={{ flex: 1 }}>
              <Text style={styles.body} numberOfLines={2}>
                {a.title}
              </Text>
              <Text style={styles.small}>{a.source === "JOB" ? c("fromOffer") : c("fromRecruitMatch")}</Text>
            </View>
            <Pressable
              hitSlop={8}
              onPress={async () => {
                haptic.tap();
                setRows((cur) => cur?.filter((x) => x.id !== a.id) ?? cur);
                api.deleteTalentAlert(a.id).catch(() => setRows((cur) => (cur ? [...cur, a] : cur)));
              }}
            >
              <Text style={[styles.link, { color: COLORS.danger }]}>{c("removeLabel")}</Text>
            </Pressable>
          </Animated.View>
        ))
      )}
    </View>
  );
}

// ------------------------------------------------------------ borrar cuenta (dos pasos, como la web; Apple lo exige)
const DEL_REASONS = ["NOT_USEFUL", "FOUND_WHAT_I_NEEDED", "PRIVACY", "TOO_MANY_EMAILS", "OTHER_ACCOUNT", "OTHER"];
export function DeleteAccountButton({ onDeleted, onOpenPlan }: { onDeleted: () => void; onOpenPlan: () => void }) {
  const { c } = useC();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [info, setInfo] = useState<Awaited<ReturnType<typeof api.fetchDeletionInfo>>>(null);
  const [reason, setReason] = useState("");
  const [fb, setFb] = useState("");
  const [secret, setSecret] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [subBlock, setSubBlock] = useState(false);

  useEffect(() => {
    if (!open) return;
    setInfo(null);
    api.fetchDeletionInfo().then(setInfo);
  }, [open]);
  const close = () => {
    if (busy) return;
    setOpen(false);
    setStep(1);
    setReason("");
    setFb("");
    setSecret("");
    setUnderstood(false);
    setError("");
    setSubBlock(false);
  };
  const submit = async () => {
    if (!info || !understood || !secret.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      await api.deleteAccount({
        ...(info.hasPassword ? { password: secret } : { confirmation: secret.trim() }),
        reason: reason || undefined,
        feedback: fb.trim() || undefined,
      });
      feedback.success();
      setOpen(false);
      onDeleted();
    } catch (e) {
      haptic.error();
      const code = (e as any)?.data?.message ?? (e as Error)?.message;
      setSubBlock(code === "ACTIVE_SUBSCRIPTION");
      setError(
        code === "WRONG_PASSWORD"
          ? c("deleteWrongPassword")
          : code === "CONFIRMATION_MISMATCH"
            ? c("deleteEmailMismatch")
            : code === "ACTIVE_SUBSCRIPTION"
              ? c("deleteSubscriptionBlock")
              : c("deleteError"),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Pressable onPress={() => (haptic.tap(), setOpen(true))} style={styles.deleteLink}>
        <Text style={styles.deleteText}>{c("deleteAccountLink")}</Text>
      </Pressable>
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
        <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.white, paddingBottom: Math.max(insets.bottom, 12) }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{step === 1 ? c("deleteTitle") : c("deleteConfirmTitle")}</Text>
            <Pressable onPress={close} hitSlop={8}>
              <Ionicons name="close" size={24} color={COLORS.ink} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">
            {!info ? (
              <ActivityIndicator color={COLORS.primary} style={{ marginTop: 20 }} />
            ) : step === 1 ? (
              <>
                <Text style={styles.body}>{c("deleteIntro")}</Text>
                {["deleteConsequence1", "deleteConsequence2", "deleteConsequence3"].map((k) => (
                  <View key={k} style={styles.conseq}>
                    <Ionicons name="close-circle" size={18} color={COLORS.danger} />
                    <Text style={[styles.body, { flex: 1 }]}>{c(k)}</Text>
                  </View>
                ))}
                {info.activeSubscription && (
                  <View style={styles.warnBox}>
                    <Text style={[styles.body, { color: "#92400E" }]}>{c("deleteSubscriptionBlock")}</Text>
                    <Pressable
                      onPress={() => {
                        close();
                        onOpenPlan();
                      }}
                    >
                      <Text style={[styles.link, { marginTop: 6 }]}>{c("deleteGoToPlan")}</Text>
                    </Pressable>
                  </View>
                )}
                <Text style={[styles.small, { marginTop: 6 }]}>{c("deleteReasonLabel")}</Text>
                <View style={styles.wrap}>
                  {DEL_REASONS.map((r) => (
                    <Pressable key={r} onPress={() => (haptic.select(), setReason(reason === r ? "" : r))} style={[styles.chip, reason === r && styles.chipOn]}>
                      <Text style={[styles.chipText, reason === r && { color: COLORS.white }]}>{c(`deleteReason${r}`)}</Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput value={fb} onChangeText={setFb} placeholder={c("deleteFeedbackPlaceholder")} placeholderTextColor={COLORS.subtle} multiline style={[styles.input, { minHeight: 80 }]} />
              </>
            ) : (
              <>
                <Text style={styles.body}>{info.hasPassword ? c("deletePasswordLabel") : c("deleteEmailLabel")}</Text>
                {!info.hasPassword && <Text style={[styles.small, { fontWeight: "700" }]}>{info.email}</Text>}
                <TextInput
                  value={secret}
                  onChangeText={setSecret}
                  secureTextEntry={info.hasPassword}
                  autoCapitalize="none"
                  keyboardType={info.hasPassword ? "default" : "email-address"}
                  style={styles.input}
                  autoFocus
                />
                <Pressable onPress={() => (haptic.select(), setUnderstood(!understood))} style={styles.conseq}>
                  <Ionicons name={understood ? "checkbox" : "square-outline"} size={22} color={understood ? COLORS.danger : COLORS.muted} />
                  <Text style={[styles.body, { flex: 1 }]}>{c("deleteUnderstand")}</Text>
                </Pressable>
                {!!error && <Text style={[styles.small, { color: COLORS.danger }]}>{error}</Text>}
                {subBlock && (
                  <Pressable
                    onPress={() => {
                      close();
                      onOpenPlan();
                    }}
                  >
                    <Text style={styles.link}>{c("deleteGoToPlan")}</Text>
                  </Pressable>
                )}
              </>
            )}
          </ScrollView>
          <View style={styles.sheetFoot}>
            {step === 1 ? (
              <>
                <Pressable onPress={close} style={[styles.planBtn, styles.planBtnOutline]}>
                  <Text style={[styles.planBtnText, { color: COLORS.ink }]}>{c("deleteKeepAccount")}</Text>
                </Pressable>
                <Pressable onPress={() => (haptic.tap(), setStep(2))} disabled={!info || info.isAdmin} style={[styles.planBtn, { backgroundColor: COLORS.danger, opacity: info ? 1 : 0.5 }]}>
                  <Text style={styles.planBtnText}>{c("deleteContinue")}</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable onPress={() => setStep(1)} style={[styles.planBtn, styles.planBtnOutline]}>
                  <Text style={[styles.planBtnText, { color: COLORS.ink }]}>{c("deleteBack")}</Text>
                </Pressable>
                <Pressable onPress={submit} disabled={!understood || !secret.trim() || busy} style={[styles.planBtn, { backgroundColor: COLORS.danger, opacity: understood && secret.trim() ? 1 : 0.5 }]}>
                  {busy ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.planBtnText}>{c("deleteFinalButton")}</Text>}
                </Pressable>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 16, fontWeight: "500", color: COLORS.ink, marginTop: 20, marginBottom: 10 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  small: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  body: { fontSize: 14, color: COLORS.ink, lineHeight: 20 },
  link: { fontSize: 14, fontWeight: "700", color: COLORS.primaryDark },
  rowTitle: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  planCard: { padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, ...SHADOW.card },
  planKicker: { fontSize: 12, fontWeight: "700", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.5 },
  planName: { fontSize: 22, fontWeight: "800", color: COLORS.ink, marginTop: 4, marginBottom: 2 },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: RADIUS.pill },
  badgeText: { fontSize: 11, fontWeight: "800" },
  planActions: { flexDirection: "row", gap: 8 },
  planBtn: { flex: 1, height: 44, borderRadius: RADIUS.pill, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  planBtnOutline: { borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  planBtnSolid: { backgroundColor: COLORS.primary },
  planBtnText: { fontSize: 14, fontWeight: "700", color: COLORS.white, textAlign: "center" },
  cancelBox: { padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipOn: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  chipText: { fontSize: 13, color: COLORS.ink },
  input: { fontFamily: FONT.regular, minHeight: 46, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white, textAlignVertical: "top" },
  option: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  optionOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  alertRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider },
  deleteLink: { paddingVertical: 18, alignItems: "center" },
  deleteText: { fontSize: 14, color: COLORS.danger },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  sheetTitle: { fontSize: 18, fontWeight: "800", color: COLORS.ink, flex: 1 },
  conseq: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  warnBox: { padding: 12, borderRadius: RADIUS.md, backgroundColor: "#FFFBEB", borderWidth: 1, borderColor: "#FDE68A" },
  sheetFoot: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
});
