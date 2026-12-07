import { StyleSheet, View } from "react-native";
import Text from "../components/AppText";
import { COLORS, RADIUS } from "../theme";
import PressableScale from "./PressableScale";

type Option = { value: string; label: string };

type Props = {
  options: Option[];
  // Uno solo (string) o varios (string[]).
  value: string | string[];
  onChange: (value: any) => void;
  size?: "md" | "lg";
};

// Opciones como píldoras grandes para tocar (una o varias).
export default function Chips({ options, value, onChange, size = "md" }: Props) {
  const multi = Array.isArray(value);
  const isOn = (v: string) => (multi ? (value as string[]).includes(v) : value === v);
  const toggle = (v: string) => {
    if (multi) {
      const cur = value as string[];
      onChange(cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]);
    } else onChange(value === v ? "" : v);
  };
  return (
    <View style={styles.wrap}>
      {options.map((o) => {
        const on = isOn(o.value);
        return (
          <PressableScale
            key={o.value}
            feel="select"
            onPress={() => toggle(o.value)}
            style={[styles.chip, size === "lg" && styles.lg, on && styles.on]}
          >
            <Text style={[styles.text, size === "lg" && styles.textLg, on && styles.textOn]}>{o.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 16,
    height: 42,
    borderRadius: RADIUS.pill,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.white,
  },
  lg: { height: 52, paddingHorizontal: 20, flexGrow: 1 },
  on: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  text: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
  textLg: { fontSize: 16 },
  textOn: { color: COLORS.primaryDark, fontWeight: "600" },
});
