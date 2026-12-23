// "Tus propuestas" en el inicio de quien recluta: cuántas envió, cuántas aceptaron y cuántos
// fichajes salieron. Y, para cada propuesta aceptada, la pregunta "¿Se concretó el fichaje?"
// con Sí / No / Todavía no ahí mismo. Lo que responde va al servidor (el mismo "¿se concretó?"
// de la conversación): así se cuentan los casos de éxito.
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { Signing } from "../proposal";
import { INITIAL_SENT_PROPOSALS, SentProposal } from "../proposals";
import { COLORS, RADIUS } from "../theme";
import { feedback, haptic } from "../ui/feedback";
import Avatar from "./Avatar";
import Text from "./AppText";

type Answer = "YES" | "NO" | "LATER";
type Done = { kind: "signed" | "waiting" | "no" | "later" };

// "Todavía no": no se vuelve a preguntar mientras la app siga abierta (el servidor vuelve a
// preguntar en 7 días por aviso y en la conversación).
const snoozed = new Set<string>();

const askable = (p: SentProposal) => p.status === "ACCEPTED" && (p.stage === "AGREED" || (p.stage === "TRIAL" && !!p.trialOver));

export default function ProposalFollowUp({ live, onOpenAll, onOpenThread }: { live: boolean; onOpenAll: () => void; onOpenThread?: (threadId: string) => void }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<SentProposal[] | null>(null);
  const [ask, setAsk] = useState<SentProposal[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, Done>>({});
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (!live) {
      setItems(INITIAL_SENT_PROPOSALS);
      setAsk(INITIAL_SENT_PROPOSALS.filter((p) => askable(p) && !snoozed.has(p.id)));
      return;
    }
    let alive = true;
    api
      .fetchMyProposals(t)
      .then(async (list) => {
        if (!alive) return;
        setItems(list);
        // Solo se pregunta lo que todavía no contestó (lo dice la conversación).
        const due = list.filter((p) => askable(p) && !snoozed.has(p.id) && p.threadId).slice(0, 6);
        const checked = await Promise.all(
          due.map((p) =>
            api
              .fetchThread(p.threadId!)
              .then((r) => ((r.thread as { signing?: Signing | null }).signing?.canAnswer ? p : null))
              .catch(() => null),
          ),
        );
        if (alive) setAsk(checked.filter(Boolean) as SentProposal[]);
      })
      .catch(() => alive && setItems([]));
    return () => {
      alive = false;
    };
  }, [live, t]);
  useEffect(() => load(), [load]);

  const answer = async (p: SentProposal, a: Answer) => {
    haptic.select();
    setError("");
    if (!live) {
      if (a === "YES") feedback.success();
      if (a === "LATER") snoozed.add(p.id);
      setDone((d) => ({ ...d, [p.id]: { kind: a === "YES" ? "waiting" : a === "NO" ? "no" : "later" } }));
      return;
    }
    setBusy(`${p.id}:${a}`);
    try {
      const r = await api.signingAction(p.threadId ?? p.id, "signing", { answer: a });
      if (a === "LATER") snoozed.add(p.id);
      const kind: Done["kind"] = a === "LATER" ? "later" : a === "NO" ? "no" : r?.stage === "SIGNED" ? "signed" : "waiting";
      if (a === "YES") feedback.success();
      setDone((d) => ({ ...d, [p.id]: { kind } }));
    } catch (e) {
      setError((e as Error)?.message || t("pf.error"));
    } finally {
      setBusy(null);
    }
  };

  if (items === null) return live ? <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 16 }} /> : null;
  if (items.length === 0) return null;

  const accepted = items.filter((p) => p.status === "ACCEPTED").length;
  const signed = items.filter((p) => p.stage === "SIGNED").length + Object.values(done).filter((d) => d.kind === "signed").length;

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.title}>{t("pf.title")}</Text>
        <Pressable onPress={onOpenAll} hitSlop={8}>
          <Text style={styles.link}>{t("pf.seeAll")}</Text>
        </Pressable>
      </View>

      {/* Números: enviadas → aceptadas → fichajes */}
      <Pressable onPress={onOpenAll} style={styles.funnel} accessibilityLabel={t("pf.seeAll")}>
        <Num n={items.length} label={t("pf.sent", { count: items.length })} />
        <Ionicons name="chevron-forward" size={14} color={COLORS.subtle} />
        <Num n={accepted} label={t("pf.accepted", { count: accepted })} />
        <Ionicons name="chevron-forward" size={14} color={COLORS.subtle} />
        <Num n={signed} label={t("pf.signed", { count: signed })} strong />
      </Pressable>

      {ask.map((p) => {
        const d = done[p.id];
        return (
          <View key={p.id} style={styles.ask}>
            <View style={styles.askTop}>
              <Avatar name={p.playerName} uri={p.playerImg ?? undefined} size={42} />
              <View style={styles.flex}>
                <Text style={styles.q}>{t("pf.question", { name: p.playerName })}</Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {[p.type === "TRIAL" ? t("pf.trialOver") : t("pf.acceptedLine"), p.orgName].filter(Boolean).join(" · ")}
                </Text>
              </View>
            </View>
            {d ? (
              <View style={styles.doneRow}>
                <Ionicons name={d.kind === "signed" || d.kind === "waiting" ? "checkmark-circle" : "information-circle"} size={18} color={d.kind === "no" || d.kind === "later" ? COLORS.muted : COLORS.primary} />
                <Text style={styles.doneText}>{t(`pf.done_${d.kind}`, { name: p.playerName })}</Text>
                {d.kind === "signed" && onOpenThread && p.threadId && (
                  <Pressable onPress={() => onOpenThread(p.threadId!)} hitSlop={8}>
                    <Text style={styles.link}>{t("pf.open")}</Text>
                  </Pressable>
                )}
              </View>
            ) : (
              <View style={styles.btns}>
                <Btn label={t("pf.yes")} primary busy={busy === `${p.id}:YES`} disabled={!!busy} onPress={() => answer(p, "YES")} />
                <Btn label={t("pf.no")} busy={busy === `${p.id}:NO`} disabled={!!busy} onPress={() => answer(p, "NO")} />
                <Btn label={t("pf.later")} busy={busy === `${p.id}:LATER`} disabled={!!busy} onPress={() => answer(p, "LATER")} />
              </View>
            )}
          </View>
        );
      })}
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

