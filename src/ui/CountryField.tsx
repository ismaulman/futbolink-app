import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import Flag from "../components/Flag";
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import { tc } from "../i18n";
import { COUNTRIES, flagOf } from "../playerProfile";
import { COLORS, FONT, RADIUS } from "../theme";
import PressableScale from "./PressableScale";
import { haptic } from "./feedback";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

type Props = {
  label: string;
  // Un país (string) o varios (string[]).
  value: string | string[];
  onChange: (value: any) => void;
  placeholder?: string;
};

// Campo de país: abre una hoja con buscador y banderas. Sirve para uno o varios países.
export default function CountryField({ label, value, onChange, placeholder }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const multi = Array.isArray(value);
  const list = useMemo(() => COUNTRIES.filter((c) => !q || norm(c.name).includes(norm(q)) || norm(tc(c.name)).includes(norm(q))), [q]);

  const pick = (name: string) => {
    haptic.select();
    if (multi) {
      const cur = value as string[];
      onChange(cur.includes(name) ? cur.filter((x) => x !== name) : [...cur, name]);
    } else {
      onChange(name);
      setOpen(false);
      setQ("");
    }
  };

  return (
    <View style={styles.wrap}>
      {multi ? (
        <View style={styles.multi}>
          {(value as string[]).map((c) => (
            <PressableScale key={c} onPress={() => pick(c)} style={styles.tag} feel="select">
              <Text style={styles.tagText}>
                <Flag country={c} size={14} /> {tc(c)}
              </Text>
              <Ionicons name="close" size={14} color={COLORS.primaryDark} />
            </PressableScale>
          ))}
          <PressableScale onPress={() => setOpen(true)} style={[styles.tag, styles.add]}>
            <Ionicons name="add" size={16} color={COLORS.ink} />
            <Text style={styles.addText}>{label}</Text>
          </PressableScale>
        </View>
      ) : (
        <PressableScale onPress={() => setOpen(true)} scaleTo={0.98} style={styles.field}>
          <View style={styles.flex}>
            <Text style={[styles.label, !!value && styles.labelUp]}>{label}</Text>
            {!!value && (
              <Text style={styles.value}>
                <Flag country={value as string} size={16} /> {tc(value as string)}
              </Text>
            )}
          </View>
          <Ionicons name="chevron-down" size={18} color={COLORS.muted} />
        </PressableScale>
      )}

      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{label}</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={10}>
              <Text style={styles.done}>{t("wiz.done")}</Text>
            </Pressable>
          </View>
          <View style={styles.search}>
            <Ionicons name="search" size={17} color={COLORS.subtle} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={placeholder ?? t("countries.search")}
              placeholderTextColor={COLORS.subtle}
              style={styles.searchInput}
              autoCorrect={false}
            />
          </View>
          <FlatList
            data={list}
            keyExtractor={(c) => c.name}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const on = multi ? (value as string[]).includes(item.name) : value === item.name;
              return (
                <Pressable onPress={() => pick(item.name)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                  <Flag country={item.name} size={22} />
                  <Text style={[styles.rowText, on && styles.rowOn]}>{tc(item.name)}</Text>
                  {on && <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 12 },
  flex: { flex: 1 },
  field: {
    height: 58,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  label: { fontSize: 16, color: COLORS.muted },
  labelUp: { fontSize: 12 },
  value: { fontSize: 16, color: COLORS.ink, marginTop: 2 },
  multi: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
  },
  tagText: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  add: { backgroundColor: COLORS.white, borderColor: COLORS.border, borderStyle: "dashed" },
  addText: { fontSize: 14, fontWeight: "500", color: COLORS.ink },
  sheet: { flex: 1, backgroundColor: COLORS.white },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 20, paddingBottom: 12 },
  sheetTitle: { fontSize: 20, fontWeight: "700", color: COLORS.ink },
  done: { fontSize: 16, fontWeight: "600", color: COLORS.primaryDark },
  search: {
    marginHorizontal: 20,
    marginBottom: 8,
    height: 46,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontSize: 16, color: COLORS.ink, fontFamily: FONT.regular },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20, height: 54 },
  pressed: { backgroundColor: COLORS.surface },
  flag: { fontSize: 24 },
  rowText: { flex: 1, fontSize: 16, color: COLORS.ink },
  rowOn: { fontWeight: "600", color: COLORS.primaryDark },
});
