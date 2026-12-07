import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { Pressable, StyleSheet, View } from "react-native";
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
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Ionicons name={icon} size={22} color={COLORS.ink} />
      <View style={styles.body}>
        <Text style={styles.title}>{title}</Text>
        {!!meta && <Text style={styles.meta}>{meta}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={18} color={COLORS.subtle} />
    </Pressable>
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
  list: { borderTopWidth: 1, borderTopColor: COLORS.divider },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  pressed: { backgroundColor: COLORS.surface },
  body: { flex: 1 },
  title: { fontSize: 15, color: COLORS.ink },
  meta: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
});
