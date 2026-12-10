import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, ReactNode, useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInLeft, FadeInRight, LinearTransition, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { PaidBy, ProposalOffer, TermKey, termsFor, termHasValue } from "../proposal";
import { COLORS, FONT, RADIUS } from "../theme";
import Button from "../ui/Button";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";
import Avatar from "./Avatar";
import Crest from "./Crest";
import ProposalCard from "./ProposalCard";
import Text from "./AppText";
import { track } from "../analytics";

type Org = { id?: string; name: string; logoUrl?: string };
type Props = {
  visible: boolean;
  recipient: { id: string; name: string; imgUrl?: string | null };
  myClub?: Org | null; // club actual de mi trayectoria (sale solo, como en la web)
  onClose: () => void;
  onSent: () => void;
};
type Icon = ComponentProps<typeof Ionicons>["name"];
type StepKey = "type" | "club" | "terms" | "extras" | "review";
const STEPS: StepKey[] = ["type", "club", "terms", "extras", "review"];
const CURRENCIES = ["EUR", "USD", "GBP"];
const PERIODS = ["MONTH", "YEAR", "SEASON"];
const DURATIONS = ["dur6m", "dur1s", "dur2s"];
const PAID: PaidBy[] = ["CLUB", "PLAYER", "SHARED"];
const DOCS = ["PASSPORT", "MEDICAL", "RELEASE_LETTER", "INSURANCE", "BOOTS_KIT"];
const PERKS: { k: "housing" | "flights" | "perDiem" | "car" | "gym"; label: string; icon: Icon }[] = [
  { k: "housing", label: "mp.cardHousing", icon: "bed-outline" },
  { k: "flights", label: "mp.cardFlights", icon: "airplane-outline" },
  { k: "perDiem", label: "mp.cardPerDiem", icon: "restaurant-outline" },
  { k: "car", label: "mp.cardCar", icon: "car-outline" },
  { k: "gym", label: "mp.cardGym", icon: "barbell-outline" },
];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => {
  const d = new Date(`${s}T12:00:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const nice = (s: string, lang: string) => new Date(`${s}T12:00:00`).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" });

// "Enviar propuesta" de la web, en pasos: tipo, club y liga, condiciones, lo que incluye y revisión.
// Usa el cupo y las reglas del servidor (verificado, plan, límite del mes).
export default function SendProposalSheet({ visible, recipient, myClub, onClose, onSent }: Props) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [quota, setQuota] = useState<api.ProposalQuota | null>(null);
  const [type, setType] = useState<"TRIAL" | "CONTRACT">("CONTRACT");
  const [org, setOrg] = useState<Org | null>(myClub ?? null);
  const [league, setLeague] = useState<Org | null>(null);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [period, setPeriod] = useState("MONTH");
  const [duration, setDuration] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [afterAmount, setAfterAmount] = useState("");
  const [afterDuration, setAfterDuration] = useState("");
  const [travelPaidBy, setTravel] = useState<PaidBy | null>(null);
  const [stayPaidBy, setStay] = useState<PaidBy | null>(null);
  const [documents, setDocuments] = useState<string[]>([]);
  const [perks, setPerks] = useState<Record<string, boolean | null>>({});
  const [bonuses, setBonuses] = useState("");
  const [requirements, setRequirements] = useState("");
  const [message, setMessage] = useState("");
  const [fixed, setFixed] = useState<TermKey[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setStep(0);
    setSent(false);
    setError("");
    setOrg((o) => o ?? myClub ?? null);
    api.fetchProposalQuota().then(setQuota);
  }, [visible, myClub]);

  const isTrial = type === "TRIAL";
  const offer: ProposalOffer = {
    type,
    organization: org ?? { name: "" },
    league,
    position: "",
    salaryAmount: !isTrial && amount.trim() ? Number(amount) : null,
    salaryCurrency: !isTrial && amount.trim() ? currency : null,
    salaryPeriod: !isTrial && amount.trim() ? period : null,
    bonuses: isTrial ? "" : bonuses.trim(),
    housing: perks.housing ?? null,
    flights: perks.flights ?? null,
    perDiem: perks.perDiem ?? null,
    car: perks.car ?? null,
    gym: perks.gym ?? null,
    duration: isTrial ? "" : duration.trim(),
    startDate: startDate || null,
    endDate: isTrial ? endDate || null : null,
    requirements: isTrial ? "" : requirements.trim(),
    afterTrial:
      isTrial && (afterAmount.trim() || afterDuration.trim())
        ? {
            salaryAmount: afterAmount.trim() ? Number(afterAmount) : null,
            salaryCurrency: afterAmount.trim() ? currency : null,
            salaryPeriod: afterAmount.trim() ? period : null,
            duration: afterDuration.trim(),
            housing: null,
            flights: null,
            perDiem: null,
            bonuses: "",
          }
        : null,
    logistics: isTrial ? { travelPaidBy, stayPaidBy, meetingPoint: "", documents } : null,
  };
  const k = STEPS[step];
  const datesBad = isTrial && (!startDate || !endDate || endDate < startDate);
  const canNext = k === "club" ? !!org?.name.trim() : k === "terms" ? !datesBad : true;
  const blocked = quota && !quota.allowed && quota.reason ? quota.reason : null;

  const go = (i: number, d: 1 | -1) => {
    setDir(d);
    setStep(i);
  };
  const send = async () => {
    setSending(true);
    setError("");
    try {
      const r = await api.sendProposal(recipient.id, offer, fixed, message.trim());
      if (typeof r?.remaining === "number") setQuota((q) => (q ? { ...q, remaining: r.remaining } : q));
      feedback.success();
      setSent(true);
      onSent();
    } catch (e) {
      haptic.error();
      setError((e as Error)?.message || t("mp.errSend"));
    } finally {
      setSending(false);
    }
  };

  let body: ReactNode = null;
  if (sent)
    body = (
      <Animated.View entering={ZoomIn.duration(320)} style={styles.done}>
        <View style={styles.doneIcon}>
          <Ionicons name="paper-plane" size={30} color={COLORS.white} />
        </View>
        <Text style={styles.h1c}>{t("mp.sentTitle")}</Text>
        <Text style={styles.leadc}>{t("mp.sentText", { name: recipient.name })}</Text>
        <Text style={styles.small}>{t("mp.sentNext")}</Text>
        <Button title={t("pf.close")} onPress={onClose} style={{ alignSelf: "stretch", marginTop: 20 }} />
      </Animated.View>
    );
  else if (blocked)
    body = (
      <View style={styles.done}>
        <View style={[styles.doneIcon, { backgroundColor: "#F59E0B" }]}>
          <Ionicons name={blocked === "NOT_VERIFIED" ? "shield-outline" : "lock-closed-outline"} size={28} color={COLORS.white} />
        </View>
        <Text style={styles.h1c}>{t(`mp.blocked${cap(blocked)}Title`)}</Text>
        <Text style={styles.leadc}>{t(`mp.blocked${cap(blocked)}Text`)}</Text>
        {(blocked === "NO_PLAN" || blocked === "LIMIT") && (
          <Button title={t("plan.manageWeb")} icon="open-outline" variant="outline" onPress={() => (track("plans_web_opened", { from: "proposals" }), 0) || Linking.openURL("https://futbolink.net/manager-subscription")} style={{ alignSelf: "stretch", marginTop: 20 }} />
        )}
      </View>
    );
  else if (k === "type")
    body = (
      <View style={{ gap: 10 }}>
        {(["CONTRACT", "TRIAL"] as const).map((ty) => {
          const on = type === ty;
          return (
            <PressableScale
              key={ty}
              scaleTo={0.98}
              onPress={() => {
                haptic.select();
                setType(ty);
                setFixed([]);
                go(1, 1);
              }}
              style={[styles.big, on && styles.bigOn]}
            >
              <View style={[styles.bigIcon, on && { backgroundColor: COLORS.primary }]}>
                <Ionicons name={ty === "TRIAL" ? "stopwatch-outline" : "document-text-outline"} size={24} color={on ? COLORS.white : COLORS.primaryDark} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.bigTitle}>{t(`mp.type${ty}`)}</Text>
                <Text style={styles.bigDesc}>{t(`mp.qp${ty}Hint`)}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.subtle} />
            </PressableScale>
          );
        })}
      </View>
    );
  else if (k === "club")
    body = (
      <View>
        <OrgSearch label={t("mp.qpClub")} type="CLUB" value={org} mine={myClub ?? null} onChange={setOrg} />
        <View style={{ height: 22 }} />
        <OrgSearch label={`${t("mp.qpLeague")} (${t("mp.qpOptional")})`} type="LEAGUE" value={league} onChange={setLeague} />
      </View>
    );
  else if (k === "terms")
    body = isTrial ? (
      <View>
        <Label text={t("mp.qpFrom")} />
        <DateField value={startDate} onChange={setStartDate} lang={i18n.language} />
        <Label text={t("mp.qpTo")} />
        <View style={styles.chips}>
          {[
            [7, "mp.qp1Week"],
            [14, "mp.qp2Weeks"],
          ].map(([d, key]) => (
            <Chip key={key as string} on={!!startDate && endDate === addDays(startDate, d as number)} label={t(key as string)} onPress={() => startDate && setEndDate(addDays(startDate, d as number))} />
          ))}
        </View>
        <DateField value={endDate} onChange={setEndDate} lang={i18n.language} />
        {!!startDate && !!endDate && endDate < startDate && <Text style={styles.error}>{t("mp.errDates")}</Text>}

        <Label text={`${t("mp.qpIfPasses")} (${t("mp.qpOptional")})`} />
        <Text style={styles.small}>{t("mp.afterHint")}</Text>
        <MoneyRow amount={afterAmount} setAmount={setAfterAmount} currency={currency} setCurrency={setCurrency} period={period} setPeriod={setPeriod} />
        <View style={[styles.chips, { marginTop: 10 }]}>
          {DURATIONS.map((d) => (
            <Chip key={d} on={afterDuration === t(`mp.${d}`)} label={t(`mp.${d}`)} onPress={() => setAfterDuration(afterDuration === t(`mp.${d}`) ? "" : t(`mp.${d}`))} />
          ))}
        </View>

        <Label text={t("mp.logTitle")} />
        <Text style={styles.small}>{t("mp.logHint")}</Text>
        {[
          ["mp.logTravel", travelPaidBy, setTravel],
          ["mp.logStay", stayPaidBy, setStay],
        ].map(([lbl, val, set]) => (
          <View key={lbl as string} style={{ marginTop: 10 }}>
            <Text style={styles.sub}>{t(lbl as string)}</Text>
            <View style={styles.chips}>
              {PAID.map((p) => (
                <Chip key={p} on={val === p} label={t(`mp.paidBy${p}`)} onPress={() => (set as (v: PaidBy | null) => void)(val === p ? null : p)} />
              ))}
            </View>
          </View>
        ))}
        <Text style={[styles.sub, { marginTop: 12 }]}>{t("mp.logDocs")}</Text>
        <View style={styles.chips}>
          {DOCS.map((d) => (
            <Chip key={d} on={documents.includes(d)} label={t(`mp.doc${d}`)} onPress={() => setDocuments((c) => (c.includes(d) ? c.filter((x) => x !== d) : [...c, d]))} />
          ))}
        </View>
      </View>
    ) : (
      <View>
        <Label text={`${t("mp.qpSalary")} (${t("mp.qpOptional")})`} />
        <MoneyRow amount={amount} setAmount={setAmount} currency={currency} setCurrency={setCurrency} period={period} setPeriod={setPeriod} />
        <Label text={t("mp.qpDuration")} />
        <View style={styles.chips}>
          {DURATIONS.map((d) => (
            <Chip key={d} on={duration === t(`mp.${d}`)} label={t(`mp.${d}`)} onPress={() => setDuration(duration === t(`mp.${d}`) ? "" : t(`mp.${d}`))} />
          ))}
        </View>
        <TextInput value={duration} onChangeText={setDuration} placeholder={t("mp.durationPh")} placeholderTextColor={COLORS.subtle} style={[styles.input, { marginTop: 10 }]} />
        <Label text={`${t("mp.qpStart")} (${t("mp.qpOptional")})`} />
        <DateField value={startDate} onChange={setStartDate} lang={i18n.language} />
        <Label text={`${t("mp.cardBonuses")} (${t("mp.qpOptional")})`} />
        <TextInput value={bonuses} onChangeText={setBonuses} placeholderTextColor={COLORS.subtle} style={styles.input} />
      </View>
    );
  else if (k === "extras")
    body = (
      <View>
        <Label text={t("mp.qpIncludes")} />
        <View style={styles.perks}>
          {PERKS.map((p) => {
            const on = perks[p.k] === true;
            return (
              <PressableScale key={p.k} scaleTo={0.96} onPress={() => (haptic.select(), setPerks((c) => ({ ...c, [p.k]: on ? null : true })))} style={[styles.perk, on && styles.perkOn]}>
                <Ionicons name={on ? "checkmark-circle" : p.icon} size={20} color={on ? COLORS.primary : COLORS.muted} />
                <Text style={[styles.perkText, on && { color: COLORS.primaryDark, fontWeight: "700" }]}>{t(p.label)}</Text>
              </PressableScale>
            );
          })}
        </View>
        {!isTrial && (
          <>
            <Label text={`${t("mp.requirementsLabel")} (${t("mp.qpOptional")})`} />
            <TextInput value={requirements} onChangeText={setRequirements} placeholder={t("mp.requirementsPh")} placeholderTextColor={COLORS.subtle} style={styles.input} />
          </>
        )}
        <Label text={`${t("mp.counterNoteLabel")}`} />
        <TextInput value={message} onChangeText={setMessage} placeholder={t("mp.counterNotePh")} placeholderTextColor={COLORS.subtle} multiline style={[styles.input, styles.textarea]} />
      </View>
    );
  else if (k === "review") {
    const negotiable = termsFor(type).filter((tk) => termHasValue(offer, tk));
    body = (
      <View>
        <Text style={styles.small}>{t("mp.reviewHint", { name: recipient.name })}</Text>
        <View style={{ height: 10 }} />
        <ProposalCard offer={offer} senderName={t("mp.youLabel")} status="OPEN" />
        {negotiable.length > 0 && (
          <>
            <Label text={t("mp.fixedTitle", { defaultValue: t("mp.termFixed") })} />
            <Text style={styles.small}>{t("mp.sumHint")}</Text>
            <View style={[styles.chips, { marginTop: 8 }]}>
              {negotiable.map((tk) => (
                <Chip
                  key={tk}
                  on={fixed.includes(tk)}
                  icon={fixed.includes(tk) ? "lock-closed" : "lock-open-outline"}
                  label={t(`mp.${tk === "startDate" ? "termStart" : tk === "endDate" ? "termEnd" : tk === "afterTrial" ? "termAfterTrial" : tk === "logistics" ? "termLogistics" : `card${tk[0].toUpperCase()}${tk.slice(1)}`}`)}
                  onPress={() => setFixed((c) => (c.includes(tk) ? c.filter((x) => x !== tk) : [...c, tk]))}
                />
              ))}
            </View>
          </>
        )}
        {quota && !quota.unlimited && <Text style={[styles.small, { marginTop: 14 }]}>{t("mp.qpQuota", { n: quota.remaining })}</Text>}
        {!!error && <Text style={styles.error}>{error}</Text>}
      </View>
    );
  }

  const last = k === "review";
  const titleKey = { type: "mp.qpStep1", club: "mp.qpS2", terms: "mp.qpS3", extras: "mp.qpIncludes", review: "mp.qpS4" }[k];
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.head}>
          {step > 0 && !sent && !blocked ? (
            <Pressable onPress={() => go(step - 1, -1)} hitSlop={10} style={styles.round}>
              <Ionicons name="chevron-back" size={20} color={COLORS.ink} />
            </Pressable>
          ) : (
            <View style={{ width: 36 }} />
          )}
          <View style={styles.track}>
            {!sent && !blocked && <Animated.View layout={LinearTransition} style={[styles.fill, { width: `${((step + 1) / STEPS.length) * 100}%` }]} />}
          </View>
          <Pressable onPress={onClose} hitSlop={10} style={styles.round}>
            <Ionicons name="close" size={20} color={COLORS.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {!sent && !blocked && (
            <View style={styles.to}>
              <Avatar name={recipient.name} uri={recipient.imgUrl ?? undefined} size={36} />
              <Text style={styles.toText} numberOfLines={1}>
                {t("mp.qpTitle")} · <Text style={{ fontWeight: "700", color: COLORS.ink }}>{recipient.name}</Text>
              </Text>
            </View>
          )}
          {quota === null ? (
            <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
          ) : (
            <Animated.View key={sent ? "sent" : blocked ? "blocked" : k} entering={dir === 1 ? FadeInRight.duration(240) : FadeInLeft.duration(240)}>
              {!sent && !blocked && <Text style={styles.h1}>{t(titleKey).replace(/^\d+\s*·\s*/, "")}</Text>}
              {body}
            </Animated.View>
          )}
        </ScrollView>
        {!sent && !blocked && quota !== null && k !== "type" && (
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
            <Button
              title={last ? t("mp.sendProposal") : t("wiz.next")}
              icon={last ? "paper-plane-outline" : undefined}
              onPress={() => (last ? send() : go(step + 1, 1))}
              disabled={!canNext}
              loading={last && sending}
              style={styles.flex}
            />
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const cap = (r: string) => ({ ROLE: "Role", NOT_VERIFIED: "Verify", NO_PLAN: "Plan", LIMIT: "Limit", BLOCKED: "Suspended" })[r] ?? r;

function Label({ text }: { text: string }) {
  return <Text style={styles.label}>{text}</Text>;
}
function Chip({ on, label, icon, onPress }: { on: boolean; label: string; icon?: Icon; onPress: () => void }) {
  return (
    <Pressable onPress={() => (haptic.select(), onPress())} style={[styles.chip, on && styles.chipOn]}>
      {!!icon && <Ionicons name={icon} size={13} color={on ? COLORS.primaryDark : COLORS.muted} />}
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}
function MoneyRow(p: { amount: string; setAmount: (v: string) => void; currency: string; setCurrency: (v: string) => void; period: string; setPeriod: (v: string) => void }) {
  const { t } = useTranslation();
  return (
    <View>
      <View style={styles.moneyRow}>
        <TextInput
          value={p.amount}
          onChangeText={(v) => p.setAmount(v.replace(/[^0-9]/g, ""))}
          keyboardType="number-pad"
          placeholder={t("mp.qpSalaryMonthPh")}
          placeholderTextColor={COLORS.subtle}
          style={[styles.input, styles.flex, { minWidth: 0 }]}
        />
        <View style={styles.seg}>
          {CURRENCIES.map((c) => (
            <Pressable key={c} onPress={() => p.setCurrency(c)} style={[styles.segBtn, p.currency === c && styles.segOn]}>
              <Text style={[styles.segText, p.currency === c && styles.segTextOn]}>{c === "EUR" ? "€" : c === "USD" ? "$" : "£"}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={[styles.chips, { marginTop: 10 }]}>
        {PERIODS.map((x) => (
          <Chip key={x} on={p.period === x} label={t(`mp.period${x}`)} onPress={() => p.setPeriod(x)} />
        ))}
      </View>
    </View>
  );
}
function DateField({ value, onChange, lang }: { value: string; onChange: (v: string) => void; lang: string }) {
  const { t } = useTranslation();
  const today = iso(new Date());
  return (
    <View>
      <View style={styles.chips}>
        {[
          [0, "cbx.today"],
          [7, "cbx.in1week"],
          [14, "cbx.in2weeks"],
          [30, "cbx.in1month"],
        ].map(([d, key]) => (
          <Chip key={key as string} on={value === addDays(today, d as number)} label={t(key as string)} onPress={() => onChange(addDays(today, d as number))} />
        ))}
      </View>
      <View style={[styles.moneyRow, { marginTop: 8 }]}>
        <TextInput
          value={value}
          onChangeText={(v) => onChange(v.replace(/[^0-9-]/g, "").slice(0, 10))}
          placeholder="AAAA-MM-DD"
          placeholderTextColor={COLORS.subtle}
          keyboardType="numbers-and-punctuation"
          style={[styles.input, styles.flex]}
        />
        {/^\d{4}-\d{2}-\d{2}$/.test(value) && <Text style={styles.dateNice}>{nice(value, lang)}</Text>}
      </View>
    </View>
  );
}
function OrgSearch({ label, type, value, mine, onChange }: { label: string; type: "CLUB" | "LEAGUE"; value: Org | null; mine?: Org | null; onChange: (o: Org | null) => void }) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [list, setList] = useState<api.OrgOption[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return setList([]);
    setLoading(true);
    const id = setTimeout(() => {
      api
        .searchPages({ q: term, type, limit: 12 })
        .then((r) => setList(r.data.map((p) => ({ id: p.id, name: p.name ?? "", type: p.type ?? "", logo: p.logoUrl ?? null }))))
        .catch(() => setList([]))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(id);
  }, [q, type]);
  return (
    <View>
      <Label text={label} />
      {value ? (
        <Animated.View entering={FadeIn} style={styles.picked}>
          <Crest name={value.name} logo={value.logoUrl ?? null} size={36} />
          <View style={styles.flex}>
            <Text style={styles.pickedName} numberOfLines={1}>
              {value.name}
            </Text>
            {mine && mine.name === value.name && <Text style={styles.small}>{t("mp.qpYourClub")}</Text>}
          </View>
          <Pressable onPress={() => onChange(null)} hitSlop={8}>
            <Text style={styles.link}>{t("mp.qpChange")}</Text>
          </Pressable>
        </Animated.View>
      ) : (
        <>
          {mine && (
            <Pressable onPress={() => onChange(mine)} style={styles.mine}>
              <Crest name={mine.name} logo={mine.logoUrl ?? null} size={28} />
              <Text style={styles.mineText}>
                {t("mp.qpYourClub")}: <Text style={{ fontWeight: "700" }}>{mine.name}</Text>
              </Text>
            </Pressable>
          )}
          <View style={styles.search}>
            <Ionicons name="search" size={16} color={COLORS.muted} />
            <TextInput value={q} onChangeText={setQ} placeholder={label} placeholderTextColor={COLORS.muted} style={styles.searchInput} autoCorrect={false} />
            {loading && <ActivityIndicator size="small" color={COLORS.primary} />}
          </View>
          {list.map((o) => (
            <Pressable key={o.id} onPress={() => onChange({ id: o.id, name: o.name, logoUrl: o.logo ?? undefined })} style={styles.result}>
              <Crest name={o.name} logo={o.logo} size={30} />
              <Text style={[styles.flex, styles.resultText]} numberOfLines={1}>
                {o.name}
              </Text>
            </Pressable>
          ))}
          {q.trim().length >= 2 && !loading && (
            <Pressable onPress={() => onChange({ name: q.trim() })} style={styles.result}>
              <Ionicons name="create-outline" size={20} color={COLORS.primaryDark} />
              <Text style={[styles.flex, styles.resultText]}>“{q.trim()}”</Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { flex: 1, backgroundColor: COLORS.white },
  head: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 6 },
  round: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.divider, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  body: { padding: 22, paddingTop: 10, paddingBottom: 40 },
  to: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  toText: { flex: 1, fontSize: 14, color: COLORS.muted },
  h1: { fontSize: 26, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.6, marginBottom: 18 },
  h1c: { fontSize: 22, fontWeight: "700", color: COLORS.ink, textAlign: "center", marginTop: 16 },
  leadc: { fontSize: 15, color: COLORS.muted, textAlign: "center", lineHeight: 22, marginTop: 8 },
  done: { alignItems: "center", paddingTop: 40 },
  doneIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  big: { flexDirection: "row", alignItems: "center", gap: 14, padding: 18, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border },
  bigOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  bigIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  bigTitle: { fontSize: 17, fontWeight: "700", color: COLORS.ink },
  bigDesc: { fontSize: 14, color: COLORS.muted, marginTop: 2 },
  label: { fontSize: 14, fontWeight: "700", color: COLORS.ink, marginTop: 20, marginBottom: 8 },
  sub: { fontSize: 13, fontWeight: "600", color: COLORS.ink, marginBottom: 6 },
  small: { fontSize: 13, color: COLORS.muted, lineHeight: 18 },
  input: { fontFamily: FONT.regular, minHeight: 48, paddingHorizontal: 14, fontSize: 16, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  textarea: { minHeight: 100, paddingTop: 12, textAlignVertical: "top" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, height: 36, paddingHorizontal: 13, borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  chipText: { fontSize: 13, color: COLORS.ink },
  chipTextOn: { color: COLORS.primaryDark, fontWeight: "700" },
  moneyRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  seg: { flexDirection: "row", backgroundColor: COLORS.surface, borderRadius: RADIUS.pill, padding: 3 },
  segBtn: { width: 32, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: COLORS.white },
  segText: { fontSize: 15, color: COLORS.muted },
  segTextOn: { color: COLORS.ink, fontWeight: "700" },
  dateNice: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  perks: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  perk: { width: "47%", flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 10, height: 52, paddingHorizontal: 14, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border },
  perkOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  perkText: { fontSize: 14, color: COLORS.ink },
  picked: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  pickedName: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  link: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  mine: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.primaryBorder, marginBottom: 10 },
  mineText: { flex: 1, fontSize: 14, color: COLORS.ink },
  search: { flexDirection: "row", alignItems: "center", gap: 8, height: 46, paddingHorizontal: 14, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface },
  searchInput: { flex: 1, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink, padding: 0 },
  result: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider },
  resultText: { fontSize: 15, color: COLORS.ink },
  error: { fontSize: 13, color: COLORS.danger, marginTop: 10 },
  footer: { flexDirection: "row", paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
});
