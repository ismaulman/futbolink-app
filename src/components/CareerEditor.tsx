import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeInRight, FadeOutLeft, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { CATEGORIES, CareerEntry, EMPTY_CAREER, LEVELS, durationOf, parseMonth, sortCareer, validateCareer } from "../career";
import { tc } from "../i18n";
import { CLUBS, LEAGUES, leagueById } from "../orgs";
import { COUNTRIES } from "../playerProfile";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import MonthYearField from "../ui/MonthYearField";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";
import Text from "./AppText";
import Crest from "./Crest";
import Flag from "./Flag";

type Props = { value: CareerEntry[]; onChange: (next: CareerEntry[]) => void; staff?: boolean; includeAgency?: boolean };
type Draft = Omit<CareerEntry, "id">;
type Step = "country" | "club" | "league" | "category" | "dates" | "review";
const STEPS: Step[] = ["country", "club", "league", "category", "dates", "review"];

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

const TYPE_KEY: Record<string, string> = {
  CLUB: "t_CLUB",
  ACADEMY: "t_ACADEMY",
  FORMATION_SCHOOL: "t_FORMATION_SCHOOL",
  NATIONAL_TEAM: "t_NATIONAL_TEAM",
  FEDERATION: "t_FEDERATION",
  TOURNAMENT_ORGANIZER: "t_TOURNAMENT_ORGANIZER",
  AGENCY: "t_AGENCY",
};

