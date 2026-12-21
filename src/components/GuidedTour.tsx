// Recorrido guiado (como el de la web, components/Tour): oscurece la pantalla, deja "iluminada"
// la parte de la app que se explica y muestra una tarjeta con el paso, el título y el texto.
// Cada parte que se quiere señalar se envuelve en <TourTarget id="...">; el recorrido la mide
// en pantalla (measureInWindow) y, si no la encuentra, muestra la tarjeta centrada.
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Modal, Platform, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import Svg, { Defs, Mask, Rect as SvgRect } from "react-native-svg";
import { File, Paths } from "expo-file-system";
import { useTranslation } from "react-i18next";
import { COLORS, RADIUS } from "../theme";
import { haptic } from "../ui/feedback";
import Text from "./AppText";

// ------------------------------------------------------------------ registro de partes señalables
const targets = new Map<string, any>();

export function TourTarget({ id, children, style }: { id: string; children: ReactNode; style?: any }) {
  return (
    <View ref={(r) => void targets.set(id, r)} collapsable={false} style={style}>
      {children}
    </View>
  );
}

type Box = { x: number; y: number; w: number; h: number };
function measure(id?: string): Promise<Box | null> {
  return new Promise((resolve) => {
    const node = id ? targets.get(id) : null;
    if (!node || typeof (node as any).measureInWindow !== "function") return resolve(null);
    try {
      (node as any).measureInWindow((x: number, y: number, w: number, h: number) => resolve(w > 0 && h > 0 ? { x, y, w, h } : null));
    } catch {
      resolve(null);
    }
  });
}

// ------------------------------------------------------------------ "ya lo vio" (en el teléfono)
const KEY = "futbolink.tours";
const file = () => new File(Paths.document, "tours-done.json");
let done: Record<string, true> | null = null;
function loadDone(): Record<string, true> {
  if (done) return done;
  try {
    const raw = Platform.OS === "web" ? globalThis.localStorage?.getItem(KEY) : file().exists ? file().textSync() : null;
    done = raw ? JSON.parse(raw) : {};
  } catch {
    done = {};
  }
  return done!;
}
export function isTourDone(id: string) {
  return !!loadDone()[id];
}
export function markTourDone(id: string) {
  const d = loadDone();
  d[id] = true;
  try {
    const raw = JSON.stringify(d);
    if (Platform.OS === "web") globalThis.localStorage?.setItem(KEY, raw);
    else {
      const f = file();
      if (!f.exists) f.create();
      f.write(raw);
    }
  } catch {}
}

// ------------------------------------------------------------------ el recorrido
export type TourStep = {
  key: string; // textos: tour.<key>T (título) y tour.<key>B (texto)
  target?: string; // id de un <TourTarget>; sin target, tarjeta centrada
  before?: () => void; // p. ej. cambiar de pestaña antes de señalar
  cta?: { label: string; onPress: () => void }; // botón extra (último paso)
};

type Props = { visible: boolean; steps: TourStep[]; onClose: (completed: boolean) => void };

