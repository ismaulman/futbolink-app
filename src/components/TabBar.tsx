import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { COLORS } from "../theme";
import { haptic } from "../ui/feedback";
import Text from "./AppText";
import { TourTarget } from "./GuidedTour";

export type TabKey = "inicio" | "mercado" | "explorar" | "buscar" | "publicar" | "panel" | "perfil" | "mensajes" | "oportunidades";

type IconName = ComponentProps<typeof Ionicons>["name"];

const TABS: { key: TabKey; label: string; icon: IconName; iconActive: IconName }[] = [
  { key: "inicio", label: "tabs.home", icon: "home-outline", iconActive: "home" },
  { key: "mercado", label: "tabs.market", icon: "briefcase-outline", iconActive: "briefcase" },
  { key: "explorar", label: "tabs.explore", icon: "compass-outline", iconActive: "compass" },
  { key: "publicar", label: "tabs.publish", icon: "add", iconActive: "add" },
  { key: "panel", label: "tabs.panel", icon: "stats-chart-outline", iconActive: "stats-chart" },
  { key: "perfil", label: "tabs.profile", icon: "person-outline", iconActive: "person" },
];

export type TabItem = { key: string; label: string; icon: IconName; iconActive: IconName };

type Props = {
  active: string;
  onChange: (tab: any) => void;
  showPanel: boolean;
  // Otra barra (la del admin): reemplaza las pestañas de siempre. La de key "publicar" es el botón del medio.
  items?: TabItem[];
  badges?: Record<string, number>;
};

const SPRING = { damping: 18, stiffness: 220, mass: 0.8 };

function TabIcon({ tab, active }: { tab: TabItem; active: boolean }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (active) scale.value = withSequence(withTiming(0.92, { duration: 90 }), withTiming(1, { duration: 140 }));
  }, [active, scale]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={anim}>
      <Ionicons name={active ? tab.iconActive : tab.icon} size={24} color={active ? COLORS.primaryDark : COLORS.subtle} />
    </Animated.View>
  );
}

// Barra de abajo: fondo translúcido con desenfoque (iOS), una píldora verde suave que
// se desliza hasta la pestaña activa, el ícono "rebota" y el teléfono vibra al cambiar.
export default function TabBar({ active, onChange, showPanel, items, badges }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // Jugador: Inicio, Mercado, Explorar, Perfil. Quien recluta (agencia y staff que recluta):
  // Inicio, Mercado, Publicar búsqueda (botón del medio), Panel, Perfil. Buscar va arriba.
  const tabs: TabItem[] = items ?? TABS.filter((tab) => (showPanel ? tab.key !== "explorar" : tab.key !== "panel" && tab.key !== "publicar"));
  const [width, setWidth] = useState(0);
  const tabW = width / tabs.length;
  const found = tabs.findIndex((tab) => tab.key === active);
  const index = Math.max(0, found);
  const x = useSharedValue(0);

  useEffect(() => {
    if (tabW > 0) x.value = withSpring(index * tabW, SPRING);
  }, [index, tabW, x]);

  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const inner = (
    <View style={styles.row} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {tabW > 0 && found >= 0 && (
        <Animated.View style={[styles.pillWrap, { width: tabW }, pill]} pointerEvents="none">
          <View style={styles.pill} />
        </Animated.View>
      )}
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        if (tab.key === "publicar") {
          // Botón destacado para publicar una búsqueda.
          return (
            <TourTarget key={tab.key} id={`tab-${tab.key}`} style={styles.tab}>
            <Pressable
              onPress={() => {
                haptic.press();
                onChange(tab.key);
              }}
              style={styles.tabInner}
              accessibilityRole="button"
              accessibilityLabel={t(tab.label)}
            >
              <View style={styles.publish}>
                <Ionicons name="add" size={26} color={COLORS.white} />
              </View>
              <Text style={[styles.label, styles.labelActive]}>{t(tab.label)}</Text>
            </Pressable>
            </TourTarget>
          );
        }
        return (
          <TourTarget key={tab.key} id={`tab-${tab.key}`} style={styles.tab}>
          <Pressable
            onPress={() => {
              if (!isActive) haptic.select();
              onChange(tab.key);
            }}
            style={styles.tabInner}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={t(tab.label)}
          >
            <View>
              <TabIcon tab={tab} active={isActive} />
              {!!badges?.[tab.key] && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{badges[tab.key] > 99 ? "99+" : badges[tab.key]}</Text>
                </View>
              )}
            </View>
            <Text style={[styles.label, isActive && styles.labelActive]}>{t(tab.label)}</Text>
          </Pressable>
          </TourTarget>
        );
      })}
    </View>
  );

  const pad = { paddingBottom: Math.max(insets.bottom - 6, 8) };
  // Barra común con fondo blanco en todos los teléfonos. Antes el iPhone usaba un fondo
  // desenfocado (BlurView) y en Expo Go la barra no aparecía; como la barra va debajo del
  // contenido (no encima), el desenfoque no aportaba nada.
  return <View style={[styles.bar, styles.solid, pad]}>{inner}</View>;
}

const styles = StyleSheet.create({
  publish: { width: 44, height: 32, borderRadius: 16, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  bar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
    paddingTop: 6,
  },
  solid: { backgroundColor: COLORS.white },
  row: { flexDirection: "row", minHeight: 50 },
  pillWrap: { position: "absolute", top: 0, bottom: 0, left: 0, alignItems: "center" },
  pill: { width: 58, height: 32, borderRadius: 16, backgroundColor: COLORS.primarySoft },
  tab: { flex: 1 },
  tabInner: { flex: 1, alignItems: "center", gap: 2, paddingTop: 4 },
  label: { fontSize: 11, color: COLORS.subtle, fontWeight: "500" },
  labelActive: { color: COLORS.primaryDark, fontWeight: "600" },
  badge: { position: "absolute", top: -4, right: -10, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: COLORS.danger, alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: 10, fontWeight: "800", color: COLORS.white },
});
