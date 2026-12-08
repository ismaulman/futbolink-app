import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import type { ScrollViewInstance } from "react-native";
import CountryField from "../ui/CountryField";
import { useTranslation } from "react-i18next";
import ChipGroup from "../components/ChipGroup";
import Text from "../components/AppText";
import Field from "../components/Field";
import ScreenHeader from "../components/ScreenHeader";
import {
  CURRENCIES,
  EXTRAS,
  OfferType,
  POSITIONS,
  SPORT_GENRES,
  STAFF_ROLES,
} from "../data";
import { tc } from "../i18n";
import {
  ALL_POSITIONS,
  EMPTY_DRAFT,
  OFFER_CATEGORIES,
  OFFER_CONTRACT_TYPES,
  OFFER_DURATIONS,
  OFFER_EXPERIENCE,
  OFFER_SPORTS,
  OfferDraft,
} from "../offerDraft";
import { COLORS, RADIUS } from "../theme";

export type { OfferDraft };

type Props = {
  onPublish: (draft: OfferDraft) => void;
  onBack: () => void;
  initial?: OfferDraft; // editar una oferta existente
  reusable?: { id: string; title: string; draft: OfferDraft }[]; // ofertas propias para duplicar
  defaultLogo?: string; // logo/foto del perfil, para no tener que subirlo cada vez
  busy?: boolean; // publicando en el servidor
  error?: string | null;
  requireLogo?: boolean; // con sesión real, como en la web
};

const digits = (v: string) => v.replace(/[^0-9]/g, "").slice(0, 2);
type Errors = Partial<Record<"position" | "country" | "city" | "salary" | "minAge" | "maxAge" | "ages" | "logo", boolean>>;

