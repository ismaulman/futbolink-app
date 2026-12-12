import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, ReactNode, useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight, LinearTransition, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import Crest from "../components/Crest";
import { tc } from "../i18n";
import { COLORS, FONT, RADIUS } from "../theme";
import Button from "../ui/Button";
import CountryField from "../ui/CountryField";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

type Icon = ComponentProps<typeof Ionicons>["name"];
// Mismas opciones que el alta de reclutadores del CRM de la web.
const SOURCES: { value: string; icon: Icon }[] = [
  { value: "INSTAGRAM", icon: "logo-instagram" },
  { value: "LINKEDIN", icon: "logo-linkedin" },
  { value: "FACEBOOK", icon: "logo-facebook" },
  { value: "WHATSAPP", icon: "logo-whatsapp" },
  { value: "WEB", icon: "globe-outline" },
  { value: "REFERIDO", icon: "people-outline" },
  { value: "EVENTO", icon: "calendar-outline" },
  { value: "OTRO", icon: "ellipsis-horizontal" },
];
const KINDS = ["DIRECTOR_DEPORTIVO", "ENTRENADOR", "AGENCIA", "REPRESENTANTE", "RECLUTADOR", "OTRO"];
// Canal con el que ya le escribiste → actividad del historial (Facebook no es un tipo del CRM: va como nota).
const CHANNEL_ACTIVITY: Record<string, string> = { INSTAGRAM: "INSTAGRAM", LINKEDIN: "LINKEDIN", WHATSAPP: "WHATSAPP", FACEBOOK: "NOTE" };
const CHANNELS = ["INSTAGRAM", "LINKEDIN", "FACEBOOK", "WHATSAPP"];

type StepKey = "source" | "who" | "contact" | "club" | "written" | "review";
const STEPS: StepKey[] = ["source", "who", "contact", "club", "written", "review"];

const EMPTY: api.CrmRecruiterInput = {
  name: "",
  kind: "DIRECTOR_DEPORTIVO",
  source: "",
  organization: "",
  pageId: null,
  country: "",
  instagram: "",
  email: "",
  phone: "",
  linkedin: "",
  notes: "",
};

