import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeInRight, FadeInLeft } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Line, Path, Rect, Circle } from "react-native-svg";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import Text from "../components/AppText";
import Crest from "../components/Crest";
import Flag from "../components/Flag";
import ScheduleSheet from "../components/ScheduleSheet";
import VoiceRecorder from "../components/VoiceRecorder";
import { CONTINENT_SHAPES } from "../continentShapes";
import { countryCode } from "../flags";
import { tc } from "../i18n";
import { TIER_TO_LEVEL, tierOfLeague } from "../leagueTiers";
import { ALL_POSITIONS, EMPTY_DRAFT, OfferDraft } from "../offerDraft";
import { REGIONS_BY_ISO } from "../regionsByIso";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import CountryField from "../ui/CountryField";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

type Icon = ComponentProps<typeof Ionicons>["name"];

// Publicar búsqueda en 8 pasos, igual que el asistente nuevo de la web (SearchWizard):
// qué buscás → dónde juega → mercados → posición → perfil → presupuesto y beneficios →
// para cuándo → confirmar. Con IA o duplicando una búsqueda anterior; editar abre en "confirmar".
type Props = {
  onPublish: (draft: OfferDraft) => void;
  onBack: () => void;
  initial?: OfferDraft; // editar una oferta existente
  seed?: Partial<OfferDraft>; // oferta nueva ya cargada (Recruit Match)
  reusable?: { id: string; title: string; draft: OfferDraft }[]; // para duplicar
  busy?: boolean;
  error?: string | null;
  live?: boolean;
  admin?: boolean;
  role: "player" | "staff" | "agency";
};

