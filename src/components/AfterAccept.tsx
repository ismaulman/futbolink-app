import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import * as api from "../api";
import { ProposalOffer, Signing } from "../proposal";
import { COLORS, RADIUS } from "../theme";
import { feedback, haptic } from "../ui/feedback";
import Text from "./AppText";

type Props = {
  threadId: string;
  offer: ProposalOffer | null | undefined;
  signing: Signing | null | undefined;
  iAmRecipient: boolean;
  onChanged: () => void; // recargar la conversación
};

// Lo que viene después de aceptar, como en la web: papeles listos para la prueba y
// "¿se concretó el fichaje?" (con publicarlo en Fichajes y sumarlo a la trayectoria).
export default function AfterAccept({ threadId, offer, signing, iAmRecipient, onChanged }: Props) {
  return (
    <View style={{ gap: 10 }}>
      {offer?.type === "TRIAL" && <Checklist threadId={threadId} offer={offer} iAmRecipient={iAmRecipient} />}
      {signing && <SigningCard threadId={threadId} signing={signing} onChanged={onChanged} />}
    </View>
  );
}

function Checklist({ threadId, offer, iAmRecipient }: { threadId: string; offer: ProposalOffer; iAmRecipient: boolean }) {
  const { t } = useTranslation();
  const docs = offer.logistics?.documents ?? [];
  const [checks, setChecks] = useState(offer.checklist ?? {});
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => setChecks(offer.checklist ?? {}), [offer.checklist]);
  if (docs.length === 0) return null;
  const mine = iAmRecipient ? "recipient" : "sender";
  const theirs = iAmRecipient ? "sender" : "recipient";
  const toggle = async (key: string) => {
    if (busy) return;
    const done = !checks[key]?.[mine];
    haptic.select();
    setBusy(key);
    setChecks((c) => ({ ...c, [key]: { ...(c[key] ?? { sender: false, recipient: false }), [mine]: done } }));
    try {
      const d = await api.toggleChecklist(threadId, key, done);
      if (d?.checklist) setChecks(d.checklist);
    } catch {
      setChecks(offer.checklist ?? {});
    } finally {
      setBusy(null);
    }
  };
  return (
    <Animated.View entering={FadeIn} style={styles.box}>
      <Text style={styles.title}>{t("mp.checkTitle")}</Text>
      <Text style={styles.hint}>{t("mp.checkHint")}</Text>
      {docs.map((d) => {
        const me = !!checks[d]?.[mine];
        const other = !!checks[d]?.[theirs];
        return (
          <Pressable key={d} onPress={() => toggle(d)} disabled={busy === d} style={styles.checkRow}>
            <View style={[styles.check, me && styles.checkOn]}>{me && <Ionicons name="checkmark" size={14} color={COLORS.white} />}</View>
            <Text style={[styles.checkText, me && styles.checkDone]} numberOfLines={1}>
              {t(`mp.doc${d}`)}
            </Text>
            <Text style={[styles.other, other && { color: COLORS.primaryDark }]}>
              {other ? t(iAmRecipient ? "mp.checkClubOk" : "mp.checkPlayerReady") : t("mp.checkPending")}
            </Text>
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

function SigningCard({ threadId, signing, onChanged }: { threadId: string; signing: Signing; onChanged: () => void }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const call = async (path: "signing" | "signing/publish" | "signing/trajectory", body: Record<string, unknown>, key: string) => {
    setBusy(key);
    setError("");
    try {
      const res = await api.signingAction(threadId, path, body);
      if (res?.stage === "SIGNED" || key === "traj") feedback.success();
      else haptic.tap();
      onChanged();
    } catch (e) {
      setError((e as Error)?.message || t("mp.signError"));
    } finally {
      setBusy(null);
    }
  };
  const Btn = ({ k, label, primary, onPress }: { k: string; label: string; primary?: boolean; onPress: () => void }) => (
    <Pressable onPress={onPress} disabled={!!busy} style={[styles.btn, primary ? styles.btnPrimary : styles.btnGhost, !!busy && busy !== k && { opacity: 0.5 }]}>
      {busy === k ? <ActivityIndicator size="small" color={primary ? COLORS.white : COLORS.primary} /> : <Text style={[styles.btnText, primary && { color: COLORS.white }]}>{label}</Text>}
    </Pressable>
  );

  if (signing.stage === "SIGNED") {
    const { mine, other } = signing.publish;
    return (
      <Animated.View entering={ZoomIn.duration(300)} style={[styles.box, styles.signed]}>
        <View style={styles.signedHead}>
          <View style={styles.signedIcon}>
            <Ionicons name="checkmark" size={20} color={COLORS.white} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.title}>{t("mp.signedTitle")}</Text>
            <Text style={styles.hint}>{t("mp.signedText")}</Text>
          </View>
        </View>
        {signing.canAddTrajectory && (
          <View style={styles.section}>
            <Text style={styles.q}>{t("mp.trajAsk")}</Text>
            <Text style={styles.hint}>{t("mp.trajHint")}</Text>
            <View style={styles.btnRow}>
              <Btn k="traj" label={t("mp.trajBtn")} primary onPress={() => call("signing/trajectory", {}, "traj")} />
            </View>
          </View>
        )}
        {signing.trajectoryAdded && (
          <Text style={styles.ok}>
            <Ionicons name="checkmark" size={13} /> {t("mp.trajDone")}
          </Text>
        )}
        <View style={styles.section}>
          <Text style={styles.q}>{t("mp.publishAsk")}</Text>
          <Text style={styles.hint}>{t("mp.publishHint")}</Text>
          {mine === null ? (
            <View style={styles.btnRow}>
              <Btn k="pub-yes" label={t("mp.publishYes")} primary onPress={() => call("signing/publish", { publish: true }, "pub-yes")} />
              <Btn k="pub-no" label={t("mp.publishNo")} onPress={() => call("signing/publish", { publish: false }, "pub-no")} />
            </View>
          ) : (
            <Text style={styles.ok}>{mine === false || other === false ? t("mp.publishDeclined") : other === true ? t("mp.publishLive") : t("mp.publishWaiting")}</Text>
          )}
        </View>
        {!!error && <Text style={styles.error}>{error}</Text>}
      </Animated.View>
    );
  }
  if (signing.stage === "FELL_THROUGH") return <Text style={[styles.box, styles.hint]}>{t("mp.signFell")}</Text>;
  if (signing.stage === "DISPUTED") return <Text style={[styles.box, styles.warn]}>{t("mp.signDisputed")}</Text>;
  if (signing.canAnswer)
    return (
      <Animated.View entering={FadeIn} style={styles.box}>
        <View style={styles.signedHead}>
          <Ionicons name="football-outline" size={22} color={COLORS.primaryDark} />
          <View style={styles.flex}>
            <Text style={styles.title}>{t("mp.signAskTitle")}</Text>
            <Text style={styles.hint}>{signing.other === "YES" ? t("mp.signOtherSaidYes") : t("mp.signAskText")}</Text>
          </View>
        </View>
        <View style={styles.btnRow}>
          <Btn k="yes" label={t("mp.signYes")} primary onPress={() => call("signing", { answer: "YES" }, "yes")} />
          <Btn k="later" label={t("mp.signLater")} onPress={() => call("signing", { answer: "LATER" }, "later")} />
          <Btn k="no" label={t("mp.signNo")} onPress={() => call("signing", { answer: "NO" }, "no")} />
        </View>
        {!!error && <Text style={styles.error}>{error}</Text>}
      </Animated.View>
    );
  return (
    <View style={[styles.box, styles.waitRow]}>
      <Ionicons name="time-outline" size={16} color={COLORS.muted} />
      <Text style={styles.hint}>{t("mp.signWaitingOther")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  box: { padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  hint: { fontSize: 13, color: COLORS.muted, lineHeight: 18, marginTop: 2 },
  warn: { fontSize: 13, color: "#92400E", backgroundColor: "#FFFBEB", borderColor: "#FCD34D" },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  checkText: { flex: 1, fontSize: 14, color: COLORS.ink },
  checkDone: { color: COLORS.muted, textDecorationLine: "line-through" },
  other: { fontSize: 11, fontWeight: "600", color: COLORS.subtle },
  signed: { borderColor: COLORS.primaryBorder, backgroundColor: COLORS.primarySoft },
  signedHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  signedIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  section: { marginTop: 14, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.primaryBorder },
  q: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  btnRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  btn: { height: 38, paddingHorizontal: 14, borderRadius: RADIUS.pill, alignItems: "center", justifyContent: "center", minWidth: 80 },
  btnPrimary: { backgroundColor: COLORS.primary },
  btnGhost: { borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  btnText: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  ok: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark, marginTop: 8 },
  error: { fontSize: 12, color: COLORS.danger, marginTop: 8 },
  waitRow: { flexDirection: "row", alignItems: "center", gap: 8 },
});
