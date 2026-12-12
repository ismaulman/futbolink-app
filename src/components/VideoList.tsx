import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Image, Linking, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions } from "react-native";
import * as ScreenOrientation from "expo-screen-orientation";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useTranslation } from "react-i18next";
import { parseVideo } from "../video";
import Text from "./AppText";
import { COLORS, RADIUS } from "../theme";

type Props = { urls: string[]; onRemove?: (url: string) => void; horizontal?: boolean; big?: boolean };

// Reproductor a pantalla completa dentro de la app: se puede girar el teléfono.
// YouTube rechaza el video ("error de configuración") si la página que lo muestra no dice de
// qué sitio viene. Por eso se arma una página chica con el reproductor y se carga como si
// fuera de futbolink.net (igual que en la web). Si el dueño no deja verlo fuera de YouTube,
// queda el botón "Abrir en YouTube".
const embedHtml = (id: string) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{position:absolute;inset:0;width:100%;height:100%;border:0}</style></head>
<body><iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1&fs=1&origin=https%3A%2F%2Ffutbolink.net"
allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>`;

export function VideoPlayerModal({ id, onClose }: { id: string | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  useEffect(() => {
    if (!id || Platform.OS === "web") return;
    ScreenOrientation.unlockAsync().catch(() => {});
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    };
  }, [id]);
  return (
    <Modal visible={!!id} animationType="fade" supportedOrientations={["portrait", "landscape"]} onRequestClose={onClose}>
      <StatusBar hidden />
      <View style={styles.modal}>
        {!!id && (
          <WebView
            source={{ html: embedHtml(id), baseUrl: "https://futbolink.net" }}
            originWhitelist={["*"]}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            allowsFullscreenVideo
            javaScriptEnabled
            setSupportMultipleWindows={false}
            onShouldStartLoadWithRequest={(req) => {
              // Tocar el logo o "Ver en YouTube" abre la app de YouTube, no dentro del reproductor.
              if (/youtube\.com\/watch|youtu\.be\//.test(req.url)) {
                Linking.openURL(req.url).catch(() => undefined);
                return false;
              }
              return true;
            }}
            style={styles.web}
          />
        )}
        <Pressable onPress={onClose} hitSlop={12} style={[styles.close, { top: insets.top + 8 }]} accessibilityLabel={t("common.close")}>
          <Ionicons name="close" size={26} color="#fff" />
        </Pressable>
        {!!id && (
          <Pressable
            onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${id}`).catch(() => undefined)}
            style={[styles.openYt, { bottom: insets.bottom + 16 }]}
          >
            <Ionicons name="logo-youtube" size={18} color="#fff" />
            <Text style={styles.openYtText}>{t("video.openYoutube")}</Text>
          </Pressable>
        )}
      </View>
    </Modal>
  );
}

// Videos del perfil: miniatura de YouTube con botón de play; al tocar se reproduce acá mismo.
export default function VideoList({ urls, onRemove, horizontal, big }: Props) {
  // "big": videos grandes (Highlights del perfil), casi a lo ancho, que se pasan de a uno.
  const { width } = useWindowDimensions();
  const bigW = Math.min(520, width - 48);
  const { t } = useTranslation();
  const [playing, setPlaying] = useState<string | null>(null);
  const Wrap = horizontal ? ScrollView : View;
  return (
    <Wrap
      {...(horizontal
        ? {
            horizontal: true,
            showsHorizontalScrollIndicator: false,
            contentContainerStyle: [styles.row, big && { paddingHorizontal: 16, gap: 12 }],
            ...(big ? { snapToInterval: bigW + 12, decelerationRate: "fast" as const } : {}),
          }
        : { style: styles.list })}
    >
      {urls.map((raw) => {
        const video = parseVideo(raw);
        if (!video) return null;
        return (
          <View key={raw} style={[styles.item, horizontal && styles.itemH, big && { width: bigW }]}>
            <Pressable
              onPress={() => (Platform.OS === "web" ? Linking.openURL(video.url) : setPlaying(video.id))}
              accessibilityLabel={t("video.watch")}
              style={styles.thumbBox}
            >
              <Image source={{ uri: video.thumbnail }} style={styles.thumb} resizeMode="cover" />
              <View style={styles.play}>
                <Ionicons name="play" size={big ? 30 : 22} color={COLORS.white} />
              </View>
            </Pressable>
            {onRemove && (
              <Pressable
                onPress={() => onRemove(raw)}
                hitSlop={8}
                accessibilityLabel={t("video.remove")}
                style={styles.remove}
              >
                <Ionicons name="close-circle" size={24} color={COLORS.ink} />
              </Pressable>
            )}
          </View>
        );
      })}
      <VideoPlayerModal id={playing} onClose={() => setPlaying(null)} />
    </Wrap>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  row: { gap: 10, paddingRight: 4 },
  itemH: { width: 250 },
  item: { position: "relative" },
  thumbBox: {
    aspectRatio: 16 / 9,
    borderRadius: RADIUS.md,
    overflow: "hidden",
    backgroundColor: COLORS.divider,
    alignItems: "center",
    justifyContent: "center",
  },
  thumb: { ...StyleSheet.absoluteFill },
  modal: { flex: 1, backgroundColor: "#000", justifyContent: "center" },
  web: { flex: 1, backgroundColor: "#000" },
  close: { position: "absolute", left: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  play: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  openYt: { position: "absolute", alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)" },
  openYtText: { fontSize: 14, fontWeight: "700", color: "#fff" },
  remove: { position: "absolute", top: 6, right: 6, backgroundColor: COLORS.white, borderRadius: RADIUS.pill },
});
