// Buscar representante (pantalla completa): buscador arriba y las secciones de AgentFinder.
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import AgentFinder from "../components/AgentFinder";
import Text from "../components/AppText";
import ScreenHeader from "../components/ScreenHeader";
import { COLORS, RADIUS } from "../theme";

type Props = {
  live: boolean;
  myAgentId?: string | null;
  onOpenAgent: (id: string) => void;
  onBack: () => void;
};

export default function FindAgentScreen({ live, myAgentId, onOpenAgent, onBack }: Props) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  return (
    <View style={styles.screen}>
      <ScreenHeader title={t("ag.title")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={styles.lead}>{t("ag.lead")}</Text>
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={COLORS.subtle} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t("ag.searchPh")}
            placeholderTextColor={COLORS.subtle}
            style={styles.input}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel={t("ag.searchPh")}
          />
          {!!q && (
            <Pressable onPress={() => setQ("")} hitSlop={10} accessibilityLabel={t("search.clear")}>
              <Ionicons name="close-circle" size={18} color={COLORS.subtle} />
            </Pressable>
          )}
        </View>
        <AgentFinder query={q} live={live} myAgentId={myAgentId} onOpenAgent={onOpenAgent} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 60 },
  lead: { fontSize: 15, color: COLORS.muted, lineHeight: 21, marginBottom: 12 },
  search: { flexDirection: "row", alignItems: "center", gap: 8, height: 46, paddingHorizontal: 14, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, marginBottom: 14 },
  input: { flex: 1, fontSize: 16, color: COLORS.ink, padding: 0 },
});
