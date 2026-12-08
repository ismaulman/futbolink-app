import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Image, Linking, Platform, Pressable, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { useTranslation } from "react-i18next";
import { parseVideo } from "../video";
import { COLORS, RADIUS } from "../theme";

type Props = { urls: string[]; onRemove?: (url: string) => void };

// Reproductor de YouTube dentro de la app (sin salir a YouTube).
const playerHtml = (id: string) => `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;padding:0;background:#000;height:100%}iframe{position:absolute;inset:0;width:100%;height:100%;border:0}</style></head>
<body><iframe src="https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></body></html>`;

// Videos del perfil: miniatura de YouTube con botón de play; al tocar se reproduce acá mismo.
export default function VideoList({ urls, onRemove }: Props) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState<string | null>(null);
  return (
    <View style={styles.list}>
      {urls.map((raw) => {
        const video = parseVideo(raw);
        if (!video) return null;
        return (
          <View key={raw} style={styles.item}>
            {playing === video.id && Platform.OS !== "web" ? (
              <View style={styles.thumbBox}>
                <WebView
                  source={{ html: playerHtml(video.id), baseUrl: "https://futbolink.net" }}
                  allowsInlineMediaPlayback
                  mediaPlaybackRequiresUserAction={false}
                  allowsFullscreenVideo
                  javaScriptEnabled
                  style={styles.player}
                />
              </View>
            ) : (
            <Pressable
              onPress={() => (Platform.OS === "web" ? Linking.openURL(video.url) : setPlaying(video.id))}
              accessibilityLabel={t("video.watch")}
              style={styles.thumbBox}
            >
              <Image source={{ uri: video.thumbnail }} style={styles.thumb} resizeMode="cover" />
              <View style={styles.play}>
                <Ionicons name="play" size={22} color={COLORS.white} />
              </View>
            </Pressable>
            )}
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
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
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
  player: { ...StyleSheet.absoluteFill, backgroundColor: "#000" },
  play: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  remove: { position: "absolute", top: 6, right: 6, backgroundColor: COLORS.white, borderRadius: RADIUS.pill },
});
