import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import VerifiedBadge from "../components/VerifiedBadge";
import { ActivityIndicator, Platform, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import Avatar from "../components/Avatar";
import Flag from "../components/Flag";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import PositionPitch from "../components/PositionPitch";
import ScreenHeader from "../components/ScreenHeader";
import { sortCareer } from "../career";
import { Profile, User } from "../data";
import { COLORS, RADIUS } from "../theme";

const LANGS = ["es", "en", "it", "pt"] as const;
type Lang = (typeof LANGS)[number];

type Props = {
  user: User;
  profile: Profile;
  verified: boolean;
  onBack: () => void;
  // Enlace al perfil público (el contacto pasa por FutboLink, nunca por mail o teléfono).
  profileUrl: string;
  // Plan Profesional: la descarga en PDF viene incluida (como en la web).
  canDownload: boolean;
};

const LANG_FLAG: Record<Lang, string> = { es: "ES", en: "GB", it: "IT", pt: "BR" };
const esc = (x: string) => String(x ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

// Mi ficha FutboLink: la ficha del jugador SIN datos de contacto (ni mail, ni teléfono, ni redes).
// El contacto pasa por el perfil en FutboLink. Tiene su propio idioma (como en la web).
// La descarga en PDF viene con el plan Profesional; en la app no se vende nada.
export default function CVScreen({ user, profile, verified, onBack, profileUrl, canDownload }: Props) {
  const { t, i18n } = useTranslation();
  const [lang, setLang] = useState<Lang>((LANGS as readonly string[]).includes(i18n.language) ? (i18n.language as Lang) : "es");
  const L = (key: string) => t(key, { lng: lang });
  const C = (value: string) => t(`catalog.${value}`, { lng: lang });

  const isPlayer = user.role === "player";
  const roleLabel = user.puesto
    ? t(`puesto.${user.puesto}`, { lng: lang, defaultValue: user.puesto })
    : t(`role.${user.role}.label`, { lng: lang });

  const data: [string, string][] = [
    [L("cv.nationality"), profile.nationality ? C(profile.nationality) : ""],
    [L("cv.residence"), profile.location],
    ...(isPlayer
      ? ([
          [L("cv.height"), profile.heightCm ? `${profile.heightCm} cm` : ""],
          [L("cv.weight"), profile.weightKg ? `${profile.weightKg} kg` : ""],
          [L("cv.foot"), profile.foot ? C(profile.foot) : ""],
        ] as [string, string][])
      : []),
  ].filter(([, v]) => !!v) as [string, string][];

  const share = () => {
    const lines = [user.name, isPlayer && profile.position ? C(profile.position) : roleLabel, profileUrl].filter(Boolean);
    Share.share({ message: lines.join("\n"), url: Platform.OS === "ios" ? profileUrl : undefined });
  };

  const career = sortCareer(profile.career);
  const [busy, setBusy] = useState(false);
  const [pdfError, setPdfError] = useState(false);
  const download = async () => {
    setBusy(true);
    setPdfError(false);
    try {
      const row = (k: string, v: string) => `<tr><td class="k">${esc(k)}</td><td class="v">${esc(v)}</td></tr>`;
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>
        body{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#10241a;margin:36px}
        .kicker{font-size:11px;letter-spacing:.12em;color:#15803d;font-weight:700;text-transform:uppercase}
        h1{font-size:28px;margin:6px 0 2px} .role{color:#5c6b60;font-size:15px}
        .ver{color:#15803d;font-size:12px;margin-top:4px}
        h2{font-size:11px;letter-spacing:.12em;color:#9ca3af;margin:26px 0 6px}
        table{width:100%;border-collapse:collapse} td{padding:8px 0;border-bottom:1px solid #f3f4f6;font-size:13px}
        .k{color:#5c6b60} .v{text-align:right;font-weight:600}
        .c{padding:7px 0;border-bottom:1px solid #f3f4f6} .c b{font-size:14px} .c div{color:#5c6b60;font-size:12px}
        .foot{margin-top:34px;padding-top:14px;border-top:2px solid #16a34a;font-size:12px;color:#5c6b60}
        .foot b{color:#10241a}
      </style></head><body>
        <div class="kicker">${esc(isPlayer ? L("cv.title") : L("cv.titleStaff"))}</div>
        <h1>${esc(user.name)}</h1>
        <div class="role">${esc(isPlayer && profile.position ? C(profile.position) : roleLabel)}</div>
        ${verified ? `<div class="ver">✓ ${esc(L("cv.verifiedBy"))}</div>` : ""}
        <h2>${esc(L("cv.data"))}</h2><table>${data.map(([k, v]) => row(k, v)).join("")}</table>
        ${isPlayer && profile.position ? `<h2>${esc(L("cv.positions"))}</h2><table>${row(L("cv.primary"), C(profile.position))}${profile.secondaryPosition ? row(L("cv.secondary"), C(profile.secondaryPosition)) : ""}</table>` : ""}
        ${career.length ? `<h2>${esc(L("cv.career"))}</h2>${career.map((c) => `<div class="c"><b>${esc(c.club)}</b><div>${esc([c.country, c.league, c.category].filter(Boolean).join(" · "))} — ${esc(c.start)} – ${esc(c.end || L("career.present"))}</div></div>`).join("")}` : ""}
        ${(profile.videoUrls?.length ?? 0) ? `<h2>${esc(L("cv.videos"))}</h2>${profile.videoUrls.map((u) => `<div class="c"><div>${esc(u)}</div></div>`).join("")}` : ""}
        <div class="foot"><b>${esc(L("cv.contactVia"))}</b><br/>${esc(profileUrl)}<br/><br/>FutboLink · futbolink.net</div>
      </body></html>`;
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: user.name });
      else await Print.printAsync({ html });
    } catch {
      setPdfError(true);
    }
    setBusy(false);
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={t("cv.open")}
        onBack={onBack}
        right={
          <Pressable onPress={share} hitSlop={8} style={styles.shareBtn}>
            <Ionicons name="share-outline" size={18} color={COLORS.primaryDark} />
            <Text style={styles.shareText}>{t("cv.share")}</Text>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.langRow}>
          <Text style={styles.langLabel}>{t("cv.language")}</Text>
          {LANGS.map((l) => (
            <Pressable key={l} onPress={() => setLang(l)} style={[styles.langChip, lang === l && styles.langChipOn]}>
              <Flag country={LANG_FLAG[l]} size={16} />
              <Text style={[styles.langText, lang === l && styles.langTextOn]}>{l.toUpperCase()}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.sheet}>
          <Text style={styles.kicker}>{isPlayer ? L("cv.title") : L("cv.titleStaff")}</Text>
          <View style={styles.head}>
            <Avatar name={user.name} uri={profile.photoUri || undefined} size={64} />
            <View style={styles.headBody}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{user.name}</Text>
                {verified && <VerifiedBadge size={17} />}
              </View>
              <Text style={styles.role}>{isPlayer && profile.position ? C(profile.position) : roleLabel}</Text>
              {verified && <Text style={styles.verified}>{L("cv.verifiedBy")}</Text>}
            </View>
          </View>

          <Text style={styles.section}>{isPlayer ? L("cv.data") : L("cv.contact")}</Text>
          {data.map(([k, v]) => (
            <View key={k} style={styles.row}>
              <Text style={styles.rowLabel}>{k}</Text>
              <Text style={styles.rowValue}>{v}</Text>
            </View>
          ))}

          {isPlayer && !!profile.position && (
            <>
              <Text style={styles.section}>{L("cv.positions")}</Text>
              <View style={styles.positions}>
                <PositionPitch position={profile.position} secondary={profile.secondaryPosition || undefined} />
                <View style={styles.posBody}>
                  <Text style={styles.rowLabel}>{L("cv.primary")}</Text>
                  <Text style={styles.rowValue}>{C(profile.position)}</Text>
                  {!!profile.secondaryPosition && (
                    <>
                      <Text style={[styles.rowLabel, { marginTop: 12 }]}>{L("cv.secondary")}</Text>
                      <Text style={styles.rowValue}>{C(profile.secondaryPosition)}</Text>
                    </>
                  )}
                </View>
              </View>
            </>
          )}

          <Text style={styles.section}>{L("cv.career")}</Text>
          {career.map((item) => (
            <View key={item.id} style={styles.careerRow}>
              <View style={styles.dot} />
              <View style={styles.headBody}>
                <Text style={styles.rowValueLeft}>{item.club}</Text>
                <Text style={styles.rowLabel}>
                  {[item.country, item.league, item.category].filter(Boolean).join(" · ")}
                </Text>
                <Text style={styles.rowLabel}>
                  {item.start} – {item.end || L("career.present")}
                </Text>
              </View>
            </View>
          ))}

          {(profile.videoUrls?.length ?? 0) > 0 && (
            <>
              <Text style={styles.section}>{L("cv.videos")}</Text>
              {profile.videoUrls.map((url) => (
                <Text key={url} style={styles.link} numberOfLines={1}>
                  {url}
                </Text>
              ))}
            </>
          )}

          <View style={styles.via}>
            <Ionicons name="link-outline" size={16} color={COLORS.primaryDark} />
            <View style={styles.headBody}>
              <Text style={styles.viaTitle}>{L("cv.contactVia")}</Text>
              <Text style={styles.viaUrl} numberOfLines={1}>
                {profileUrl.replace(/^https?:\/\//, "")}
              </Text>
            </View>
          </View>
          <Text style={styles.footer}>FutboLink · {L("cv.online")}</Text>
        </View>

        <Text style={styles.note}>{t("cv.noContactNote")}</Text>
        {canDownload ? (
          <>
            <Pressable onPress={download} disabled={busy} style={[styles.dlBtn, busy && { opacity: 0.7 }]}>
              {busy ? <ActivityIndicator color={COLORS.white} /> : <Ionicons name="download-outline" size={19} color={COLORS.white} />}
              <Text style={styles.dlText}>{t("cv.download")}</Text>
            </Pressable>
            <Text style={styles.dlSub}>{pdfError ? t("cv.pdfError") : t("cv.downloadIncluded")}</Text>
          </>
        ) : (
          <View style={styles.locked}>
            <Ionicons name="lock-closed-outline" size={18} color={COLORS.muted} />
            <Text style={[styles.headBody, styles.lockedText]}>{t("cv.downloadLocked")}</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 32 },
  shareBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  shareText: { fontSize: 14, fontWeight: "500", color: COLORS.primaryDark },
  langRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  langLabel: { fontSize: 13, color: COLORS.muted, marginRight: 4 },
  langChip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, height: 32, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border },
  langChipOn: { borderColor: COLORS.ink },
  langText: { fontSize: 12, fontWeight: "700", color: COLORS.muted },
  langTextOn: { color: COLORS.ink },
  via: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 22, padding: 12, borderRadius: RADIUS.sm, backgroundColor: COLORS.primarySoft },
  viaTitle: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  viaUrl: { fontSize: 12, color: COLORS.primaryDark, marginTop: 1 },
  note: { fontSize: 13, color: COLORS.muted, textAlign: "center", marginTop: 14, lineHeight: 18 },
  dlBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 50, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary, marginTop: 16 },
  dlText: { fontSize: 16, fontWeight: "700", color: COLORS.white },
  dlSub: { fontSize: 12, color: COLORS.muted, textAlign: "center", marginTop: 8 },
  locked: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginTop: 16, padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  lockedText: { fontSize: 13, color: COLORS.muted, lineHeight: 19 },
  sheet: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 18, backgroundColor: COLORS.white },
  kicker: { fontSize: 11, fontWeight: "500", color: COLORS.primaryDark, letterSpacing: 0.6, textTransform: "uppercase" },
  head: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 12 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 22, fontWeight: "500", color: COLORS.primaryDark },
  headBody: { flex: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontSize: 20, fontWeight: "800", color: COLORS.ink },
  role: { fontSize: 14, color: COLORS.muted, marginTop: 2 },
  verified: { fontSize: 12, color: COLORS.primaryDark, marginTop: 2 },
  section: { fontSize: 11, fontWeight: "500", color: COLORS.subtle, letterSpacing: 0.6, marginTop: 22, marginBottom: 6 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  rowLabel: { fontSize: 12, color: COLORS.muted },
  rowValue: { fontSize: 14, fontWeight: "500", color: COLORS.ink, flexShrink: 1, textAlign: "right" },
  rowValueLeft: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
  positions: { flexDirection: "row", gap: 16, alignItems: "center" },
  posBody: { flex: 1 },
  careerRow: { flexDirection: "row", gap: 12, paddingVertical: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary, marginTop: 6 },
  link: { fontSize: 13, color: COLORS.primaryDark, paddingVertical: 3 },
  footer: { fontSize: 12, color: COLORS.subtle, textAlign: "center", marginTop: 24 },
});
