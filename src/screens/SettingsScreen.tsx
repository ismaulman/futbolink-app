import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import * as WebBrowser from "expo-web-browser";
import { blockedUsers, onBlockedChange, unblockUser } from "../blocked";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { feedback, haptic, hapticsEnabled, setHapticsEnabled, setSoundsEnabled, soundsEnabled } from "../ui/feedback";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import { NotificationPrefs, VerificationStatus } from "../data";
import { analyticsAllowed, analyticsOn, setAnalyticsAllowed } from "../analytics";
import i18n, { LANGUAGES } from "../i18n";
import Flag from "../components/Flag";
import ChangeEmailSheet from "../components/ChangeEmailSheet";
import { COLORS, RADIUS } from "../theme";
import { DeleteAccountButton, IntentSection, MyPlanSection, SearchVisibilityRow, TalentAlertsList } from "../components/AccountLive";

type Props = {
  email: string;
  prefs: NotificationPrefs;
  onPrefsChange: (prefs: NotificationPrefs) => void;
  verification: VerificationStatus;
  onOpenPlan: () => void;
  onOpenVerification: () => void;
  onOpenHelp: () => void;
  onLogout: () => void;
  onBack: () => void;
  // Como la configuración de la web: avisos de ofertas solo para quien busca, alertas de talento solo para quien recluta.
  showJobMatches?: boolean;
  showTalentAlerts?: boolean;
  onChangePassword?: () => Promise<void>; // con sesión real: mail para crear una contraseña nueva
  live?: boolean;
  // Con cuenta real: Mi plan, qué busco, Google, alertas y borrar cuenta de verdad (como la web).
  userId?: string;
  role?: "player" | "staff" | "agency";
  isAdmin?: boolean;
  onDeleted?: () => void;
  onEmailChanged?: (email: string) => void;
};

const SUPPORT_WHATSAPP = "https://wa.me/393715851071";

function ToggleRow({
  title,
  description,
  value,
  onChange,
}: {
  title: string;
  description: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDescription}>{description}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: COLORS.border, true: COLORS.primary }}
        thumbColor={COLORS.white}
      />
    </View>
  );
}

function LinkRow({
  icon,
  label,
  detail,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  detail?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.linkRow, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={20} color={COLORS.ink} />
      <Text style={styles.linkText}>{label}</Text>
      {detail ? <Text style={styles.rowDescription}>{detail}</Text> : null}
      <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
    </Pressable>
  );
}

// Páginas legales de la web (las mismas que pide Apple/Google): se abren dentro de la app.
function openLegal(path: string) {
  const url = `https://futbolink.net/${path}`;
  WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET }).catch(() => Linking.openURL(url).catch(() => undefined));
}

// Usuarios bloqueados: ver y desbloquear.
function BlockedRow() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(blockedUsers());
  useEffect(() => onBlockedChange(() => setList([...blockedUsers()])), []);
  return (
    <>
      <LinkRow icon="ban-outline" label={t("safety.blockedList")} detail={list.length ? String(list.length) : undefined} onPress={() => setOpen((o) => !o)} />
      {open && (
        <View style={styles.blockedBox}>
          {list.length === 0 ? (
            <Text style={styles.rowDescription}>{t("safety.blockedEmpty")}</Text>
          ) : (
            list.map((b) => (
              <View key={b.id} style={styles.blockedItem}>
                <Text style={[styles.rowTitle, { flex: 1 }]} numberOfLines={1}>
                  {b.name}
                </Text>
                <Pressable onPress={() => (feedback.toggled(), unblockUser(b.id))} hitSlop={8}>
                  <Text style={styles.unblock}>{t("safety.unblock")}</Text>
                </Pressable>
              </View>
            ))
          )}
        </View>
      )}
    </>
  );
}

