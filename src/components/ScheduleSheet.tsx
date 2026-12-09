import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { COLORS, RADIUS } from "../theme";
import Button from "../ui/Button";
import PressableScale from "../ui/PressableScale";
import { haptic } from "../ui/feedback";
import Text from "./AppText";

type Props = {
  visible: boolean;
  title: string;
  busy?: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: (iso: string) => void;
};

const pad = (n: number) => String(n).padStart(2, "0");
// Próximo cuarto de hora, al menos 15 minutos en el futuro (el servidor pide fecha futura).
function nextSlot(): Date {
  const d = new Date(Date.now() + 15 * 60_000);
  d.setSeconds(0, 0);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15);
  return d;
}

// Elegir cuándo se publica una oferta: hoy o mañana, y la hora con + / − de a 15 minutos
// (y atajos de "en 1, 2, 3 horas" para dejarlas escalonadas el mismo día).
export default function ScheduleSheet({ visible, title, busy, error, onClose, onConfirm }: Props) {
  const { t, i18n } = useTranslation();
  const a = (k: string, o?: Record<string, unknown>) => t(`adm.${k}`, o);
  const insets = useSafeAreaInsets();
  const [when, setWhen] = useState<Date>(nextSlot());
  useEffect(() => {
    if (visible) setWhen(nextSlot());
  }, [visible]);

  const today = new Date();
  const isToday = when.toDateString() === today.toDateString();
  const shift = (min: number) => {
    haptic.select();
    setWhen((d) => {
      const n = new Date(d.getTime() + min * 60_000);
      return n.getTime() < Date.now() + 5 * 60_000 ? d : n;
    });
  };
  const setDay = (offset: 0 | 1) => {
    haptic.select();
    setWhen((d) => {
      const n = new Date();
      n.setDate(n.getDate() + offset);
      n.setHours(d.getHours(), d.getMinutes(), 0, 0);
      return n.getTime() < Date.now() + 5 * 60_000 ? nextSlot() : n;
    });
  };
  const inHours = (h: number) => {
    haptic.select();
    const d = new Date(Date.now() + h * 3_600_000);
    d.setSeconds(0, 0);
    d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15);
    setWhen(d);
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View entering={FadeIn.duration(150)} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => !busy && onClose()} />
        <Animated.View entering={SlideInDown.springify().damping(18)} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.grab} />
          <Text style={styles.title}>{a("scheduleTitle")}</Text>
          <Text style={styles.sub} numberOfLines={2}>
            {title}
          </Text>

          <View style={styles.row}>
            {([0, 1] as const).map((o) => {
              const on = o === 0 ? isToday : !isToday;
              return (
                <PressableScale key={o} onPress={() => setDay(o)} style={[styles.chip, on && styles.chipOn]} scaleTo={0.96}>
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{o === 0 ? a("today2") : a("tomorrowDay")}</Text>
                </PressableScale>
              );
            })}
          </View>

          <View style={styles.timeRow}>
            <PressableScale onPress={() => shift(-15)} style={styles.step} scaleTo={0.9}>
              <Ionicons name="remove" size={24} color={COLORS.ink} />
            </PressableScale>
            <View style={styles.timeBox}>
              <Text style={styles.time}>
                {pad(when.getHours())}:{pad(when.getMinutes())}
              </Text>
              <Text style={styles.date}>{when.toLocaleDateString(i18n.language, { weekday: "long", day: "numeric", month: "long" })}</Text>
            </View>
            <PressableScale onPress={() => shift(15)} style={styles.step} scaleTo={0.9}>
              <Ionicons name="add" size={24} color={COLORS.ink} />
            </PressableScale>
          </View>

          <View style={[styles.row, { justifyContent: "center" }]}>
            {[1, 2, 3, 4].map((h) => (
              <PressableScale key={h} onPress={() => inHours(h)} style={styles.quick} scaleTo={0.95}>
                <Text style={styles.quickText}>{a("inHours", { n: h })}</Text>
              </PressableScale>
            ))}
          </View>

          {!!error && <Text style={styles.error}>{error}</Text>}
          <Button title={a("scheduleConfirm")} icon="time-outline" loading={busy} onPress={() => onConfirm(when.toISOString())} style={{ marginTop: 16 }} />
          <Button title={t("common.cancel")} variant="ghost" onPress={onClose} disabled={busy} style={{ marginTop: 4 }} />
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10 },
  grab: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: COLORS.divider, marginBottom: 14 },
  title: { fontSize: 20, fontWeight: "700", color: COLORS.ink },
  sub: { fontSize: 14, color: COLORS.muted, marginTop: 4, marginBottom: 16 },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  chip: { flex: 1, height: 44, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  chipOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  chipText: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  chipTextOn: { color: COLORS.primaryDark },
  timeRow: { flexDirection: "row", alignItems: "center", gap: 14, marginVertical: 18 },
  step: { width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  timeBox: { flex: 1, alignItems: "center" },
  time: { fontSize: 44, fontWeight: "800", color: COLORS.ink, letterSpacing: -1 },
  date: { fontSize: 13, color: COLORS.muted, textTransform: "capitalize" },
  quick: { paddingHorizontal: 12, height: 34, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, justifyContent: "center" },
  quickText: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  error: { fontSize: 13, color: COLORS.danger, marginTop: 12, textAlign: "center" },
});
