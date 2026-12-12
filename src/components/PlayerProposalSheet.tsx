// Propuesta del jugador al club que marcó "Me interesa" en su postulación (como la web).
// Pide sueldo (opcional), qué tiene que incluir, desde cuándo, duración y un mensaje corto.
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { COLORS, FONT, RADIUS } from "../theme";
import Button from "../ui/Button";
import { feedback, haptic } from "../ui/feedback";
import Text from "./AppText";
import VerifiedBadge from "./VerifiedBadge";

const CURRENCIES = ["EUR", "USD", "ARS", "GBP", "BRL", "MXN"];
const PERIODS = ["MONTH", "SEASON", "YEAR"] as const;
const STARTS = [0, 1, 3] as const; // meses desde hoy

type Props = {
  open: boolean;
  onClose: () => void;
  onSent: () => void;
  recruiterId: string;
  info: api.PlayerProposalInfo;
};

export default function PlayerProposalSheet({ open, onClose, onSent, recruiterId, info }: Props) {
  const { t } = useTranslation();
  const p = (k: string, o?: any): string => String(t(`pp.${k}`, o));
  const insets = useSafeAreaInsets();
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>("MONTH");
  const [start, setStart] = useState<number | null>(null);
  const [duration, setDuration] = useState("");
  const [perks, setPerks] = useState<Record<"housing" | "flights" | "perDiem", boolean | null>>({ housing: null, flights: null, perDiem: null });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (open) {
      setDone(false);
      setErr("");
      setBusy(false);
      if (info.jobCurrency && CURRENCIES.includes(info.jobCurrency.toUpperCase())) setCurrency(info.jobCurrency.toUpperCase());
    }
  }, [open]);

  const invalid = !!amount.trim() && (!Number.isFinite(Number(amount.replace(",", "."))) || Number(amount.replace(",", ".")) < 0);

  const send = async () => {
    if (busy) return;
    if (invalid) return setErr(p("invalidSalary"));
    setBusy(true);
    setErr("");
    try {
      const has = !!amount.trim();
      const startDate = start === null ? null : new Date(new Date().setMonth(new Date().getMonth() + start)).toISOString().slice(0, 10);
      await api.sendPlayerProposal({
        recruiterId,
        jobId: info.jobId,
        message: message.trim() || undefined,
        offer: {
          salaryAmount: has ? Number(amount.replace(",", ".")) : null,
          salaryCurrency: has ? currency : null,
          salaryPeriod: has ? period : null,
          ...perks,
          duration: duration.trim(),
          startDate,
        },
      });
      feedback.success();
      setDone(true);
      onSent();
    } catch (e) {
      haptic.error();
      setErr((e as Error)?.message || p("error"));
    } finally {
      setBusy(false);
    }
  };

  const perkRow = (key: "housing" | "flights" | "perDiem", icon: keyof typeof Ionicons.glyphMap) => (
    <View key={key} style={styles.perk}>
      <Ionicons name={icon} size={18} color={COLORS.ink} />
      <Text style={styles.perkName}>{p(key)}</Text>
      {([true, false] as const).map((v) => {
        const on = perks[key] === v;
        return (
          <Pressable key={String(v)} onPress={() => (haptic.select(), setPerks((x) => ({ ...x, [key]: on ? null : v })))} style={[styles.chip, on && styles.chipOn]}>
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{v ? p("yes") : p("no")}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.kav}>
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.head}>
              <Text style={styles.title}>{done ? p("doneTitle") : p("title")}</Text>
              <Pressable onPress={onClose} hitSlop={10} accessibilityLabel={p("close")}>
                <Ionicons name="close" size={24} color={COLORS.ink} />
              </Pressable>
            </View>
            {done ? (
              <Animated.View entering={FadeIn} style={styles.doneBox}>
                <Ionicons name="checkmark-circle" size={56} color={COLORS.primary} />
                <Text style={styles.doneText}>{p("doneText", { name: p("anonClub") })}</Text>
                <Button title={p("close")} onPress={onClose} style={{ alignSelf: "stretch", marginTop: 16 }} />
              </Animated.View>
            ) : (
              <>
                <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={{ paddingBottom: 8 }}>
                  <Animated.View entering={FadeInDown.duration(220)}>
                    {!!info.jobTitle && <Text style={styles.job}>{p("forJob", { job: info.jobTitle })}</Text>}
                    <View style={styles.trust}>
                      {info.recruiterVerified ? <VerifiedBadge size={16} /> : <Ionicons name="information-circle-outline" size={16} color={COLORS.muted} />}
                      <Text style={styles.trustText}>{info.recruiterVerified ? p("recruiterVerified") : p("recruiterUnverified")}</Text>
                    </View>
                    <Text style={styles.hint}>{p("hint", { name: p("anonClub") })}</Text>

                    <View style={styles.ref}>
                      <Text style={styles.refLabel}>{p("offerSalary")}</Text>
                      <Text style={styles.refValue}>{info.jobSalary ? `${info.jobSalary} ${info.jobCurrency ?? ""}`.trim() : p("offerSalaryNone")}</Text>
                    </View>

                    <Text style={styles.label}>{p("salary")}</Text>
                    <View style={styles.moneyRow}>
                      <TextInput value={amount} onChangeText={setAmount} placeholder={p("amountPh")} placeholderTextColor={COLORS.subtle} keyboardType="decimal-pad" style={[styles.input, { flex: 1 }]} />
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, maxWidth: 170 }} contentContainerStyle={{ gap: 6, alignItems: "center" }}>
                        {CURRENCIES.map((c) => (
                          <Pressable key={c} onPress={() => setCurrency(c)} style={[styles.chip, currency === c && styles.chipOn]}>
                            <Text style={[styles.chipText, currency === c && styles.chipTextOn]}>{c}</Text>
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>
                    {!!amount.trim() && (
                      <View style={styles.chips}>
                        {PERIODS.map((x) => (
                          <Pressable key={x} onPress={() => setPeriod(x)} style={[styles.chip, period === x && styles.chipOn]}>
                            <Text style={[styles.chipText, period === x && styles.chipTextOn]}>{p(`period${x}`)}</Text>
                          </Pressable>
                        ))}
                      </View>
                    )}

                    <Text style={styles.label}>{p("perks")}</Text>
                    {perkRow("housing", "bed-outline")}
                    {perkRow("flights", "airplane-outline")}
                    {perkRow("perDiem", "restaurant-outline")}

                    <Text style={styles.label}>{p("startDate")}</Text>
                    <View style={styles.chips}>
                      {STARTS.map((m) => (
                        <Pressable key={m} onPress={() => setStart(start === m ? null : m)} style={[styles.chip, start === m && styles.chipOn]}>
                          <Text style={[styles.chipText, start === m && styles.chipTextOn]}>{t(`pp2.start${m}`)}</Text>
                        </Pressable>
                      ))}
                    </View>

                    <Text style={styles.label}>{p("duration")}</Text>
                    <TextInput value={duration} onChangeText={setDuration} placeholder={p("durationPh")} placeholderTextColor={COLORS.subtle} maxLength={80} style={styles.input} />

                    <Text style={styles.label}>{p("note")}</Text>
                    <TextInput value={message} onChangeText={setMessage} placeholder={p("notePh")} placeholderTextColor={COLORS.subtle} multiline maxLength={600} style={[styles.input, styles.area]} />
                    {!!err && <Text style={styles.error}>{err}</Text>}
                  </Animated.View>
                </ScrollView>
                <Button title={busy ? p("sending") : p("send")} icon="paper-plane-outline" onPress={send} loading={busy} style={{ marginTop: 10 }} />
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  kav: { maxHeight: "94%" },
  scroll: { flexGrow: 0, flexShrink: 1 },
  sheet: { maxHeight: "100%", backgroundColor: COLORS.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  title: { fontSize: 20, fontWeight: "800", color: COLORS.ink },
  job: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  trust: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  trustText: { fontSize: 13, color: COLORS.muted },
  hint: { fontSize: 13, color: COLORS.muted, lineHeight: 18, marginTop: 8 },
  ref: { marginTop: 14, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  refLabel: { fontSize: 12, color: COLORS.primaryDark, fontWeight: "600" },
  refValue: { fontSize: 15, color: COLORS.ink, fontWeight: "700", marginTop: 2 },
  label: { fontSize: 13, fontWeight: "700", color: COLORS.ink, marginTop: 18, marginBottom: 8 },
  moneyRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: { fontFamily: FONT.regular, height: 46, paddingHorizontal: 14, fontSize: 15, color: COLORS.ink, borderRadius: RADIUS.sm, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  area: { height: 90, paddingTop: 12, textAlignVertical: "top" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  chip: { paddingHorizontal: 12, height: 34, justifyContent: "center", borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  chipTextOn: { color: COLORS.white },
  perk: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 },
  perkName: { flex: 1, fontSize: 14, color: COLORS.ink },
  error: { fontSize: 13, color: COLORS.danger, marginTop: 12 },
  doneBox: { alignItems: "center", paddingVertical: 16 },
  doneText: { fontSize: 15, color: COLORS.muted, textAlign: "center", marginTop: 8 },
});