const STEPS = ["what", "location", "markets", "position", "profile", "conditions", "urgency", "confirm"] as const;
type StepId = (typeof STEPS)[number];
const CONTINENTS = ["NA", "CA", "SA", "EU", "AS", "AF", "OC"] as const;
const FEET = ["Derecho", "Izquierdo", "Ambidiestro"] as const;
const JOIN_BY = ["NOW", "NEXT_SEASON", "FLEXIBLE"] as const;
const JOIN_ICON: Record<string, Icon> = { NOW: "flash-outline", NEXT_SEASON: "calendar-outline", FLEXIBLE: "hourglass-outline" };
const STAFF_SEARCH_ROLES = ["Entrenador", "Director Deportivo", "Ojeador Scout", "Entrenador de Porteros", "Preparador Físico", "Analista", "Fisioterapeuta", "Nutricionista"];
const EXTRAS: { v: string; key: string; icon: Icon }[] = [
  { v: "Alojamiento", key: "Extra_Alojamiento", icon: "home-outline" },
  { v: "Vuelos", key: "Extra_Vuelos", icon: "airplane-outline" },
  { v: "Transporte", key: "Extra_Transporte", icon: "bus-outline" },
  { v: "Auto", key: "Extra_Auto", icon: "car-outline" },
  { v: "Gimnasio", key: "Extra_Gimnasio", icon: "barbell-outline" },
  { v: "Viáticos", key: "Extra_Viticos", icon: "cash-outline" },
  { v: "Comida", key: "Extra_Comida", icon: "restaurant-outline" },
  { v: "Premios por rendimiento", key: "Extra_Premiosporrendimiento", icon: "trophy-outline" },
];
const AGE_PRESETS = [
  { label: "Sub-21", min: 16, max: 21 },
  { label: "18-23", min: 18, max: 23 },
  { label: "24-29", min: 24, max: 29 },
  { label: "30+", min: 30, max: 40 },
];
const POSITION_ABBR: Record<string, string> = {
  Portero: "POR",
  "Lateral Izquierdo": "LI",
  "Defensor Central Izquierdo": "DFC",
  "Defensor Central Derecho": "DFC",
  "Lateral Derecho": "LD",
  "Mediocampista Defensivo": "MCD",
  "Mediocampista Central": "MC",
  "Mediocampista Derecho": "MD",
  "Mediocampista Izquierdo": "MI",
  "Mediocampista Ofensivo": "MO",
  "Extremo Izquierdo": "EI",
  "Delantero Centro": "DC",
  "Extremo Derecho": "ED",
};
// Posiciones sobre la cancha (se ataca hacia arriba), igual que la web. x/y en %.
const PITCH = [
  { pos: "Delantero Centro", x: 50, y: 12 },
  { pos: "Extremo Izquierdo", x: 16, y: 20 },
  { pos: "Extremo Derecho", x: 84, y: 20 },
  { pos: "Mediocampista Ofensivo", x: 50, y: 32 },
  { pos: "Mediocampista Derecho", x: 84, y: 44 },
  { pos: "Mediocampista Izquierdo", x: 16, y: 44 },
  { pos: "Mediocampista Central", x: 50, y: 47 },
  { pos: "Mediocampista Defensivo", x: 50, y: 61 },
  { pos: "Lateral Izquierdo", x: 14, y: 71 },
  { pos: "Lateral Derecho", x: 86, y: 71 },
  { pos: "Defensor Central Izquierdo", x: 35, y: 76 },
  { pos: "Defensor Central Derecho", x: 65, y: 76 },
  { pos: "Portero", x: 50, y: 90 },
];
const budgetNumber = (v?: string | null) => {
  const n = Number(String(v ?? "").replace(/[^\d]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};
const euro = (n: number) => `${Math.round(n).toLocaleString("es-ES")} €`;

export default function SearchWizardScreen({ onPublish, onBack, initial, seed, reusable = [], busy, error, live, admin, role }: Props) {
  const { t, i18n } = useTranslation();
  const g = (k: string, o?: Record<string, unknown>) => t(`sw.${k}`, o);
  const insets = useSafeAreaInsets();
  const editing = !!initial;
  const isAgency = role === "agency";
  const isStaffUser = role === "staff";

  const [d, setD] = useState<OfferDraft>(() => {
    const base: OfferDraft = initial ?? { ...EMPTY_DRAFT, genre: "Masculino", euPassport: "No", travel: "Si", minExperience: "", ...(admin ? { anonymous: true, tier: "BASIC" as const } : {}), ...seed };
    return { markets: [], foot: "", joinBy: "", ...base };
  });
  const [picked, setPicked] = useState(editing || !!seed); // ¿ya eligió jugador o staff?
  const [step, setStep] = useState<StepId>(editing ? "confirm" : seed ? "location" : "what");
  const [dir, setDir] = useState<1 | -1>(1);
  const [mode, setMode] = useState<"steps" | "ai" | "duplicate">("steps");
  const [aiText, setAiText] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState("");
  const [aiFilled, setAiFilled] = useState(false);
  const [dupBusy, setDupBusy] = useState<string | null>(null);
  const [org, setOrg] = useState<api.OfferOrg | null>(null);
  const [myClub, setMyClub] = useState<{ id: string; name: string; logoUrl: string | null } | null>(null);
  const [descOpen, setDescOpen] = useState(!!initial?.description);
  const [titleEdit, setTitleEdit] = useState(false);
  const [titleTouched, setTitleTouched] = useState(editing && !!initial?.title);
  const [orgOpen, setOrgOpen] = useState(false);
  const [schedOpen, setSchedOpen] = useState(false);

  const up = (patch: Partial<OfferDraft>) => setD((x) => ({ ...x, ...patch }));
  const isStaff = d.type === "staff";

  // Staff con club: la búsqueda sale de su club, salvo que elija anónima (como la web).
  useEffect(() => {
    if (!live || !isStaffUser) return;
    api
      .fetchMyClubs()
      .then((rows) => {
        const c = rows[0];
        if (!c) return;
        setMyClub({ id: c.id, name: c.name, logoUrl: c.logoUrl });
        if (!editing) setD((x) => ({ ...x, orgPageId: x.orgPageId || c.id, country: x.country || c.country }));
      })
      .catch(() => undefined);
  }, [live, isStaffUser]);

  // Liga o club elegido: logo, liga y nivel (se guarda solo, como la web).
  useEffect(() => {
    if (!d.orgPageId || !live) return setOrg(null);
    let alive = true;
    api.fetchOfferOrg(d.orgPageId).then((o) => {
      if (!alive || !o) return;
      setOrg(o);
      if (/fem/i.test(o.genre)) up({ genre: "Femenino" });
    });
    return () => {
      alive = false;
    };
  }, [d.orgPageId, live]);

  const canChooseVisibility = isStaffUser && !!myClub;
  const anonymous = admin ? !!d.anonymous : isAgency ? true : canChooseVisibility ? !!d.anonymous : false;
  const level = org?.league ? TIER_TO_LEVEL[tierOfLeague(org.league.country || org.country || d.country, org.league)] : "";
  const shownName = anonymous ? org?.league?.name ?? "" : org?.name ?? d.orgName ?? "";
  const shownLogo = org ? (anonymous ? org.league?.logo ?? "" : org.logo) : d.orgPageId ? d.logo : "";
  const positionText = isStaff
    ? d.position
      ? tc(d.position)
      : ""
    : d.positions.includes(ALL_POSITIONS)
      ? g("AnyPosition")
      : d.positions.map((p) => tc(p)).join(" / ");
  const autoTitle = [positionText || (isStaff ? g("Staff") : g("Player")), shownName, tc(d.country)].filter(Boolean).join(" – ");
  const title = titleTouched ? d.title : autoTitle;

  const minAge = Number(d.minAge) || 0;
  const maxAge = Number(d.maxAge) || 0;
  const canContinue: Record<StepId, boolean> = {
    what: picked,
    location: !!d.country,
    markets: true,
    position: isStaff ? !!d.position : d.positions.length > 0,
    profile: !(minAge > 0 && maxAge > 0 && minAge > maxAge),
    conditions: true,
    urgency: !!d.joinBy,
    confirm: true,
  };
  const idx = STEPS.indexOf(step);
  const go = (s: StepId, back = false) => {
    haptic.tap();
    setDir(back ? -1 : 1);
    setStep(s);
  };
  const next = () => {
    if (!canContinue[step]) return haptic.warning();
    if (step === "confirm") return publish();
    go(STEPS[idx + 1]);
  };
  const back = () => {
    if (step === "what" && mode !== "steps") return setMode("steps");
    if (idx === 0 || (editing && step === "confirm")) return onBack();
    go(STEPS[idx - 1], true);
  };

  const fromDraft = (x: Partial<OfferDraft>, goTo: StepId) => {
    setD((cur) => ({ ...cur, ...x, markets: x.markets ?? cur.markets, foot: x.foot ?? cur.foot, joinBy: x.joinBy ?? cur.joinBy }));
    setPicked(true);
    setAiFilled(goTo !== "confirm");
    setMode("steps");
    setDir(1);
    setStep(goTo);
    feedback.success();
  };
  const buildWithAi = async () => {
    if (aiText.trim().length < 8 || aiBusy) return;
    haptic.press();
    setAiBusy(true);
    setAiErr("");
    try {
      const r = await api.extractJob(aiText.trim());
      fromDraft({ ...r.draft, positions: (r.draft.positions ?? []).slice(0, 2) }, "location");
    } catch (e) {
      haptic.error();
      setAiErr((e as Error)?.message || g("AiError"));
    } finally {
      setAiBusy(false);
    }
  };
  const duplicate = async (item: { id: string; draft: OfferDraft }) => {
    setDupBusy(item.id);
    try {
      const src = live ? await api.fetchJobDraft(item.id) : item.draft;
      // Duplicar es rápido: va directo a confirmar (si no tenía «para cuándo», se pide primero).
      fromDraft({ ...src, title: "", anonymous: admin ? d.anonymous : src.anonymous, scheduledAt: undefined }, src.joinBy ? "confirm" : "urgency");
    } catch (e) {
      setAiErr((e as Error)?.message || g("DupError"));
    } finally {
      setDupBusy(null);
    }
  };

  const publish = () => {
    haptic.press();
    const isPlayer = d.type === "player";
    onPublish({
      ...d,
      title,
      position: isPlayer ? (d.positions.includes(ALL_POSITIONS) ? "" : (d.positions[0] ?? "")) : d.position,
      positions: isPlayer ? d.positions : [],
      category: level || (editing ? d.category : "Amateur"),
      minExperience: level || (editing ? d.minExperience : ""),
      sport: editing ? d.sport : "Fútbol 11",
      currency: editing ? d.currency : "€",
      travel: editing ? d.travel : "Si",
      logo: shownLogo || (editing && !d.orgPageId ? d.logo : ""),
      foot: isPlayer ? d.foot : "",
      anonymous,
    });
  };

  // ------------------------------------------------------------ cuerpo de cada paso
  const stepTitle: Record<StepId, string> = {
    what: g("WhatTitle"),
    location: g("WhereTitle"),
    markets: g("MarketsTitle"),
    position: isStaff ? g("RoleTitle") : g("PositionTitle"),
    profile: isStaff ? g("ProfileStaffTitle") : g("ProfileTitle"),
    conditions: g("ConditionsTitle2"),
    urgency: g("JoinTitle"),
    confirm: g("ConfirmTitle"),
  };

  let body: React.ReactNode = null;
  if (step === "what") {
    body =
      mode === "duplicate" ? (
        <View style={{ gap: 10 }}>
          {reusable.length === 0 && <Text style={styles.muted}>{t("pw.noReusable")}</Text>}
          {reusable.map((r) => (
            <PressableScale key={r.id} onPress={() => duplicate(r)} scaleTo={0.98} style={styles.dupRow}>
              <Crest name={r.title} logo={r.draft.logo || null} size={36} />
              <Text style={[styles.body, { flex: 1 }]} numberOfLines={2}>
                {r.title}
              </Text>
              {dupBusy === r.id ? <ActivityIndicator color={COLORS.primary} /> : <Ionicons name="copy-outline" size={18} color={COLORS.primaryDark} />}
            </PressableScale>
          ))}
          {!!aiErr && <Text style={styles.error}>{aiErr}</Text>}
        </View>
      ) : (
        <View>
          <View style={styles.bigRow}>
            <BigOption
              on={picked && d.type === "player"}
              icon="person-outline"
              title={g("OptPlayer")}
              sub={g("OptPlayerSub")}
              onPress={() => {
                setPicked(true);
                up({ type: "player", position: "", genre: d.genre === "Indistinto" ? "Masculino" : d.genre });
              }}
            />
            <BigOption
              on={picked && d.type === "staff"}
              icon="clipboard-outline"
              title={g("OptStaff")}
              sub={g("OptStaffSub")}
              onPress={() => {
                setPicked(true);
                up({ type: "staff", positions: [], foot: "" });
              }}
            />
          </View>
          {mode === "steps" ? (
            <View style={styles.aiCard}>
              <Ionicons name="sparkles" size={20} color={COLORS.primaryDark} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{g("AiTitle")}</Text>
                <Text style={styles.muted}>{g("AiSub")}</Text>
                <View style={[styles.wrap, { marginTop: 10 }]}>
                  <Pill label={g("AiOpen")} icon="create-outline" onPress={() => setMode("ai")} solid />
                  {reusable.length > 0 && <Pill label={g("Duplicate")} icon="copy-outline" onPress={() => setMode("duplicate")} />}
                </View>
              </View>
            </View>
          ) : (
            <Animated.View entering={FadeIn} style={{ marginTop: 18 }}>
              <TextInput
                value={aiText}
                onChangeText={setAiText}
                placeholder={g("AiPlaceholder")}
                placeholderTextColor={COLORS.subtle}
                multiline
                autoFocus
                maxLength={8000}
                style={[styles.input, styles.textarea]}
              />
              <View style={{ marginTop: 10 }}>
                <VoiceRecorder
                  live={!!live}
                  disabled={aiBusy}
                  onError={setAiErr}
                  onText={(txt) => setAiText((cur) => [cur.trim(), txt].filter(Boolean).join(cur.trim() ? "\n" : "").slice(0, 8000))}
                />
              </View>
              {!!aiErr && <Text style={styles.error}>{aiErr}</Text>}
              <Button title={aiBusy ? g("Building") : g("AiBuild")} icon="sparkles-outline" onPress={buildWithAi} loading={aiBusy} disabled={aiText.trim().length < 8} style={{ marginTop: 12 }} />
            </Animated.View>
          )}
        </View>
      );
  } else if (step === "location") {
    const regions = REGIONS_BY_ISO[countryCode(d.country) ?? ""] ?? [];
    const q = d.city.trim().toLowerCase();
    const shown = regions.filter((r) => !q || r.toLowerCase().includes(q)).slice(0, 24);
    body = (
      <View>
        <CountryField
          label={g("Country")}
          value={d.country}
          onChange={(c: string) => up({ country: c, city: "", ...(d.orgPageId && d.orgPageId !== myClub?.id ? { orgPageId: "", orgName: "" } : {}) })}
          placeholder={g("CountryPick")}
        />
        <Text style={styles.label}>
          {g("City")} <Text style={styles.opt}>({g("Optional")})</Text>
        </Text>
        {d.country ? (
          <>
            <TextInput value={d.city} onChangeText={(v) => up({ city: v })} placeholder={g("CityPh")} placeholderTextColor={COLORS.subtle} style={styles.input} />
            {shown.length > 0 && !regions.includes(d.city) && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.wrapRow, { marginTop: 8 }]}>
                {shown.map((r) => (
                  <Chip key={r} label={r} on={false} onPress={() => up({ city: r })} />
                ))}
              </ScrollView>
            )}
          </>
        ) : (
          <View style={[styles.input, styles.disabledBox]}>
            <Text style={styles.muted}>{g("NeedCountry")}</Text>
          </View>
        )}
        <Text style={styles.label}>
          {g("League")} <Text style={styles.opt}>({g("Optional")})</Text>
        </Text>
        <Pressable onPress={() => (d.country ? setOrgOpen(true) : haptic.warning())} style={[styles.pickBtn, !d.country && { opacity: 0.5 }]}>
          {d.orgPageId ? <Crest name={org?.name || d.orgName || "?"} logo={org?.logo || null} size={28} /> : <Ionicons name="shield-outline" size={20} color={COLORS.subtle} />}
          <View style={{ flex: 1 }}>
            <Text style={[styles.body, !d.orgPageId && { color: COLORS.subtle }]} numberOfLines={1}>
              {d.orgPageId ? org?.name || d.orgName || "…" : d.country ? g("LeaguePick") : g("NeedCountry")}
            </Text>
            {!!org?.league && org.type !== "LEAGUE" && (
              <Text style={styles.muted} numberOfLines={1}>
                {org.league.name}
              </Text>
            )}
          </View>
          {d.orgPageId ? (
            <Pressable onPress={() => up({ orgPageId: "", orgName: "" })} hitSlop={8}>
              <Ionicons name="close-circle" size={20} color={COLORS.muted} />
            </Pressable>
          ) : (
            <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />
          )}
        </Pressable>
        {!!level && <Text style={styles.muted}>{`${g("Level")}: ${g(`Level${level}`)} · ${g("LevelFromLeague")}`}</Text>}
        <Text style={styles.label}>{g("Genre")}</Text>
        <View style={styles.wrap}>
          {(isStaff ? ["Masculino", "Femenino", "Indistinto"] : ["Masculino", "Femenino"]).map((x) => (
            <Chip key={x} on={d.genre === x} label={g(`Genre${x}`)} icon={x === "Masculino" ? "male" : x === "Femenino" ? "female" : "people"} onPress={() => up({ genre: x })} />
          ))}
        </View>
      </View>
    );
  } else if (step === "markets") {
    const mk = d.markets ?? [];
    body = (
      <View style={styles.grid}>
        {CONTINENTS.map((c) => {
          const on = mk.includes(c);
          const sh = CONTINENT_SHAPES[c];
          return (
            <SelectCard key={c} on={on} onPress={() => up({ markets: on ? mk.filter((x) => x !== c) : [...mk, c] })} style={styles.contCard}>
              <Svg viewBox={sh.viewBox} width="100%" height={58} preserveAspectRatio="xMidYMid meet">
                <Path d={sh.d} fill={on ? COLORS.ink : "#D1D5DB"} stroke={on ? COLORS.ink : "#D1D5DB"} strokeWidth={1.5} strokeLinejoin="round" />
              </Svg>
              <Text style={[styles.contText, on && { color: COLORS.ink, fontWeight: "700" }]}>{g(`Cont${c}`)}</Text>
            </SelectCard>
          );
        })}
      </View>
    );
  } else if (step === "position") {
    body = isStaff ? (
      <View style={styles.wrap}>
        {STAFF_SEARCH_ROLES.map((r) => (
          <Chip key={r} on={d.position === r} label={tc(r)} onPress={() => up({ position: d.position === r ? "" : r })} />
        ))}
      </View>
    ) : (
      <View>
        <PitchPicker
          value={d.positions}
          onChange={(positions) => up({ positions })}
          anyLabel={g("AnyPosition")}
        />
        <Text style={[styles.label, { marginTop: 14 }]}>{g("Picked")}</Text>
        <Text style={[styles.body, { fontWeight: "700" }, !positionText && { color: COLORS.subtle, fontWeight: "400" }]}>{positionText || g("TapPitch")}</Text>
        <Text style={styles.label}>
          {g("Foot")} <Text style={styles.opt}>({g("Optional")})</Text>
        </Text>
        <View style={styles.row3}>
          {FEET.map((f) => {
            const on = d.foot === f;
            return (
              <PressableScale key={f} onPress={() => (haptic.select(), up({ foot: on ? "" : f }))} scaleTo={0.96} style={[styles.footBtn, on && styles.cardOn]}>
                <FootGlyph which={f} on={on} />
                <Text style={[styles.footText, on && { color: COLORS.ink, fontWeight: "700" }]}>{g(`Foot${f}`)}</Text>
              </PressableScale>
            );
          })}
        </View>
      </View>
    );
  } else if (step === "profile") {
    body = (
      <View>
        <Text style={styles.label}>
          {g("Age")} <Text style={styles.opt}>({g("Optional")})</Text>
        </Text>
        <View style={styles.wrap}>
          {AGE_PRESETS.map((p) => (
            <Chip key={p.label} on={minAge === p.min && maxAge === p.max} label={p.label} onPress={() => up({ minAge: String(p.min), maxAge: String(p.max) })} />
          ))}
        </View>
        <View style={[styles.row2, { marginTop: 12 }]}>
          <TextInput value={d.minAge} onChangeText={(v) => up({ minAge: v.replace(/\D/g, "").slice(0, 2) })} keyboardType="number-pad" placeholder={g("From")} placeholderTextColor={COLORS.subtle} style={[styles.input, styles.half]} />
          <Text style={styles.muted}>–</Text>
          <TextInput value={d.maxAge} onChangeText={(v) => up({ maxAge: v.replace(/\D/g, "").slice(0, 2) })} keyboardType="number-pad" placeholder={g("To")} placeholderTextColor={COLORS.subtle} style={[styles.input, styles.half]} />
        </View>
        {!canContinue.profile && <Text style={styles.error}>{g("AgeError")}</Text>}
        <View style={styles.euRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{g("EuTitle")}</Text>
            <Text style={styles.muted}>{g("EuSub")}</Text>
          </View>
          <Switch value={d.euPassport === "Si"} onValueChange={(v) => (haptic.select(), up({ euPassport: v ? "Si" : "No" }))} trackColor={{ true: COLORS.primary, false: COLORS.border }} thumbColor={COLORS.white} />
        </View>
      </View>
    );
  } else if (step === "conditions") {
    body = (
      <View>
        <Text style={styles.label}>
          {g("Budget")} <Text style={styles.opt}>({g("Optional")})</Text>
        </Text>
        <BudgetField value={d.salary} onChange={(salary) => up({ salary })} orgId={live ? d.orgPageId : ""} />
        <Text style={[styles.label, { marginTop: 20 }]}>
          {g("ExtrasTitle")} <Text style={styles.opt}>({g("Optional")})</Text>
        </Text>
        <View style={styles.grid}>
          {EXTRAS.map((x) => {
            const on = d.extras.includes(x.v);
            return (
              <SelectCard key={x.v} on={on} onPress={() => up({ extras: on ? d.extras.filter((e) => e !== x.v) : [...d.extras, x.v] })} style={styles.extraCard}>
                <Ionicons name={x.icon} size={22} color={on ? COLORS.ink : COLORS.subtle} />
                <Text style={[styles.contText, on && { color: COLORS.ink, fontWeight: "700" }]}>{g(x.key)}</Text>
              </SelectCard>
            );
          })}
        </View>
      </View>
    );
  } else if (step === "urgency") {
    body = (
      <View style={{ gap: 10 }}>
        {JOIN_BY.map((j) => {
          const on = d.joinBy === j;
          return (
            <SelectCard key={j} on={on} onPress={() => up({ joinBy: j })} style={styles.joinCard}>
              <View style={[styles.joinIcon, on && { backgroundColor: COLORS.ink }]}>
                <Ionicons name={JOIN_ICON[j]} size={22} color={on ? COLORS.white : COLORS.muted} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{g(`Join${j}`)}</Text>
                <Text style={styles.muted}>{g(`Join${j}Sub`)}</Text>
              </View>
            </SelectCard>
          );
        })}
      </View>
    );
  } else {
    const summary: { step: StepId; text: string }[] = [
      { step: "position", text: [positionText, !isStaff && d.foot ? g(`Foot${d.foot}`) : ""].filter(Boolean).join(" · ") },
      { step: "location", text: [tc(d.country), d.city, g(`Genre${d.genre}`, { defaultValue: d.genre })].filter(Boolean).join(" · ") },
      { step: "markets", text: (d.markets ?? []).length ? (d.markets ?? []).map((m) => g(`Cont${m}`)).join(", ") : g("AllMarkets") },
      { step: "profile", text: [ageText(minAge, maxAge, g), d.euPassport === "Si" ? g("Eu") : ""].filter(Boolean).join(" · ") },
      { step: "conditions", text: `${g("Budget")}: ${d.salary || g("ToAgreeLower")}` },
      { step: "urgency", text: d.joinBy ? g(`Join${d.joinBy}`) : "" },
    ];
    body = (
      <View>
        <View style={styles.confirmHead}>
          <View style={styles.confirmLogo}>
            {shownLogo ? <Image source={{ uri: shownLogo }} style={{ width: 40, height: 40 }} resizeMode="contain" /> : <Ionicons name={anonymous ? "eye-off-outline" : "person-outline"} size={22} color={COLORS.muted} />}
          </View>
          {titleEdit ? (
            <TextInput
              value={title}
              onChangeText={(v) => {
                setTitleTouched(true);
                up({ title: v });
              }}
              onBlur={() => setTitleEdit(false)}
              autoFocus
              style={[styles.input, { flex: 1 }]}
            />
          ) : (
            <Pressable onPress={() => (setTitleTouched(true), up({ title }), setTitleEdit(true))} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={styles.confirmTitle}>{title}</Text>
              <Ionicons name="pencil" size={13} color={COLORS.subtle} />
            </Pressable>
          )}
        </View>
        <View style={styles.summary}>
          {summary.map((r, i) => (
            <Pressable key={r.step} onPress={() => go(r.step, true)} style={[styles.sumRow, i > 0 && styles.sumDivider]}>
              <Text style={[styles.body, { flex: 1 }, !r.text && { color: COLORS.danger }]} numberOfLines={2}>
                {r.text || "—"}
              </Text>
              <Ionicons name="pencil" size={14} color={COLORS.subtle} />
            </Pressable>
          ))}
          {d.extras.length > 0 && (
            <Pressable onPress={() => go("conditions", true)} style={[styles.sumRow, styles.sumDivider]}>
              <View style={{ flexDirection: "row", gap: 6, flex: 1, alignItems: "center" }}>
                {d.extras.map((x) => (
                  <Ionicons key={x} name={EXTRAS.find((e) => e.v === x)?.icon ?? "checkmark"} size={16} color={COLORS.ink} />
                ))}
                <Text style={styles.muted}>{g("BenefitsCount", { n: d.extras.length })}</Text>
              </View>
              <Ionicons name="pencil" size={14} color={COLORS.subtle} />
            </Pressable>
          )}
        </View>

        {canChooseVisibility && !admin && (
          <View style={[styles.row2, { marginTop: 14 }]}>
            {[
              { set: false, logo: org?.logo || myClub?.logoUrl || "", title: g("Public"), text: g("WithClubLogo"), icon: "shield-outline" as Icon },
              { set: true, logo: org?.league?.logo || "", title: g("Anonymous"), text: g("WithLeagueLogo"), icon: "eye-off-outline" as Icon },
            ].map((o) => {
              const on = !!d.anonymous === o.set;
              return (
                <SelectCard key={String(o.set)} on={on} onPress={() => up({ anonymous: o.set })} style={styles.visCard}>
                  {o.logo ? <Image source={{ uri: o.logo }} style={{ width: 30, height: 30 }} resizeMode="contain" /> : <Ionicons name={o.icon} size={24} color={COLORS.muted} />}
                  <Text style={styles.rowTitle}>{o.title}</Text>
                  <Text style={[styles.muted, { textAlign: "center" }]}>{o.text}</Text>
                </SelectCard>
              );
            })}
          </View>
        )}
        {isAgency && !admin && (
          <View style={styles.note}>
            <Ionicons name="eye-off-outline" size={16} color={COLORS.muted} />
            <Text style={[styles.muted, { flex: 1 }]}>{org?.league ? g("AgencyAnonLeague") : g("AgencyAnon")}</Text>
          </View>
        )}

        {admin && (
          <View style={styles.adminBox}>
            <Text style={styles.adminTitle}>{t("adm.publishAs")}</Text>
            <Pressable onPress={() => (haptic.select(), up({ anonymous: !d.anonymous }))} style={styles.adminRow}>
              <Ionicons name={d.anonymous ? "checkbox" : "square-outline"} size={22} color={d.anonymous ? COLORS.primary : COLORS.muted} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{t("adm.anonymous")}</Text>
                <Text style={styles.muted}>{t("adm.anonymousHint")}</Text>
              </View>
            </Pressable>
            <View style={[styles.wrap, { marginTop: 12 }]}>
              {(["BASIC", "PREMIUM"] as const).map((x) => (
                <Chip key={x} on={(d.tier ?? "BASIC") === x} label={t(x === "BASIC" ? "adm.basic" : "adm.premium")} icon={x === "PREMIUM" ? "star" : undefined} onPress={() => up({ tier: x })} />
              ))}
            </View>
            <Text style={[styles.adminTitle, { marginTop: 16 }]}>{t("adm.whenPublish")}</Text>
            <View style={styles.wrap}>
              <Chip on={!d.scheduledAt} label={t("adm.now")} onPress={() => up({ scheduledAt: undefined })} />
              <Chip
                on={!!d.scheduledAt}
                icon="time-outline"
                label={d.scheduledAt ? new Date(d.scheduledAt).toLocaleString(i18n.language, { weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : t("adm.schedule")}
                onPress={() => setSchedOpen(true)}
              />
            </View>
          </View>
        )}

        {descOpen ? (
          <TextInput
            value={d.description}
            onChangeText={(v) => up({ description: v })}
            multiline
            maxLength={1500}
            autoFocus={!d.description}
            placeholder={g("DescriptionPh")}
            placeholderTextColor={COLORS.subtle}
            style={[styles.input, styles.textarea, { marginTop: 14 }]}
          />
        ) : (
          <Pressable onPress={() => setDescOpen(true)} style={{ marginTop: 16 }}>
            <Text style={styles.link}>+ {d.description ? g("EditDescription") : g("AddDescription")}</Text>
          </Pressable>
        )}
        {!!error && <Text style={styles.error}>{error}</Text>}
      </View>
    );
  }

  const isLast = step === "confirm";
  return (
    <View style={styles.screen}>
      <View style={styles.head}>
        <Pressable onPress={back} hitSlop={8} style={styles.round}>
          <Ionicons name={idx === 0 && mode === "steps" ? "close" : "chevron-back"} size={22} color={COLORS.ink} />
        </Pressable>
        <View style={styles.bars}>
          {STEPS.map((s, i) => (
            <View key={s} style={[styles.bar, i <= idx && styles.barOn]} />
          ))}
        </View>
        <Text style={styles.stepCount}>
          {idx + 1}/{STEPS.length}
        </Text>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Animated.View key={step + mode} entering={dir > 0 ? FadeInRight.duration(220) : FadeInLeft.duration(220)}>
            <Text style={styles.h1}>{stepTitle[step]}</Text>
            {step === "markets" && <Text style={styles.sub}>{g("MarketsSub")}</Text>}
            {aiFilled && step !== "what" && step !== "confirm" && (
              <View style={styles.aiNote}>
                <Ionicons name="sparkles" size={14} color={COLORS.primaryDark} />
                <Text style={styles.aiNoteText}>{g("AiReview")}</Text>
              </View>
            )}
            <View style={{ marginTop: 16 }}>{body}</View>
          </Animated.View>
        </ScrollView>
        {!(step === "what" && mode !== "steps") && (
          <View style={[styles.foot, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            {idx > 0 && !(editing && isLast) ? <Button title={g("Prev")} variant="ghost" icon="arrow-back" onPress={back} style={{ flex: 1 }} /> : null}
            <Button
              title={isLast ? (busy ? g("Publishing") : editing ? t("publish.saveChanges") : d.scheduledAt ? t("adm.scheduleConfirm") : g("Publish")) : step === "markets" && !(d.markets ?? []).length ? g("AllMarkets") : g("Next")}
              onPress={next}
              loading={isLast && busy}
              disabled={!canContinue[step]}
              style={{ flex: 1.6 }}
            />
          </View>
        )}
      </KeyboardAvoidingView>

      <OrgPicker
        open={orgOpen}
        country={d.country}
        value={d.orgPageId}
        onClose={() => setOrgOpen(false)}
        onPick={(o) => {
          up({ orgPageId: o.id, orgName: o.name });
          setOrgOpen(false);
        }}
      />
      {admin && (
        <ScheduleSheet
          visible={schedOpen}
          title={title}
          onClose={() => setSchedOpen(false)}
          onConfirm={(iso) => {
            up({ scheduledAt: iso });
            setSchedOpen(false);
            feedback.success();
          }}
        />
      )}
    </View>
  );
}

function ageText(min: number, max: number, g: (k: string) => string) {
  if (min && max) return `${min} – ${max} ${g("Years")}`;
  if (min) return `${g("From")} ${min} ${g("Years")}`;
  if (max) return `${g("To")} ${max} ${g("Years")}`;
  return "";
}

// ------------------------------------------------------------ piezas
function BigOption({ on, icon, title, sub, onPress }: { on: boolean; icon: Icon; title: string; sub: string; onPress: () => void }) {
  return (
    <PressableScale onPress={() => (haptic.select(), onPress())} scaleTo={0.97} style={[styles.big, on && styles.cardOn]}>
      {on && (
        <View style={styles.check}>
          <Ionicons name="checkmark" size={12} color={COLORS.white} />
        </View>
      )}
      <View style={[styles.bigIcon, on && { backgroundColor: COLORS.ink }]}>
        <Ionicons name={icon} size={24} color={on ? COLORS.white : COLORS.muted} />
      </View>
      <Text style={styles.bigTitle}>{title}</Text>
      <Text style={[styles.muted, { textAlign: "center" }]}>{sub}</Text>
    </PressableScale>
  );
}

function SelectCard({ on, onPress, style, children }: { on: boolean; onPress: () => void; style?: any; children: React.ReactNode }) {
  return (
    <PressableScale onPress={() => (haptic.select(), onPress())} scaleTo={0.97} style={[styles.card, on && styles.cardOn, style]}>
      <View style={[styles.box, on && styles.boxOn]}>{on && <Ionicons name="checkmark" size={11} color={COLORS.white} />}</View>
      {children}
    </PressableScale>
  );
}

function Chip({ on, label, onPress, icon }: { on: boolean; label: string; onPress: () => void; icon?: Icon }) {
  return (
    <Pressable onPress={() => (haptic.select(), onPress())} style={[styles.chip, on && styles.chipOn]}>
      {icon && <Ionicons name={icon} size={14} color={on ? COLORS.white : COLORS.muted} />}
      <Text style={[styles.chipText, on && { color: COLORS.white, fontWeight: "700" }]}>{label}</Text>
    </Pressable>
  );
}

function Pill({ label, icon, onPress, solid }: { label: string; icon: Icon; onPress: () => void; solid?: boolean }) {
  return (
    <Pressable onPress={() => (haptic.tap(), onPress())} style={[styles.pill, solid && { backgroundColor: COLORS.ink, borderColor: COLORS.ink }]}>
      <Ionicons name={icon} size={14} color={solid ? COLORS.white : COLORS.ink} />
      <Text style={[styles.pillText, solid && { color: COLORS.white }]}>{label}</Text>
    </Pressable>
  );
}

function FootGlyph({ which, on }: { which: string; on: boolean }) {
  const onC = on ? COLORS.primary : "#6B7280";
  const offC = "rgba(128,140,133,0.25)";
  const l = which === "Izquierdo" || which === "Ambidiestro" ? onC : offC;
  const r = which === "Derecho" || which === "Ambidiestro" ? onC : offC;
  return (
    <Svg width={34} height={26} viewBox="0 0 34 26">
      <Path d="M8 2c3 0 5 3 5 8s-1 7-1 10-2 4-4 4-4-1-4-5 1-6 1-9-0-8 3-8z" fill={l} />
      <Path d="M26 2c-3 0-5 3-5 8s1 7 1 10 2 4 4 4 4-1 4-5-1-6-1-9 0-8-3-8z" fill={r} />
    </Svg>
  );
}

// Cancha para elegir hasta 2 posiciones (o «Cualquier posición»), como la web.
function PitchPicker({ value, onChange, anyLabel }: { value: string[]; onChange: (v: string[]) => void; anyLabel: string }) {
  const [w, setW] = useState(0);
  const h = w * 1.5;
  const toggle = (p: string) => {
    haptic.select();
    if (p === ALL_POSITIONS) return onChange(value.includes(ALL_POSITIONS) ? [] : [ALL_POSITIONS]);
    const base = value.filter((x) => x !== ALL_POSITIONS);
    onChange(base.includes(p) ? base.filter((x) => x !== p) : [...base, p].slice(-2));
  };
  return (
    <View>
      <View style={[styles.pitch, { height: w ? h : 300 }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <>
            <Svg width={w} height={h} viewBox="0 0 200 300" style={StyleSheet.absoluteFill}>
              <Rect x={8} y={8} width={184} height={284} rx={2} stroke="rgba(255,255,255,.45)" strokeWidth={1.5} fill="none" />
              <Line x1={8} y1={150} x2={192} y2={150} stroke="rgba(255,255,255,.45)" strokeWidth={1.5} />
              <Circle cx={100} cy={150} r={24} stroke="rgba(255,255,255,.45)" strokeWidth={1.5} fill="none" />
              <Rect x={50} y={8} width={100} height={40} stroke="rgba(255,255,255,.45)" strokeWidth={1.5} fill="none" />
              <Rect x={50} y={252} width={100} height={40} stroke="rgba(255,255,255,.45)" strokeWidth={1.5} fill="none" />
              <Rect x={76} y={8} width={48} height={14} stroke="rgba(255,255,255,.45)" strokeWidth={1.5} fill="none" />
              <Rect x={76} y={278} width={48} height={14} stroke="rgba(255,255,255,.45)" strokeWidth={1.5} fill="none" />
            </Svg>
            {PITCH.map(({ pos, x, y }) => {
              const on = value.includes(pos);
              return (
                <Pressable
                  key={pos}
                  onPress={() => toggle(pos)}
                  accessibilityLabel={tc(pos)}
                  hitSlop={6}
                  style={[styles.dot, { left: (x / 100) * w - 19, top: (y / 100) * h - 19 }, on && styles.dotOn]}
                >
                  <Text style={[styles.dotText, on && { color: COLORS.primaryDark }]}>{POSITION_ABBR[pos]}</Text>
                </Pressable>
              );
            })}
          </>
        )}
      </View>
      <View style={[styles.wrap, { marginTop: 10 }]}>
        <Chip on={value.includes(ALL_POSITIONS)} label={anyLabel} onPress={() => toggle(ALL_POSITIONS)} />
      </View>
    </View>
  );
}

// Presupuesto mensual (opcional) con el sueldo habitual de la liga, como la web.
function BudgetField({ value, onChange, orgId }: { value: string; onChange: (v: string) => void; orgId?: string }) {
  const { t } = useTranslation();
  const g = (k: string, o?: Record<string, unknown>) => t(`sw.${k}`, o);
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<api.SalaryRef | null>(null);
  const toAgree = /convenir|concordare|negotiable|combinar/i.test(value);
  useEffect(() => {
    if (!orgId) return setData(null);
    let alive = true;
    api.fetchSalaryReference(orgId).then((r) => alive && setData(r));
    return () => {
      alive = false;
    };
  }, [orgId]);
  const ref = data?.reference ?? null;
  const amount = toAgree ? null : budgetNumber(value);
  const band = ref && amount ? (amount < ref.p25 ? "Low" : amount > ref.p75 ? "High" : "In") : null;
  const digits = value.replace(/[^\d]/g, "");
  return (
    <View>
      <View>
        <View style={[styles.input, styles.moneyBox]}>
          <TextInput
            value={toAgree ? "" : digits ? Number(digits).toLocaleString("es-ES") : ""}
            onChangeText={(v) => {
              const n = v.replace(/[^\d]/g, "").slice(0, 7);
              onChange(n ? `${Number(n).toLocaleString("es-ES")} € / mes` : "");
            }}
            keyboardType="number-pad"
            placeholder="1.200"
            placeholderTextColor={COLORS.subtle}
            style={styles.moneyInput}
          />
          <Text style={styles.muted}>€ / {g("Month")}</Text>
        </View>
      </View>
      <View style={[styles.row2, { marginTop: 10 }]}>
        <Chip on={toAgree} label={g("ToAgree")} onPress={() => onChange(toAgree ? "" : g("ToAgree"))} />
        <Pressable onPress={() => (haptic.tap(), setOpen((o) => !o))} style={[styles.helpBtn, open && { borderColor: COLORS.ink }]} accessibilityLabel={g("BudgetHelp")}>
          <Ionicons name="help-circle-outline" size={20} color={open ? COLORS.ink : COLORS.muted} />
        </Pressable>
      </View>
      {band && <Text style={[styles.bandText, band === "Low" && { color: "#B45309" }, band === "High" && { color: COLORS.primaryDark }]}>{g(`Budget${band}`)}</Text>}
      {open && (
        <Animated.View entering={FadeInDown.duration(200)} style={styles.refBox}>
          {ref ? (
            <>
              <Text style={styles.muted}>{g("BudgetRefTitle", { league: data?.league ?? "" })}</Text>
              <Text style={[styles.body, { marginTop: 2 }]}>
                <Text style={{ fontWeight: "800" }}>
                  {euro(ref.p25)} – {euro(ref.p75)}
                </Text>{" "}
                {g("PerMonth")} · {g("Median", { v: euro(ref.median) })}
              </Text>
              <Text style={[styles.muted, { marginTop: 4 }]}>{g("BudgetBasis", { n: ref.n })}</Text>
            </>
          ) : (
            <Text style={styles.muted}>{orgId ? g("BudgetNoData") : g("BudgetNeedLeague")}</Text>
          )}
        </Animated.View>
      )}
    </View>
  );
}

// Liga o club del país (las ligas primero), como el selector de la web.
function OrgPicker({ open, country, value, onClose, onPick }: { open: boolean; country: string; value: string; onClose: () => void; onPick: (o: api.OrgOption) => void }) {
  const { t } = useTranslation();
  const g = (k: string) => t(`sw.${k}`);
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const [list, setList] = useState<api.OrgOption[] | null>(null);
  useEffect(() => {
    if (!open || !country) return;
    let alive = true;
    setList(null);
    const id = setTimeout(() => {
      api
        .fetchOrgPagesOfCountry(country, q.trim())
        .then((r) => alive && setList(r))
        .catch(() => alive && setList([]));
    }, 300);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [open, country, q]);
  const sorted = useMemo(() => (list ?? []).filter((o) => o.type !== "AGENCY").sort((a, b) => Number(b.type === "LEAGUE") - Number(a.type === "LEAGUE")), [list]);
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: COLORS.white, paddingBottom: Math.max(insets.bottom, 12) }}>
        <View style={styles.sheetHead}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sheetTitle}>{g("LeaguePick")}</Text>
            <Text style={styles.muted}>{g("LeagueHint")}</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={24} color={COLORS.ink} />
          </Pressable>
        </View>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color={COLORS.subtle} />
          <TextInput value={q} onChangeText={setQ} placeholder={g("LeagueSearch")} placeholderTextColor={COLORS.subtle} style={styles.searchInput} autoCorrect={false} autoFocus />
          {!!country && <Flag country={country} size={16} />}
        </View>
        {list === null ? (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} />
        ) : sorted.length === 0 ? (
          <Text style={[styles.muted, { textAlign: "center", marginTop: 24 }]}>{g("None")}</Text>
        ) : (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20 }}>
            {sorted.slice(0, 80).map((o) => {
              const on = o.id === value;
              return (
                <Pressable key={o.id} onPress={() => (haptic.select(), onPick(o))} style={[styles.orgRow, on && { backgroundColor: COLORS.primarySoft }]}>
                  <Crest name={o.name} logo={o.logo} size={34} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.body} numberOfLines={1}>
                      {o.name}
                    </Text>
                    <Text style={styles.muted}>{t(`pw.orgType_${o.type}`, { defaultValue: o.type })}</Text>
                  </View>
                  {on && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.white },
  head: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  bars: { flex: 1, flexDirection: "row", gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: COLORS.border },
  barOn: { backgroundColor: COLORS.primary },
  stepCount: { fontSize: 12, fontWeight: "700", color: COLORS.muted, minWidth: 28, textAlign: "right" },
  content: { padding: 18, paddingBottom: 40 },
  h1: { fontSize: 24, lineHeight: 30, fontWeight: "800", color: COLORS.ink },
  sub: { fontSize: 14, color: COLORS.muted, lineHeight: 20, marginTop: 6 },
  aiNote: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: 10, paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.pill, backgroundColor: COLORS.primarySoft },
  aiNoteText: { fontSize: 12, fontWeight: "600", color: COLORS.primaryDark },
  label: { fontSize: 13, fontWeight: "700", color: COLORS.ink, marginTop: 18, marginBottom: 8 },
  opt: { fontWeight: "400", color: COLORS.muted },
  body: { fontSize: 15, color: COLORS.ink, lineHeight: 21 },
  muted: { fontSize: 12, color: COLORS.muted, lineHeight: 17 },
  rowTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  link: { fontSize: 14, fontWeight: "700", color: COLORS.primaryDark },
  error: { fontSize: 13, color: COLORS.danger, marginTop: 10 },
  input: { fontFamily: FONT.regular, minHeight: 46, paddingHorizontal: 14, fontSize: 15, color: COLORS.ink, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white, justifyContent: "center" },
  textarea: { minHeight: 110, paddingTop: 12, textAlignVertical: "top" },
  disabledBox: { backgroundColor: COLORS.surface, borderColor: COLORS.surface },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  wrapRow: { flexDirection: "row", gap: 8, paddingRight: 8 },
  row2: { flexDirection: "row", alignItems: "center", gap: 10 },
  row3: { flexDirection: "row", gap: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: 14, borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipOn: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  chipText: { fontSize: 14, color: COLORS.ink },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 14, borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  pillText: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  bigRow: { flexDirection: "row", gap: 10 },
  big: { flex: 1, alignItems: "center", gap: 8, paddingVertical: 22, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  bigIcon: { width: 50, height: 50, borderRadius: 12, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  bigTitle: { fontSize: 16, fontWeight: "800", color: COLORS.ink, textAlign: "center" },
  check: { position: "absolute", top: 10, right: 10, width: 20, height: 20, borderRadius: 10, backgroundColor: COLORS.ink, alignItems: "center", justifyContent: "center" },
  aiCard: { flexDirection: "row", gap: 12, marginTop: 18, padding: 14, borderRadius: 14, backgroundColor: COLORS.surface },
  dupRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  card: { borderRadius: 14, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  cardOn: { borderColor: COLORS.ink, ...SHADOW.card },
  box: { position: "absolute", top: 8, right: 8, width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: COLORS.border, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.white, zIndex: 1 },
  boxOn: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  contCard: { width: "47.5%", alignItems: "center", gap: 6, paddingTop: 18, paddingBottom: 12, paddingHorizontal: 10 },
  contText: { fontSize: 13, color: COLORS.muted, textAlign: "center" },
  extraCard: { width: "47.5%", alignItems: "flex-start", gap: 8, padding: 14, minHeight: 84 },
  joinCard: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16 },
  joinIcon: { width: 46, height: 46, borderRadius: 12, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  footBtn: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 10, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border },
  footText: { fontSize: 12, color: COLORS.muted },
  euRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 22, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  pitch: { borderRadius: 14, overflow: "hidden", backgroundColor: "#2F7D32", width: "100%", maxWidth: 330, alignSelf: "center" },
  dot: { position: "absolute", width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: "rgba(255,255,255,0.85)", backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  dotOn: { backgroundColor: COLORS.white, borderColor: COLORS.white, transform: [{ scale: 1.12 }] },
  dotText: { fontSize: 10, fontWeight: "800", color: COLORS.white },
  half: { flex: 1, minWidth: 0, width: "40%" },
  moneyBox: { flexDirection: "row", alignItems: "center", gap: 6 },
  moneyInput: { flex: 1, minWidth: 0, fontFamily: FONT.regular, fontSize: 16, color: COLORS.ink, paddingVertical: 10 },
  helpBtn: { width: 42, height: 42, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  bandText: { fontSize: 13, fontWeight: "600", color: COLORS.ink, marginTop: 8 },
  refBox: { marginTop: 10, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  pickBtn: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, marginBottom: 6 },
  confirmHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  confirmLogo: { width: 52, height: 52, borderRadius: 12, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  confirmTitle: { flexShrink: 1, fontSize: 17, fontWeight: "800", color: COLORS.ink },
  summary: { marginTop: 16, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border },
  sumRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 13 },
  sumDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  visCard: { flex: 1, alignItems: "center", gap: 6, padding: 14 },
  note: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  adminBox: { marginTop: 18, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  adminTitle: { fontSize: 12, fontWeight: "800", color: COLORS.muted, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 },
  adminRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  foot: { flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, backgroundColor: COLORS.white },
  sheetHead: { flexDirection: "row", alignItems: "center", gap: 12, padding: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  sheetTitle: { fontSize: 18, fontWeight: "800", color: COLORS.ink },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, margin: 16, paddingHorizontal: 12, height: 44, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  searchInput: { flex: 1, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink },
  orgRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 6, borderRadius: RADIUS.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider },
});
