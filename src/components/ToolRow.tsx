import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import PressableScale from "../ui/PressableScale";
import { COLORS } from "../theme";
import Text from "./AppText";

export type Tool = {
  key: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  title: string;
  meta?: string;
  onPress: () => void;
};

// Fila de acceso a una herramienta (Panel, Perfil): ícono, título, detalle y flecha.
export default function ToolRow({ icon, title, meta, onPress }: Omit<Tool, "key">) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.98} style={styles.row}>
      <View style={styles.iconBox}>
        <Ionicons name={icon} size={20} color={COLORS.primaryDark} />
      </View>
      <View style={styles.body}>
        <Text style={styles.title}>{title}</Text>
        {!!meta && <Text style={styles.meta}>{meta}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
    </PressableScale>
  );
}

// Lista de herramientas con separadores, sin bordes dobles entre filas.
export function ToolList({ tools }: { tools: Tool[] }) {
  if (tools.length === 0) return null;
  return (
    <View style={styles.list}>
      {tools.map(({ key, ...tool }) => (
        <ToolRow key={key} {...tool} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  iconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  pressed: { backgroundColor: COLORS.surface },
  body: { flex: 1 },
  title: { fontSize: 16, fontWeight: "500", color: COLORS.ink },
  meta: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
});
