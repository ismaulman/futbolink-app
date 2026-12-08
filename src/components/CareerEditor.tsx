import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import Flag from "./Flag";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { CATEGORIES, CareerEntry, EMPTY_CAREER, LEVELS, durationOf, parseMonth, sortCareer, validateCareer } from "../career";
import { tc } from "../i18n";
import { CLUBS, LEAGUES, leagueById } from "../orgs";
import { flagOf } from "../playerProfile";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import Chips from "../ui/Chips";
import CountryField from "../ui/CountryField";
import Input from "../ui/Input";
import MonthYearField from "../ui/MonthYearField";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";
import Text from "./AppText";
import Crest from "./Crest";

type Props = { value: CareerEntry[]; onChange: (next: CareerEntry[]) => void; staff?: boolean };

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

// Trayectoria estilo LinkedIn: lista de clubes con escudo, liga y duración; cada club
// se carga en una hoja con buscador de clubes, liga, categoría, nivel y fechas sin teclado.
export default function CareerEditor({ value, onChange, staff }: Props) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState<string | null>(null); // id, o "new"
  const [draft, setDraft] = useState<Omit<CareerEntry, "id">>(EMPTY_CAREER);
  const [current, setCurrent] = useState(false);
  const [clubQuery, setClubQuery] = useState("");
  const [error, setError] = useState("");

  const set = (patch: Partial<Omit<CareerEntry, "id">>) => setDraft((d) => ({ ...d, ...patch }));

  const open = (entry?: CareerEntry) => {
    setDraft(entry ? { ...EMPTY_CAREER, ...entry } : EMPTY_CAREER);
    setCurrent(entry ? !entry.end : value.length === 0);
    setClubQuery("");
    setError("");
    setEditing(entry ? entry.id : "new");
  };

  const suggestions = useMemo(() => {
    const q = norm(clubQuery.trim());
    if (q.length < 2) return [];
    return CLUBS.filter((c) => norm(c.name).includes(q) || norm(c.city).includes(q)).slice(0, 5);
  }, [clubQuery]);

  const countryLeagues = LEAGUES.filter((l) => l.country === draft.country);

  const monthLabel = (v: string) => {
    const p = parseMonth(v);
    if (!p) return "";
    try {
      const m = new Date(p.year, p.month - 1, 1).toLocaleString(i18n.language, { month: "short" }).replace(".", "");
      return `${m} ${p.year}`;
    } catch {
      return v;
    }
  };

  const dur = (c: CareerEntry) => durationOf(c.start, c.end, (k: string, o?: object) => String(t(k, o as never)));

  const save = (again: boolean) => {
    const entry = { ...draft, club: draft.club.trim(), league: draft.league.trim(), end: current ? "" : draft.end };
    const err = validateCareer(entry);
    if (err) {
      haptic.error();
      setError(err === "club" ? t("career.errClub") : err === "order" ? t("career.errOrder") : t("career.errDate"));
      return;
    }
    feedback.toggled();
    let next = value;
    if (editing === "new") next = [...value, { ...entry, id: `c${Date.now()}` }];
    else next = value.map((c) => (c.id === editing ? { ...entry, id: c.id } : c));
    // Si este es el club actual, el anterior "actual" se cierra en la fecha de inicio de este.
    if (current) next = next.map((c) => (c.club !== entry.club && !c.end ? { ...c, end: entry.start } : c));
    onChange(next);
    if (again) open();
    else setEditing(null);
  };

  const remove = () => {
    haptic.warning();
    onChange(value.filter((c) => c.id !== editing));
    setEditing(null);
  };

  return (
    <View>
      {value.length === 0 && <Text style={styles.empty}>{t("career.empty")}</Text>}

      {value.length > 0 && (
        <View style={styles.list}>
          {sortCareer(value).map((c, i, arr) => (
            <Animated.View key={c.id} entering={FadeInDown.delay(30 * i).duration(250)}>
              <PressableScale onPress={() => open(c)} scaleTo={0.99} style={[styles.item, i < arr.length - 1 && styles.divider]}>
                <Crest name={c.club} size={44} />
                <View style={styles.flex}>
                  <Text style={styles.club} numberOfLines={1}>
                    {c.club}
                  </Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {[c.league, tc(c.category), c.level ? tc(c.level) : ""].filter(Boolean).join(" · ")}
                  </Text>
                  <Text style={styles.sub}>
                    {monthLabel(c.start)} – {c.end ? monthLabel(c.end) : t("career.present")}
                    {dur(c) ? ` · ${dur(c)}` : ""}
                  </Text>
                  {!!c.country && (
                    <Text style={styles.sub}>
                      <Flag country={c.country} size={12} /> {tc(c.country)}
                    </Text>
                  )}
                </View>
                <Ionicons name="pencil-outline" size={18} color={COLORS.subtle} />
              </PressableScale>
            </Animated.View>
          ))}
        </View>
      )}

      <Button title={t("career.addClub")} icon="add" variant="outline" size="md" onPress={() => open()} style={styles.addBtn} />

      <Modal visible={editing !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setEditing(null)}>
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Pressable onPress={() => setEditing(null)} hitSlop={10}>
              <Text style={styles.cancel}>{t("career.cancel")}</Text>
            </Pressable>
            <Text style={styles.sheetTitle}>{editing === "new" ? t("career.addClub") : t("career.editClub")}</Text>
            <Pressable onPress={() => save(false)} hitSlop={10}>
              <Text style={styles.saveLink}>{t("career.save")}</Text>
            </Pressable>
          </View>

          <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {/* Club */}
              <Text style={styles.label}>{t("career.club")}</Text>
              {draft.club ? (
                <Animated.View entering={FadeIn.duration(150)} style={styles.chosen}>
                  <Crest name={draft.club} size={40} />
                  <View style={styles.flex}>
                    <Text style={styles.club}>{draft.club}</Text>
                    {!!draft.league && <Text style={styles.sub}>{draft.league}</Text>}
                  </View>
                  <Pressable onPress={() => set({ club: "" })} hitSlop={8}>
                    <Text style={styles.change}>{t("career.change")}</Text>
                  </Pressable>
                </Animated.View>
              ) : (
                <>
                  <View style={styles.search}>
                    <Ionicons name="search" size={17} color={COLORS.subtle} />
                    <TextInput
                      value={clubQuery}
                      onChangeText={setClubQuery}
                      placeholder={t("career.searchClub")}
                      placeholderTextColor={COLORS.subtle}
                      style={styles.searchInput}
                      autoCorrect={false}
                      autoFocus={editing === "new"}
                    />
                  </View>
                  {clubQuery.trim().length >= 2 && (
                    <View style={styles.results}>
                      {suggestions.map((c) => {
                        const lg = leagueById(c.leagueId);
                        return (
                          <Pressable
                            key={c.id}
                            onPress={() => {
                              haptic.select();
                              set({ club: c.name, league: lg?.name ?? draft.league, country: lg?.country ?? draft.country, level: lg?.level ?? draft.level });
                            }}
                            style={({ pressed }) => [styles.result, pressed && styles.pressed]}
                          >
                            <Crest name={c.name} size={34} />
                            <View style={styles.flex}>
                              <Text style={styles.resultTitle}>{c.name}</Text>
                              <Text style={styles.sub}>
                                {c.city} · {lg?.name}
                              </Text>
                            </View>
                          </Pressable>
                        );
                      })}
                      <Pressable
                        onPress={() => set({ club: clubQuery.trim() })}
                        style={({ pressed }) => [styles.result, pressed && styles.pressed]}
                      >
                        <View style={styles.plus}>
                          <Ionicons name="add" size={18} color={COLORS.primaryDark} />
                        </View>
                        <Text style={styles.resultTitle}>{t("career.useTyped", { name: clubQuery.trim() })}</Text>
                      </Pressable>
                    </View>
                  )}
                </>
              )}

              {/* País y liga */}
              <View style={styles.mtLg}>
                <CountryField label={t("career.country")} value={draft.country} onChange={(v: string) => set({ country: v })} />
              </View>
              <Text style={styles.label}>{t("career.league")}</Text>
              {countryLeagues.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
                  <Chips
                    options={countryLeagues.map((l) => ({ value: l.name, label: l.name }))}
                    value={draft.league}
                    onChange={(v: string) => {
                      const lg = LEAGUES.find((l) => l.name === v);
                      set({ league: v, level: v ? lg?.level ?? draft.level : draft.level });
                    }}
                  />
                </ScrollView>
              )}
              <Input
                label={countryLeagues.length ? t("career.leagueOther") : t("career.league")}
                value={countryLeagues.some((l) => l.name === draft.league) ? "" : draft.league}
                onChangeText={(v) => set({ league: v })}
              />

              {/* Categoría y nivel */}
              <Text style={styles.label}>{t("career.category")}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
                <Chips options={CATEGORIES.map((c) => ({ value: c, label: tc(c) }))} value={draft.category} onChange={(v: string) => set({ category: v || "Primera" })} />
              </ScrollView>
              <Text style={styles.label}>{t("career.level")}</Text>
              <View style={styles.segment}>
                {LEVELS.map((l) => {
                  const on = draft.level === l;
                  return (
                    <Pressable
                      key={l}
                      onPress={() => {
                        haptic.select();
                        set({ level: on ? "" : l });
                      }}
                      style={[styles.seg, on && styles.segOn]}
                    >
                      <Text style={[styles.segText, on && styles.segTextOn]}>{tc(l)}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Fechas */}
              <View style={styles.currentRow}>
                <Text style={styles.currentText}>{staff ? t("career.currentStaff") : t("career.current")}</Text>
                <Switch
                  value={current}
                  onValueChange={(v) => {
                    haptic.select();
                    setCurrent(v);
                  }}
                  trackColor={{ true: COLORS.primary, false: COLORS.border }}
                  thumbColor={COLORS.white}
                />
              </View>
              <View style={styles.dates}>
                <MonthYearField label={t("career.from")} value={draft.start} onChange={(v) => set({ start: v })} />
                {!current && <MonthYearField label={t("career.to")} value={draft.end} onChange={(v) => set({ end: v })} />}
              </View>

              <View style={styles.mtLg}>
                <Input label={t("career.achievements")} value={draft.achievements ?? ""} onChangeText={(v) => set({ achievements: v })} multiline style={styles.multi} />
              </View>

              {!!error && <Text style={styles.error}>{error}</Text>}

              <Button title={t("career.save")} onPress={() => save(false)} style={styles.mtLg} />
              {editing === "new" && <Button title={t("career.saveAndAdd")} variant="outline" onPress={() => save(true)} style={styles.mt} />}
              {editing !== "new" && <Button title={t("career.delete")} variant="ghost" onPress={remove} style={styles.mt} />}
              <View style={{ height: insets.bottom + 20 }} />
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  mt: { marginTop: 10 },
  mtLg: { marginTop: 18 },
  empty: { fontSize: 15, color: COLORS.muted, marginBottom: 14 },
  list: { borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden", backgroundColor: COLORS.white, ...SHADOW.card },
  item: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14, backgroundColor: COLORS.white },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  club: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  sub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  addBtn: { marginTop: 14 },
  sheet: { flex: 1, backgroundColor: COLORS.white },
  sheetHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    height: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  sheetTitle: { fontSize: 17, fontWeight: "600", color: COLORS.ink },
  cancel: { fontSize: 16, color: COLORS.muted },
  saveLink: { fontSize: 16, fontWeight: "600", color: COLORS.primaryDark },
  sheetBody: { padding: 20 },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8, marginTop: 6 },
  search: { height: 48, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14 },
  searchInput: { flex: 1, fontSize: 16, color: COLORS.ink, fontFamily: FONT.regular },
  results: { marginTop: 8, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  result: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: COLORS.white },
  pressed: { backgroundColor: COLORS.surface },
  resultTitle: { fontSize: 15, fontWeight: "500", color: COLORS.ink },
  plus: { width: 34, height: 34, borderRadius: 10, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  chosen: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  change: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  hScroll: { paddingBottom: 10 },
  segment: { flexDirection: "row", backgroundColor: COLORS.surface, borderRadius: RADIUS.sm, padding: 3 },
  seg: { flex: 1, height: 40, borderRadius: RADIUS.sm - 2, alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: COLORS.white, ...SHADOW.card },
  segText: { fontSize: 14, fontWeight: "500", color: COLORS.muted },
  segTextOn: { color: COLORS.ink, fontWeight: "600" },
  currentRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 22, marginBottom: 12 },
  currentText: { fontSize: 16, fontWeight: "500", color: COLORS.ink },
  dates: { gap: 10 },
  multi: { minHeight: 70, textAlignVertical: "top" },
  error: { fontSize: 14, color: COLORS.danger, marginTop: 12 },
});