export default function PublishOfferScreen({ onPublish, onBack, initial, reusable = [], defaultLogo, busy, error, requireLogo }: Props) {
  const { t } = useTranslation();
  const editing = !!initial;
  const [draft, setDraft] = useState<OfferDraft>(initial ?? { ...EMPTY_DRAFT, logo: defaultLogo ?? "" });
  const [pickOpen, setPickOpen] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const scrollRef = useRef<ScrollViewInstance>(null);

  const update = (patch: Partial<OfferDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const isPlayer = draft.type === "player";
  const allPositions = draft.positions.includes(ALL_POSITIONS);
  const togglePosition = (p: string) =>
    update({
      positions: p === ALL_POSITIONS
        ? (allPositions ? [] : [ALL_POSITIONS])
        : draft.positions.includes(p)
          ? draft.positions.filter((x) => x !== p)
          : [...draft.positions.filter((x) => x !== ALL_POSITIONS), p],
    });

  const toggleExtra = (extra: string) =>
    update({
      extras: draft.extras.includes(extra)
        ? draft.extras.filter((e) => e !== extra)
        : [...draft.extras, extra],
    });

  const pickLogo = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8, allowsEditing: true, aspect: [1, 1] });
    if (!res.canceled && res.assets?.[0]?.uri) update({ logo: res.assets[0].uri });
  };

  // Mismas validaciones que el formulario de la web.
  const submit = () => {
    const minAge = parseInt(draft.minAge || "0", 10);
    const maxAge = parseInt(draft.maxAge || "0", 10);
    const next: Errors = {
      position: isPlayer ? draft.positions.length === 0 : draft.position === "",
      country: draft.country.trim() === "",
      city: draft.city.trim() === "",
      salary: draft.salary.trim() === "",
      minAge: !minAge,
      maxAge: !maxAge,
      ages: !!minAge && !!maxAge && minAge > maxAge,
      logo: !!requireLogo && !draft.logo,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    onPublish({ ...draft, position: isPlayer ? (draft.positions.find((p) => p !== ALL_POSITIONS) ?? "") : draft.position });
  };

  const err = (k: keyof Errors, text: string) => (errors[k] ? <Text style={styles.error}>{text}</Text> : null);
  const opts = (list: string[]) => list.map((v) => ({ value: v, label: tc(v) }));

  return (
    <View style={styles.screen}>
      <ScreenHeader title={editing ? t("publish.editTitle") : t("publish.title")} onBack={onBack} />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {!editing && reusable.length > 0 && (
          <View style={styles.reuse}>
            <Pressable onPress={() => setPickOpen((v) => !v)}>
              <Text style={styles.reuseTitle}>{t("publish.duplicateTitle")}</Text>
              <Text style={styles.reuseDesc}>{t("publish.duplicateDesc")}</Text>
            </Pressable>
            {pickOpen &&
              reusable.map((r) => (
                <View key={r.id} style={styles.reuseRow}>
                  <Text style={styles.reuseName} numberOfLines={1}>
                    {r.title}
                  </Text>
                  <Pressable
                    onPress={() => {
                      setDraft({ ...r.draft, logo: r.draft.logo || defaultLogo || "" });
                      setPickOpen(false);
                    }}
                    hitSlop={8}
                  >
                    <Text style={styles.reuseUse}>{t("publish.duplicateUse")}</Text>
                  </Pressable>
                </View>
              ))}
          </View>
        )}

        {Object.values(errors).some(Boolean) && (
          <View style={styles.errBox}>
            <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
            <Text style={styles.errBoxText}>{t("publish.errFix")}</Text>
          </View>
        )}
        {!!error && (
          <View style={styles.errBox}>
            <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
            <Text style={styles.errBoxText}>{error}</Text>
          </View>
        )}

        <Text style={styles.step}>{t("publish.stepRole")}</Text>
        <ChipGroup
          label=""
          options={[
            { value: "player", label: t("publish.forPlayer") },
            { value: "staff", label: t("publish.forStaff") },
          ]}
          value={draft.type}
          onChange={(v) => update({ type: v as OfferType, position: "", positions: [] })}
        />
        {isPlayer ? (
          <>
            <Text style={styles.label}>{t("publish.positions")}</Text>
            <View style={styles.chips}>
              {[ALL_POSITIONS, ...POSITIONS.filter((p) => p !== "Todas")].map((p) => {
                const active = draft.positions.includes(p);
                return (
                  <Pressable key={p} onPress={() => togglePosition(p)} style={[styles.chip, active && styles.chipActive]}>
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {p === ALL_POSITIONS ? t("publish.allPositions") : tc(p)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={{ height: 14 }} />
          </>
        ) : (
          <ChipGroup label={t("publish.position")} options={opts(STAFF_ROLES)} value={draft.position} onChange={(v) => update({ position: v })} />
        )}
        {err("position", t("publish.errPosition"))}

        <Text style={styles.step}>{t("publish.stepLocation")}</Text>
        <CountryField label={t("publish.country")} value={draft.country} onChange={(v: string) => update({ country: v })} />
        {err("country", t("publish.errCountry"))}
        <Field label={t("publish.city")} value={draft.city} onChangeText={(v) => update({ city: v })} />
        {err("city", t("publish.errCity"))}

        <Text style={styles.step}>{t("publish.stepConditions")}</Text>
        <ChipGroup label={t("publish.sport")} options={opts(OFFER_SPORTS)} value={draft.sport} onChange={(v) => update({ sport: v })} />
        <ChipGroup label={t("offer.category")} options={opts(OFFER_CATEGORIES)} value={draft.category} onChange={(v) => update({ category: v })} />
        <ChipGroup label={t("publish.gender")} options={opts(SPORT_GENRES)} value={draft.genre} onChange={(v) => update({ genre: v })} />
        <ChipGroup
          label={t("market.contractType")}
          options={OFFER_CONTRACT_TYPES.map((c) => ({ value: c, label: tc(c) }))}
          value={draft.contractType}
          onChange={(v) => update({ contractType: draft.contractType === v ? "" : v })}
        />
        <ChipGroup label={t("publish.contract")} options={opts(OFFER_DURATIONS)} value={draft.contract} onChange={(v) => update({ contract: draft.contract === v ? "" : v })} />

        <View style={styles.twoCols}>
          <View style={styles.col}>
            <Field
              label={t("publish.salary")}
              value={draft.salary}
              keyboardType="numeric"
              onChangeText={(v) => update({ salary: v.replace(/[^0-9]/g, "") })}
            />
          </View>
          <View style={styles.col}>
            <ChipGroup
              label={t("publish.currency")}
              options={CURRENCIES.map((c) => ({ value: c, label: c }))}
              value={draft.currency}
              onChange={(v) => update({ currency: v })}
            />
          </View>
        </View>
        {err("salary", t("publish.errSalary"))}
        <View style={styles.twoCols}>
          <View style={styles.col}>
            <Field label={t("publish.minAge")} value={draft.minAge} keyboardType="numeric" onChangeText={(v) => update({ minAge: digits(v) })} />
          </View>
          <View style={styles.col}>
            <Field label={t("publish.maxAge")} value={draft.maxAge} keyboardType="numeric" onChangeText={(v) => update({ maxAge: digits(v) })} />
          </View>
        </View>
        {(errors.minAge || errors.maxAge) && <Text style={styles.error}>{t("publish.errAges")}</Text>}
        {err("ages", t("publish.errAgesOrder"))}
        <ChipGroup label={t("publish.minExperience")} options={opts(OFFER_EXPERIENCE)} value={draft.minExperience} onChange={(v) => update({ minExperience: v })} />
        <ChipGroup
          label={t("publish.euPassport")}
          options={[
            { value: "Si", label: t("publish.euRequired") },
            { value: "No", label: t("publish.euNotRequired") },
          ]}
          value={draft.euPassport}
          onChange={(v) => update({ euPassport: v as "Si" | "No" })}
        />
        <ChipGroup
          label={t("publish.travel")}
          options={[
            { value: "Si", label: t("common.yes") },
            { value: "No", label: t("common.no") },
          ]}
          value={draft.travel}
          onChange={(v) => update({ travel: v as "Si" | "No" })}
        />

        <Text style={styles.step}>{t("publish.stepDetails")}</Text>
        <Text style={styles.label}>{t("publish.logo")}</Text>
        <Pressable onPress={pickLogo} style={[styles.logoBox, errors.logo && { borderColor: COLORS.danger }]}>
          {draft.logo ? (
            <Image source={{ uri: draft.logo }} style={styles.logoImg} resizeMode="contain" />
          ) : (
            <Ionicons name="image-outline" size={26} color={COLORS.muted} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.logoTitle}>{draft.logo ? t("publish.logoChange") : t("publish.logoAdd")}</Text>
            <Text style={styles.reuseDesc}>{t("publish.logoHint")}</Text>
          </View>
        </Pressable>
        {err("logo", t("publish.errLogo"))}
        <View style={{ height: 14 }} />
        <Field label={t("publish.offerTitle")} value={draft.title} onChangeText={(v) => update({ title: v })} />
        <Field
          label={t("publish.description")}
          value={draft.description}
          onChangeText={(v) => update({ description: v })}
          multiline
          style={styles.multiline}
        />

        <Text style={styles.label}>{t("publish.benefits")}</Text>
        <View style={styles.chips}>
          {EXTRAS.map((extra) => {
            const active = draft.extras.includes(extra);
            return (
              <Pressable key={extra} onPress={() => toggleExtra(extra)} style={[styles.chip, active && styles.chipActive]}>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{tc(extra)}</Text>
              </Pressable>
            );
          })}
        </View>

        {!editing && <Text style={styles.hint}>{t("publish.hint")}</Text>}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={submit}
          disabled={busy}
          style={({ pressed }) => [styles.submit, (pressed || busy) && { opacity: 0.85 }]}
        >
          {busy ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.submitText}>{editing ? t("publish.saveChanges") : t("publish.submit")}</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  reuse: { padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, marginBottom: 16 },
  reuseTitle: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
  reuseDesc: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  reuseRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 12, marginTop: 10, borderTopWidth: 1, borderTopColor: COLORS.divider },
  reuseName: { flex: 1, fontSize: 14, color: COLORS.ink },
  reuseUse: { fontSize: 13, fontWeight: "500", color: COLORS.primaryDark },
  content: { padding: 16, paddingBottom: 24 },
  twoCols: { flexDirection: "row", gap: 12 },
  col: { flex: 1 },
  error: { fontSize: 13, color: COLORS.danger, marginBottom: 12 },
  multiline: { height: 110, paddingTop: 12, textAlignVertical: "top" },
  label: { fontSize: 12, fontWeight: "500", color: COLORS.ink, marginBottom: 6 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  chipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  chipText: { fontSize: 13, color: COLORS.muted },
  chipTextActive: { color: COLORS.primaryDark },
  step: { fontSize: 16, fontWeight: "700", color: COLORS.ink, marginTop: 10, marginBottom: 12 },
  errBox: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: RADIUS.md, backgroundColor: "#FEF2F2", marginBottom: 14 },
  errBoxText: { flex: 1, fontSize: 13, color: COLORS.danger, lineHeight: 18 },
  logoBox: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, borderStyle: "dashed" },
  logoImg: { width: 52, height: 52 },
  logoTitle: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  hint: { fontSize: 12, color: COLORS.muted, marginTop: 16, lineHeight: 18 },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  submit: {
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: { fontSize: 15, fontWeight: "500", color: COLORS.white },
});
