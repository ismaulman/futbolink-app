import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import { Negotiation, ProposalOffer, TermKey, termHasValue, termText, termsFor } from "../proposal";
import { COLORS, FONT, RADIUS } from "../theme";
import Button from "../ui/Button";
import { haptic } from "../ui/feedback";
import Text from "./AppText";

type Props = {
  visible: boolean;
  offer: ProposalOffer;
  negotiation: Negotiation | null | undefined;
  onClose: () => void;
  onSend: (offer: ProposalOffer, message: string) => Promise<void>;
};

const BOOLS: TermKey[] = ["housing", "flights", "perDiem", "car", "gym"];
const PERIODS = ["MONTH", "YEAR", "SEASON"];

// Contraoferta como en la web: se elige qué condiciones cambiar ("Cambiar"); el resto queda como está.
// Las fijas no se pueden tocar. Prueba: las condiciones después de la prueba y la logística se ven pero no se editan acá.
export default function CounterOfferSheet({ visible, offer, negotiation, onClose, onSend }: Props) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<ProposalOffer>(offer);
  const [editing, setEditing] = useState<TermKey[]>([]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (visible) {
      setDraft(JSON.parse(JSON.stringify(offer)));
      setEditing([]);
      setMessage("");
      setError("");
    }
  }, [visible, offer]);

  const fixed = negotiation?.fixed ?? [];
  const open = negotiation?.openTerms ?? [];
  const editable = (k: TermKey) => !fixed.includes(k) && k !== "afterTrial" && k !== "logistics";
  const shown = termsFor(offer.type).filter((k) => termHasValue(offer, k) || open.includes(k) || BOOLS.includes(k));
  const changes = editing.filter((k) => termText(draft, k, t) !== termText(offer, k, t));
  const lastCounter = (negotiation?.counters ?? 0) >= 2;
  const set = (patch: Partial<ProposalOffer>) => setDraft((d) => ({ ...d, ...patch }));

  const toggle = (k: TermKey) => {
    haptic.select();
    setError("");
    setEditing((cur) => {
      if (cur.includes(k)) {
        // "De acuerdo": vuelve al valor que llegó.
        const o = offer;
        set(
          k === "salary"
            ? { salaryAmount: o.salaryAmount, salaryCurrency: o.salaryCurrency, salaryPeriod: o.salaryPeriod }
            : ({ [k]: (o as Record<string, unknown>)[k] } as Partial<ProposalOffer>),
        );
        return cur.filter((x) => x !== k);
      }
      return [...cur, k];
    });
  };

  const send = async () => {
    if (changes.length === 0) return setError(t("mp.counterNoChange"));
    if (draft.salaryAmount !== null && (!Number.isFinite(Number(draft.salaryAmount)) || Number(draft.salaryAmount) < 0)) return setError(t("mp.errSalary"));
    if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) return setError(t("mp.errDates"));
    setSending(true);
    setError("");
    try {
      await onSend(draft, message.trim());
    } catch (e) {
      haptic.error();
      setError((e as Error)?.message || t("mp.counterError"));
    } finally {
      setSending(false);
    }
  };

  const editor = (k: TermKey) => {
    if (BOOLS.includes(k)) {
      const v = draft[k as "housing"] as boolean | null | undefined;
      return (
        <View style={styles.seg}>
          {[
            [true, t("mp.housingYes")],
            [false, t("mp.housingNo")],
          ].map(([val, label]) => (
            <Pressable key={String(val)} onPress={() => set({ [k]: val } as Partial<ProposalOffer>)} style={[styles.segBtn, v === val && styles.segOn]}>
              <Text style={[styles.segText, v === val && styles.segTextOn]}>{label as string}</Text>
            </Pressable>
          ))}
        </View>
      );
    }
    if (k === "salary")
      return (
        <View>
          <View style={styles.salaryRow}>
            <TextInput
              value={draft.salaryAmount === null ? "" : String(draft.salaryAmount)}
              onChangeText={(v) => {
                const n = v.replace(/[^0-9]/g, "");
                set({ salaryAmount: n ? Number(n) : null, salaryCurrency: draft.salaryCurrency || "EUR" });
              }}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor={COLORS.subtle}
              style={[styles.input, styles.flex]}
            />
            <Text style={styles.currency}>{draft.salaryCurrency || "EUR"}</Text>
          </View>
          <View style={[styles.seg, { marginTop: 8 }]}>
            {PERIODS.map((p) => {
              const on = (draft.salaryPeriod || "MONTH") === p;
              return (
                <Pressable key={p} onPress={() => set({ salaryPeriod: p })} style={[styles.segBtn, on && styles.segOn]}>
                  <Text style={[styles.segText, on && styles.segTextOn]}>{t(`mp.period${p}`)}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      );
    if (k === "startDate" || k === "endDate")
      return (
        <TextInput
          value={(draft[k] as string | null | undefined) ?? ""}
          onChangeText={(v) => set({ [k]: v.replace(/[^0-9-]/g, "").slice(0, 10) || null } as Partial<ProposalOffer>)}
          placeholder="AAAA-MM-DD"
          placeholderTextColor={COLORS.subtle}
          keyboardType="numbers-and-punctuation"
          style={styles.input}
        />
      );
    return (
      <TextInput
        value={(draft[k as "bonuses"] as string) ?? ""}
        onChangeText={(v) => set({ [k]: v } as Partial<ProposalOffer>)}
        placeholderTextColor={COLORS.subtle}
        style={styles.input}
      />
    );
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.head}>
          <Text style={styles.title}>{t("mp.counterTitle")}</Text>
          <Pressable onPress={onClose} hitSlop={10} style={styles.close}>
            <Ionicons name="close" size={20} color={COLORS.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text style={styles.hint}>{t("mp.counterHint")}</Text>
          {lastCounter && (
            <View style={styles.warn}>
              <Ionicons name="alert-circle-outline" size={18} color="#B45309" />
              <Text style={styles.warnText}>{t("mp.counterLastWarn")}</Text>
            </View>
          )}
          {shown.map((k) => {
            const on = editing.includes(k);
            const canEdit = editable(k);
            return (
              <Animated.View key={k} entering={FadeIn} style={[styles.term, on && styles.termOn]}>
                <View style={styles.termHead}>
                  <View style={styles.flex}>
                    <Text style={styles.label}>{t(`mp.${k === "startDate" ? "termStart" : k === "endDate" ? "termEnd" : k === "afterTrial" ? "termAfterTrial" : k === "logistics" ? "termLogistics" : `card${k[0].toUpperCase()}${k.slice(1)}`}`)}</Text>
                    {!on && <Text style={styles.value}>{termText(offer, k, t)}</Text>}
                  </View>
                  {canEdit ? (
                    <Pressable onPress={() => toggle(k)} style={[styles.change, on && styles.changeOn]}>
                      <Text style={[styles.changeText, on && styles.changeTextOn]}>{on ? t("mp.termAgreed") : t("mp.negChange")}</Text>
                    </Pressable>
                  ) : (
                    <Text style={styles.fixed}>
                      <Ionicons name="lock-closed" size={11} /> {t("mp.termFixed")}
                    </Text>
                  )}
                </View>
                {on && <View style={{ marginTop: 10 }}>{editor(k)}</View>}
              </Animated.View>
            );
          })}
          <Text style={[styles.label, { marginTop: 18 }]}>{t("mp.counterNoteLabel")}</Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder={t("mp.counterNotePh")}
            placeholderTextColor={COLORS.subtle}
            multiline
            style={[styles.input, styles.textarea]}
          />
          {!!error && <Text style={styles.error}>{error}</Text>}
        </ScrollView>
        <View style={styles.footer}>
          <Button title={t("mp.counterSend")} icon="swap-horizontal" onPress={send} loading={sending} disabled={changes.length === 0} style={styles.flex} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { flex: 1, backgroundColor: COLORS.white },
  head: { flexDirection: "row", alignItems: "center", padding: 20, paddingBottom: 10 },
  title: { flex: 1, fontSize: 20, fontWeight: "700", color: COLORS.ink },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  body: { padding: 20, paddingTop: 4, paddingBottom: 40 },
  hint: { fontSize: 14, color: COLORS.muted, lineHeight: 20, marginBottom: 14 },
  warn: { flexDirection: "row", gap: 8, padding: 12, borderRadius: RADIUS.md, backgroundColor: "#FFFBEB", marginBottom: 12 },
  warnText: { flex: 1, fontSize: 13, color: "#92400E", lineHeight: 18 },
  term: { padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, marginBottom: 10 },
  termOn: { borderColor: "#F59E0B", backgroundColor: "#FFFBEB" },
  termHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  label: { fontSize: 12, color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.5 },
  value: { fontSize: 15, color: COLORS.ink, marginTop: 3 },
  change: { height: 32, paddingHorizontal: 12, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, justifyContent: "center" },
  changeOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  changeText: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  changeTextOn: { color: COLORS.primaryDark },
  fixed: { fontSize: 12, fontWeight: "600", color: COLORS.muted },
  seg: { flexDirection: "row", backgroundColor: COLORS.surface, borderRadius: RADIUS.pill, padding: 3 },
  segBtn: { flex: 1, height: 34, borderRadius: RADIUS.pill, alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: COLORS.white },
  segText: { fontSize: 13, color: COLORS.muted },
  segTextOn: { color: COLORS.ink, fontWeight: "700" },
  salaryRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  currency: { fontSize: 15, fontWeight: "700", color: COLORS.muted },
  input: { fontFamily: FONT.regular, minHeight: 44, paddingHorizontal: 14, fontSize: 15, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  textarea: { minHeight: 90, paddingTop: 12, textAlignVertical: "top", marginTop: 8 },
  error: { fontSize: 13, color: COLORS.danger, marginTop: 10 },
  footer: { padding: 16, paddingBottom: 30, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
});