// Cargar un reclutador al CRM desde el celular, de a una pregunta (lo mismo que "+ Nuevo reclutador"
// de la web), y si ya le escribiste, se anota en su historial y queda como Contactado.
export default function AdminRecruiterWizard({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const a = (k: string, o?: Record<string, unknown>) => t(`adm.${k}`, o);
  const insets = useSafeAreaInsets();
  const [f, setF] = useState<api.CrmRecruiterInput>(EMPTY);
  const set = (p: Partial<api.CrmRecruiterInput>) => setF((x) => ({ ...x, ...p }));
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [pageName, setPageName] = useState("");
  const [pageLogo, setPageLogo] = useState<string | null>(null);
  const [written, setWritten] = useState<string | null>(null); // canal o null
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ contacted: boolean } | null>(null);

  // ---- ¿ya está en el CRM? (por Instagram o email)
  const [dups, setDups] = useState<api.CrmRecruiterHit[]>([]);
  const dupKey = (f.instagram.replace(/^@/, "").trim().length >= 3 ? f.instagram.replace(/^@/, "").trim() : "") || (f.email.includes("@") ? f.email.trim() : "");
  useEffect(() => {
    if (!dupKey) return setDups([]);
    let alive = true;
    const id = setTimeout(() => {
      api
        .searchCrmRecruiters(dupKey)
        .then((r) => alive && setDups(r))
        .catch(() => undefined);
    }, 400);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [dupKey]);

  // ---- buscar el club o la agencia en FutboLink
  const [pq, setPq] = useState("");
  const [pages, setPages] = useState<any[] | null>(null);
  useEffect(() => {
    if (pq.trim().length < 2) return setPages(null);
    let alive = true;
    const id = setTimeout(() => {
      api
        .searchPages({ q: pq.trim(), limit: 6 })
        .then((r) => alive && setPages(r.data))
        .catch(() => alive && setPages([]));
    }, 300);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [pq]);

  const k = STEPS[step];
  const goStep = (i: number, d: 1 | -1 = 1) => {
    setError("");
    setDir(d);
    setStep(i);
  };
  const back = () => (step === 0 ? onClose() : goStep(step - 1, -1));

  const save = async () => {
    if (!f.name.trim()) {
      haptic.warning();
      goStep(STEPS.indexOf("who"), -1);
      return setError(a("nameRequired"));
    }
    setSaving(true);
    setError("");
    try {
      const id = await api.createCrmRecruiter(f);
      let contacted = false;
      if (written && id) {
        const type = CHANNEL_ACTIVITY[written] ?? "NOTE";
        await api.addCrmActivity(id, type, type === "NOTE" ? `${a("writtenYes")} ${a(`src_${written}`)}` : "").catch(() => undefined);
        contacted = type !== "NOTE";
      }
      feedback.success();
      setDone({ contacted });
    } catch (e) {
      haptic.warning();
      const m = (e as Error)?.message;
      setError(m && !/^HTTP/.test(m) ? m : a("error"));
    } finally {
      setSaving(false);
    }
  };

  if (done) {
    return (
      <View style={[styles.screen, styles.doneWrap]}>
        <Animated.View entering={ZoomIn.duration(240)} style={styles.doneIcon}>
          <Ionicons name="checkmark" size={42} color={COLORS.white} />
        </Animated.View>
        <Animated.Text entering={FadeInDown.delay(120)} style={styles.doneTitle}>
          {f.name}
        </Animated.Text>
        <Text style={styles.doneText}>
          {a("saved")}
          {done.contacted ? ` · ${a("savedContacted")}` : ""}
        </Text>
        <Button
          title={a("another")}
          icon="person-add-outline"
          onPress={() => {
            setF({ ...EMPTY, source: f.source });
            setWritten(null);
            setPageName("");
            setPageLogo(null);
            setPq("");
            setDone(null);
            goStep(1);
          }}
          style={styles.doneBtn}
        />
        <Button title={a("done")} variant="ghost" onPress={onClose} style={styles.doneBtn} />
      </View>
    );
  }

  const chip = (on: boolean, label: string, onPress: () => void, icon?: Icon) => (
    <PressableScale key={label} scaleTo={0.95} onPress={() => (haptic.select(), onPress())} style={[styles.chip, on && styles.chipOn]}>
      {icon && <Ionicons name={icon} size={16} color={on ? COLORS.primaryDark : COLORS.muted} />}
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </PressableScale>
  );
  const field = (label: string, value: string, onChange: (v: string) => void, extra: Partial<ComponentProps<typeof TextInput>> = {}, icon?: Icon) => (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputRow}>
        {icon && <Ionicons name={icon} size={18} color={COLORS.muted} style={{ marginLeft: 14 }} />}
        <TextInput
          value={value}
          onChangeText={(v) => (onChange(v), setError(""))}
          placeholderTextColor={COLORS.subtle}
          style={[styles.input, extra.multiline && styles.textarea]}
          {...extra}
        />
      </View>
    </View>
  );

  let heading = "";
  let desc = "";
  let body: ReactNode = null;
  let showNext = true;
  switch (k) {
    case "source":
      heading = a("q_source");
      showNext = false;
      body = (
        <View style={styles.grid}>
          {SOURCES.map((s) => {
            const on = f.source === s.value;
            return (
              <PressableScale
                key={s.value}
                scaleTo={0.96}
                onPress={() => {
                  haptic.select();
                  set({ source: s.value });
                  if (CHANNELS.includes(s.value)) setWritten(s.value);
                  goStep(step + 1);
                }}
                style={[styles.srcTile, on && styles.srcTileOn]}
              >
                <Ionicons name={s.icon} size={24} color={on ? COLORS.primaryDark : COLORS.ink} />
                <Text style={[styles.srcText, on && { color: COLORS.primaryDark }]}>{a(`src_${s.value}`)}</Text>
              </PressableScale>
            );
          })}
        </View>
      );
      break;

    case "who":
      heading = a("q_who");
      body = (
        <View>
          {field(a("name"), f.name, (v) => set({ name: v.slice(0, 160) }), { autoCapitalize: "words", autoFocus: true })}
          <Text style={styles.label}>{a("kind")}</Text>
          <View style={styles.chips}>{KINDS.map((x) => chip(f.kind === x, a(`kind_${x}`), () => set({ kind: x })))}</View>
        </View>
      );
      break;

    case "contact": {
      heading = a("q_contact");
      desc = a("contactHint");
      const ig = field("Instagram", f.instagram, (v) => set({ instagram: v.trim() }), { placeholder: "@usuario", autoCapitalize: "none" }, "logo-instagram");
      const rest = (
        <>
          {field("Email", f.email, (v) => set({ email: v.trim() }), { keyboardType: "email-address", autoCapitalize: "none" }, "mail-outline")}
          {field(t("ap.phone"), f.phone, (v) => set({ phone: v }), { keyboardType: "phone-pad", placeholder: "+39 …" }, "call-outline")}
          {field("LinkedIn", f.linkedin, (v) => set({ linkedin: v.trim() }), { autoCapitalize: "none", placeholder: "linkedin.com/in/…" }, "logo-linkedin")}
        </>
      );
      body = (
        <View>
          {f.source === "LINKEDIN" ? (
            <>
              {field("LinkedIn", f.linkedin, (v) => set({ linkedin: v.trim() }), { autoCapitalize: "none", placeholder: "linkedin.com/in/…" }, "logo-linkedin")}
              {ig}
              {field("Email", f.email, (v) => set({ email: v.trim() }), { keyboardType: "email-address", autoCapitalize: "none" }, "mail-outline")}
              {field(t("ap.phone"), f.phone, (v) => set({ phone: v }), { keyboardType: "phone-pad", placeholder: "+39 …" }, "call-outline")}
            </>
          ) : (
            <>
              {ig}
              {rest}
            </>
          )}
          {dups.length > 0 && (
            <Animated.View entering={FadeInDown} style={styles.dupBox}>
              <Ionicons name="alert-circle" size={18} color="#B45309" />
              <View style={styles.flex}>
                <Text style={styles.dupTitle}>{a("dup")}</Text>
                {dups.slice(0, 3).map((d) => (
                  <Text key={d.id} style={styles.dupItem} numberOfLines={1}>
                    {d.name}
                    {d.organization ? ` · ${d.organization}` : ""}
                    {d.instagram ? ` · ${d.instagram}` : ""}
                  </Text>
                ))}
              </View>
            </Animated.View>
          )}
        </View>
      );
      break;
    }

    case "club":
      heading = a("q_club");
      desc = a("clubHint");
      body = (
        <View>
          {f.pageId ? (
            <View style={styles.picked}>
              <Crest name={pageName} logo={pageLogo} size={34} />
              <Text style={[styles.pickedText, styles.flex]} numberOfLines={2}>
                {pageName}
              </Text>
              <Pressable onPress={() => (set({ pageId: null }), setPageName(""), setPageLogo(null))} hitSlop={8}>
                <Ionicons name="close-circle" size={22} color={COLORS.muted} />
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.searchBox}>
                <Ionicons name="search" size={18} color={COLORS.muted} />
                <TextInput value={pq} onChangeText={setPq} placeholder={a("searchPage")} placeholderTextColor={COLORS.subtle} style={styles.searchInput} />
              </View>
              {pages === null && pq.trim().length >= 2 && <ActivityIndicator color={COLORS.primary} style={{ marginTop: 10 }} />}
              {pages && pages.length > 0 && (
                <View style={[styles.groupCard, { marginTop: 10 }]}>
                  {pages.map((p, i) => (
                    <PressableScale
                      key={p.id}
                      scaleTo={0.99}
                      onPress={() => {
                        haptic.select();
                        set({ pageId: p.id, organization: f.organization || p.name || "", country: f.country || p.country || "" });
                        setPageName(p.name ?? "");
                        setPageLogo(p.logoUrl ?? null);
                        setPq("");
                      }}
                      style={[styles.item, i < pages.length - 1 && styles.divider]}
                    >
                      <Crest name={p.name ?? ""} logo={p.logoUrl ?? null} size={30} />
                      <View style={styles.flex}>
                        <Text style={styles.itemTitle} numberOfLines={1}>
                          {p.name}
                        </Text>
                        <Text style={styles.small}>{[t(`org.type${p.type}`, { defaultValue: p.type }), p.country ? tc(p.country) : ""].filter(Boolean).join(" · ")}</Text>
                      </View>
                    </PressableScale>
                  ))}
                </View>
              )}
            </>
          )}
          <View style={{ marginTop: 18 }}>{field(a("orgFree"), f.organization, (v) => set({ organization: v.slice(0, 255) }), {}, "business-outline")}</View>
          <CountryField label={a("country")} value={f.country} onChange={(c: string) => set({ country: c })} />
        </View>
      );
      break;

    case "written":
      heading = a("q_written");
      body = (
        <View>
          <View style={styles.chips}>
            {chip(!written, a("writtenNo"), () => setWritten(null))}
            {CHANNELS.map((c) => chip(written === c, `${a(`src_${c}`)}`, () => setWritten(c), SOURCES.find((s) => s.value === c)?.icon))}
          </View>
          {!!written && written !== "FACEBOOK" && <Text style={[styles.small, { marginTop: 10 }]}>{a("willContacted")}</Text>}
          <View style={{ marginTop: 22 }}>{field(a("notes"), f.notes, (v) => set({ notes: v.slice(0, 4000) }), { multiline: true, placeholder: a("notesPh") })}</View>
        </View>
      );
      break;

    case "review": {
      heading = a("q_review");
      const rows: { key: StepKey; label: string; value: string }[] = [
        { key: "source", label: a("q_source"), value: f.source ? a(`src_${f.source}`) : "" },
        { key: "who", label: a("name"), value: [f.name, a(`kind_${f.kind}`)].filter(Boolean).join(" · ") },
        { key: "contact", label: a("q_contact"), value: [f.instagram, f.email, f.phone, f.linkedin && "LinkedIn"].filter(Boolean).join(" · ") },
        { key: "club", label: a("q_club"), value: [pageName || f.organization, f.country ? tc(f.country) : ""].filter(Boolean).join(" · ") },
        { key: "written", label: a("q_written"), value: written ? `${a("writtenYes")} ${a(`src_${written}`)}` : a("writtenNo") },
      ];
      body = (
        <View style={styles.groupCard}>
          {rows.map((r, i) => (
            <PressableScale key={r.key} scaleTo={0.99} onPress={() => goStep(STEPS.indexOf(r.key), -1)} style={[styles.item, i < rows.length - 1 && styles.divider]}>
              <View style={styles.flex}>
                <Text style={styles.small}>{r.label}</Text>
                <Text style={r.value ? styles.itemTitle : styles.itemEmpty} numberOfLines={2}>
                  {r.value || "—"}
                </Text>
              </View>
              <Ionicons name="create-outline" size={18} color={COLORS.subtle} />
            </PressableScale>
          ))}
        </View>
      );
      break;
    }
  }

  const last = k === "review";
  const canNext = k !== "who" || !!f.name.trim();
  return (
    <View style={styles.screen}>
      <View style={styles.wizHeader}>
        <PressableScale onPress={back} style={styles.round} scaleTo={0.9}>
          <Ionicons name="chevron-back" size={22} color={COLORS.ink} />
        </PressableScale>
        <View style={styles.track}>
          <Animated.View layout={LinearTransition} style={[styles.fill, { width: `${((step + 1) / STEPS.length) * 100}%` }]} />
        </View>
        <PressableScale onPress={onClose} style={styles.round} scaleTo={0.9}>
          <Ionicons name="close" size={22} color={COLORS.ink} />
        </PressableScale>
      </View>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.stepContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Animated.View key={k} entering={dir === 1 ? FadeInRight.duration(260) : FadeInLeft.duration(260)}>
            <Text style={styles.stepOf}>
              {a("newRec")} · {t("wiz.step", { n: step + 1, total: STEPS.length })}
            </Text>
            <Text style={styles.h1}>{heading}</Text>
            {!!desc && <Text style={styles.desc}>{desc}</Text>}
            {body}
            {!!error && (
              <Animated.View entering={FadeIn} style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </Animated.View>
            )}
          </Animated.View>
        </ScrollView>
        {showNext && (
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <Button
              title={last ? a("save") : t("wiz.next")}
              icon={last ? "checkmark" : undefined}
              disabled={!canNext}
              loading={last && saving}
              onPress={() => (haptic.tap(), last ? save() : goStep(step + 1))}
              style={styles.flex}
            />
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  wizHeader: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, height: 56 },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.divider, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  stepContent: { padding: 24, paddingTop: 12, paddingBottom: 40 },
  stepOf: { fontSize: 13, fontWeight: "500", color: COLORS.muted, marginBottom: 6 },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.6, marginBottom: 20, marginTop: 4 },
  desc: { fontSize: 14, color: COLORS.muted, lineHeight: 20, marginTop: -12, marginBottom: 18 },
  label: { fontSize: 14, fontWeight: "500", color: COLORS.muted, marginBottom: 8 },
  small: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  srcTile: { width: "47%", flexGrow: 1, height: 84, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center", gap: 6 },
  srcTileOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  srcText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, minHeight: 42, borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  chipText: { fontSize: 14, color: COLORS.ink },
  chipTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  inputRow: { flexDirection: "row", alignItems: "center", borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  input: { flex: 1, minWidth: 0, fontFamily: FONT.regular, minHeight: 50, paddingHorizontal: 14, fontSize: 16, color: COLORS.ink },
  textarea: { minHeight: 100, paddingTop: 12, textAlignVertical: "top" },
  dupBox: { flexDirection: "row", gap: 10, padding: 12, borderRadius: RADIUS.md, backgroundColor: "#FFFBEB", borderWidth: 1, borderColor: "#FCD34D" },
  dupTitle: { fontSize: 14, fontWeight: "700", color: "#78350F" },
  dupItem: { fontSize: 13, color: "#92400E", marginTop: 2 },
  searchBox: { height: 48, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 },
  searchInput: { flex: 1, minWidth: 0, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink, padding: 0 },
  groupCard: { borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, overflow: "hidden" },
  item: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: COLORS.white },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  itemTitle: { fontSize: 15, fontWeight: "500", color: COLORS.ink, marginTop: 1 },
  itemEmpty: { fontSize: 15, color: COLORS.subtle, marginTop: 1 },
  picked: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.primarySoft },
  pickedText: { fontSize: 15, fontWeight: "600", color: COLORS.primaryDark },
  errorBox: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16, padding: 12, borderRadius: RADIUS.md, backgroundColor: "#FEF2F2" },
  errorText: { flex: 1, fontSize: 14, color: COLORS.danger, lineHeight: 19 },
  footer: { flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, backgroundColor: COLORS.white },
  doneWrap: { alignItems: "center", justifyContent: "center", padding: 28 },
  doneIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  doneTitle: { fontFamily: FONT.bold, fontSize: 24, fontWeight: "700", color: COLORS.ink, textAlign: "center" },
  doneText: { fontSize: 15, color: COLORS.muted, textAlign: "center", marginTop: 8, marginBottom: 24 },
  doneBtn: { alignSelf: "stretch", marginTop: 8 },
});