function Num({ n, label, strong }: { n: number; label: string; strong?: boolean }) {
  return (
    <View style={styles.num}>
      <Text style={[styles.numV, strong && { color: COLORS.primaryDark }]}>{n}</Text>
      <Text style={styles.numL} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function Btn({ label, primary, busy, disabled, onPress }: { label: string; primary?: boolean; busy?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.btn, primary ? styles.btnPrimary : styles.btnGhost, disabled && !busy && { opacity: 0.5 }]}>
      {busy ? <ActivityIndicator size="small" color={primary ? COLORS.white : COLORS.primary} /> : <Text style={[styles.btnText, primary && { color: COLORS.white }]}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  wrap: { marginTop: 24 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { fontSize: 18, fontWeight: "700", color: COLORS.ink },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  funnel: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  num: { flex: 1, alignItems: "center" },
  numV: { fontSize: 20, fontWeight: "700", color: COLORS.ink },
  numL: { fontSize: 12, color: COLORS.muted, marginTop: 1 },
  ask: { marginTop: 10, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  askTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  q: { fontSize: 15, fontWeight: "700", color: COLORS.ink, lineHeight: 20 },
  sub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  btns: { flexDirection: "row", gap: 8, marginTop: 12 },
  btn: { flex: 1, height: 40, borderRadius: RADIUS.sm, alignItems: "center", justifyContent: "center" },
  btnPrimary: { backgroundColor: COLORS.primary },
  btnGhost: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  btnText: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  doneRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  doneText: { flex: 1, fontSize: 13, color: COLORS.ink, lineHeight: 18 },
  error: { fontSize: 13, color: COLORS.danger, marginTop: 8 },
});
