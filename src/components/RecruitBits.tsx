// Piezas de las pantallas de quien recluta: la ficha chica de un jugador (para tiras que se
// deslizan), "Para hacer ahora" y la fila de herramientas. Sin tarjetas dentro de tarjetas.
import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { tc } from "../i18n";
import { ShowPlayer } from "../recruit";
import { COLORS, RADIUS } from "../theme";
import PressableScale from "../ui/PressableScale";
import Avatar from "./Avatar";
import Flag from "./Flag";
import Text from "./AppText";

type IconName = ComponentProps<typeof Ionicons>["name"];

// Jugador en una tira horizontal: foto grande, nombre, posición, bandera y edad.
export function PlayerTile({ p, onPress }: { p: ShowPlayer; onPress: () => void }) {
  const { t } = useTranslation();
  const [first, ...rest] = p.name.split(" ");
  return (
    <PressableScale onPress={onPress} style={styles.tile} accessibilityLabel={p.name}>
      <View>
        <Avatar name={p.name} uri={p.photo ?? undefined} size={68} />
        {typeof p.score === "number" && p.score > 0 && (
          <View style={styles.score}>
            <Text style={styles.scoreText}>{Math.round(p.score)}%</Text>
          </View>
        )}
      </View>
      <Text style={styles.tileName} numberOfLines={1}>
        {first} <Text style={styles.bold}>{rest.join(" ")}</Text>
      </Text>
      <Text style={styles.tileMeta} numberOfLines={1}>
        {tc(p.position)}
      </Text>
      <View style={styles.tileRow}>
        {!!p.country && <Flag country={p.country} size={11} />}
        {p.age ? <Text style={styles.tileMeta}>{t("rh.age", { n: p.age })}</Text> : null}
      </View>
      {p.available ? (
        <View style={styles.avail}>
          <Text style={styles.availText}>{t("rh.available")}</Text>
        </View>
      ) : p.club && p.available === false ? (
        <Text style={styles.tileClub} numberOfLines={1}>
          {p.club}
        </Text>
      ) : null}
    </PressableScale>
  );
}

// Tira de jugadores que se desliza con el dedo. null = cargando.
export function PlayerStrip({ players, onOpen, empty }: { players: ShowPlayer[] | null; onOpen: (p: ShowPlayer) => void; empty?: string }) {
  if (players === null) return <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 22 }} />;
  if (players.length === 0) return empty ? <Text style={styles.emptyLine}>{empty}</Text> : null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
      {players.map((p) => (
        <PlayerTile key={p.id} p={p} onPress={() => onOpen(p)} />
      ))}
    </ScrollView>
  );
}

export type TodoItem = { key: string; icon: IconName; label: string; onPress: () => void; urgent?: boolean };

// "Para hacer ahora": solo lo que tiene algo pendiente. Si no hay nada, "Estás al día".
export function TodoList({ items }: { items: TodoItem[] }) {
  const { t } = useTranslation();
  if (items.length === 0)
    return (
      <View style={styles.allDone}>
        <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
        <Text style={styles.allDoneText}>{t("rh.allDone")}</Text>
      </View>
    );
  return (
    <View style={styles.todo}>
      {items.map((it, i) => (
        <PressableScale key={it.key} onPress={it.onPress} style={[styles.todoRow, i > 0 && styles.todoLine]}>
          <View style={[styles.todoIcon, it.urgent && styles.todoIconUrgent]}>
            <Ionicons name={it.icon} size={18} color={it.urgent ? COLORS.white : COLORS.primaryDark} />
          </View>
          <Text style={styles.todoText} numberOfLines={2}>
            {it.label}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
        </PressableScale>
      ))}
    </View>
  );
}

export type ToolItem = { key: string; icon: IconName; title: string; onPress: () => void };

// Herramientas: íconos redondos en una grilla, sin recuadros.
export function ToolGrid({ items }: { items: ToolItem[] }) {
  return (
    <View style={styles.tools}>
      {items.map((it) => (
        <PressableScale key={it.key} onPress={it.onPress} style={styles.tool} accessibilityLabel={it.title}>
          <View style={styles.toolIcon}>
            <Ionicons name={it.icon} size={22} color={COLORS.primaryDark} />
          </View>
          <Text style={styles.toolText} numberOfLines={2}>
            {it.title}
          </Text>
        </PressableScale>
      ))}
    </View>
  );
}

export function SectionHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {!!action && onAction && (
        <PressableScale onPress={onAction} hitSlop={8}>
          <Text style={styles.sectionAction}>{action}</Text>
        </PressableScale>
      )}
    </View>
  );
}

export const recruitStyles = StyleSheet.create({
  screen: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 120 },
  heading: { fontSize: 26, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.4 },
  subtitle: { fontSize: 15, color: COLORS.muted, marginTop: 4, lineHeight: 21 },
  card: { backgroundColor: COLORS.white, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, padding: 14 },
});

const styles = StyleSheet.create({
  bold: { fontWeight: "700" },
  tile: { width: 104, alignItems: "center" },
  score: {
    position: "absolute",
    bottom: -4,
    alignSelf: "center",
    paddingHorizontal: 7,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    borderWidth: 2,
    borderColor: COLORS.white,
    justifyContent: "center",
  },
  scoreText: { fontSize: 11, fontWeight: "700", color: COLORS.white },
  tileName: { fontSize: 13, color: COLORS.ink, marginTop: 8, textAlign: "center" },
  tileMeta: { fontSize: 12, color: COLORS.muted, textAlign: "center" },
  tileRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  avail: { marginTop: 4, paddingHorizontal: 7, height: 18, borderRadius: 9, backgroundColor: COLORS.primarySoft, justifyContent: "center" },
  availText: { fontSize: 10, fontWeight: "700", color: COLORS.primaryDark },
  tileClub: { fontSize: 11, color: COLORS.subtle, marginTop: 3, textAlign: "center" },
  strip: { gap: 10, paddingVertical: 6, paddingRight: 8 },
  emptyLine: { fontSize: 14, color: COLORS.muted, paddingVertical: 8 },
  allDone: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 },
  allDoneText: { fontSize: 14, color: COLORS.muted },
  todo: { borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.primaryBorder, backgroundColor: COLORS.primarySoft, paddingHorizontal: 12 },
  todoRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  todoLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.primaryBorder },
  todoIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center" },
  todoIconUrgent: { backgroundColor: COLORS.primary },
  todoText: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.ink },
  tools: { flexDirection: "row", flexWrap: "wrap", rowGap: 16 },
  tool: { width: "25%", alignItems: "center", gap: 6, paddingHorizontal: 2 },
  toolIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  toolText: { fontSize: 12, color: COLORS.ink, textAlign: "center", lineHeight: 15 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 26, marginBottom: 10 },
  sectionTitle: { fontSize: 19, fontWeight: "700", color: COLORS.ink },
  sectionAction: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
});