export default function GuidedTour({ visible, steps, onClose }: Props) {
  const { t } = useTranslation();
  const { width: W, height: H } = useWindowDimensions();
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Box | null>(null);
  const [ready, setReady] = useState(false);
  const seq = useRef(0);
  // Los pasos se arman en cada render de la app: los leemos de un ref para que el recorrido
  // no vuelva a empezar cada vez que la pantalla de atrás cambia.
  const stepsRef = useRef(steps);
  stepsRef.current = steps;

  const go = useCallback(
    (n: number) => {
      const step = stepsRef.current[n];
      if (!step) return;
      const my = ++seq.current;
      setReady(false);
      setI(n);
      step.before?.();
      // Dejamos que la pantalla cambie (pestaña nueva, etc.) antes de medir.
      setTimeout(async () => {
        const r = await measure(step.target);
        if (my !== seq.current) return;
        setRect(r);
        setReady(true);
      }, step.before ? 420 : 120);
    },
    [],
  );

  useEffect(() => {
    if (visible) go(0);
  }, [visible, go]);

  if (!visible || !steps.length) return null;
  const step = steps[i];
  const last = i === steps.length - 1;
  const PAD = 6;
  const hole = rect ? { x: rect.x - PAD, y: rect.y - PAD, w: rect.w + PAD * 2, h: rect.h + PAD * 2 } : null;
  const cardW = Math.min(360, W - 32);
  const below = hole ? hole.y + hole.h / 2 < H / 2 : false;
  const cardLeft = Math.max(16, Math.min(W - cardW - 16, hole ? hole.x + hole.w / 2 - cardW / 2 : (W - cardW) / 2));
  const cardPos = !hole
    ? { top: H / 2 - 120, left: cardLeft }
    : below
      ? { top: hole.y + hole.h + 14, left: cardLeft }
      : { bottom: H - hole.y + 14, left: cardLeft };

  const next = () => {
    haptic.tap();
    if (last) return onClose(true);
    go(i + 1);
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => onClose(false)}>
      <View style={StyleSheet.absoluteFill}>
        <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <Mask id="tourHole">
              <SvgRect x={0} y={0} width={W} height={H} fill="white" />
              {hole && ready && <SvgRect x={hole.x} y={hole.y} width={hole.w} height={hole.h} rx={14} fill="black" />}
            </Mask>
          </Defs>
          <SvgRect x={0} y={0} width={W} height={H} fill="rgba(10,20,14,0.66)" mask="url(#tourHole)" />
          {hole && ready && <SvgRect x={hole.x} y={hole.y} width={hole.w} height={hole.h} rx={14} fill="none" stroke={COLORS.primary} strokeWidth={2.5} />}
        </Svg>

        {ready && (
          <Animated.View key={step.key} entering={FadeIn.duration(220)} style={[styles.card, { width: cardW }, cardPos]}>
            <View style={styles.headRow}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{i + 1}</Text>
              </View>
              <Text style={styles.count}>{t("tour.of", { n: i + 1, total: steps.length })}</Text>
              <Pressable onPress={() => onClose(false)} hitSlop={10} style={{ marginLeft: "auto" }}>
                <Text style={styles.skip}>{t("tour.skip")}</Text>
              </Pressable>
            </View>
            <Text style={styles.title}>{t(`tour.${step.key}T`)}</Text>
            <Text style={styles.body}>{t(`tour.${step.key}B`)}</Text>
            <View style={styles.dots}>
              {steps.map((s, n) => (
                <View key={s.key} style={[styles.dot, n === i && styles.dotOn, n < i && styles.dotDone]} />
              ))}
            </View>
            <View style={styles.actions}>
              {i > 0 && !(last && step.cta) && (
                <Pressable onPress={() => go(i - 1)} style={styles.backBtn}>
                  <Text style={styles.backText}>{t("tour.back")}</Text>
                </Pressable>
              )}
              {last && step.cta && (
                <Pressable
                  onPress={() => {
                    onClose(true);
                    step.cta!.onPress();
                  }}
                  style={styles.backBtn}
                >
                  <Text style={styles.backText}>{step.cta.label}</Text>
                </Pressable>
              )}
              <Pressable onPress={next} style={styles.nextBtn}>
                <Text style={styles.nextText}>{last ? t("tour.finish") : t("tour.next")}</Text>
              </Pressable>
            </View>
          </Animated.View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute", backgroundColor: COLORS.white, borderRadius: 20, padding: 18, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  headRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  badge: { width: 26, height: 26, borderRadius: 13, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: 13, fontWeight: "800", color: COLORS.white },
  count: { fontSize: 12, fontWeight: "600", color: COLORS.muted },
  skip: { fontSize: 13, fontWeight: "600", color: COLORS.muted },
  title: { fontSize: 18, fontWeight: "800", color: COLORS.ink, letterSpacing: -0.3 },
  body: { fontSize: 15, lineHeight: 21, color: COLORS.muted, marginTop: 6 },
  dots: { flexDirection: "row", gap: 5, marginTop: 14 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.divider },
  dotOn: { width: 18, backgroundColor: COLORS.primary },
  dotDone: { backgroundColor: COLORS.primaryBorder },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 14 },
  backBtn: { height: 42, paddingHorizontal: 16, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, justifyContent: "center" },
  backText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  nextBtn: { height: 42, paddingHorizontal: 20, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary, justifyContent: "center" },
  nextText: { fontSize: 14, fontWeight: "700", color: COLORS.white },
});