export default function SettingsScreen({
  email,
  prefs,
  onPrefsChange,
  verification,
  onOpenPlan,
  onOpenVerification,
  onOpenHelp,
  onLogout,
  onBack,
  showJobMatches = true,
  showTalentAlerts = true,
  onChangePassword,
  live,
  userId,
  role = "player",
  isAdmin,
  onDeleted,
  onEmailChanged,
}: Props) {
  const real = !!live && !!userId;
  const { t } = useTranslation();
  const [sounds, setSounds] = useState(soundsEnabled());
  const [haptics, setHaptics] = useState(hapticsEnabled());
  const [usageOn, setUsageOn] = useState(analyticsAllowed());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pwSent, setPwSent] = useState(false);
  const [changeEmail, setChangeEmail] = useState(false);

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("settings.title")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.langLine}>
          <Text style={[styles.section, styles.langLabel]}>{t("settings.language")}</Text>
          <View style={styles.langSeg}>
            {LANGUAGES.map((lang) => {
              const active = i18n.language === lang.code;
              return (
                <Pressable
                  key={lang.code}
                  onPress={() => i18n.changeLanguage(lang.code)}
                  style={[styles.langBtn, active && styles.langBtnOn]}
                  accessibilityLabel={lang.label}
                  accessibilityState={{ selected: active }}
                >
                  <Flag country={lang.flag} size={18} />
                  <Text style={[styles.langCode, active && styles.langCodeOn]}>{lang.code.toUpperCase()}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {real && <MyPlanSection userId={userId!} role={role} onOpenPlans={onOpenPlan} />}
        {real && role === "staff" && <IntentSection />}

        {(showJobMatches || showTalentAlerts) && <Text style={styles.section}>{t("settings.notifications")}</Text>}
        {showJobMatches && (
          <ToggleRow
            title={t("settings.notifyJobs")}
            description={t("settings.notifyJobsDesc")}
            value={prefs.emailNotifyJobMatches}
            onChange={(v) => onPrefsChange({ ...prefs, emailNotifyJobMatches: v })}
          />
        )}
        {showTalentAlerts && (
          <ToggleRow
            title={t("settings.notifyAlerts")}
            description={t("settings.notifyAlertsDesc")}
            value={prefs.emailNotifyTalentAlerts}
            onChange={(v) => onPrefsChange({ ...prefs, emailNotifyTalentAlerts: v })}
          />
        )}
        {real && showTalentAlerts && <TalentAlertsList />}

        {(analyticsOn() || real) && <Text style={styles.section}>{t("settings.privacy")}</Text>}
        {real && <SearchVisibilityRow userId={userId!} />}
        {analyticsOn() && (
          <>
            <ToggleRow
              title={t("settings.usageData")}
              description={t("settings.usageDataDesc")}
              value={usageOn}
              onChange={(v) => {
                setAnalyticsAllowed(v);
                setUsageOn(v);
              }}
            />
          </>
        )}

        <Text style={styles.section}>{t("settings.feel")}</Text>
        <ToggleRow
          title={t("settings.sounds")}
          description={t("settings.soundsDesc")}
          value={sounds}
          onChange={(v) => {
            setSoundsEnabled(v);
            setSounds(v);
            if (v) feedback.success();
          }}
        />
        <ToggleRow
          title={t("settings.haptics")}
          description={t("settings.hapticsDesc")}
          value={haptics}
          onChange={(v) => {
            setHapticsEnabled(v);
            setHaptics(v);
            if (v) haptic.success();
          }}
        />

        <Text style={styles.section}>{t("settings.account")}</Text>
        <View style={[styles.accountEmail, styles.emailLine]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.rowDescription}>{t("auth.email")}</Text>
            <Text style={styles.rowTitle} numberOfLines={1}>
              {email}
            </Text>
          </View>
          {!!onEmailChanged && (
            <Pressable onPress={() => setChangeEmail(true)} hitSlop={8} style={styles.emailBtn}>
              <Text style={styles.emailBtnText}>{t("ce.change")}</Text>
            </Pressable>
          )}
        </View>
        {!!onEmailChanged && (
          <ChangeEmailSheet visible={changeEmail} live={real} currentEmail={email} onClose={() => setChangeEmail(false)} onChanged={onEmailChanged} />
        )}
        {onChangePassword && (
          <LinkRow
            icon="key-outline"
            label={t("settings.changePassword")}
            detail={pwSent ? t("settings.passwordMailSent") : undefined}
            onPress={() => {
              if (pwSent) return;
              onChangePassword()
                .then(() => {
                  setPwSent(true);
                  feedback.success();
                  Alert.alert(t("settings.changePassword"), t("settings.passwordMailText", { email }));
                })
                .catch((e: Error) => Alert.alert(t("api.errServer"), e.message));
            }}
          />
        )}
        <LinkRow icon="ribbon-outline" label={t("plan.title")} onPress={onOpenPlan} />
        <LinkRow
          icon="shield-checkmark-outline"
          label={t("verify.title")}
          detail={t(`verify.status_${verification}`)}
          onPress={onOpenVerification}
        />
        <LinkRow icon="help-circle-outline" label={t("settings.help")} onPress={onOpenHelp} />
        <LinkRow icon="logo-whatsapp" label={t("settings.whatsapp")} onPress={() => Linking.openURL(SUPPORT_WHATSAPP)} />
        <BlockedRow />
        <LinkRow icon="document-text-outline" label={t("settings.terms")} onPress={() => openLegal("terminos-y-condiciones")} />
        <LinkRow icon="lock-closed-outline" label={t("settings.privacyPolicy")} onPress={() => openLegal("terminos-y-condiciones")} />
        <LinkRow icon="information-circle-outline" label={t("settings.cookies")} onPress={() => openLegal("politica-de-cookies")} />

        <Pressable
          onPress={onLogout}
          style={({ pressed }) => [styles.linkRow, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="log-out-outline" size={20} color={COLORS.ink} />
          <Text style={styles.linkText}>{t("profile.logout")}</Text>
        </Pressable>

        {real ? (
          !isAdmin && <DeleteAccountButton onDeleted={onDeleted ?? onLogout} onOpenPlan={onOpenPlan} />
        ) : !confirmDelete ? (
          <Pressable onPress={() => setConfirmDelete(true)} style={styles.deleteLink}>
            <Text style={styles.deleteText}>{t("settings.deleteAccount")}</Text>
          </Pressable>
        ) : (
          <View style={styles.deleteBox}>
            <Text style={styles.deleteWarning}>{live ? t("settings.deleteLive") : t("settings.deleteWarning")}</Text>
            <View style={styles.deleteActions}>
              <Pressable onPress={() => setConfirmDelete(false)} style={styles.cancel}>
                <Text style={styles.cancelText}>{t("common.cancel")}</Text>
              </Pressable>
              <Pressable onPress={live ? () => Linking.openURL(SUPPORT_WHATSAPP) : onLogout} style={styles.confirm}>
                <Text style={styles.confirmText}>{t("settings.deleteConfirm")}</Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  section: { fontSize: 16, fontWeight: "500", color: COLORS.ink, marginTop: 20, marginBottom: 10 },
  emailLine: { flexDirection: "row", alignItems: "center", gap: 12 },
  emailBtn: { paddingHorizontal: 14, height: 34, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, justifyContent: "center" },
  emailBtnText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  langLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 8 },
  langLabel: { marginTop: 0, marginBottom: 0 },
  langSeg: { flexDirection: "row", padding: 3, gap: 2, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface },
  langBtn: { flexDirection: "row", alignItems: "center", gap: 5, height: 32, paddingHorizontal: 9, borderRadius: RADIUS.pill },
  langBtnOn: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  langCode: { fontSize: 12, fontWeight: "700", color: COLORS.muted },
  langCodeOn: { color: COLORS.ink },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  chipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  chipText: { fontSize: 13, color: COLORS.muted },
  chipTextActive: { color: COLORS.primaryDark },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  toggleText: { flex: 1 },
  rowTitle: { fontSize: 14, color: COLORS.ink },
  rowDescription: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  accountEmail: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  blockedBox: { marginHorizontal: 4, marginBottom: 8, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, gap: 10 },
  blockedItem: { flexDirection: "row", alignItems: "center", gap: 10 },
  unblock: { fontSize: 13, fontWeight: "800", color: COLORS.primaryDark },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  linkText: { flex: 1, fontSize: 14, color: COLORS.ink },
  deleteLink: { paddingVertical: 16 },
  deleteText: { fontSize: 14, color: COLORS.danger },
  deleteBox: {
    marginTop: 16,
    padding: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  deleteWarning: { fontSize: 13, color: COLORS.ink, lineHeight: 19 },
  deleteActions: { flexDirection: "row", gap: 8, marginTop: 12 },
  cancel: {
    flex: 1,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.divider,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: { fontSize: 13, color: COLORS.ink },
  confirm: {
    flex: 2,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmText: { fontSize: 13, color: COLORS.white },
});
