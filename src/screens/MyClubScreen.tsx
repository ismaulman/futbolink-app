import { Ionicons } from "@expo/vector-icons";
import { ReactNode, useState } from "react";
import Flag from "../components/Flag";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import { POSITIONS, Player } from "../data";
import { tc } from "../i18n";
import { AGE_PRESETS, BUDGETS, ClubNeeds, EMPTY_NEEDS, MY_CLUB, fitWith, suggestedFor } from "../scouting";
import { COLORS, RADIUS } from "../theme";

type Props = {
  needs: ClubNeeds | null;
  onSave: (needs: ClubNeeds | null) => void;
  onOpenPlayer: (player: Player) => void;
  onBack: () => void;
};

const STEPS = 6;

// Mi club (/mi-club): una pregunta por pantalla con botones grandes. Al terminar queda el
// resumen de lo que busca el club y los jugadores que encajan con cada puesto.
export default function MyClubScreen({ needs, onSave, onOpenPlayer, onBack }: Props) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(!needs);
  const [form, setForm] = useState<ClubNeeds>(needs ?? EMPTY_NEEDS);
  const [step, setStep] = useState(0);

  const set = <K extends keyof ClubNeeds>(k: K, v: ClubNeeds[K]) => setForm((f) => ({ ...f, [k]: v }));
  const ageKey = (n: ClubNeeds) => AGE_PRESETS.find((a) => a.min === n.minAge && a.max === n.maxAge)?.key ?? "ageAny";

  const Option = ({ on, onPress, children }: { on: boolean; onPress: () => void; children: ReactNode }) => (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.option, on && styles.optionOn, pressed && !on && styles.pressed]}>
      <Text style={[styles.optionText, on && styles.optionTextOn]}>{children}</Text>
      <View style={[styles.tick, on && styles.tickOn]}>{on && <Ionicons name="checkmark" size={14} color={COLORS.brand} />}</View>
    </Pressable>
  );

  // ------------------------------------------------------------ preguntas
  if (editing) {
    const canNext = step !== 0 || form.positions.length > 0;
    const last = step === STEPS - 1;
    const body = () => {
      switch (step) {
        case 0:
          return POSITIONS.filter((p) => p !== "Todas").map((p) => {
            const on = form.positions.includes(p);
            return (
              <Option key={p} on={on} onPress={() => set("positions", on ? form.positions.filter((x) => x !== p) : [...form.positions, p])}>
                {tc(p)}
              </Option>
            );
          });
        case 1:
          return AGE_PRESETS.map((a) => (
            <Option
              key={a.key}
              on={ageKey(form) === a.key}
              onPress={() => setForm((f) => ({ ...f, minAge: a.min, maxAge: a.max }))}
            >
              {t("scout." + a.key)}
            </Option>
          ));
        case 2:
          return [
            <Option key="eu" on={form.euOnly} onPress={() => set("euOnly", true)}>
              {t("scout.euOnly")}
            </Option>,
            <Option key="all" on={!form.euOnly} onPress={() => set("euOnly", false)}>
              {t("scout.euAndNonEu")}
            </Option>,
          ];
        case 3:
          return [
            <Option key="any" on={!form.budget} onPress={() => set("budget", null)}>
              {t("scout.budgetAny")}
            </Option>,
            ...BUDGETS.map((b) => (
              <Option key={b.value} on={form.budget === b.value} onPress={() => set("budget", b.value)}>
                {b.label}
              </Option>
            )),
          ];
        case 4:
          return (
            [
              ["IMMEDIATE", "availNow"],
              ["WITHIN_3_MONTHS", "avail3m"],
              [null, "availAny"],
            ] as const
          ).map(([v, k]) => (
            <Option key={k} on={form.availability === v} onPress={() => set("availability", v)}>
              {t("scout." + k)}
            </Option>
          ));
        default:
          return (
            <TextInput
              value={form.notes}
              onChangeText={(v) => set("notes", v)}
              placeholder={t("scout.notesPh")}
              placeholderTextColor={COLORS.subtle}
              multiline
              style={styles.notes}
            />
          );
      }
    };

    return (
      <View style={styles.screen}>
        <ScreenHeader title={t("scout.clubTitle")} onBack={() => (step > 0 ? setStep(step - 1) : needs ? setEditing(false) : onBack())} />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {step === 0 && <Text style={styles.hint}>{t("scout.clubSub")}</Text>}
          <View style={styles.progress}>
            {Array.from({ length: STEPS }, (_, i) => (
              <View key={i} style={[styles.bar, i <= step && styles.barOn]} />
            ))}
          </View>
          <Text style={styles.club}>
            {MY_CLUB.name} · {MY_CLUB.season}
          </Text>
          <Text style={styles.question}>{t("scout.q" + (step + 1))}</Text>
          {step === 0 && <Text style={styles.qHint}>{t("scout.q1Hint")}</Text>}
          {step === STEPS - 1 && <Text style={styles.qHint}>{t("scout.optional")}</Text>}
          <View style={styles.options}>{body()}</View>

          <View style={styles.nav}>
            {step > 0 && (
              <Pressable onPress={() => setStep(step - 1)} style={({ pressed }) => [styles.ghost, pressed && styles.pressed]}>
                <Text style={styles.ghostText}>{t("scout.back")}</Text>
              </Pressable>
            )}
            <Pressable
              disabled={!canNext}
              onPress={() => {
                if (!last) return setStep(step + 1);
                onSave({ ...form, updatedDaysAgo: 0 });
                setEditing(false);
                setStep(0);
              }}
              style={({ pressed }) => [styles.primary, styles.flex, !canNext && styles.off, pressed && styles.dim]}
            >
              <Text style={styles.primaryText}>{last ? (needs ? t("scout.update") : t("scout.publish")) : t("scout.next")}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ------------------------------------------------------------ resumen
  const n = needs ?? form;
  const facts = [
    { k: t("scout.ageRange"), v: t("scout." + ageKey(n)) },
    { k: t("scout.nationalityRule"), v: n.euOnly ? t("scout.euOnly") : t("scout.euAndNonEu") },
    { k: t("scout.budget"), v: BUDGETS.find((b) => b.value === n.budget)?.label ?? t("scout.budgetAny") },
    {
      k: t("scout.when"),
      v: n.availability === "IMMEDIATE" ? t("scout.availNow") : n.availability === "WITHIN_3_MONTHS" ? t("scout.avail3m") : t("scout.availAny"),
    },
  ];

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("scout.clubTitle")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>{t("scout.summaryTitle", { club: MY_CLUB.name })}</Text>
          <Text style={styles.small}>
            {MY_CLUB.season} · {t("scout.publicAt")}
          </Text>
          <View style={styles.posWrap}>
            {n.positions.map((p) => (
              <Text key={p} style={styles.pos}>
                {tc(p)}
              </Text>
            ))}
          </View>
          {facts.map((f) => (
            <View key={f.k} style={styles.fact}>
              <Text style={styles.factK}>{f.k}</Text>
              <Text style={styles.factV}>{f.v}</Text>
            </View>
          ))}
          {!!n.notes && <Text style={styles.notesShown}>{n.notes}</Text>}
          <View style={styles.summaryActions}>
            <Pressable onPress={() => { setForm(n); setStep(0); setEditing(true); }} hitSlop={6} style={styles.inline}>
              <Ionicons name="pencil-outline" size={15} color={COLORS.primaryDark} />
              <Text style={styles.link}>{t("scout.editSearch")}</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                onSave(null);
                setForm(EMPTY_NEEDS);
                setStep(0);
                setEditing(true);
              }}
              hitSlop={6}
              style={styles.inline}
            >
              <Ionicons name="trash-outline" size={15} color={COLORS.danger} />
              <Text style={[styles.link, { color: COLORS.danger }]}>{t("scout.clearSearch")}</Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.section}>{t("scout.suggested")}</Text>
        <Text style={styles.hint}>{t("scout.suggestedSub")}</Text>
        {n.positions.map((pos) => {
          const list = suggestedFor(pos, n);
          return (
            <View key={pos} style={styles.posBlock}>
              <Text style={styles.posTitle}>{tc(pos)}</Text>
              {list.length === 0 ? (
                <Text style={styles.small}>{t("scout.noSuggestions")}</Text>
              ) : (
                list.map((p) => {
                  const f = fitWith(p, n);
                  return (
                    <Pressable key={p.id} onPress={() => onOpenPlayer(p)} style={({ pressed }) => [styles.player, pressed && styles.pressed]}>
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>{p.name.charAt(0)}</Text>
                      </View>
                      <View style={styles.flex}>
                        <Text style={styles.playerName}>
                          <Flag country={p.country} size={13} /> {p.name}
                        </Text>
                        <Text style={styles.small}>
                          {p.age} · {p.club}
                        </Text>
                      </View>
                      {f.total > 0 && <Text style={styles.fit}>{t("scout.fitLine", { ok: f.ok, total: f.total })}</Text>}
                    </Pressable>
                  );
                })
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  flex: { flex: 1 },
  hint: { fontSize: 14, color: COLORS.muted, lineHeight: 20, marginBottom: 10 },
  progress: { flexDirection: "row", gap: 4, marginBottom: 14 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: COLORS.divider },
  barOn: { backgroundColor: COLORS.brand },
  club: { fontSize: 12, fontWeight: "600", color: COLORS.muted, textTransform: "uppercase" },
  question: { fontSize: 22, fontWeight: "600", color: COLORS.ink, marginTop: 6 },
  qHint: { fontSize: 13, color: COLORS.muted, marginTop: 4 },
  options: { marginTop: 14, gap: 8 },
  option: {
    minHeight: 54,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  optionOn: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  optionText: { flex: 1, fontSize: 16, fontWeight: "600", color: COLORS.ink },
  optionTextOn: { color: COLORS.white },
  tick: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  tickOn: { backgroundColor: COLORS.white, borderColor: COLORS.white },
  pressed: { backgroundColor: COLORS.surface },
  notes: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 12,
    fontSize: 15,
    color: COLORS.ink,
    textAlignVertical: "top",
  },
  nav: { flexDirection: "row", gap: 10, marginTop: 20 },
  ghost: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  ghostText: { fontSize: 15, fontWeight: "500", color: COLORS.ink },
  primary: {
    height: 48,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { fontSize: 15, fontWeight: "600", color: COLORS.white },
  off: { opacity: 0.4 },
  dim: { opacity: 0.85 },
  summary: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 16 },
  summaryTitle: { fontSize: 18, fontWeight: "600", color: COLORS.ink },
  small: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  posWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 },
  pos: {
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.primaryDark,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    overflow: "hidden",
  },
  fact: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  factK: { fontSize: 13, color: COLORS.muted },
  factV: { fontSize: 13, fontWeight: "500", color: COLORS.ink, flexShrink: 1, textAlign: "right", marginLeft: 10 },
  notesShown: { fontSize: 14, color: COLORS.ink, backgroundColor: COLORS.surface, borderRadius: RADIUS.sm, padding: 10, marginTop: 12 },
  summaryActions: { flexDirection: "row", gap: 20, marginTop: 14 },
  inline: { flexDirection: "row", alignItems: "center", gap: 5 },
  link: { fontSize: 14, fontWeight: "500", color: COLORS.primaryDark },
  section: { fontSize: 17, fontWeight: "600", color: COLORS.ink, marginTop: 24, marginBottom: 2 },
  posBlock: { marginTop: 12 },
  posTitle: { fontSize: 14, fontWeight: "600", color: COLORS.ink, marginBottom: 4 },
  player: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  playerName: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
  fit: { fontSize: 12, fontWeight: "600", color: COLORS.primaryDark },
});
