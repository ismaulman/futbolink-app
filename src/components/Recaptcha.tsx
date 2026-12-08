import { Ionicons } from "@expo/vector-icons";
import { Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useTranslation } from "react-i18next";
import { RECAPTCHA_BASE_URL, RECAPTCHA_SITE_KEY } from "../api";
import { COLORS, RADIUS } from "../theme";
import Text from "./AppText";

// "No soy un robot": el servidor pide el mismo captcha que la web para iniciar sesión.
// Se muestra en una hoja con el widget de Google; al resolverlo devuelve el token.
const html = `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>html,body{margin:0;height:100%;display:flex;align-items:center;justify-content:center;background:#fff;font-family:-apple-system,system-ui}</style>
<script>
function ok(t){window.ReactNativeWebView.postMessage(JSON.stringify({token:t}))}
function expired(){window.ReactNativeWebView.postMessage(JSON.stringify({expired:true}))}
function err(){window.ReactNativeWebView.postMessage(JSON.stringify({error:true}))}
function onLoad(){grecaptcha.render('c',{sitekey:'${RECAPTCHA_SITE_KEY}',callback:ok,'expired-callback':expired,'error-callback':err})}
</script>
<script src="https://www.google.com/recaptcha/api.js?onload=onLoad&render=explicit" async defer></script>
</head><body><div id="c"></div></body></html>`;

type Props = { visible: boolean; onToken: (token: string) => void; onCancel: () => void };

export default function Recaptcha({ visible, onToken, onCancel }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  if (Platform.OS === "web") return null;
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onCancel}>
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.head}>
          <Text style={styles.title}>{t("api.captchaTitle")}</Text>
          <Pressable onPress={onCancel} hitSlop={10}>
            <Ionicons name="close" size={24} color={COLORS.ink} />
          </Pressable>
        </View>
        <Text style={styles.sub}>{t("api.captchaSub")}</Text>
        <View style={styles.box}>
          <WebView
            source={{ html, baseUrl: RECAPTCHA_BASE_URL }}
            originWhitelist={["*"]}
            javaScriptEnabled
            onMessage={(e) => {
              try {
                const data = JSON.parse(e.nativeEvent.data);
                if (data.token) onToken(data.token);
              } catch {}
            }}
            style={styles.web}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: COLORS.white, paddingHorizontal: 20 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 56 },
  title: { fontSize: 18, fontWeight: "700", color: COLORS.ink },
  sub: { fontSize: 14, color: COLORS.muted, marginBottom: 12 },
  box: { flex: 1, borderRadius: RADIUS.md, overflow: "hidden", borderWidth: 1, borderColor: COLORS.border },
  web: { flex: 1 },
});
