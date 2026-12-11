// Red de seguridad: si una pantalla falla, se muestra un aviso con "Volver" en vez de
// dejar toda la app en blanco. El resto de la app (pestañas, sesión) sigue andando.
import { Ionicons } from "@expo/vector-icons";
import { Component, ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import i18n from "../i18n";
import { COLORS } from "../theme";
import Button from "../ui/Button";
import Text from "./AppText";

type Props = { children: ReactNode; onBack: () => void; onError?: (e: Error) => void };

export default class ScreenGuard extends Component<Props, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    this.props.onError?.(error);
    console.error("[pantalla] ", error?.message);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View style={styles.wrap}>
        <Ionicons name="alert-circle-outline" size={44} color={COLORS.muted} />
        <Text style={styles.title}>{i18n.t("guard.title")}</Text>
        <Text style={styles.text}>{i18n.t("guard.text")}</Text>
        <Button
          title={i18n.t("guard.back")}
          onPress={() => {
            this.setState({ error: null });
            this.props.onBack();
          }}
          style={{ alignSelf: "stretch", marginTop: 18 }}
        />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 6 },
  title: { fontSize: 18, fontWeight: "800", color: COLORS.ink, marginTop: 8, textAlign: "center" },
  text: { fontSize: 14, color: COLORS.muted, textAlign: "center", lineHeight: 20 },
});