// Trayectoria estilo LinkedIn: lista de clubes con escudo, liga y duración. Cada club se
// carga en pantalla completa, por pasos y con lugar para buscar: país → club o institución
// (los reales de la web) → liga del país → categoría y nivel → fechas → revisar y guardar.
// Igual que en la web, si elige un club o liga de la lista queda enlazado a su página oficial.
export default function CareerEditor({ value, onChange, staff, includeAgency }: Props) {
  const { t, i18n } = useTranslation();
  const k = (key: string, o?: Record<string, unknown>) => t(`ce.${key}`, o);
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState<string | null>(null); // id, o "new"
  const [draft, setDraft] = useState<Draft>(EMPTY_CAREER);
  const [current, setCurrent] = useState(false);
  const [step, setStep] = useState<Step>("country");
  const [backToReview, setBackToReview] = useState(false);
  const [error, setError] = useState("");

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const open = (entry?: CareerEntry) => {
    setDraft(entry ? { ...EMPTY_CAREER, ...entry } : EMPTY_CAREER);
    setCurrent(entry ? !entry.end : value.length === 0);
    setError("");
    setBackToReview(false);
    // Uno nuevo arranca por el país; uno existente muestra el resumen para tocar lo que quiera cambiar.
    setStep(entry ? "review" : "country");
    setEditing(entry ? entry.id : "new");
  };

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
  const dur = (c: CareerEntry) => durationOf(c.start, c.end, (key: string, o?: object) => String(t(key, o as never)));

  const idx = STEPS.indexOf(step);
  const go = (s: Step) => {
    haptic.tap();
    setError("");
    setStep(s);
  };
  const next = () => {
    if (backToReview) {
      setBackToReview(false);
      return go("review");
    }
    go(STEPS[Math.min(STEPS.length - 1, idx + 1)]);
  };
  const back = () => {
    if (backToReview) {
      setBackToReview(false);
      return go("review");
    }
    if (idx === 0 || (editing !== "new" && step === "review")) return setEditing(null);
    go(STEPS[idx - 1]);
  };
  const editStep = (s: Step) => {
    setBackToReview(true);
    go(s);
  };

  const save = (again: boolean) => {
    const entry = { ...draft, club: draft.club.trim(), league: draft.league.trim(), end: current ? "" : draft.end };
    const err = validateCareer(entry);
    if (err) {
      haptic.error();
      setError(err === "club" ? t("career.errClub") : err === "order" ? t("career.errOrder") : k("errStart"));
      if (err === "club") setTimeout(() => editStep("club"), 600);
      else setTimeout(() => editStep("dates"), 600);
      return;
    }
    feedback.toggled();
    let list = value;
    if (editing === "new") list = [...value, { ...entry, id: `c${Date.now()}` }];
    else list = value.map((c) => (c.id === editing ? { ...entry, id: c.id } : c));
    // Si este es el club actual, el anterior "actual" se cierra en la fecha de inicio de este.
    if (current) list = list.map((c) => (c.club !== entry.club && !c.end ? { ...c, end: entry.start } : c));
    onChange(list);
    if (again) open();
    else setEditing(null);
  };
  const remove = () => {
    haptic.warning();
    onChange(value.filter((c) => c.id !== editing));
    setEditing(null);
  };

  // ¿Se puede seguir?
  const canNext = step === "country" ? !!draft.country : step === "club" ? draft.club.trim().length >= 2 : step === "dates" ? !!parseMonth(draft.start) : true;
  const title = editing === "new" ? t("career.addClub") : t("career.editClub");

  let body: React.ReactNode = null;
  if (step === "country")
    body = (
      <CountryStep
        value={draft.country}
        onPick={(c) => {
          // Al cambiar el país se vacían el club y la liga, que dependen del país (como en la web).
          if (c !== draft.country)
            set({ country: c, club: "", logo: null, clubPageId: undefined, clubPageSlug: undefined, league: "", ligaPageId: undefined, ligaPageSlug: undefined, ligaPageLogo: null });
          haptic.select();
          setTimeout(next, 120);
        }}
      />
    );
  else if (step === "club")
    body = (
      <ClubStep
        country={draft.country}
        value={draft}
        includeAgency={includeAgency}
        onPick={(o) => {
          haptic.select();
          set(o);
          setTimeout(next, 120);
        }}
      />
    );
  else if (step === "league")
    body = (
      <LeagueStep
        country={draft.country}
        value={draft}
        onPick={(o) => {
          haptic.select();
          set(o);
          if (o.ligaPageId) api.fetchPageSlug(o.ligaPageId).then((slug) => slug && setDraft((d) => (d.ligaPageId === o.ligaPageId ? { ...d, ligaPageSlug: slug } : d)));
          setTimeout(next, 120);
        }}
      />
    );
  else if (step === "category")
    body = (
      <ScrollView contentContainerStyle={styles.stepBody} showsVerticalScrollIndicator={false}>
        <Text style={styles.q}>{k("qCategory")}</Text>
        <View style={styles.wrap}>
          {CATEGORIES.map((c) => {
            const on = draft.category === c;
            return (
              <PressableScale key={c} scaleTo={0.95} onPress={() => (haptic.select(), set({ category: c }))} style={[styles.bigChip, on && styles.bigChipOn]}>
                <Text style={[styles.bigChipText, on && styles.bigChipTextOn]}>{tc(c)}</Text>
              </PressableScale>
            );
          })}
        </View>
        <Text style={[styles.q, { marginTop: 28 }]}>{k("qLevel")}</Text>
        <View style={{ gap: 10 }}>
          {LEVELS.map((l) => {
            const on = draft.level === l;
            return (
              <PressableScale key={l} scaleTo={0.98} onPress={() => (haptic.select(), set({ level: on ? "" : l }))} style={[styles.option, on && styles.optionOn]}>
                <Text style={[styles.optionText, on && { color: COLORS.primaryDark, fontWeight: "700" }]}>{tc(l)}</Text>
                <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={22} color={on ? COLORS.primary : COLORS.subtle} />
              </PressableScale>
            );
          })}
        </View>
      </ScrollView>
    );
  else if (step === "dates")
    body = (
      <ScrollView contentContainerStyle={styles.stepBody} showsVerticalScrollIndicator={false}>
        <Text style={styles.q}>{k("qDates", { club: draft.club || t("career.club") })}</Text>
        <Pressable
          onPress={() => {
            haptic.select();
            setCurrent(!current);
          }}
          style={[styles.option, current && styles.optionOn, { marginBottom: 18 }]}
        >
          <Text style={[styles.optionText, current && { color: COLORS.primaryDark, fontWeight: "700" }]}>{staff ? t("career.currentStaff") : t("career.current")}</Text>
          <Switch
            value={current}
            onValueChange={(v) => {
              haptic.select();
              setCurrent(v);
            }}
            trackColor={{ true: COLORS.primary, false: COLORS.border }}
            thumbColor={COLORS.white}
          />
        </Pressable>
        <View style={{ gap: 12 }}>
          <MonthYearField label={t("career.from")} value={draft.start} onChange={(v) => set({ start: v })} />
          {!current && <MonthYearField label={t("career.to")} value={draft.end} onChange={(v) => set({ end: v })} />}
        </View>
        {!!error && <Text style={styles.error}>{error}</Text>}
      </ScrollView>
    );
  else
    body = (
      <ScrollView contentContainerStyle={styles.stepBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.reviewHead}>
          <Crest name={draft.club || "?"} logo={draft.logo} size={64} />
          <View style={styles.flex}>
            <Text style={styles.reviewClub}>{draft.club || k("noClub")}</Text>
            {!!draft.clubPageId && (
              <View style={styles.linked}>
                <Ionicons name="checkmark-circle" size={14} color={COLORS.primaryDark} />
                <Text style={styles.linkedText}>{k("linked")}</Text>
              </View>
            )}
          </View>
        </View>
        <View style={styles.group}>
          {(
            [
              ["country", t("career.country"), draft.country ? tc(draft.country) : "—", draft.country],
              ["club", k("clubInst"), draft.club || "—", ""],
              ["league", t("career.league"), draft.league || k("noLeague"), ""],
              ["category", t("career.category"), [tc(draft.category), draft.level ? tc(draft.level) : ""].filter(Boolean).join(" · "), ""],
              ["dates", k("dates"), `${monthLabel(draft.start) || "—"} – ${current ? t("career.present") : monthLabel(draft.end) || "—"}`, ""],
            ] as [Step, string, string, string][]
          ).map(([s, label, val, flag], i, arr) => (
            <Pressable key={s} onPress={() => editStep(s)} style={({ pressed }) => [styles.reviewRow, i < arr.length - 1 && styles.divider, pressed && styles.pressed]}>
              <View style={styles.flex}>
                <Text style={styles.reviewLabel}>{label}</Text>
                <View style={styles.rowC}>
                  {!!flag && <Flag country={flag} size={14} />}
                  <Text style={styles.reviewVal} numberOfLines={2}>
                    {val}
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
            </Pressable>
          ))}
        </View>
        <Text style={[styles.reviewLabel, { marginTop: 22, marginBottom: 8 }]}>{t("career.achievements")}</Text>
        <TextInput
          value={draft.achievements ?? ""}
          onChangeText={(v) => set({ achievements: v })}
          placeholder={k("achievementsPh")}
          placeholderTextColor={COLORS.subtle}
          multiline
          style={styles.textarea}
        />
        {!!error && <Text style={styles.error}>{error}</Text>}
        {editing !== "new" && (
          <Pressable onPress={remove} hitSlop={8} style={styles.deleteRow}>
            <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
            <Text style={styles.deleteText}>{t("career.delete")}</Text>
          </Pressable>
        )}
      </ScrollView>
    );


  return (
    <View>
      {value.length === 0 && <Text style={styles.empty}>{t("career.empty")}</Text>}

      {value.length > 0 && (
        <View style={styles.list}>
          {sortCareer(value).map((c, i, arr) => (
            <Animated.View key={c.id} entering={FadeInDown.delay(30 * i).duration(250)}>
              <PressableScale onPress={() => open(c)} scaleTo={0.99} style={[styles.item, i < arr.length - 1 && styles.divider]}>
                <Crest name={c.club} logo={c.logo} size={44} />
                <View style={styles.flex}>
                  <View style={styles.rowC}>
                    <Text style={[styles.club, styles.shrink]} numberOfLines={1}>
                      {c.club}
                    </Text>
                    {!!c.clubPageId && <Ionicons name="checkmark-circle" size={14} color={COLORS.primary} />}
                  </View>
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

      <Modal visible={editing !== null} animationType="slide" presentationStyle="fullScreen" onRequestClose={back}>
        <View style={[styles.sheet, { paddingTop: insets.top }]}>
          <View style={styles.head}>
            <Pressable onPress={back} hitSlop={10} style={styles.headBtn}>
              <Ionicons name={(idx === 0 && !backToReview) || (editing !== "new" && step === "review") ? "close" : "chevron-back"} size={24} color={COLORS.ink} />
            </Pressable>
            <View style={styles.flex}>
              <Text style={styles.headTitle} numberOfLines={1}>
                {title}
              </Text>
              {editing === "new" && !backToReview && <Text style={styles.headStep}>{k("stepOf", { n: idx + 1, total: STEPS.length })}</Text>}
            </View>
            <View style={styles.headBtn} />
          </View>
          {editing === "new" && <Progress value={(idx + 1) / STEPS.length} />}

          <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <Animated.View key={step} entering={FadeInRight.duration(220)} exiting={FadeOutLeft.duration(120)} style={styles.flex}>
              {body}
            </Animated.View>

            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
              {step === "review" ? (
                <>
                  <Button title={t("career.save")} icon="checkmark" onPress={() => save(false)} />
                  {editing === "new" && <Button title={t("career.saveAndAdd")} variant="ghost" size="md" onPress={() => save(true)} />}
                </>
              ) : step === "league" && !draft.league ? (
                <Button title={k("skipLeague")} variant="ghost" size="md" onPress={next} />
              ) : (step === "country" || step === "club") && !canNext ? null : (
                <Button title={backToReview ? k("done") : k("continue")} onPress={next} disabled={!canNext} />
              )}
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

function Progress({ value }: { value: number }) {
  const anim = useAnimatedStyle(() => ({ width: withTiming(`${Math.round(value * 100)}%`, { duration: 250 }) }));
  return (
    <View style={styles.progress}>
      <Animated.View style={[styles.progressFill, anim]} />
    </View>
  );
}

function SearchBar({ value, onChange, placeholder, autoFocus }: { value: string; onChange: (v: string) => void; placeholder: string; autoFocus?: boolean }) {
  return (
    <View style={styles.search}>
      <Ionicons name="search" size={18} color={COLORS.subtle} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={COLORS.subtle}
        style={styles.searchInput}
        autoCorrect={false}
        autoFocus={autoFocus}
        returnKeyType="search"
      />
      {!!value && (
        <Pressable onPress={() => onChange("")} hitSlop={8}>
          <Ionicons name="close-circle" size={18} color={COLORS.subtle} />
        </Pressable>
      )}
    </View>
  );
}

// ------------------------------------------------------------ 1. país
function CountryStep({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const n = norm(q.trim());
    const all = COUNTRIES.filter((c) => !n || norm(c.name).includes(n) || norm(tc(c.name)).includes(n));
    return value && !n ? [...all.filter((c) => c.name === value), ...all.filter((c) => c.name !== value)] : all;
  }, [q, value]);
  return (
    <View style={styles.flex}>
      <View style={styles.stepTop}>
        <Text style={styles.q}>{t("ce.qCountry")}</Text>
        <SearchBar value={q} onChange={setQ} placeholder={t("ce.searchCountry")} />
      </View>
      <FlatList
        data={list}
        keyExtractor={(c) => c.name}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30 }}
        initialNumToRender={20}
        renderItem={({ item }) => {
          const on = item.name === value;
          return (
            <Pressable onPress={() => onPick(item.name)} style={({ pressed }) => [styles.listRow, on && styles.listRowOn, pressed && styles.pressed]}>
              <Flag country={item.name} size={24} />
              <Text style={[styles.listText, on && { fontWeight: "700", color: COLORS.primaryDark }]}>{tc(item.name)}</Text>
              {on && <Ionicons name="checkmark" size={20} color={COLORS.primaryDark} />}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

// ------------------------------------------------------------ 2. club o institución
function ClubStep({
  country,
  value,
  includeAgency,
  onPick,
}: {
  country: string;
  value: Draft;
  includeAgency?: boolean;
  onPick: (o: Partial<Draft>) => void;
}) {
  const { t } = useTranslation();
  const k = (key: string, o?: Record<string, unknown>) => t(`ce.${key}`, o);
  const [q, setQ] = useState(value.clubPageId ? "" : value.club);
  const [rows, setRows] = useState<api.CareerOrg[] | null>(null);
  const [offline, setOffline] = useState(false);
  const reqId = useRef(0);

  useEffect(() => {
    const id = ++reqId.current;
    setRows(null);
    const tmo = setTimeout(
      () => {
        api
          .searchCareerOrgs(q, country, includeAgency)
          .then((r) => {
            if (id !== reqId.current) return;
            setOffline(false);
            setRows(r);
          })
          .catch(() => {
            if (id !== reqId.current) return;
            // Sin conexión con la web (modo demo): clubes de ejemplo.
            setOffline(true);
            const n = norm(q.trim());
            setRows(
              CLUBS.filter((c) => (!n || norm(c.name).includes(n)) && (!country || leagueById(c.leagueId)?.country === country))
                .slice(0, 20)
                .map((c) => ({ id: "", name: c.name, slug: "", country: leagueById(c.leagueId)?.country ?? null, logoUrl: c.logo ?? null, type: "CLUB" })),
            );
          });
      },
      q.trim() ? 300 : 0,
    );
    return () => clearTimeout(tmo);
  }, [q, country, includeAgency]);

  const typed = q.trim();
  const exact = rows?.some((r) => norm(r.name) === norm(typed));
  const pickTyped = () =>
    onPick({ club: typed, logo: null, clubPageId: undefined, clubPageSlug: undefined });

  return (
    <View style={styles.flex}>
      <View style={styles.stepTop}>
        <Text style={styles.q}>{k("qClub")}</Text>
        <View style={[styles.rowC, { marginBottom: 12 }]}>
          {!!country && <Flag country={country} size={14} />}
          <Text style={styles.sub}>{country ? k("inCountry", { country: tc(country) }) : k("anyCountry")}</Text>
        </View>
        <SearchBar value={q} onChange={setQ} placeholder={k("searchClub")} autoFocus />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30 }}>
        {typed.length >= 2 && !exact && (
          <Pressable onPress={pickTyped} style={({ pressed }) => [styles.listRow, styles.useTyped, pressed && styles.pressed]}>
            <View style={styles.plus}>
              <Ionicons name="add" size={20} color={COLORS.primaryDark} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.listText}>{t("career.useTyped", { name: typed })}</Text>
              <Text style={styles.sub}>{k("notInList")}</Text>
            </View>
          </Pressable>
        )}
        {!typed && rows && rows.length > 0 && <Text style={styles.listHead}>{offline ? k("examples") : k("clubsIn", { country: tc(country) })}</Text>}
        {rows === null && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} />}
        {rows?.length === 0 && typed.length >= 2 && <Text style={[styles.sub, { textAlign: "center", marginTop: 16 }]}>{k("noClubs")}</Text>}
        {rows?.map((o, i) => {
          const on = (o.id && o.id === value.clubPageId) || (!o.id && o.name === value.club);
          return (
            <Animated.View key={o.id || o.name} entering={FadeIn.delay(Math.min(i, 10) * 15)}>
              <Pressable
                onPress={() => onPick({ club: o.name, logo: o.logoUrl, clubPageId: o.id || undefined, clubPageSlug: o.slug || undefined })}
                style={({ pressed }) => [styles.listRow, on && styles.listRowOn, pressed && styles.pressed]}
              >
                <Crest name={o.name} logo={o.logoUrl} size={42} />
                <View style={styles.flex}>
                  <Text style={styles.listText} numberOfLines={2}>
                    {o.name}
                  </Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {[o.type && TYPE_KEY[o.type] ? t(`ce.${TYPE_KEY[o.type]}`) : "", o.country && o.country !== country ? tc(o.country) : ""].filter(Boolean).join(" · ")}
                  </Text>
                </View>
                {on ? <Ionicons name="checkmark" size={20} color={COLORS.primaryDark} /> : <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />}
              </Pressable>
            </Animated.View>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ------------------------------------------------------------ 3. liga
function LeagueStep({ country, value, onPick }: { country: string; value: Draft; onPick: (o: Partial<Draft>) => void }) {
  const { t } = useTranslation();
  const k = (key: string, o?: Record<string, unknown>) => t(`ce.${key}`, o);
  const [q, setQ] = useState(value.ligaPageId ? "" : value.league);
  const [all, setAll] = useState<api.CareerLeague[] | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (!country) return setAll([]);
    api
      .fetchCareerLeagues(country)
      .then((r) => setAll(r))
      .catch(() => {
        setOffline(true);
        setAll(LEAGUES.filter((l) => l.country === country).map((l) => ({ id: "", name: l.name, division: l.division ?? null, logoUrl: l.logo ?? null })));
      });
  }, [country]);

  const typed = q.trim();
  const list = (all ?? []).filter((l) => !typed || norm(l.name).includes(norm(typed)));
  const exact = list.some((l) => norm(l.name) === norm(typed));

  return (
    <View style={styles.flex}>
      <View style={styles.stepTop}>
        <Text style={styles.q}>{k("qLeague", { club: value.club })}</Text>
        <View style={[styles.rowC, { marginBottom: 12 }]}>
          {!!country && <Flag country={country} size={14} />}
          <Text style={styles.sub}>{k("leaguesOf", { country: tc(country) })}</Text>
        </View>
        <SearchBar value={q} onChange={setQ} placeholder={k("searchLeague")} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30 }}>
        {typed.length >= 2 && !exact && (
          <Pressable
            onPress={() => onPick({ league: typed, ligaPageId: undefined, ligaPageSlug: undefined, ligaPageLogo: null })}
            style={({ pressed }) => [styles.listRow, styles.useTyped, pressed && styles.pressed]}
          >
            <View style={styles.plus}>
              <Ionicons name="add" size={20} color={COLORS.primaryDark} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.listText}>{t("career.useTyped", { name: typed })}</Text>
              <Text style={styles.sub}>{k("notInList")}</Text>
            </View>
          </Pressable>
        )}
        {all === null && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} />}
        {all && all.length === 0 && !typed && <Text style={[styles.sub, { textAlign: "center", marginTop: 16 }]}>{k("noLeaguesCountry")}</Text>}
        {list.map((l, i) => {
          const on = (l.id && l.id === value.ligaPageId) || (!l.id && l.name === value.league);
          return (
            <Animated.View key={l.id || l.name} entering={FadeIn.delay(Math.min(i, 10) * 15)}>
              <Pressable
                onPress={() =>
                  onPick({
                    league: l.name,
                    ligaPageId: l.id || undefined,
                    ligaPageSlug: undefined,
                    ligaPageLogo: l.logoUrl,
                    ...(offline ? { level: LEAGUES.find((x) => x.name === l.name)?.level ?? value.level } : {}),
                  })
                }
                style={({ pressed }) => [styles.listRow, on && styles.listRowOn, pressed && styles.pressed]}
              >
                <Crest name={l.name} logo={l.logoUrl} size={38} />
                <View style={styles.flex}>
                  <Text style={styles.listText} numberOfLines={2}>
                    {l.name}
                  </Text>
                  {!!l.division && <Text style={styles.sub}>{tc(l.division)}</Text>}
                </View>
                {on ? <Ionicons name="checkmark" size={20} color={COLORS.primaryDark} /> : <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />}
              </Pressable>
            </Animated.View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  rowC: { flexDirection: "row", alignItems: "center", gap: 6 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  empty: { fontSize: 15, color: COLORS.muted, marginBottom: 14 },
  list: { borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden", backgroundColor: COLORS.white, ...SHADOW.card },
  item: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14, backgroundColor: COLORS.white },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  club: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  sub: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  addBtn: { marginTop: 14 },
  sheet: { flex: 1, backgroundColor: COLORS.white },
  head: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, height: 56 },
  headBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  headTitle: { fontSize: 17, fontWeight: "700", color: COLORS.ink, textAlign: "center" },
  headStep: { fontSize: 12, color: COLORS.muted, textAlign: "center" },
  progress: { height: 4, backgroundColor: COLORS.surface },
  progressFill: { height: 4, backgroundColor: COLORS.primary, borderRadius: 2 },
  stepTop: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 10 },
  stepBody: { padding: 20, paddingTop: 22, paddingBottom: 40 },
  q: { fontSize: 26, lineHeight: 32, fontWeight: "800", color: COLORS.ink, letterSpacing: -0.5, marginBottom: 8 },
  search: { height: 52, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 18 },
  searchInput: { flex: 1, fontSize: 17, color: COLORS.ink, fontFamily: FONT.regular, padding: 0 },
  listHead: { fontSize: 13, fontWeight: "700", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 8, marginBottom: 4 },
  listRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, paddingHorizontal: 10, borderRadius: RADIUS.md },
  listRowOn: { backgroundColor: COLORS.primarySoft },
  listText: { fontSize: 17, fontWeight: "600", color: COLORS.ink },
  useTyped: { borderWidth: 1.5, borderColor: COLORS.primary, borderStyle: "dashed", marginVertical: 8 },
  pressed: { backgroundColor: COLORS.surface },
  plus: { width: 42, height: 42, borderRadius: 12, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  bigChip: { paddingHorizontal: 18, height: 46, borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white, justifyContent: "center" },
  bigChipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  bigChipText: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
  bigChipTextOn: { color: COLORS.white },
  option: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 58, paddingHorizontal: 18, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  optionOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  optionText: { fontSize: 17, fontWeight: "500", color: COLORS.ink, flex: 1 },
  reviewHead: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 20 },
  reviewClub: { fontSize: 22, fontWeight: "800", color: COLORS.ink },
  linked: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  linkedText: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  group: { borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  reviewRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 14, paddingHorizontal: 16, backgroundColor: COLORS.white },
  reviewLabel: { fontSize: 12, fontWeight: "700", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.5 },
  reviewVal: { fontSize: 16, color: COLORS.ink, marginTop: 3, flexShrink: 1 },
  textarea: { minHeight: 110, padding: 14, fontSize: 16, color: COLORS.ink, fontFamily: FONT.regular, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, textAlignVertical: "top" },
  deleteRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 26 },
  deleteText: { fontSize: 15, fontWeight: "600", color: COLORS.danger },
  error: { fontSize: 14, color: COLORS.danger, marginTop: 14 },
  footer: { gap: 6, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, backgroundColor: COLORS.white },
});
